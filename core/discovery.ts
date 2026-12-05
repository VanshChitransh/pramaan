// Discovery: when a submittal fails (or arrives too late), find REAL alternative products.
// Exa search (2 code-built queries) → rank → download → CODE screen (no LLM: page count, spec/manual/catalogue
// signals, right equipment type, spec's maker list) → run each survivor through the SAME compliance check against
// the SAME spec requirements → keep only candidates whose datasheet was retrieved AND verified. No datasheet → no
// suggestion. Without a `check` (no LLM budget) survivors are returned as "unverified" in `considered`, never as
// alternatives.
import { apiKey } from "./keys.js";
import { hash, readCache, writeCache } from "./cache.js";
import { classify } from "./leadtime.js";
import { loadPdf, type LoadedPdf } from "./pdf.js";
import { z } from "zod";
import { Alternative, ComplianceResult, type Finding, type LeadTime } from "./schema.js";
import { assertBudget, record } from "./spend.js";

export const Candidate = z.object({
  url: z.string(), title: z.string(),
  // kept = verified alternative; rejected = see reason; unverified = passed the code screen but the compliance
  // check was not run (no LLM budget) — NOT a suggestion.
  status: z.enum(["kept", "rejected", "unverified"]),
  reason: z.string(),
  maker: z.string().optional(),            // OEM recognised from the URL's domain (OEMS table), if any
  pages: z.int().optional(),               // page count of the downloaded PDF
});
export type Candidate = z.infer<typeof Candidate>;

/** Arrival of an alternative if ordered on `order_date`, vs the date the schedule needs it (explicit anchors). */
export const Arrival = z.object({
  order_date: z.iso.date(),                // clock start assumed: the run date (a replacement is ordered now)
  clock_start: z.enum(["ARO", "after_approval", "unstated"]),
  p50: z.iso.date(), p90: z.iso.date(),
  required_on_site: z.iso.date().optional(),
  days_late_p50: z.number().optional(),    // > 0 = late at P50 (calendar days), ≤ 0 = early
  days_late_p90: z.number().optional(),
});
export type Arrival = z.infer<typeof Arrival>;

export const DiscoveryResult = z.object({
  query: z.string(),                       // all queries, " | "-joined (kept for older callers)
  queries: z.array(z.string()).optional(),
  preferred_makers: z.array(z.string()).optional(), // the spec's named makers we searched first
  alternatives: z.array(Alternative.extend({ spec_fit: ComplianceResult.loose(), arrival: Arrival.optional(),
    // "engine" = maker/model as the compliance engine read them; "datasheet text" = maker from the OEM domain confirmed in
    // the PDF text, model = the datasheet's first line, verbatim (the engine names no model) — both checked in rejectReason.
    identity: z.enum(["engine", "datasheet text"]).optional() })), // best first, at most `max`
  considered: z.array(Candidate),  // every URL we looked at and why it was kept/rejected/unverified (audit trail)
  cost_usd: z.number(),            // Exa + Gemini spent by THIS call (0 when served from cache)
  latency_ms: z.number(),
  cached: z.boolean(),
});
export type DiscoveryResult = z.infer<typeof DiscoveryResult>;

export interface DiscoverInput {
  compliance: ComplianceResult;    // the failing submittal's result (gives equipment type + requirements)
  failing: Finding[];              // the DEVIATES (or slow) findings the alternative must fix; may be empty (lead-time trigger)
  spec_key: string;                // identifies the spec (its URL/path) — part of the cache key
  /** Runs the compliance engine on a candidate datasheet against the already-extracted spec requirements.
   *  Omitted → nothing is verified: survivors of the code screen come back as "unverified" candidates only. */
  check?: (datasheet: LoadedPdf, url: string) => Promise<ComplianceResult>;
  leadTime?: (fit: ComplianceResult) => Promise<LeadTime>;
  makers?: string[];               // the spec's listed manufacturers (SpecReading.manufacturers), searched first
  orEqual?: boolean;               // spec allows "or approved equal" → unlisted makers allowed (flagged), else screened out
  needBy?: { required_on_site?: string; order_date: string }; // rank ties by arrival vs need date
  max?: number;                    // alternatives returned, default 3
  maxCandidates?: number;          // datasheets checked by the engine, default 3 (each is a full compliance check: ~$0.05–0.25)
  maxDownloads?: number;           // PDFs downloaded + code-screened to find them, default 8 (free, bounded for time)
  exclude?: string[];              // URLs to skip (e.g. the submitted datasheet itself)
  noCache?: boolean;
}

