// Units and ratings: text as written → a typed quantity in base units. Pure code.
// Unknown unit → null, and the caller says NOT_SURE (we never guess a unit).
import { fixDegrees } from "./quote.js";

export type Dim =
  | "current" | "voltage" | "power_real" | "power_apparent" | "frequency"
  | "temperature" | "temperature_rise" | "percent" | "phase" | "wires" | "poles"
  | "length" | "time" | "sound" | "volume" | "mass" | "pressure" | "flow" | "concentration"
  | "other";  // unit not in our table: compared only against the very same unit token, never converted

/** What a current figure means. A 65 kA bus bracing is NOT a 65 kA interrupting rating. */
export type RatingKind = "interrupting" | "sccr" | "bracing" | "continuous";
/** Generator power basis: 500 kW standby is NOT 500 kW prime. */
export type PowerBasis = "standby" | "prime" | "continuous";

export interface Quantity {
  dim: Dim;
  value: number;           // base units: A, V, W, VA, Hz, °C, %, in, s, dBA, gal
  min?: number;            // offered ranges ("400A to 12,000A") → min/max, value = min
  max?: number;
  unit: string;            // canonical label for display: "A", "V", "kW"...
  ln?: number;             // line-to-neutral volts for wye systems (480Y/277)
  isMaxRating?: boolean;   // "600V Max", "up to 600VAC", "600V class": an equipment rating, not a system voltage
  ratingKind?: RatingKind;
  basis?: PowerBasis;
}

