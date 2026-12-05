// Lead-time estimate for one item: P10/P50/P90 weeks from published, cited sources (data/leadtimes.csv).
// Method = data/leadtimes_SOURCES.md §3, ported (not copied): weighted mixture of uniform intervals, one vote per
// publisher, recency half-life 6 months, <2 publishers → NOT_SURE. Every figure carries the rows it came from.
// The weights are explicit judgment calls (documented in SOURCES.md), not fitted parameters.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { extractJSON } from "./llm.js";
import type { LeadTime, Source } from "./schema.js";

export interface LtRow {
  row_id: string; equipment_type: string; size_band: string; band_unit: string; band_min: string; band_max: string;
  weeks_low: string; weeks_high: string; bound: "range" | "point" | "lower_bound" | "upper_bound"; as_of: string;
  clock_start: "ARO" | "after_approval" | "unstated"; source_name: string; source_group: string; source_type: string;
  url: string; quote: string; split: string; quote_check: string;
}
export interface LeadTimeQuery {
  item_id: string;
  equipment_type?: string;                    // canonical type (see TYPES) or free text
  description?: string;                       // free text, e.g. "3,000 kW diesel standby generator"
  size?: { value: number; unit: string };     // kW/MW, kVA/MVA, kV, A
}

const DEFAULT_CSV = fileURLToPath(new URL("../data/leadtimes.csv", import.meta.url));
let cache: LtRow[] | undefined;
export function loadRows(path = DEFAULT_CSV): LtRow[] {
  if (path === DEFAULT_CSV && cache) return cache;
  const rows = parseCsv(readFileSync(path, "utf8"));
  const [head, ...body] = rows;
  const out = body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])) as unknown as LtRow);
  if (path === DEFAULT_CSV) cache = out;
  return out;
}

/** RFC 4180 CSV: quoted fields, "" escapes, commas/newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

// §3.4 source-type weights (judgment, stated in SOURCES.md). v2 (2026-12-05) adds the four types of the new rows;
// existing weights unchanged. bid_tab = a real vendor quote in a public utility bid tabulation.
const TYPE_W: Record<string, number> = {
  oem_schedule: 1, oem_letter: 1, industry_survey: 0.9, manufacturer_rep: 0.9, bid_tab: 0.9, contractor_report: 0.8,
  oem_statement: 0.7, consultant_tracker: 0.6, aggregator: 0.5, distributor: 0.5, news: 0.4,
};

// Free text → canonical type. Deterministic keywords first (free, testable); order matters (specific before general).
const KEYWORDS: [RegExp, string][] = [
  [/static transfer switch|\bsts\b/i, "sts"],
  [/(automatic )?transfer switch|\bats\b/i, "ats"],
  [/paralleling/i, "paralleling_gear"],
  [/rotary ups|drups/i, "ups_rotary"],
  [/\bups\b|uninterruptible/i, "ups"],
  [/(natural )?gas.*generator|generator.*natural gas|gas[- ]fired/i, "generator_gas"],
  [/generator|genset|gen[- ]set/i, "generator_diesel"],
  [/pad[- ]?mount(ed)?.*transformer|transformer.*pad[- ]?mount/i, "transformer_padmount"],
  [/dry[- ]?type.*transformer|transformer.*dry[- ]?type/i, "transformer_drytype"],
  [/substation transformer/i, "transformer_substation"],
  [/power transformer|gsu\b/i, "transformer_power"],
  [/(medium[- ]voltage|\bmv\b|metal[- ]clad|\d+(\.\d+)?\s*kv\b).*switchgear|switchgear.*(medium[- ]voltage|\bmv\b)/i, "switchgear_mv"],
  [/switchgear/i, "switchgear_lv"],
  [/switchboard/i, "switchboard_lv"],
  [/busway|bus duct|busduct/i, "busway"],
  [/panelboard/i, "panelboard"],
];
export const TYPES = [...new Set(KEYWORDS.map(([, t]) => t))];

export function classify(text: string): string | undefined {
  const t = text.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (TYPES.includes(t)) return t;
  return KEYWORDS.find(([re]) => re.test(text))?.[1];
}

/** Optional LLM fallback when keywords miss. The quote must appear in the description, else NOT_SURE (undefined). */
export async function classifyWithLLM(description: string): Promise<{ equipment_type: string; quote: string } | undefined> {
  const schema = z.object({ equipment_type: z.enum(["unknown", ...TYPES] as [string, ...string[]]), quote: z.string(), confident: z.boolean() });
  const { data } = await extractJSON({
    op: "classify_item", schema, thinking: "LOW",
    system: "Map a construction equipment description to one equipment_type from the enum. quote = the exact words in the description that decide it. If none fits or you are unsure, answer unknown with confident=false.",
    parts: [description],
  });
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  if (data.equipment_type === "unknown" || !data.confident || !data.quote || !norm(description).includes(norm(data.quote))) return undefined;
  return { equipment_type: data.equipment_type, quote: data.quote };
}