// ---------- OEMs ----------

/**
 * Major manufacturers per equipment family, and the domains their own datasheets live on.
 * Used to (1) restrict one Exa query to makers' own sites, (2) rank a maker's PDF above a reseller copy,
 * (3) map a spec's named makers ("Cutler-Hammer", "Square D") to the domains to search.
 * Families are the first word of leadtime.ts classify() types (switchboard_lv → switchboard).
 */
export interface Oem { name: string; aliases: RegExp; domains: string[]; families: string[] }
export const OEMS: Oem[] = [
  { name: "Eaton", aliases: /eaton|cutler[- ]?hammer|cooper (power|industries)|\bcooper\b|westinghouse/i, domains: ["eaton.com"], families: ["switchboard", "switchgear", "panelboard", "busway", "transformer", "ats", "ups"] },
  { name: "Schneider Electric (Square D)", aliases: /schneider|square ?d\b/i, domains: ["se.com", "schneider-electric.com", "schneider-electric.us"], families: ["switchboard", "switchgear", "panelboard", "busway", "transformer", "ups"] },
  { name: "Siemens", aliases: /siemens/i, domains: ["siemens.com", "siemens-energy.com"], families: ["switchboard", "switchgear", "panelboard", "busway", "transformer"] },
  { name: "ABB", aliases: /\babb\b|hitachi energy/i, domains: ["abb.com", "hitachienergy.com"], families: ["switchboard", "switchgear", "transformer", "ats", "ups"] },
  { name: "GE Vernova (GE, Prolec GE)", aliases: /general electric|\bge\b|ge vernova|prolec/i, domains: ["gevernova.com", "gegridsolutions.com", "ge.com", "prolec.energy"], families: ["switchboard", "switchgear", "transformer"] },
  { name: "Mitsubishi Electric", aliases: /mitsubishi/i, domains: ["mitsubishielectric.com"], families: ["switchgear", "ups", "transformer"] },
  { name: "Vertiv", aliases: /vertiv|liebert/i, domains: ["vertiv.com"], families: ["switchboard", "switchgear", "busway", "ups"] },
  { name: "ASCO", aliases: /\basco\b/i, domains: ["ascopower.com"], families: ["ats"] },
  { name: "Hammond Power Solutions", aliases: /hammond/i, domains: ["hammondpowersolutions.com"], families: ["transformer"] },
  { name: "ERMCO", aliases: /ermco/i, domains: ["ermco-eci.com"], families: ["transformer"] },
  { name: "Virginia Transformer", aliases: /virginia transformer/i, domains: ["vatransformer.com"], families: ["transformer"] },
  { name: "Caterpillar", aliases: /caterpillar|\bcat\b/i, domains: ["cat.com", "caterpillar.com"], families: ["generator"] },
  { name: "Cummins", aliases: /cummins|onan/i, domains: ["cummins.com"], families: ["generator", "ats"] },
  { name: "Kohler / Rehlko", aliases: /kohler|rehlko/i, domains: ["kohler.com", "kohlerenergy.com", "rehlko.com"], families: ["generator", "ats"] },
  { name: "Generac", aliases: /generac/i, domains: ["generac.com"], families: ["generator", "ats"] },
  { name: "MTU (Rolls-Royce)", aliases: /\bmtu\b|rolls[- ]royce|detroit diesel/i, domains: ["mtu-solutions.com", "rolls-royce.com"], families: ["generator"] },
];