interface U { dim: Dim; f: number; label: string; kind?: RatingKind; rise?: boolean }
// Longest alias first matters: "kva" before "kv", "vac" before "va", "kaic" before "ka".
const UNITS: [string, U][] = [
  ["kasccr", { dim: "current", f: 1e3, label: "A", kind: "sccr" }],
  ["kaic", { dim: "current", f: 1e3, label: "A", kind: "interrupting" }],
  ["kair", { dim: "current", f: 1e3, label: "A", kind: "interrupting" }],
  ["kaint", { dim: "current", f: 1e3, label: "A", kind: "interrupting" }],
  ["karms", { dim: "current", f: 1e3, label: "A" }],
  ["kasym", { dim: "current", f: 1e3, label: "A" }],
  ["ka", { dim: "current", f: 1e3, label: "A" }],
  ["aic", { dim: "current", f: 1, label: "A", kind: "interrupting" }],
  ["airms", { dim: "current", f: 1, label: "A" }],
  ["air", { dim: "current", f: 1, label: "A", kind: "interrupting" }],
  ["amperes", { dim: "current", f: 1, label: "A" }],
  ["ampere", { dim: "current", f: 1, label: "A" }],
  ["amps", { dim: "current", f: 1, label: "A" }],
  ["amp", { dim: "current", f: 1, label: "A" }],
  ["a", { dim: "current", f: 1, label: "A" }],
  ["mva", { dim: "power_apparent", f: 1e6, label: "kVA" }],
  ["kva", { dim: "power_apparent", f: 1e3, label: "kVA" }],
  ["kvac", { dim: "voltage", f: 1e3, label: "V" }],
  ["kv", { dim: "voltage", f: 1e3, label: "V" }],
  ["vac", { dim: "voltage", f: 1, label: "V" }],
  ["vdc", { dim: "voltage", f: 1, label: "V" }],
  ["volts", { dim: "voltage", f: 1, label: "V" }],
  ["volt", { dim: "voltage", f: 1, label: "V" }],
  ["va", { dim: "power_apparent", f: 1, label: "kVA" }],
  ["v", { dim: "voltage", f: 1, label: "V" }],
  ["ekw", { dim: "power_real", f: 1e3, label: "kW" }],
  ["kwe", { dim: "power_real", f: 1e3, label: "kW" }],
  ["kwm", { dim: "power_real", f: 1e3, label: "kW" }],   // mechanical kW (engine); still real power
  ["kw", { dim: "power_real", f: 1e3, label: "kW" }],
  ["mw", { dim: "power_real", f: 1e6, label: "kW" }],
  ["hertz", { dim: "frequency", f: 1, label: "Hz" }],
  ["hz", { dim: "frequency", f: 1, label: "Hz" }],
  ["°crise", { dim: "temperature_rise", f: 1, label: "°C", rise: true }],
  ["°c", { dim: "temperature", f: 1, label: "°C" }],
  ["°f", { dim: "temperature", f: 5 / 9, label: "°C" }],  // offset handled below
  ["percent", { dim: "percent", f: 1, label: "%" }],
  ["%", { dim: "percent", f: 1, label: "%" }],
  ["phase", { dim: "phase", f: 1, label: "phase" }],
  ["ph", { dim: "phase", f: 1, label: "phase" }],
  ["ø", { dim: "phase", f: 1, label: "phase" }],
  ["wires", { dim: "wires", f: 1, label: "wire" }],
  ["wire", { dim: "wires", f: 1, label: "wire" }],
  ["poles", { dim: "poles", f: 1, label: "pole" }],
  ["pole", { dim: "poles", f: 1, label: "pole" }],
  ["inches", { dim: "length", f: 1, label: "in" }],
  ["inch", { dim: "length", f: 1, label: "in" }],
  ["in", { dim: "length", f: 1, label: "in" }],
  ['"', { dim: "length", f: 1, label: "in" }],
  ["mm", { dim: "length", f: 1 / 25.4, label: "in" }],
  ["feet", { dim: "length", f: 12, label: "in" }],
  ["ft", { dim: "length", f: 12, label: "in" }],
  ["dba", { dim: "sound", f: 1, label: "dBA" }],
  ["db(a)", { dim: "sound", f: 1, label: "dBA" }],
  ["cycles", { dim: "time", f: 1 / 60, label: "s" }],   // 60 Hz cycles
  ["cycle", { dim: "time", f: 1 / 60, label: "s" }],
  ["seconds", { dim: "time", f: 1, label: "s" }],
  ["sec", { dim: "time", f: 1, label: "s" }],
  ["hours", { dim: "time", f: 3600, label: "s" }],
  ["hrs", { dim: "time", f: 3600, label: "s" }],
  ["hr", { dim: "time", f: 3600, label: "s" }],
  ["minutes", { dim: "time", f: 60, label: "s" }],
  ["min", { dim: "time", f: 60, label: "s" }],
  // fuel consumption (eval dev finding: "35 gph" vs "35.7 gal/hr" was NOT_SURE "units differ"); gal per hour = gpm / 60
  ["gallons/hr", { dim: "flow", f: 1 / 60, label: "gpm" }],
  ["gal/hr", { dim: "flow", f: 1 / 60, label: "gpm" }],
  ["gal/h", { dim: "flow", f: 1 / 60, label: "gpm" }],
  ["gph", { dim: "flow", f: 1 / 60, label: "gpm" }],
  ["gallons", { dim: "volume", f: 1, label: "gal" }],
  ["gallon", { dim: "volume", f: 1, label: "gal" }],
  ["watts", { dim: "power_real", f: 1, label: "kW" }],
  ["watt", { dim: "power_real", f: 1, label: "kW" }],
  // other trades (plumbing, HVAC, finishes, specialties): kept in their own units, converted only where exact
  ["g/l", { dim: "concentration", f: 1, label: "g/L" }],
  ["gpf", { dim: "other", f: 1, label: "gpf" }],
  ["gpm", { dim: "flow", f: 1, label: "gpm" }],
  ["cfm/sf", { dim: "other", f: 1, label: "cfm/ft²" }],
  ["cfm/ft2", { dim: "other", f: 1, label: "cfm/ft²" }],
  ["cfm/ft²", { dim: "other", f: 1, label: "cfm/ft²" }],
  ["cfm", { dim: "flow", f: 1 / 7.48052, label: "cfm" }], // ponytail: flow mixes air cfm and water gpm only via gal/ft³; fine
  ["psf", { dim: "pressure", f: 1 / 144, label: "psi" }],
  ["psi", { dim: "pressure", f: 1, label: "psi" }],
  ["pounds", { dim: "mass", f: 1, label: "lb" }],
  ["lbs", { dim: "mass", f: 1, label: "lb" }],
  ["lb", { dim: "mass", f: 1, label: "lb" }],
  ["kg", { dim: "mass", f: 2.20462, label: "lb" }],
  ["mils", { dim: "length", f: 0.001, label: "in" }],
  ["mil", { dim: "length", f: 0.001, label: "in" }],
  ["cm", { dim: "length", f: 1 / 2.54, label: "in" }],
  ["'", { dim: "length", f: 12, label: "in" }],
  ["gal", { dim: "volume", f: 1, label: "gal" }],
];

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d*\.\d+|\d+`;

/** Lowercased, degree-fixed, NFKC text with dashes unified (shared by every parser here). */
export function clean(s: string): string {
  return fixDegrees(s).normalize("NFKC")
    .replace(/[‐-―−]/g, "-").replace(/[“”″]/g, '"').replace(/[‘’′]/g, "'")
    .replace(/Ø/g, "ø").toLowerCase()
    // inch/foot fractions → decimals: 3-1/2 in → 3.5 in, 1/4" → 0.25" (only before a length unit, so 120/240 V is untouched)
    .replace(/\b(\d+)[- ](\d+)\/(\d+)(?=\s*(?:in\b|inch|"|'|ft\b|feet|%))/g, (_, w, n, d) => String(+w + +n / +d))
    .replace(/(?<![\d.\/])(\d+)\/(\d+)(?=\s*(?:in\b|inch|"|'|ft\b|feet|%))/g, (_, n, d) => String(+n / +d));
}
const num = (s: string) => Number(s.replace(/,/g, ""));

/** Unit alias at the start of `rest` (after the number). Word boundary required after it. */
const NOT_UNITS = new Set(["and", "or", "to", "x", "by", "of", "the", "with", "for", "at", "in", "per", "series", "type", "no", "max", "min", "minimum", "maximum", "nominal", "w"]);
/** A unit we don't know ("75 lbf", "64 step"): kept verbatim; compare.ts only compares it with the identical token. */
function otherUnit(rest: string): { u: U; len: number } | null {
  const m = rest.match(/^\s*-?\s*([a-z][a-z0-9\/²]{0,11})\b/);
  if (!m || NOT_UNITS.has(m[1])) return null;
  return { u: { dim: "other", f: 1, label: m[1] }, len: m[0].length };
}

function unitAt(rest: string): { u: U; len: number } | null {
  // qualifiers between number and unit are skipped: "65,000 rms symmetrical amperes" (eval dev finding: "rms" was read as the unit)
  const r = rest.replace(/^\s*-?\s*/, "").replace(/^(?:(?:rms|symmetrical|sym\.?|asymmetrical)\s+)+(?=[a-z])/, "");
  const skipped = rest.length - r.length;
  const flat = r.replace(/\s+/g, "");
  for (const [alias, u] of UNITS) {
    if (!flat.startsWith(alias)) continue;
    // map flat length back onto r (count chars until we've consumed alias.length non-space chars)
    let i = 0, n = 0;
    while (n < alias.length && i < r.length) { if (!/\s/.test(r[i])) n++; i++; }
    // word boundary in the real text: "a" must not match "amber", "v" must not match "vmax" but may match "v max"
    if (/[a-z]/.test(r[i] ?? "") && !(alias === "°c" || alias === "°f")) continue;
    return { u, len: skipped + i };
  }
  return null;
}

/** Every rating kind the text names, in priority order (bracing, sccr, interrupting, continuous). */
export function ratingKindsOf(text: string): RatingKind[] {
  const t = clean(text), out: RatingKind[] = [];
  if (/\bbrac(ed|ing)\b/.test(t)) out.push("bracing");
  if (/\bsccr\b|short[- ]circuit current rating|withstand|integrated equipment|short[- ]circuit rating/.test(t)) out.push("sccr");
  if (/interrupt|\baic\b|kaic|\bk?a ?ir\b|\bir\b/.test(t)) out.push("interrupting");
  if (/\b(continuous|ampacity|bus rating|main bus|frame)\b/.test(t)) out.push("continuous");
  return out;
}
export const ratingKindOf = (text: string): RatingKind | undefined => ratingKindsOf(text)[0];

export function powerBasisOf(text: string): PowerBasis | undefined {
  const t = clean(text);
  if (/\bstandby\b|\besp\b|emergency/.test(t)) return "standby";
  if (/\bprime\b|\bprp\b/.test(t)) return "prime";
  if (/\bcontinuous\b|\bcop\b|base ?load/.test(t)) return "continuous";
  return undefined;
}

/** Every quantity written in `text`, in order. `context` (attribute + quote) sets rating kind / basis / rise. */
export function parseAll(text: string, context = ""): Quantity[] {
  const t = clean(text);
  const ctx = clean(context + " " + text);
  const out: Quantity[] = [];
  const re = new RegExp(`(${NUM})`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const start = m.index;
    let a = num(m[1]);
    let end = start + m[1].length;
    let rest = t.slice(end);

    // A minus sign written right before a temperature ("-40°C", "-40 to 50°C"): keep it. Elsewhere "-" is a range dash.
    if (t[start - 1] === "-" && (start === 1 || /[\s(:]/.test(t[start - 2])) && /^[\s\d.,]*(?:(?:-|to|through|thru)[\s\d.,]*)?°[cf]/.test(rest)) a = -a;

    // Wye system voltage: 480Y/277, 208Y/120 V, 13.2Y/7.62 kV; also "480/277 V" when the second is the line-to-neutral (÷√3)
    const wye = rest.match(new RegExp(`^\\s*y\\s*/\\s*(${NUM})\\s*(k?v)?`)) ?? rest.match(new RegExp(`^\\s*/\\s*(${NUM})\\s*(k?v)\\b`));
    if (wye && (/^\s*y/.test(rest) || Math.abs(a / num(wye[1]) - Math.sqrt(3)) < 0.03)) {
      const f = wye[2] === "kv" ? 1e3 : 1;
      out.push({ dim: "voltage", value: a * f, ln: num(wye[1]) * f, unit: "V" });
      re.lastIndex = end + wye[0].length;
      continue;
    }
    // Range: "400-1200A", "400A to 12,000A", "15–1200 amps"
    // "5% min. to 7% max." (eval dev finding): a "min." between the first value and "to" is allowed
    const rng = rest.match(new RegExp(`^\\s*([a-z°%"]*)\\s*(?:min\\.?|minimum)?\\s*(?:-|to|through|thru)\\s*(${NUM})`));
    if (rng && (rng[1] === "" || unitAt(rng[1]))) {
      const b = num(rng[2]);
      const afterB = rest.slice(rng[0].length);
      const u = unitAt(afterB) ?? (rng[1] ? unitAt(rng[1]) : null);
      const sameDim = !rng[1] || (u && unitAt(rng[1])?.u.dim === u.u.dim);
      if (u && b > a && sameDim) {
        const q = mk(u.u, a, ctx, afterB);
        const qb = mk(u.u, b, ctx, afterB);
        out.push({ ...q, min: q.value, max: qb.value });
        re.lastIndex = end + rng[0].length + (unitAt(afterB) ? u.len : 0);
        continue;
      }
    }
    const u = unitAt(rest) ?? otherUnit(rest);
    if (!u) continue;
    // "4W" means 4-wire in this domain (watts are never written bare); reject "w" otherwise.
    out.push(mk(u.u, a, ctx, rest.slice(u.len), t.slice(Math.max(0, start - 12), start)));
    re.lastIndex = end + u.len;
  }
  // "4-wire"/"3W" style written as wires: handled by aliases; bare "3w" / "4w":
  for (const w of t.matchAll(/\b([2-5])\s*-?\s*w\b/g)) if (!out.some((q) => q.dim === "wires")) out.push({ dim: "wires", value: Number(w[1]), unit: "wire" });
  // "three phase", "single-phase"
  const words: Record<string, number> = { single: 1, one: 1, three: 3, two: 2 };
  for (const w of t.matchAll(/\b(single|one|two|three)[- ]phase\b/g)) out.push({ dim: "phase", value: words[w[1]], unit: "phase" });
  for (const w of t.matchAll(/\b(two|three|four|five)[- ]wire\b/g)) out.push({ dim: "wires", value: ({ two: 2, three: 3, four: 4, five: 5 } as Record<string, number>)[w[1]], unit: "wire" });
  return out;
}