/** "3,000 kW", "2.5 MW", "1250 kVA", "15 kV", "4000 A" → size in the table's units (kW, kVA, kV, A). */
export function parseSize(text: string): { value: number; unit: string } | undefined {
  const m = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(MVA|kVA|MW|kW|kV|A)\b/);
  return m ? normSize({ value: Number(m[1].replace(/,/g, "")), unit: m[2] }) : undefined;
}
function normSize(s: { value: number; unit: string }) {
  const u = s.unit.toLowerCase();
  if (u === "mw") return { value: s.value * 1000, unit: "kW" };
  if (u === "mva") return { value: s.value * 1000, unit: "kVA" };
  return { value: s.value, unit: ({ kw: "kW", kva: "kVA", kv: "kV", a: "A" } as Record<string, string>)[u] ?? s.unit };
}

const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
const MONTH = 30.4375;

/**
 * method "v2" (default, 2026-12-05): when the size falls inside at least one published band, rows WITHOUT a size band
 * count at 0.25 instead of 0.5 (size-specific evidence outweighs generic evidence); a size BELOW every published band
 * of its type → NOT_SURE (a 200 kW genset is a different product line than the 2 MW+ units the bands describe); a size
 * above every band falls back to unsized rows with a driver saying so. "v1" = the original §3 spec, for regression tests.
 */