const onDomain = (host: string, d: string) => host === d || host.endsWith(`.${d}`);
export const oemOfUrl = (url: string): Oem | undefined => {
  const host = new URL(url).hostname.toLowerCase();
  return OEMS.find((o) => o.domains.some((d) => onDomain(host, d)));
};
export const oemOfName = (name: string): Oem | undefined => OEMS.find((o) => o.aliases.test(name));
/** Equipment family from free text ("low voltage switchboard" → switchboard), via leadtime.ts classify(). */
export const familyOf = (equipmentType: string): string | undefined => {
  const t = classify(equipmentType);
  if (t) return t.split("_")[0];
  if (/transfer switch/i.test(equipmentType)) return "ats";
  if (/\bups\b|uninterruptible/i.test(equipmentType)) return "ups";
  if (/transformer/i.test(equipmentType)) return "transformer";
};

/** The spec's named makers, from the reading (preferred) or a "manufacturer … in [list]" requirement row. */
export function specMakers(c: ComplianceResult, makers?: string[]): string[] {
  if (makers?.length) return makers;
  const row = c.findings.find((f) => /manufactur|maker/i.test(f.req.attribute) && Array.isArray(f.req.value));
  return (row?.req.value as string[] | undefined) ?? (c.basis_of_design ? [c.basis_of_design] : []);
}

// ---------- queries ----------

/**
 * Search query from equipment type + the key ratings the alternative must meet. Code, not LLM.
 * Numeric ratings first (failing rows first), then at most 2 short text tokens (e.g. "UL 891"): a list of 10 ANSI
 * numbers makes a worse query than "4000 A 65 kA".
 */
export function buildQuery(c: ComplianceResult, failing: Finding[]): string {
  return [c.equipment_type, ...keyTerms(c, failing), "datasheet"].join(" ");
}