function mk(u: U, a: number, ctx: string, after: string, before = ""): Quantity {
  let dim = u.dim, value = a * u.f;
  const isF = u.label === "°C" && u.f !== 1;
  const rise = u.rise || ((dim === "temperature") && /\brise\b/.test(ctx));
  if (dim === "temperature" && rise) dim = "temperature_rise";
  if (isF && dim === "temperature") value = (a - 32) * (5 / 9);   // absolute °F → °C
  // (a °F rise is a difference: a × 5/9, no offset)
  const q: Quantity = { dim, value: round(value), unit: u.label };
  if (dim === "current") q.ratingKind = u.kind ?? ratingKindOf(ctx);
  if (dim === "power_real" || dim === "power_apparent") q.basis = powerBasisOf(ctx);
  if (dim === "voltage" && (/^\s*(max|maximum|class)\b/.test(after) || /(up to|max\.?|maximum|rated)\s*$/.test(before))) q.isMaxRating = true;
  return q;
}
const round = (x: number) => Math.round(x * 1e6) / 1e6;

/** First quantity of `text` (or of the given dim). */
export function parseQuantity(text: string, context = "", dim?: Dim): Quantity | null {
  return parseAll(text, context).find((q) => !dim || q.dim === dim) ?? null;
}

// ---------- NEMA 250 enclosure types ----------
// Feature sets transcribed from NEMA "NEMA Enclosure Types" (Nov 2005), Tables 1 and 2 [from NEMA 250-2003]
// and the type definitions on pages 1–3 (indoor/outdoor use, falling dirt, ice). Feature codes:
// H hazardous parts, FD falling dirt, DR dripping/light splashing, CD circulating dust, SD settling dust,
// WD windblown dust, RN rain/snow/sleet, IO operable when ice-laden, HD hosedown, CO corrosion,
// TS temporary submersion, PS prolonged submersion, OS oil/coolant seepage, OSP oil/coolant spraying, OUT outdoor use.
const B4 = ["H", "FD", "DR", "CD", "SD", "WD", "RN", "HD", "OUT"];
export const NEMA_FEATURES: Record<string, string[]> = {
  "1": ["H", "FD"],
  "2": ["H", "FD", "DR"],
  "3": ["H", "FD", "WD", "RN", "OUT"],
  "3X": ["H", "FD", "WD", "RN", "OUT", "CO"],
  "3R": ["H", "FD", "RN", "OUT"],
  "3RX": ["H", "FD", "RN", "OUT", "CO"],
  "3S": ["H", "FD", "WD", "RN", "IO", "OUT"],
  "3SX": ["H", "FD", "WD", "RN", "IO", "OUT", "CO"],
  "4": B4,
  "4X": [...B4, "CO"],
  "5": ["H", "FD", "DR", "SD"],
  "6": [...B4, "TS"],
  "6P": [...B4, "TS", "PS", "CO"],
  "12": ["H", "FD", "DR", "CD", "SD", "OS"],
  "12K": ["H", "FD", "DR", "CD", "SD", "OS"],
  "13": ["H", "FD", "DR", "CD", "SD", "OS", "OSP"],
};