export const WIDEN: [number, number] = [2, 1.4]; // v3 log-space widening [low tail, high tail], fitted on TRAIN rows only by leave-one-publisher-out (eval/leadtime.ts fitWiden)
export function estimateLeadTime(q: LeadTimeQuery, opts: { query_date?: string; rows?: LtRow[]; method?: "v1" | "v2" | "v3"; widen?: number | [number, number] } = {}): LeadTime {
  const queryDate = opts.query_date ?? new Date().toISOString().slice(0, 10);
  const v1 = opts.method === "v1";
  const text = [q.equipment_type, q.description].filter(Boolean).join(" ");
  const type = (q.equipment_type && classify(q.equipment_type)) || (q.description && classify(q.description));
  const size = q.size ? normSize(q.size) : q.description ? parseSize(q.description) : undefined;
  const drivers: string[] = [];
  const out = (o: Partial<LeadTime>): LeadTime => ({
    item_id: q.item_id, equipment_type: type ?? (q.equipment_type || "unknown"), weeks: null, clock_start: "unstated",
    drivers, sources: [], status: "NOT_SURE", ...o,
  });
  if (!type) return out({ reason_if_not_sure: `could not map "${text}" to a known equipment type` });
  if (!size) drivers.push("size not given, range is wider");

  const pool = (opts.rows ?? loadRows()).filter((r) => r.split === "train" && r.equipment_type === type);
  const band = (r: LtRow) => (size && r.band_unit === size.unit ? [num(r.band_min), num(r.band_max)] : [undefined, undefined]);
  const banded = pool.filter((r) => band(r).some((x) => x !== undefined));
  const inBand = (r: LtRow) => { const [lo, hi] = band(r); return !(lo !== undefined && size!.value < lo) && !(hi !== undefined && size!.value > hi); };
  const fits = banded.filter(inBand);
  if (!v1 && size && banded.length && !fits.length) {
    const lo = Math.min(...banded.map((r) => num(r.band_min) ?? 0)), hi = Math.max(...banded.map((r) => num(r.band_max) ?? Infinity));
    // Below the smallest published band = likely a different (smaller, commercial) product line → NOT_SURE.
    // Above the largest band = same market, bigger unit → fall back to unsized rows and say so.
    if (size.value < lo) return out({ reason_if_not_sure: `no published lead time for ${type} at ${size.value} ${size.unit}: the smallest published size band starts at ${lo} ${size.unit} (check the size or the equipment type)` });
    drivers.push(`size ${size.value} ${size.unit} is above the largest published band (${hi} ${size.unit}); using unsized rows only`);
  }
  const unsizedW = v1 || !fits.length ? 0.5 : 0.25;

  // 1–5: candidates, size band, recency, type weight, one vote per publisher.
  const used: { r: LtRow; w: number; a: number; b: number }[] = [];
  for (const r of pool) {
    let wSpec = 1;
    if (size) {
      if (banded.includes(r)) { if (!inBand(r)) continue; } else wSpec = unsizedW;
    }
    let wRec = 0.25;
    if (r.as_of) {
      const age = Math.max(0, (Date.parse(queryDate) - Date.parse(r.as_of)) / 86_400_000 / MONTH); // a row newer than the query date counts as fresh, not >1
      if (age > 24) continue;
      wRec = 0.5 ** (age / 6);
    } else if (!drivers.includes("undated source")) drivers.push("undated source");
    const [a0, b0] = interval(r);
    const w = opts.widen ?? (opts.method === "v1" || opts.method === "v2" ? 1 : WIDEN);
    const [kl, kh] = typeof w === "number" ? [w, w] : w;
    const [a, b] = [a0 / kl, b0 * kh]; // k = 1 → the §3.6 interval unchanged
    if (r.bound === "lower_bound" && !drivers.includes("open-ended source")) drivers.push("open-ended source");
    used.push({ r, w: (TYPE_W[r.source_type] ?? 0.4) * wRec * wSpec, a, b });
  }
  const groups = new Map<string, typeof used>();
  for (const u of used) groups.set(u.r.source_group, [...(groups.get(u.r.source_group) ?? []), u]);
  for (const g of groups.values()) for (const u of g) u.w /= g.length;

  const sources: Source[] = used.map(({ r }) => ({
    doc: r.source_name, row: r.row_id, url: r.url, quote: r.quote, verified: r.quote_check !== "chart_read",
  }));
  const label = `${type}${size ? ` ${size.value} ${size.unit}` : ""}`;
  if (groups.size === 0) return out({ reason_if_not_sure: `no public source for ${label} in data/leadtimes.csv` });

  // 7: mixture quantiles.
  const W = used.reduce((s, u) => s + u.w, 0);
  const F = (x: number) => used.reduce((s, u) => s + u.w * (u.b === u.a ? (x >= u.a ? 1 : 0) : Math.min(1, Math.max(0, (x - u.a) / (u.b - u.a)))), 0) / W;
  const inv = (p: number) => {
    let lo = Math.min(...used.map((u) => u.a)), hi = Math.max(...used.map((u) => u.b));
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; F(m) >= p ? (hi = m) : (lo = m); }
    return hi;
  };
  const weeks = { p10: Math.floor(inv(0.1) + 1e-9), p50: Math.round(inv(0.5)), p90: Math.ceil(inv(0.9) - 1e-9) };

  // Clock: one shared clock, else "unstated" + say why (never silently mix).
  const clocks = new Map<string, Set<string>>();
  for (const { r } of used) clocks.set(r.clock_start, (clocks.get(r.clock_start) ?? new Set()).add(r.source_group));
  const clock_start = clocks.size === 1 ? (used[0].r.clock_start) : "unstated";
  if (clocks.size > 1) drivers.push(`mixed clocks: ${[...clocks].map(([c, g]) => `${[...g].join("/")} = ${c}`).join("; ")}`);

  // 9: disagreement between publishers whose overall intervals don't overlap.
  const span = [...groups].map(([g, us]) => ({ g, lo: Math.min(...us.map((u) => u.a)), hi: Math.max(...us.map((u) => u.b)) }));
  const f1 = (n: number) => +n.toFixed(1);
  for (let i = 0; i < span.length; i++) for (let j = i + 1; j < span.length; j++) {
    const [x, y] = [span[i], span[j]];
    if (x.hi < y.lo || y.hi < x.lo) drivers.push(`sources disagree: ${x.g} says ${f1(x.lo)}–${f1(x.hi)} wk, ${y.g} says ${f1(y.lo)}–${f1(y.hi)} wk`);
  }

  if (groups.size < 2) {
    return out({ clock_start, sources, reason_if_not_sure: `only one publisher (${[...groups.keys()][0]}) for ${label}; single-source, indicative ${weeks.p10}/${weeks.p50}/${weeks.p90} wk — check with a vendor quote` });
  }
  drivers.unshift(`${groups.size} publishers, ${used.length} rows: ${[...groups.keys()].join(", ")}`);
  if (size && fits.length) drivers.push(`size ${size.value} ${size.unit}: ${fits.length} row(s) published for this size band, ${used.length - fits.length} unsized row(s) at reduced weight`);
  const bids = used.filter((u) => u.r.source_type === "bid_tab");
  if (bids.length) drivers.push(`includes ${bids.length} real vendor quote(s) from public bid tabulations`);
  return out({ weeks, clock_start, sources, status: "OK" });
}

// ---------- vendor-stated lead time in the submittal itself ----------

export type VendorStated = NonNullable<LeadTime["vendor_stated"]>;
const UNIT_W: Record<string, number> = { day: 1 / 7, week: 1, wk: 1, month: 52.1775 / 12 };
// A number (or range) + time unit, near words that make it a delivery statement. Warranty/runtime/battery contexts are excluded.
const LT_RE = /(\d{1,3}(?:\.\d)?)\s*(?:-|–|—|to)?\s*(\d{1,3}(?:\.\d)?)?\s*(weeks?|wks?|days?|months?)\b/gi;
const CONTEXT = /lead[\s-]*time|ship(?:s|ping|ment)?\b|deliver(?:y|ed|s)?\b|\bARO\b|after receipt|after (?:drawing |submittal )?approval|availability|production|manufactur/i;
const NOT_LT = /warrant|guarantee|runtime|run time|back-?up time|battery life|recharge|storage|shelf|payment|net \d|invoice|valid|expire/i;

