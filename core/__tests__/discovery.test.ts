// Discovery, offline: Exa + PDF downloads are stubbed; the compliance check is a fake that reads the PDF text.
// Proves the hard rule: only a retrieved datasheet whose maker/model and failing-row fix are verified is suggested.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { arrivalOf, better, matchFinding, buildQueries, buildQuery, discoverAlternatives, oemOfName, rankHits, screenReason } from "../discovery.js";
import type { ComplianceResult, Finding, Requirement } from "../schema.js";
import { readLedger } from "../spend.js";

const req = (id: string, attribute: string, value: number, unit: string): Requirement =>
  ({ id, article_ref: "2.3.B", attribute, operator: ">=", value, unit, quote: `${attribute} ${value} ${unit}`, page: 3 });
const SCCR = req("R1", "short-circuit current rating", 65000, "A");
const AMPS = req("R2", "main bus rating", 4000, "A");

const finding = (r: Requirement, verdict: Finding["verdict"], verified = true): Finding => ({
  req: r, verdict, spec_source: { doc: "spec", page: r.page, quote: r.quote, verified: true }, comparison_text: "", confidence: 0.9,
  ...(verdict === "COMPLIES" || verdict === "DEVIATES" ? { submitted: { value: r.value, unit: r.unit, source: { doc: "ds", page: 1, quote: "q", verified } } } : {}),
});
const result = (findings: Finding[], manufacturer?: string, model?: string): ComplianceResult => ({
  item_id: "SWBD-1", spec_section: "26 24 13", equipment_type: "low voltage switchboard", manufacturer, model, findings,
  summary: {
    complies: findings.filter((f) => f.verdict === "COMPLIES").length, deviates: findings.filter((f) => f.verdict === "DEVIATES").length,
    missing: 0, not_sure: findings.filter((f) => f.verdict === "NOT_SURE").length, coverage: 1,
  },
  cost_usd: 0.01, latency_ms: 1,
});

async function pdf(text: string): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  d.addPage().drawText(`${text}. Product data sheet, ratings and dimensions for specification.`, { x: 40, y: 700, size: 10, font });
  return d.save();
}

