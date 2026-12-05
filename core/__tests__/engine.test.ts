// Engine proof layer with a saved primary reading (replay): no LLM call, no spend. "The model proposes, code verifies."
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkCompliance, PRIMARY_PROMPT, type CheckOptions, type PrimaryRow, type SpecReading } from "../engine.js";
import type { LoadedPdf } from "../pdf.js";

const pdf = (source: string, pages: string[]): LoadedPdf => ({ bytes: new Uint8Array(), pages, pageCount: pages.length, isLikelyScanned: pages.map(() => false), source });

const spec = pdf("spec.pdf", [
  "2.1 MANUFACTURERS\nA. Manufacturers: Eaton, Siemens, or approved equal.",
  "2.2 SWITCHBOARD\nA. Short-circuit current rating: 65,000 amperes minimum.\nB. Bus temperature rise: 65°C maximum.\nC. Enclosure: NEMA 1.\nD. Bus material: silver-plated copper.\nE. Listing: UL 891.\nF. Generator output: 500 kW standby.\nG. Battery charger: 5 amperes.",
]);
const sub = pdf("sub.pdf", [
  "Acme Power Systems switchboard series X",
  "Short Circuit Rating 42 kA\nHeat rise 115⁰C\nNEMA Type 12 enclosure\nBus: tin-plated aluminum\nOperating temperatures are in accordance with CSA Standard C22.2 #31 and UL Standard 891.\nOutput 480 kVA standby\nSpace heater thermostat adjustable 0-40 °C\n10A UL Listed Battery Charger",
]);
const specReading = { manufacturers: ["Eaton", "Siemens"], or_equal: true, requirements: [], section_number: "26 24 13" } as unknown as SpecReading;

const P = (o: Partial<PrimaryRow>): PrimaryRow => ({
  article_ref: "2.2.A", attribute: "", required_value: "", spec_quote: "", spec_page: 2, verdict: "COMPLIES",
  submitted_value: "", submittal_quote: "", submittal_page: 2, reason: "", ...o,
});
const run = async (rows: PrimaryRow[], o: CheckOptions = {}) =>
  (await checkCompliance({ spec, submittal: sub, options: { specReading, replay: { primary: { requirements: rows } }, ...o } })).findings;
const one = async (row: Partial<PrimaryRow>, o: CheckOptions = {}) => (await run([P(row)], o))[0];

const sccr = { attribute: "short-circuit current rating", required_value: "65,000 amperes", spec_quote: "Short-circuit current rating: 65,000 amperes minimum.", submitted_value: "42 kA", submittal_quote: "Short Circuit Rating 42 kA" };

describe("primary prompt", () => {
  it("is the B1 baseline prompt verbatim (same reading; the difference is the proof layer)", () => {
    const md = readFileSync(join(__dirname, "../../eval/baselines/PROMPT.md"), "utf8").split("<!-- PROMPT START -->")[1].split("<!-- PROMPT END -->")[0].trim();
    expect(PRIMARY_PROMPT).toBe(md);
  });
});

describe("code re-check", () => {
  it("agrees with a correct DEVIATES (42 kA < 65,000 A minimum)", async () => {
    const f = await one({ ...sccr, verdict: "DEVIATES" });
    expect(f.verdict).toBe("DEVIATES");
    expect(f.confidence).toBeGreaterThan(0.8);
  });
  it("vetoes a wrong COMPLIES: code computes DEVIATES → NOT_SURE showing both readings", async () => {
    const f = await one({ ...sccr, verdict: "COMPLIES" });
    expect(f.verdict).toBe("NOT_SURE");
    expect(f.comparison_text).toMatch(/model says COMPLIES.*code says DEVIATES/);
  });
  it("degree sign: 115⁰C is 115, never 1150; rise ≤ 65 °C fails", async () => {
    const f = await one({ article_ref: "2.2.B", attribute: "bus temperature rise", required_value: "65°C", spec_quote: "Bus temperature rise: 65°C maximum.", verdict: "DEVIATES", submitted_value: "115⁰C", submittal_quote: "Heat rise 115⁰C" });
    expect(f.verdict).toBe("DEVIATES");
  });
  it("NEMA 250: Type 12 gives every NEMA 1 protection: v2 vetoes a model DEVIATES; v3 keeps it as an unverified possible deviation", async () => {
    const row = { article_ref: "2.2.C", attribute: "enclosure", required_value: "NEMA 1", spec_quote: "Enclosure: NEMA 1.", verdict: "DEVIATES" as const, submitted_value: "NEMA Type 12", submittal_quote: "NEMA Type 12 enclosure" };
    expect((await one(row, { asymmetricVeto: false })).verdict).toBe("NOT_SURE");
    const f = await one(row);
    expect(f.verdict).toBe("DEVIATES");
    expect(f.verified).toBe(false);
    expect(f.unverified_reason).toMatch(/^Possible deviation, check this/);
  });
  it("v2 confident-parse rule: direction unknown ('=' assumed) → no veto; the model's verdict stands, code's reading is a note", async () => {
    const row = { article_ref: "2.2.G", attribute: "battery charger output", required_value: "5 amperes", spec_quote: "Battery charger: 5 amperes.", submitted_value: "10A", submittal_quote: "10A UL Listed Battery Charger" };
    const f = await one(row);
    expect(f.verdict).toBe("COMPLIES");
    expect(f.comparison_text).toMatch(/not used to overrule \(the spec does not say whether more or less is acceptable\).*code says DEVIATES/);
    expect((await one(row, { legacyRecheck: true })).verdict).toBe("NOT_SURE"); // v1 behaviour
    // with a stated direction ("minimum", above) the veto still fires: see "vetoes a wrong COMPLIES"
  });
  it("kW ≠ kVA: 480 kVA offered for 500 kW required is a provable DEVIATES (kW never exceeds kVA)", async () => {
    const row = { article_ref: "2.2.F", attribute: "generator output", required_value: "500 kW", spec_quote: "Generator output: 500 kW standby.", submitted_value: "480 kVA", submittal_quote: "Output 480 kVA standby" };
    expect((await one({ ...row, verdict: "DEVIATES" })).verdict).toBe("DEVIATES");
    expect((await one({ ...row, verdict: "COMPLIES" })).verdict).toBe("NOT_SURE");
  });
  it("standard named in a sentence about something else (temperatures) is not a listing → NOT_SURE", async () => {
    const f = await one({ article_ref: "2.2.E", attribute: "listing", required_value: "UL 891", spec_quote: "Listing: UL 891.", submitted_value: "UL Standard 891", submittal_quote: "Operating temperatures are in accordance with CSA Standard C22.2 #31 and UL Standard 891." });
    expect(f.verdict).toBe("NOT_SURE");
  });
  it("word property on verified quotes: the model's verdict stands (moderate confidence)", async () => {
    const f = await one({ article_ref: "2.2.D", attribute: "bus material", required_value: "silver-plated copper", spec_quote: "Bus material: silver-plated copper.", verdict: "DEVIATES", submitted_value: "tin-plated aluminum", submittal_quote: "Bus: tin-plated aluminum" });
    expect(f.verdict).toBe("DEVIATES");
    expect(f.confidence).toBeLessThan(0.8);
  });
  it("unlisted maker + or approved equal → NOT_SURE, never COMPLIES", async () => {
    const f = await one({ article_ref: "2.1.A", attribute: "manufacturer", required_value: "Eaton, Siemens", spec_quote: "Manufacturers: Eaton, Siemens, or approved equal.", spec_page: 1, verdict: "COMPLIES", submitted_value: "Acme Power Systems", submittal_quote: "Acme Power Systems switchboard series X", submittal_page: 1 });
    expect(f.req.id).toBe("M");
    expect(f.verdict).toBe("NOT_SURE");
  });
});