/** Lead-time statements in a submittal's own pages (deterministic regex over the unpdf text; no LLM). */
export function findStatedLeadTime(pages: string[], doc: string): { weeks: { low: number; high: number }; clock_start: LeadTime["clock_start"]; source: Source }[] {
  const found: ReturnType<typeof findStatedLeadTime> = [];
  pages.forEach((page, i) => {
    for (const m of page.matchAll(LT_RE)) {
      const s = Math.max(page.lastIndexOf(".", m.index!) + 1, page.lastIndexOf("\n", m.index!) + 1, m.index! - 120);
      const endDot = page.slice(m.index! + m[0].length).search(/[.\n]/);
      const e = m.index! + m[0].length + (endDot < 0 ? 0 : Math.min(endDot, 120));
      const sentence = page.slice(s, e).trim();
      if (!CONTEXT.test(sentence) || NOT_LT.test(sentence)) continue;
      const f = UNIT_W[m[3].toLowerCase().replace(/s$/, "")];
      const low = Math.round(Number(m[1]) * f * 10) / 10, high = Math.round(Number(m[2] ?? m[1]) * f * 10) / 10;
      if (!(low >= 1 && high <= 260 && high >= low)) continue;
      const clock_start = /\bARO\b|after receipt of (?:purchase )?order|from (?:receipt of )?(?:order|p\.?o\.?)\b/i.test(sentence) ? "ARO"
        : /after (?:receipt of )?(?:approved|approval|release)|release(?:d)? (?:for|to) (?:manufactur|production)/i.test(sentence) ? "after_approval" : "unstated";
      found.push({ weeks: { low, high }, clock_start, source: { doc, page: i + 1, quote: sentence, verified: true } });
    }
  });
  return found;
}

/** "Vendor states X; market P10/P50/P90 Y" — flags a claim that is faster than the market's P10 (optimistic) or slower than its P90. */
export function compareStated(lt: LeadTime, pages: string[], doc: string): VendorStated | undefined {
  const all = findStatedLeadTime(pages, doc);
  if (!all.length) return undefined;
  const distinct = [...new Map(all.map((x) => [`${x.weeks.low}-${x.weeks.high}`, x])).values()];
  const fmt = (w: { low: number; high: number }) => (w.low === w.high ? `${w.low}` : `${w.low}–${w.high}`);
  if (distinct.length > 1) {
    return { weeks: null, clock_start: "unstated", sources: distinct.map((x) => x.source), vs_market: "CONFLICT",
      note: `the submittal states ${distinct.length} different lead times (${distinct.map((x) => `${fmt(x.weeks)} wk on p.${x.source.page}`).join("; ")}); ask the vendor which applies` };
  }
  const [x] = distinct, w = lt.weeks;
  const vs_market = !w ? "NO_MARKET" : x.weeks.high < w.p10 ? "BELOW_MARKET_P10" : x.weeks.low > w.p90 ? "ABOVE_MARKET_P90" : "WITHIN_MARKET";
  const clockNote = x.clock_start !== lt.clock_start && w ? ` (vendor clock: ${x.clock_start}; market clock: ${lt.clock_start})` : "";
  const note = !w ? `vendor states ${fmt(x.weeks)} wk; no market range to compare (${lt.reason_if_not_sure ?? "NOT_SURE"})`
    : `vendor states ${fmt(x.weeks)} wk; market P10/P50/P90 ${w.p10}/${w.p50}/${w.p90} wk${clockNote}` +
      (vs_market === "BELOW_MARKET_P10" ? " — faster than the market P10 (optimistic); get the production slot confirmed in writing"
        : vs_market === "ABOVE_MARKET_P90" ? " — slower than the market P90; ask for an expedite or an alternative" : " — consistent with the market");
  return { weeks: x.weeks, clock_start: x.clock_start, sources: [x.source], vs_market, note };
}

/** §3.6: each row → an interval in weeks. The 0.9/1.1 and 1.3× widenings are stated assumptions. */
function interval(r: LtRow): [number, number] {
  const lo = Number(r.weeks_low), hi = num(r.weeks_high);
  if (r.bound === "range") return [lo, hi ?? lo];
  if (r.bound === "point") return [0.9 * lo, 1.1 * lo];
  if (r.bound === "lower_bound") return [lo, 1.3 * lo];
  return [0.5 * (hi ?? lo), hi ?? lo]; // upper_bound: "up to X"
}