const submitted = result([finding(SCCR, "DEVIATES"), finding(AMPS, "COMPLIES")], "OldCo", "S1");
const failing = submitted.findings.filter((f) => f.verdict === "DEVIATES");

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), "pramaan-disc-"));
  process.env.PRAMAAN_LEDGER = join(dir, "ledger.jsonl");
  process.env.PRAMAAN_CACHE_DIR = join(dir, "cache");
  process.env.EXA_API_KEY = "test-key";
  const files: Record<string, Uint8Array> = {
    "https://www.eaton.com/good.pdf": await pdf("Eaton Pow-R-Line Xpert switchboard 65 kA 4000 A"),
    "https://reseller.example.com/fake.pdf": await pdf("Generic switchboard brochure"),  // fake check claims a model not in the text
    "https://www.siemens.com/weak.pdf": await pdf("Siemens S9 switchboard 42 kA"),       // still deviates on R1
  };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === "https://api.exa.ai/search") {
      return new Response(JSON.stringify({
        results: [
          { url: "https://some.edu/spec-262413.pdf", title: "spec" },  // a spec, not a datasheet: ranked last
          { url: "https://reseller.example.com/fake.pdf", title: "fake" },
          { url: "https://www.siemens.com/weak.pdf", title: "weak" },
          { url: "https://www.eaton.com/good.pdf", title: "good" },
          { url: "https://www.eaton.com/products/page", title: "html page" },
        ],
        costDollars: { total: 0.007 },
      }), { headers: { "content-type": "application/json" } });
    }
    const f = files[url];
    return f ? new Response(Buffer.from(f), { headers: { "content-type": "application/pdf" } }) : new Response("<html>", { status: 404 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

// Fake engine: maker/model + verdicts "read" from the text (stands in for the real Gemini-backed check).
const check = async (p: { pages: string[] }): Promise<ComplianceResult> => {
  const t = p.pages.join(" ");
  if (t.includes("Eaton")) return result([finding(SCCR, "COMPLIES"), finding(AMPS, "COMPLIES")], "Eaton", "Pow-R-Line Xpert");
  if (t.includes("Siemens")) return result([finding(SCCR, "DEVIATES"), finding(AMPS, "COMPLIES")], "Siemens", "S9");
  return result([finding(SCCR, "COMPLIES"), finding(AMPS, "COMPLIES")], "Square D", "QED-2"); // invented by the "LLM"
};

test("query = equipment type + failing ratings first", () => {
  expect(buildQuery(submitted, failing)).toBe("low voltage switchboard 65 kA 4000 A datasheet");
});

test("ranking prefers PDFs on OEM domains, pushes .edu/.gov specs down, drops duplicates and excluded", () => {
  const r = rankHits([
    { url: "https://some.edu/a.pdf", title: "" }, { url: "https://x.com/b", title: "" },
    { url: "https://www.eaton.com/c.pdf", title: "" }, { url: "https://www.eaton.com/c.pdf", title: "" },
    { url: "http://insecure.com/d.pdf", title: "" }, { url: "https://skip.com/e.pdf", title: "" },
  ], ["https://skip.com/e.pdf"]);
  expect(r.map((h) => h.url)).toEqual(["https://www.eaton.com/c.pdf", "https://x.com/b", "https://some.edu/a.pdf"]);
});

test("only verified alternatives are suggested; rejections are explained; Exa cost hits the ledger; cache replays free", async () => {
  const r = await discoverAlternatives({ compliance: submitted, failing, spec_key: "spec.pdf", check, maxCandidates: 4 });
  expect(r.alternatives.map((a) => `${a.manufacturer} ${a.model}`)).toEqual(["Eaton Pow-R-Line Xpert"]);
  const why = Object.fromEntries(r.considered.map((c) => [c.url, c.reason]));
  expect(why["https://reseller.example.com/fake.pdf"]).toMatch(/not found verbatim/);
  expect(why["https://www.siemens.com/weak.pdf"]).toMatch(/does not verifiably meet .*short-circuit/);
  expect(why["https://www.eaton.com/products/page"]).toMatch(/could not retrieve a PDF/);
  expect(readLedger().filter((e) => e.provider === "exa").map((e) => e.usd)).toEqual([0.007, 0.007]); // open + OEM-sites query
  expect(r.cost_usd).toBeCloseTo(2 * 0.007 + 3 * 0.01);

  const again = await discoverAlternatives({ compliance: submitted, failing, spec_key: "spec.pdf", check, maxCandidates: 4 });
  expect(again.cached).toBe(true);
  expect(again.cost_usd).toBe(0);
  expect(readLedger()).toHaveLength(2); // no further Exa calls
});

test("unverified datasheet quote on the failing row → no suggestion", async () => {
  const unverified = async () => result([finding(SCCR, "COMPLIES", false), finding(AMPS, "COMPLIES")], "Eaton", "Pow-R-Line Xpert");
  const r = await discoverAlternatives({ compliance: submitted, failing, spec_key: "s2", check: unverified });
  expect(r.alternatives).toEqual([]);
});

test("queries: open web + makers' own sites; a spec's named makers replace the generic OEM list", () => {
  const generic = buildQueries(submitted, failing);
  expect(generic).toHaveLength(2);
  expect(generic[1].includeDomains).toEqual(expect.arrayContaining(["eaton.com", "se.com", "siemens.com", "abb.com"]));
  expect(generic[1].includeDomains).not.toContain("cat.com"); // generators only
  const named = buildQueries(submitted, failing, ["Cutler-Hammer, Inc.", "Square D Company", "Acme Gear"]);
  expect(named[1].includeDomains).toEqual(["eaton.com", "se.com", "schneider-electric.com", "schneider-electric.us"]);
  expect(oemOfName("Caterpillar Tractor Company")?.name).toBe("Caterpillar");
  expect(oemOfName("Stewart & Stevenson")).toBeUndefined();
});

const fakePdf = (pages: string[], url = "https://x.com/a.pdf") =>
  ({ pdf: { bytes: new Uint8Array(), pages, pageCount: pages.length, isLikelyScanned: pages.map((p) => p.length < 50), source: url }, url });

test("code screen rejects specs, manuals, catalogues, wrong type and a maker outside a closed list — before any LLM", () => {
  const ok = "Pow-R-Line switchboard data sheet: 4000 A main bus, 65 kA short-circuit rating, UL 891 listed, copper bus.";
  const s = (pages: string[], o: object = {}, url?: string) => { const f = fakePdf(pages, url); return screenReason(f.pdf, { family: "switchboard", url: f.url, ...o }); };
  expect(s([ok])).toBeNull();
  expect(s(Array(41).fill(ok))).toMatch(/catalogue/);
  expect(s(["SECTION 26 24 13 SWITCHBOARDS PART 1 - GENERAL The switchboard shall be ..."])).toMatch(/specification section/);
  expect(s(["Switchboard Installation and Maintenance Manual. Read before installing."])).toMatch(/manual/);
  expect(s(["Diesel generator set 500 kW standby rating, 60 Hz, emissions certified EPA Tier 2 data."])).toMatch(/wrong equipment type/);
  expect(s([""])).toMatch(/scanned/);
  expect(s(["Transformers Global product offering Distributor Line Card"], { family: "transformer" })).toMatch(/line card/);
  const closed = [oemOfName("Square D")!];
  expect(s([ok], { makers: closed }, "https://www.eaton.com/x.pdf")).toMatch(/not among the spec's listed makers/);
  expect(s([ok], { makers: closed, orEqual: true }, "https://www.eaton.com/x.pdf")).toBeNull(); // "or approved equal": allowed, flagged later
  expect(s([ok], { makers: closed }, "https://reseller.example.com/x.pdf")).toBeNull();     // unknown host: let the engine read the maker
  expect(s([`Eaton ${ok}`], { same: { manufacturer: "Eaton", model: "Pow-R-Line" } })).toMatch(/same product as the failing submittal/);
  expect(s([ok], { same: { manufacturer: "Siemens", model: "Pow-R-Line" } })).toBeNull(); // model name alone, other maker: not the same product
});

test("without a compliance check nothing is suggested: screened candidates come back as 'unverified'", async () => {
  const r = await discoverAlternatives({ compliance: submitted, failing, spec_key: "nocheck", maxCandidates: 4 });
  expect(r.alternatives).toEqual([]);
  const unverified = r.considered.filter((c) => c.status === "unverified");
  expect(unverified.length).toBeGreaterThan(0);
  expect(unverified.every((c) => /NOT checked — not a suggestion/.test(c.reason))).toBe(true);
});

test("ranking: fit first, then earlier arrival vs the need date (explicit order date)", () => {
  const lt = (p50: number) => ({ item_id: "x", equipment_type: "switchboard", weeks: { p10: p50 - 4, p50, p90: p50 + 8 }, clock_start: "ARO" as const, drivers: [], sources: [], status: "OK" as const });
  const need = { order_date: "2026-12-07", required_on_site: "2027-06-01" };
  const a = arrivalOf(lt(20), need)!;
  expect(a).toMatchObject({ p50: "2027-04-26", days_late_p50: -36, clock_start: "ARO" });
  const fit = (deviates: number) => result(deviates ? [finding(SCCR, "DEVIATES")] : [finding(SCCR, "COMPLIES")], "Eaton", "X");
  const alt = (deviates: number, weeks: number) => ({ manufacturer: "Eaton", model: `${deviates}/${weeks}`, datasheet_url: "u", spec_fit: fit(deviates), arrival: arrivalOf(lt(weeks), need) });
  const sorted = [alt(0, 40), alt(1, 10), alt(0, 20)].sort(better).map((x) => x.model);
  expect(sorted).toEqual(["0/20", "0/40", "1/10"]); // a better fit beats a faster one; equal fit → sooner first
  expect(arrivalOf({ ...lt(20), weeks: null, status: "NOT_SURE" }, need)).toBeUndefined();
});

test("query terms: the item's size first, then failing ratings; no CT/charger amps, no case-duplicates, no makers", () => {
  const gen = (rs: Requirement[], failingIds: string[]) => {
    const fs = rs.map((r) => finding(r, failingIds.includes(r.id) ? "DEVIATES" : "COMPLIES"));
    return { c: { ...result(fs), equipment_type: "diesel generator" }, failing: fs.filter((f) => f.verdict === "DEVIATES") };
  };
  const { c, failing: f } = gen([
    req("R1", "voltage regulation", 2, "%"), req("R2", "battery charger output", 5, "A"), req("R3", "speed", 1800, "rpm"),
    req("R4", "engine speed", 1800, "RPM"), req("R5", "standby rating", 500, "kW"), req("R6", "breaker frame", 800, "A"),
    { ...req("R7", "manufacturer", 0, ""), operator: "in", value: ["Caterpillar", "Cummins"] },
  ], ["R1", "R6"]);
  expect(buildQuery(c, f)).toBe("diesel generator 500 kW 800 A 1800 rpm datasheet");
});

test("engine names no maker/model → identity from the OEM domain + the datasheet's own first line, both verbatim", async () => {
  const anon = async () => result([finding(SCCR, "COMPLIES"), finding(AMPS, "COMPLIES")]); // no manufacturer, no model
  const r = await discoverAlternatives({ compliance: submitted, failing, spec_key: "anon", check: anon, maxCandidates: 4 });
  const eaton = r.alternatives.find((a) => a.datasheet_url === "https://www.eaton.com/good.pdf");
  expect(eaton).toMatchObject({ manufacturer: "Eaton", identity: "datasheet text" });
  expect(eaton!.model).toMatch(/^Eaton Pow-R-Line Xpert switchboard/);
  // the reseller PDF has no OEM domain → no maker → not suggested
  expect(r.alternatives.some((a) => a.datasheet_url.includes("reseller"))).toBe(false);
});

test("failing rows are matched by spec article + attribute, not by the engine's per-review row number", () => {
  const sccr = finding(SCCR, "COMPLIES"), amps = finding(AMPS, "COMPLIES");
  // the candidate's review listed the rows in another order, so its ids differ
  const fit = result([{ ...amps, req: { ...amps.req, id: "R01", article_ref: "2.4.A" } }, { ...sccr, req: { ...sccr.req, id: "R07" } }]);
  expect(matchFinding(failing[0], fit)?.req.id).toBe("R07");
  const other = result([{ ...amps, req: { ...amps.req, id: "R01", article_ref: "2.4.A" } }]);
  expect(matchFinding(failing[0], other)).toBeUndefined(); // no counterpart → "not checked" → not suggested
});