function keyTerms(c: ComplianceResult, failing: Finding[]): string[] {
  const failingIds = new Set(failing.map((f) => f.req.id));
  // Order: the item's SIZE (kW/kVA/MW/MVA) first — it decides which product line — then failing rows, then the rest.
  const prio = (f: Finding) => (SIZE_UNIT.test(f.req.unit ?? "") ? 0 : failingIds.has(f.req.id) ? 1 : 2);
  const ordered = c.findings.map((f, i) => ({ f, i })).sort((a, b) => prio(a.f) - prio(b.f) || a.i - b.i).map((x) => x.f);
  for (const f of failing) if (!c.findings.includes(f)) ordered.splice(0, 0, f);
  const nums: string[] = [], words: string[] = [];
  for (const { req: { value, unit, attribute } } of ordered) {
    if (/manufactur|maker/i.test(attribute)) continue;  // maker names go in the domain filter, not the query
    // Only equipment ratings make good search terms ("100 %" spaces, "250 W" heaters, "5 A" CT secondaries don't).
    if (typeof value === "number" && RATING_UNIT.test(unit ?? "") && !(/^[AV]$/i.test(unit!) && value < 100)) nums.push(asRating(value, unit!));
    else if (typeof value === "object" && !Array.isArray(value) && RATING_UNIT.test(unit ?? "")) nums.push(`${value.min}-${value.max} ${unit}`);
    else if (typeof value === "string" && value.length <= 24) words.push(value);
  }
  const uniq = (xs: string[]) => xs.filter((x, i) => xs.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
  return uniq(nums).slice(0, 4).concat(uniq(words).slice(0, 2));
}

const SIZE_UNIT = /^(kVA|MVA|kW|MW|ekW)$/i;
const RATING_UNIT = /^(k?A|kAIC|k?V|kVA|MVA|kW|ekW|MW|Hz|hp|rpm)$/i;
/** Datasheets write fault ratings in kA: 65000 A → "65 kA". */
const asRating = (v: number, unit: string) => (/^A$/i.test(unit) && v >= 10_000 && v % 1000 === 0 ? `${v / 1000} kA` : `${v} ${unit}`);

export interface ExaQuery { query: string; includeDomains?: string[]; why: string }

/**
 * Two searches per discovery (measured in eval/discovery.ts):
 *  1. open web: type + ratings + "datasheet" (finds makers we don't list, and reseller copies of OEM sheets)
 *  2. makers' own sites only (Exa includeDomains): the spec's named makers if it names any we know, else every
 *     OEM we list for this equipment family. Phrased "product data sheet pdf" to pull datasheets, not web pages.
 */
export function buildQueries(c: ComplianceResult, failing: Finding[], makers: string[] = []): ExaQuery[] {
  const terms = keyTerms(c, failing);
  const qs: ExaQuery[] = [{ query: [c.equipment_type, ...terms, "datasheet"].join(" "), why: "open web" }];
  const named = [...new Set(makers.map(oemOfName).filter((o): o is Oem => !!o))];
  const fam = familyOf(c.equipment_type);
  const oems = named.length ? named : OEMS.filter((o) => fam && o.families.includes(fam));
  if (oems.length) {
    qs.push({
      query: [c.equipment_type, ...terms.slice(0, 3), "product data sheet pdf"].join(" "),
      includeDomains: oems.flatMap((o) => o.domains),
      why: named.length ? `spec's named makers: ${named.map((o) => o.name).join(", ")}` : `OEM sites for ${fam}`,
    });
  }
  return qs;
}

// ---------- Exa ----------

export interface ExaHit { url: string; title: string }

/** Rank before download: PDF, maker's own domain, the spec's named maker, datasheet-ish words up; specs/guides down. */
export function rankHits(hits: ExaHit[], exclude: string[] = [], preferred: Oem[] = []): ExaHit[] {
  const score = (h: ExaHit) => {
    const u = new URL(h.url), oem = oemOfUrl(h.url), t = `${h.title} ${u.pathname}`;
    return (/\.pdf($|\?)/i.test(u.pathname + u.search) ? 2 : 0) + (oem ? 1 : 0) + (oem && preferred.includes(oem) ? 2 : 0)
      + (/data ?sheet|spec(ification)? ?sheet|technical data|product data/i.test(t) ? 1 : 0)
      - (/\.(edu|gov|mil)$/i.test(u.hostname) ? 3 : 0)   // .edu/.gov PDFs are usually SPECS, not product datasheets
      - (/section \d{2} ?\d{2}|\b26[ _-]?\d{2}[ _-]?\d{2}\b|guide ?spec|specification guide|manual|catalog|brochure/i.test(t) ? 1 : 0);
  };
  const seen = new Set(exclude);
  return hits
    .filter((h) => /^https:\/\//i.test(h.url) && !seen.has(h.url) && (seen.add(h.url), true))
    .map((h, i) => ({ h, s: score(h), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)   // stable: keep Exa's relevance order within a score tier
    .map((x) => x.h);
}

const exaKey = () => apiKey("EXA_API_KEY");

/** One Exa /search call. Cost comes from the response's costDollars and goes to the ledger. */
export async function exaSearch(query: string, numResults = 10, includeDomains?: string[]): Promise<{ hits: ExaHit[]; usd: number }> {
  assertBudget("exa", 0.02);
  const res = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": exaKey() },
    body: JSON.stringify({ query, type: "auto", numResults, ...(includeDomains?.length ? { includeDomains } : {}) }),
    signal: AbortSignal.timeout(30_000),
  });
  const body: any = await res.json().catch(() => ({}));
  // ponytail: if Exa ever omits costDollars we record 0 and say so; the Exa dashboard is the backstop.
  const usd = Number(body?.costDollars?.total ?? 0);
  record({ provider: "exa", model: "search", op: "discovery_search", usd, tokens_in: 0, tokens_out: 0 });
  if (!res.ok) throw new Error(`Exa search failed: HTTP ${res.status} ${String(body?.error ?? "").slice(0, 200)}`);
  return { hits: (body.results ?? []).map((r: any) => ({ url: String(r.url), title: String(r.title ?? "") })), usd };
}

/** Exa hits cached by query + domains alone, so re-running with a changed engine doesn't pay for search again. */
export async function searchCached(q: ExaQuery, noCache = false): Promise<{ hits: ExaHit[]; usd: number }> {
  const key = hash(q.includeDomains ? { exa: q.query, d: q.includeDomains } : { exa: q.query }); // old single-query keys still hit
  const hit = noCache ? undefined : readCache<{ hits: ExaHit[] }>("exa", key);
  if (hit) return { hits: hit.hits, usd: 0 };
  const r = await exaSearch(q.query, 10, q.includeDomains);
  writeCache("exa", key, { hits: r.hits });
  return r;
}

// ---------- code screen (before any LLM spend) ----------

export const MAX_DATASHEET_PAGES = 40;
const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
const FAMILY_WORDS: Record<string, RegExp> = {
  switchboard: /switchboard/i, switchgear: /switchgear/i, panelboard: /panelboard/i, busway: /busway|bus ?duct/i,
  generator: /generator|gen[- ]?set|generating set/i, transformer: /transformer/i, ats: /transfer switch/i, ups: /\bups\b|uninterruptible/i,
};

/**
 * Why a downloaded PDF is not worth a compliance check, or null. Pure code, no LLM.
 * Rejects: scanned (no text), catalogues/guides (> 40 pages), specification sections, manuals,
 * a different equipment type, and a maker outside the spec's closed list.
 */
export function screenReason(pdf: LoadedPdf, o: { family?: string; url: string; makers?: Oem[]; orEqual?: boolean; same?: { manufacturer?: string; model?: string } }): string | null {
  if (pdf.pageCount > MAX_DATASHEET_PAGES) return `${pdf.pageCount} pages: a catalogue or guide, not a product datasheet (limit ${MAX_DATASHEET_PAGES})`;
  if (pdf.isLikelyScanned.every(Boolean)) return "no text layer (scanned) — values can't be verified";
  const head = pdf.pages.slice(0, 3).join("\n");
  const all = pdf.pages.join("\n");
  const shalls = (all.match(/\bshall\b/gi) ?? []).length;
  if (/\bSECTION\s+\d{2}\s?\d{2}\s?\d{2}\b/i.test(head) && (/PART\s+1\b/i.test(all) || shalls >= 10))
    return `a specification section (SECTION/PART 1, ${shalls}× "shall"), not a product datasheet`;
  if (shalls >= 25 && shalls / pdf.pageCount >= 3) return `reads like a specification (${shalls}× "shall"), not a product datasheet`;
  if (/(installation|operation|operating|maintenance|instruction|owner'?s|service|user)\s+(and\s+\w+\s+)?(manual|guide|instructions)/i.test(pdf.pages[0] ?? ""))
    return "an installation / O&M manual, not a product datasheet";
  if (/\bline ?card\b/i.test(pdf.pages[0] ?? "")) return "a distributor line card (list of offerings), not a product datasheet";
  const words = o.family && FAMILY_WORDS[o.family];
  if (words && !words.test(head)) return `does not mention ${o.family} on its first pages (wrong equipment type?)`;
  const m = o.same?.model && norm(o.same.model);
  if (m && m.length >= 3 && norm(head).includes(m) && (!o.same!.manufacturer || norm(head).includes(norm(o.same!.manufacturer).slice(0, 5))))
    return `same product as the failing submittal (${o.same!.manufacturer ?? ""} ${o.same!.model})`.replace("( ", "(");
  const maker = oemOfUrl(o.url);
  if (o.makers?.length && maker && !o.makers.includes(maker) && !o.orEqual)
    return `${maker.name} is not among the spec's listed makers and the spec allows no equal`;
  return null;
}

/** How many of the key numeric ratings appear in the text (cheap relevance signal, used only to order survivors). */
export function ratingHits(pdf: LoadedPdf, c: ComplianceResult, failing: Finding[]): number {
  const text = pdf.pages.join(" ").replace(/,(?=\d{3}\b)/g, "");
  const nums = [...failing, ...c.findings].map((f) => f.req.value).filter((v): v is number => typeof v === "number");
  return [...new Set(nums)].slice(0, 6).filter((v) => {
    const forms = [String(v), ...(v >= 1000 && v % 1000 === 0 ? [`${v / 1000} ?k`] : [])];
    return forms.some((f) => new RegExp(`(^|[^\\d.])${f}`, "i").test(text));
  }).length;
}

// ---------- verification ----------

const STOP = new Set("the and for with shall all any per of to in on at by be or as rating rated type".split(" "));
const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !STOP.has(w)));
const overlap = (a: string, b: string) => {
  const A = words(a), B = words(b);
  const n = [...A].filter((w) => B.has(w)).length;
  return n / Math.max(1, Math.min(A.size, B.size));
};
const refKey = (r: string) => r.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The candidate's finding for the same SPEC requirement as `f`. The engine numbers rows per review (R01, R02 … in the
 * order the model listed them), so ids from two reviews don't line up: match on the spec article + attribute words
 * (or the same spec quote), the maker row on "manufacturer". Best word overlap wins; below 0.5 → no match.
 */
export function matchFinding(f: Finding, fit: ComplianceResult): Finding | undefined {
  const maker = (x: Finding) => /manufactur|maker/i.test(x.req.attribute) && !/meter|device|component/i.test(x.req.attribute);
  if (maker(f)) return fit.findings.find(maker);
  let best: { g: Finding; s: number } | undefined;
  for (const g of fit.findings) {
    const sameRef = refKey(g.req.article_ref) === refKey(f.req.article_ref);
    const sameQuote = norm(g.req.quote) === norm(f.req.quote);
    if (!sameRef && !sameQuote) continue;
    const s = overlap(g.req.attribute, f.req.attribute) + (sameRef && sameQuote ? 0.25 : 0);
    if (s >= 0.5 && (!best || s > best.s)) best = { g, s };
  }
  return best?.g;
}

/**
 * Why a checked candidate can't be suggested, or null if it can.
 * A suggestion needs: a named maker + model that literally appear in the datasheet text, and every failing
 * requirement now COMPLIES with a quote the quote gate verified on the cited datasheet page.
 */
export function rejectReason(fit: ComplianceResult, pdf: LoadedPdf, failing: Finding[]): string | null {
  if (pdf.isLikelyScanned.every(Boolean)) return "datasheet has no text layer (scanned) — values can't be verified";
  if (!fit.manufacturer || !fit.model) return "manufacturer/model not identified in the datasheet";
  const text = norm(pdf.pages.join(" "));
  if (!text.includes(norm(fit.manufacturer)) || !text.includes(norm(fit.model)))
    return `"${fit.manufacturer} ${fit.model}" not found verbatim in the datasheet`;
  for (const f of failing) {
    const g = matchFinding(f, fit);
    if (!g || g.verdict !== "COMPLIES" || !g.submitted?.source.verified)
      return `does not verifiably meet ${f.req.article_ref} ${f.req.attribute} (${g?.verdict ?? "not checked"})`;
  }
  if (fit.summary.complies === 0) return "no requirement verifiably met";
  return null;
}

type Alt = DiscoveryResult["alternatives"][number];

/**
 * Who makes the candidate, without the LLM naming anything. The engine reports a maker only when the spec has a maker
 * row, and never a model, so: maker = the OEM whose domain served the PDF, IF its name appears in the PDF text (the
 * matched text is used verbatim); model = the datasheet's first text line, verbatim. rejectReason re-checks both.
 */
export function identify(fit: ComplianceResult, pdf: LoadedPdf, url: string): { manufacturer?: string; model?: string; identity: "engine" | "datasheet text" } {
  if (fit.manufacturer && fit.model) return { manufacturer: fit.manufacturer, model: fit.model, identity: "engine" };
  const text = pdf.pages.join("\n");
  const oem = oemOfUrl(url);
  const maker = fit.manufacturer ?? (oem ? text.match(new RegExp(oem.aliases.source, "i"))?.[0] : undefined);
  const title = (pdf.pages[0] ?? "").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).find((l) => /[a-z]{3}/i.test(l) && l.length >= 6)?.slice(0, 80);
  return { manufacturer: maker, model: fit.model ?? title, identity: "datasheet text" };
}
const addDays = (iso: string, d: number) => new Date(Date.parse(iso) + Math.round(d) * 86_400_000).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Arrival if ordered on needBy.order_date, from the alternative's own lead time; undefined when lead time is NOT_SURE. */
export function arrivalOf(lt: LeadTime | undefined, needBy: DiscoverInput["needBy"]): Arrival | undefined {
  if (!lt?.weeks || !needBy) return undefined;
  const p50 = addDays(needBy.order_date, lt.weeks.p50 * 7), p90 = addDays(needBy.order_date, lt.weeks.p90 * 7);
  const ros = needBy.required_on_site;
  return { order_date: needBy.order_date, clock_start: lt.clock_start, p50, p90,
    ...(ros ? { required_on_site: ros, days_late_p50: daysBetween(ros, p50), days_late_p90: daysBetween(ros, p90) } : {}) };
}