/** NEMA types in text. "Type 1 or 3R" → options (pick one); "NEMA 1/12" or "Type 4/4X" → dual-rated (all). */
export function parseNema(text: string): { types: string[]; mode: "options" | "all" } | null {
  const t0 = clean(text).toUpperCase().trim();
  if (/^\d{1,2}[A-Z]{0,2}$/.test(t0) && t0 in NEMA_FEATURES) return { types: [t0], mode: "all" }; // bare "3R" (an option split from "Type 1 or 3R")
  const t = t0.replace(/NEMA\s*250/g, "");
  const m = t.match(/\b(?:NEMA|TYPE)\s*(?:TYPE\s*)?(\d{1,2}[A-Z]{0,2})\b((?:\s*(?:\/|,|OR|AND|&)\s*(?:NEMA\s*|TYPE\s*)?\d{1,2}[A-Z]{0,2}\b)*)/);
  if (!m) return null;
  const types = [m[1], ...(m[2].match(/\d{1,2}[A-Z]{0,2}/g) ?? [])].filter((x) => x in NEMA_FEATURES);
  if (!types.length) return null;
  const mode = /\bOR\b/.test(m[2]) || (/,/.test(m[2]) && !/\//.test(m[2])) ? "options" : "all";
  return { types: [...new Set(types)], mode: types.length > 1 ? mode : "all" };
}

/** Does offered type `o` give every NEMA 250 protection that required type `r` gives? */
export function nemaSatisfies(o: string, r: string): { ok: boolean; same: boolean; missing: string[] } {
  const of = new Set(NEMA_FEATURES[o] ?? []), rf = NEMA_FEATURES[r] ?? [];
  const missing = rf.filter((f) => !of.has(f));
  return { ok: missing.length === 0 && of.size > 0, same: o === r, missing };
}

// ---------- standards / listings ----------
/** "UL 891", "UL891", "cULus Listed to UL 1558", "CSA C22.2 No. 31-18", "UL Listed" (generic, no number) */
export function parseStandards(text: string): { ids: string[]; genericUL: boolean } {
  const t = clean(text).toUpperCase().replace(/CAN\/CSA/g, "CSA");
  const ids = new Set<string>();
  for (const m of t.matchAll(/\b(?:C?UL(?:US)?)\s*-?\s*(\d{2,4}[A-Z]?)\b/g)) ids.add(`UL ${m[1]}`);
  for (const m of t.matchAll(/\bCSA\s*-?\s*(C?22\.2)\s*(?:NO\.?\s*)?(\d+)/g)) ids.add(`CSA C22.2 No. ${m[2]}`);
  for (const m of t.matchAll(/\b(IEEE|ANSI|NFPA|IEC)\s*-?\s*(C?\d+(?:\.\d+)*)/g)) ids.add(`${m[1]} ${m[2]}`);
  for (const m of t.matchAll(/\bNEMA\s*(?:STANDARDS?\s*|PUBLICATION\s*)?-?\s*([A-Z]{2,3})\s*-?\s*(\d+(?:\.\d+)?)/g)) if (!/^(TYP|STA)/.test(m[1])) ids.add(`NEMA ${m[1]}${m[2]}`);
  const genericUL = /\bC?UL(?:US)?\b\s*[- ]?\s*(LISTED|LABELED|LABELLED|RECOGNIZED|CERTIFIED)/.test(t) || /\bUL[- ]LABEL/.test(t);
  return { ids: [...ids], genericUL };
}