describe("quote gate", () => {
  it("an invented submittal quote turns a DEVIATES into NOT_SURE (evidence not found on the cited page)", async () => {
    const row = { ...sccr, verdict: "DEVIATES" as const, submittal_quote: "Short Circuit Rating 42 kA symmetrical at 480 V" };
    const f = await one(row, { asymmetricVeto: false });
    expect(f.verdict).toBe("NOT_SURE");
    expect(f.reason_if_not_sure).toMatch(/evidence not found on the cited page/);
    // v3: never hidden; shown as a possible deviation with the failed check, and a COMPLIES is still downgraded
    const g = await one(row);
    expect([g.verdict, g.verified, g.confidence <= 0.3]).toEqual(["DEVIATES", false, true]);
    expect(g.unverified_reason).toMatch(/evidence not found on the cited page/);
    expect((await one({ ...row, verdict: "COMPLIES" })).verdict).toBe("NOT_SURE");
  });
  it("a value not written in its own quote is voided", async () => {
    const f = await one({ ...sccr, verdict: "COMPLIES", submitted_value: "50 kA" });
    expect(f.verdict).toBe("NOT_SURE");
    // v3 number rule: derived text next to the claimed figure is fine ("42 kA (65% of required)"), a missing figure is not
    expect((await one({ ...sccr, verdict: "DEVIATES", submitted_value: "42 kA (65% of required)" })).verified).toBe(true);
  });
  it("an invented spec quote → NOT_SURE (the requirement itself is unverified)", async () => {
    const f = await one({ ...sccr, verdict: "DEVIATES", spec_quote: "Short-circuit current rating shall be 100,000 amperes." }, { asymmetricVeto: false });
    expect(f.verdict).toBe("NOT_SURE");
  });
  it("noQuoteGate ablation lets it through", async () => {
    const f = await one({ ...sccr, verdict: "DEVIATES", submitted_value: "50 kA" }, { noQuoteGate: true, noCodeRecheck: true });
    expect(f.verdict).toBe("DEVIATES");
  });
});

describe("silence check", () => {
  const row = { article_ref: "2.2.G", attribute: "space heater thermostat range", required_value: "0-40 °C", spec_quote: "Short-circuit current rating: 65,000 amperes minimum.", verdict: "MISSING" as const };
  it("a MISSING whose property is written in the submittal → NOT_SURE with the found line", async () => {
    const f = await one(row);
    expect(f.verdict).toBe("NOT_SURE");
    expect(f.submitted?.source.quote).toMatch(/thermostat/);
  });
  it("a true MISSING stays MISSING; noSilenceCheck accepts it unchecked", async () => {
    expect((await one({ ...row, attribute: "sound level", required_value: "60 dBA" })).verdict).toBe("MISSING");
    expect((await one(row, { noSilenceCheck: true })).verdict).toBe("MISSING");
  });
});

describe("ids, coverage, not checkable", () => {
  it("requirementIds selects rows; coverage = answered / judged", async () => {
    const res = await checkCompliance({ spec, submittal: sub, options: { specReading, requirementIds: ["R02"], replay: { primary: { requirements: [P({ ...sccr, verdict: "DEVIATES" }), P({ ...sccr, verdict: "COMPLIES" })] } } } });
    expect(res.findings.map((f) => f.req.id)).toEqual(["R02"]);
    expect(res.summary.coverage).toBe(0);
  });
  it("replay without a primary reading fails loudly (old format)", async () => {
    await expect(checkCompliance({ spec, submittal: sub, options: { replay: {} } })).rejects.toThrow(/primary/);
  });
});