/** Best first: FIT first (fewer deviations, more verified compliance, coverage), then earlier expected arrival. */
export const better = (a: Alt, b: Alt) =>
  a.spec_fit.summary.deviates - b.spec_fit.summary.deviates ||
  b.spec_fit.summary.complies - a.spec_fit.summary.complies ||
  b.spec_fit.summary.coverage - a.spec_fit.summary.coverage ||
  (a.arrival && b.arrival ? Date.parse(a.arrival.p50) - Date.parse(b.arrival.p50) : a.arrival ? -1 : b.arrival ? 1 : 0);

// ---------- main ----------

export async function discoverAlternatives(o: DiscoverInput): Promise<DiscoveryResult> {
  const t0 = performance.now();
  const makerNames = specMakers(o.compliance, o.makers);
  const preferred = [...new Set(makerNames.map(oemOfName).filter((x): x is Oem => !!x))];
  const queries = buildQueries(o.compliance, o.failing, makerNames);
  const query = queries.map((q) => q.query).join(" | ");
  const max = o.max ?? 3;
  // Key without needBy (order_date = today would miss every new day; a call without a schedule has no ROS). Arrival is re-dated on a hit.
  const key = hash({ v: 2, queries, spec: o.spec_key, failing: o.failing.map((f) => f.req.id).sort(), max, checked: !!o.check });
  if (!o.noCache) {
    const hit = readCache<DiscoveryResult>("discovery", key);
    if (hit) {
      for (const a of hit.alternatives) if (a.lead_time) a.arrival = arrivalOf(a.lead_time, o.needBy);
      return { ...hit, cost_usd: 0, cached: true, latency_ms: Math.round(performance.now() - t0) };
    }
  }

  let cost = 0;
  const found: ExaHit[] = [];
  for (const r of await Promise.all(queries.map((q) => searchCached(q, o.noCache)))) { cost += r.usd; found.push(...r.hits); }

  // Download + screen the top N (free), then spend the LLM only on the best survivors.
  const considered: Candidate[] = [];
  const family = familyOf(o.compliance.equipment_type);
  const picks = rankHits(found, o.exclude, preferred).slice(0, o.maxDownloads ?? 8);
  const screened = await Promise.all(picks.map(async (h, rank) => {
    const maker = oemOfUrl(h.url)?.name;
    const note = (status: Candidate["status"], reason: string, pages?: number) =>
      considered.push({ url: h.url, title: h.title, status, reason, ...(maker ? { maker } : {}), ...(pages ? { pages } : {}) });
    let pdf: LoadedPdf;
    try { pdf = await loadPdf(h.url, { timeoutMs: 30_000, maxBytes: 20 * 1024 * 1024, maxPages: MAX_DATASHEET_PAGES }); }
    catch (e) {
      const m = (e as Error).message, big = m.match(/PDF has (\d+) pages/);
      if (big) note("rejected", `screened out before any LLM: ${big[1]} pages: a catalogue or guide, not a product datasheet (limit ${MAX_DATASHEET_PAGES})`, Number(big[1]));
      else note("rejected", `could not retrieve a PDF: ${m.slice(0, 120)}`);
      return null;
    }
    const why = screenReason(pdf, { family, url: h.url, makers: preferred, orEqual: o.orEqual, same: o.compliance });
    if (why) { note("rejected", `screened out before any LLM: ${why}`, pdf.pageCount); return null; }
    const listed = !preferred.length || (maker !== undefined && preferred.some((p) => p.name === maker));
    return { h, pdf, rank, maker, listed, hits: ratingHits(pdf, o.compliance, o.failing), note };
  }));
  const survivors = screened.filter((s) => s !== null)
    .sort((a, b) => Number(b.listed) - Number(a.listed) || b.hits - a.hits || a.rank - b.rank);
  // One per maker first (three Cat sheets that all fail the same row teach nothing), then fill by order.
  const firstOfMaker = survivors.filter((s, i) => !s.maker || survivors.findIndex((x) => x.maker === s.maker) === i);
  const toCheck = [...new Set([...firstOfMaker, ...survivors])].slice(0, o.maxCandidates ?? 3);
  for (const s of survivors.filter((x) => !toCheck.includes(x))) s.note("rejected", `passed the screen but ranked below the top ${toCheck.length} checked`, s.pdf.pageCount);
  const flag = (s: (typeof survivors)[number]) =>
    preferred.length && !s.listed ? ` Maker not among the spec's listed makers (${makerNames.join(", ")}): an "approved equal" needs the engineer's acceptance.` : "";

  const checked = await Promise.all(toCheck.map(async (s): Promise<Alt | null> => {
    const pages = s.pdf.pageCount;
    if (!o.check) {
      s.note("unverified", `passed the code screen (${s.hits} key rating(s) found in text); compliance NOT checked — not a suggestion.${flag(s)}`, pages);
      return null;
    }
    let fit: ComplianceResult;
    try { fit = await o.check(s.pdf, s.h.url); cost += fit.cost_usd; }
    catch (e) { cost += Number((e as any)?.usd ?? 0); s.note("rejected", `compliance check failed: ${(e as Error).message.slice(0, 120)}`, pages); return null; }
    const id = identify(fit, s.pdf, s.h.url);
    const why = rejectReason({ ...fit, ...id }, s.pdf, o.failing);
    if (why) { s.note("rejected", why, pages); return null; }
    s.note("kept", `${fit.summary.complies} complies, ${fit.summary.deviates} deviates, ${fit.summary.not_sure} not sure.${flag(s)}`, pages);
    return { manufacturer: id.manufacturer!, model: id.model!, identity: id.identity, datasheet_url: s.h.url, spec_fit: fit };
  }));

  const alternatives = checked.filter((a): a is Alt => a !== null);
  if (o.leadTime) {
    await Promise.all(alternatives.map(async (a) => {
      try { a.lead_time = await o.leadTime!(a.spec_fit); a.arrival = arrivalOf(a.lead_time, o.needBy); } catch {} // lead time is optional on an Alternative
    }));
  }
  alternatives.sort(better).splice(max);

  const result: DiscoveryResult = {
    query, queries: queries.map((q) => q.query + (q.includeDomains ? ` [${q.why}]` : "")),
    ...(makerNames.length ? { preferred_makers: makerNames } : {}),
    alternatives, considered, cost_usd: cost, latency_ms: Math.round(performance.now() - t0), cached: false,
  };
  // Cache a real answer, including "no verified alternative" after engine checks; don't pin a transient failure.
  const transient = considered.some((c) => c.reason.startsWith("compliance check failed"));
  if (alternatives.length || (o.check && toCheck.length && !transient)) writeCache("discovery", key, result);
  return result;
}
