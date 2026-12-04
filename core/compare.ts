// Deterministic verdicts. The LLM never says pass/fail: this file does, from parsed numbers and sets.
// Every verdict carries a comparison_text built from the same numbers it was decided on.
import type { Value, Operator } from "./schema.js";
import { normalize } from "./quote.js";
import {
  parseAll, parseNema, nemaSatisfies, parseStandards, ratingKindOf,
  type Quantity, type Dim,
} from "./units.js";

export type ReqKind = "numeric" | "enclosure" | "standard" | "feature" | "manufacturer";

export interface ReqIn {
  kind: ReqKind;
  operator: Operator;
  attribute: string;
  valueText: string;          // as written in the spec
  unit?: string;
  tolerance?: string;
  quote: string;
  keyTerms?: string[];        // feature rows: words the evidence must contain
  manufacturers?: string[];   // manufacturer row: the listed makers (first = basis of design if the spec says so)
  basisOfDesign?: string;
  orEqual?: boolean;
}

export interface OfferIn {
  valueText: string;
  quote: string;
  options?: string[];         // family / unmarked options: every listed choice
  statesDifferent?: boolean;  // feature rows: both readers say the sheet explicitly states a different property
}

export interface CompareOut {
  verdict: "COMPLIES" | "DEVIATES" | "NOT_SURE";
  text: string;               // comparison_text
  reason?: string;            // why NOT_SURE (or a caveat)
  factor: number;             // confidence multiplier (1 = no doubt added by the comparison)
  reqValue: Value;
  reqUnit?: string;
  subValue?: Value;
  subUnit?: string;
  mismatch?: "kind" | "basis" | "power"; // NOT_SURE because the two figures are different kinds of rating
}

export interface CompareOpts { noNormalize?: boolean }

// ---------- formatting ----------
const SCALE: Record<string, number> = { kW: 1e3, kVA: 1e3 };
const fmtN = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 3 });
export function fmt(q: Quantity): string {
  const s = SCALE[q.unit] ?? 1;
  const u = q.unit === "phase" ? "-phase" : q.unit === "wire" ? "-wire" : q.unit === "pole" ? "-pole" : ` ${q.unit}`;
  if (q.min !== undefined && q.max !== undefined) return `${fmtN(q.min / s)}–${fmtN(q.max / s)}${u}`;
  if (q.ln !== undefined) return `${fmtN(q.value / s)}Y/${fmtN(q.ln / s)} V`;
  return `${fmtN(q.value / s)}${u}${q.isMaxRating ? " max" : ""}`;
}
const KIND_TXT: Record<string, string> = { interrupting: "interrupting rating", sccr: "short-circuit (withstand) rating", bracing: "bus bracing", continuous: "continuous rating" };
const OP_TXT: Record<string, string> = { ">=": "≥", "<=": "≤", "=": "=", in: "one of", range: "within", present: "has" };

// ---------- entry ----------
export function compare(req: ReqIn, off: OfferIn, o: CompareOpts = {}): CompareOut {
  const opts = (off.options ?? []).filter((x) => x.trim());
  if (opts.length > 1) return compareOptions(req, off, opts, o);
  switch (req.kind) {
    case "numeric": return o.noNormalize ? compareRaw(req, off) : compareNumeric(req, off);
    case "enclosure": return compareNema(req, off);
    case "standard": return compareStandard(req, off);
    case "manufacturer": return compareMaker(req, off);
    // a word requirement that is really a standard ("comply with NEMA PB2") is compared as a standard
    default: return parseStandards(req.valueText).ids.length ? compareStandard(req, off) : compareFeature(req, off);
  }
}

/** A family / option list with no marked selection: every option meets → COMPLIES, none → DEVIATES, some → NOT_SURE. */
function compareOptions(req: ReqIn, off: OfferIn, opts: string[], o: CompareOpts): CompareOut {
  // Word properties are judged on the option's own words (the shared quote says "or"/"optional" by nature);
  // numbers keep the quote as context (it says whether "65 kA" is bracing or interrupting).
  const ctx = (v: string) => (req.kind === "numeric" ? off.quote : v);
  const each = opts.map((v) => ({ v, r: compare(req, { valueText: v, quote: ctx(v) }, o) }));
  const base = each[0].r;
  const ok = each.filter((e) => e.r.verdict === "COMPLIES"), bad = each.filter((e) => e.r.verdict === "DEVIATES");
  const unclear = each.filter((e) => e.r.verdict === "NOT_SURE");
  const list = opts.join(" / ");
  const factor = Math.min(...each.map((e) => e.r.factor));
  if (ok.length === each.length)
    return { ...base, verdict: "COMPLIES", subValue: opts, text: `every offered option (${list}) meets the requirement; e.g. ${base.text}`, factor };
  if (bad.length === each.length)
    return { ...base, verdict: "DEVIATES", subValue: opts, text: `no offered option (${list}) meets the requirement; e.g. ${base.text}`, factor };
  const part = (label: string, xs: typeof each) => (xs.length ? `${label}: ${xs.map((e) => e.v).join(", ")}` : "");
  return {
    ...base, verdict: "NOT_SURE", subValue: opts, factor: 1,
    text: [`options offered: ${list}`, part("meets", ok), part("fails", bad), part("unclear", unclear)].filter(Boolean).join("; "),
    reason: "The datasheet lists several options and does not mark which one is supplied. Ask the vendor to mark the selected option.",
  };
}

// ---------- numeric ----------
function pick(qs: Quantity[], dim?: Dim, unit?: string): Quantity | undefined {
  return qs.find((q) => q.dim === dim && (dim !== "other" || q.unit === unit));
}

function parseTolerance(tol: string | undefined, r: Quantity): number {
  if (!tol) return 0;
  const m = tol.replace(/\s/g, "").match(/(\d*\.?\d+)(%)?/);
  if (!m) return 0;
  // "±7.5%" = 7.5 % OF the required value (IEEE C57.12.00 impedance tolerance style), not 7.5 percentage points.
  if (m[2]) return Math.abs(r.value) * Number(m[1]) / 100;
  const q = parseAll(tol)[0];
  return q && q.dim === r.dim ? Math.abs(q.value) : Number(m[1]);
}

function compareNumeric(req: ReqIn, off: OfferIn): CompareOut {
  const ctxR = `${req.attribute} ${req.quote}`, ctxO = `${req.attribute} ${off.quote}`;
  const rqs = parseAll([req.valueText, req.unit && !/[a-z%°]/i.test(req.valueText.replace(/\d|[.,\s]/g, "")) ? req.unit : ""].join(" "), ctxR);
  const r = rqs[0];
  if (!r) return ns(req, `cannot read the required value "${req.valueText}${req.unit ? " " + req.unit : ""}" as a number with a known unit`);
  const oqs = parseAll(off.valueText, ctxO);
  const ov = pick(oqs, r.dim, r.unit);
  const base = { reqValue: r.min !== undefined && r.max !== undefined ? { min: r.min, max: r.max } : r.value, reqUnit: r.unit } as const;
  if (!ov) {
    const other = oqs[0];
    if (other && (r.dim === "power_real" || r.dim === "power_apparent") && (other.dim === "power_real" || other.dim === "power_apparent"))
      return { ...base, verdict: "NOT_SURE", factor: 1, mismatch: "power", subValue: other.value, subUnit: other.unit, text: `required ${fmt(r)}; offered ${fmt(other)}`,
        reason: "kW (real power) and kVA (apparent power) are different quantities; the power factor is not stated, so they are not converted." };
    return { ...base, verdict: "NOT_SURE", factor: 1, text: `required ${fmt(r)}; offered "${off.valueText}"`,
      reason: other ? `units differ: required in ${r.unit}, offered in ${other.unit}` : `no ${r.unit} value with a unit in the offered text` };
  }
  const sub = { subValue: ov.min !== undefined && ov.max !== undefined ? { min: ov.min, max: ov.max } : ov.value, subUnit: ov.unit };
  let factor = 1;
  const notes: string[] = [];

  if (r.dim === "current") {
    const rk = r.ratingKind ?? ratingKindOf(ctxR), ok = ov.ratingKind;
    if (rk && ok && rk !== ok)
      return { ...base, ...sub, verdict: "NOT_SURE", factor: 1, mismatch: "kind", text: `required ${KIND_TXT[rk]} ${fmt(r)}; offered ${KIND_TXT[ok]} ${fmt(ov)}`,
        reason: `The datasheet gives a ${KIND_TXT[ok]}, but the spec asks for a ${KIND_TXT[rk]}. These are different ratings and are not interchangeable.` };
    if (rk && !ok) { factor *= 0.85; notes.push(`offered figure does not say it is a ${KIND_TXT[rk]}`); }
  }
  if (r.dim === "power_real" || r.dim === "power_apparent") {
    if (r.basis && ov.basis && r.basis !== ov.basis)
      return { ...base, ...sub, verdict: "NOT_SURE", factor: 1, mismatch: "basis", text: `required ${fmt(r)} ${r.basis}; offered ${fmt(ov)} ${ov.basis}`,
        reason: `The spec rating basis is ${r.basis} but the datasheet figure is ${ov.basis}; ${r.basis} and ${ov.basis} ratings of the same set differ.` };
    if (r.basis && !ov.basis) { factor *= 0.85; notes.push(`offered figure does not state the ${r.basis} basis`); }
  }

  const tol = parseTolerance(req.tolerance, r);
  const op = req.operator;
  const reqTxt = `${OP_TXT[op] ?? op} ${fmt(r)}${tol ? ` (tolerance ${req.tolerance})` : ""}`;
  const done = (verdict: CompareOut["verdict"], text: string, reason?: string): CompareOut =>
    ({ ...base, ...sub, verdict, text: text + (notes.length ? ` (${notes.join("; ")})` : ""), factor, reason });

  // Voltage: a "600 V max" equipment rating serves any system voltage up to 600 V.
  if (r.dim === "voltage" && ov.isMaxRating && !r.isMaxRating && (op === "=" || op === ">=" || op === "in")) {
    return r.value <= ov.value
      ? done("COMPLIES", `equipment rated ${fmt(ov)} ≥ ${fmt(r)} system voltage required`)
      : done("DEVIATES", `equipment rated ${fmt(ov)} < ${fmt(r)} system voltage required`);
  }
  if (r.dim === "voltage" && r.ln !== undefined && ov.ln !== undefined && op === "=") {
    const same = r.value === ov.value && r.ln === ov.ln;
    return done(same ? "COMPLIES" : "DEVIATES", `${fmt(ov)} ${same ? "=" : "≠"} ${fmt(r)} required`);
  }

  // Offered range: "range" requirement → capability must cover it; otherwise it is a family (selection not marked).
  if (ov.min !== undefined && ov.max !== undefined) {
    if (op === "range" && r.min !== undefined && r.max !== undefined) {
      const ok = ov.min <= r.min && ov.max >= r.max;
      return done(ok ? "COMPLIES" : "DEVIATES", `offered ${fmt(ov)} ${ok ? "covers" : "does not cover"} required ${fmt(r)}`);
    }
    const all = op === ">=" ? ov.min >= r.value - tol : op === "<=" ? ov.max <= r.value + tol : false;
    const none = op === ">=" ? ov.max < r.value - tol : op === "<=" ? ov.min > r.value + tol : (r.value < ov.min - tol || r.value > ov.max + tol);
    if (all) return done("COMPLIES", `every rating in the offered range ${fmt(ov)} is ${reqTxt}`);
    if (none) return done("DEVIATES", `offered range ${fmt(ov)} never reaches ${reqTxt}`);
    return done("NOT_SURE", `offered range ${fmt(ov)} includes ratings that meet and fail ${reqTxt}`,
      "The datasheet shows a range of ratings and does not mark the supplied one.");
  }

  const x = ov.value, y = r.value;
  if (op === "range" && r.min !== undefined && r.max !== undefined) {
    const ok = x >= r.min - tol && x <= r.max + tol;
    return done(ok ? "COMPLIES" : "DEVIATES", `${fmt(ov)} ${ok ? "is" : "is not"} within ${fmt(r)}`);
  }
  if (op === ">=") return done(x >= y - tol ? "COMPLIES" : "DEVIATES", `${fmt(ov)} ${x >= y - tol ? "≥" : "<"} ${fmt(r)} required`);
  if (op === "<=") return done(x <= y + tol ? "COMPLIES" : "DEVIATES", `${fmt(ov)} ${x <= y + tol ? "≤" : ">"} ${fmt(r)} required`);
  if (op === "in") {
    const ok = rqs.some((q) => q.dim === ov.dim && Math.abs(q.value - x) <= tol + 1e-9 && (q.ln === undefined || ov.ln === undefined || q.ln === ov.ln));
    return done(ok ? "COMPLIES" : "DEVIATES", `${fmt(ov)} ${ok ? "is" : "is not"} one of ${rqs.map(fmt).join(", ")}`);
  }
  // "=" (and anything else numeric)
  const eq = Math.abs(x - y) <= tol + 1e-9 * Math.max(1, Math.abs(y));
  return done(eq ? "COMPLIES" : "DEVIATES", tol
    ? `${fmt(ov)} ${eq ? "is" : "is not"} within ${req.tolerance} of ${fmt(r)} (allowed ${fmtN(y - tol)}–${fmtN(y + tol)})`
    : `${fmt(ov)} ${eq ? "=" : "≠"} ${fmt(r)} required`);
}

/** Ablation only (--noNormalize): first number vs first number, units ignored. Shows what normalization buys. */
function compareRaw(req: ReqIn, off: OfferIn): CompareOut {
  const n = (s: string) => { const m = s.replace(/,/g, "").match(/\d*\.?\d+/); return m ? Number(m[0]) : NaN; };
  const y = n(req.valueText), x = n(off.valueText);
  if (Number.isNaN(x) || Number.isNaN(y)) return ns(req, "no number");
  const ok = req.operator === ">=" ? x >= y : req.operator === "<=" ? x <= y : x === y;
  return { verdict: ok ? "COMPLIES" : "DEVIATES", text: `${x} vs ${y} (raw numbers, units ignored)`, factor: 1, reqValue: y, subValue: x };
}

// ---------- NEMA ----------
const FEATURE_TXT: Record<string, string> = {
  H: "access to hazardous parts", FD: "falling dirt", DR: "dripping water", CD: "circulating dust", SD: "settling dust",
  WD: "windblown dust", RN: "rain/snow/sleet", IO: "operable when ice-laden", HD: "hosedown", CO: "corrosion",
  TS: "temporary submersion", PS: "prolonged submersion", OS: "oil/coolant seepage", OSP: "oil/coolant spraying", OUT: "outdoor use",
};
function compareNema(req: ReqIn, off: OfferIn): CompareOut {
  const r = parseNema(`${req.valueText}`) ?? parseNema(req.quote);
  if (!r) return ns(req, `cannot read a NEMA type in "${req.valueText}"`);
  const o = parseNema(off.valueText) ?? parseNema(off.quote);
  const base = { reqValue: r.types.map((t) => `NEMA ${t}`), reqUnit: undefined };
  if (!o) return { ...base, verdict: "NOT_SURE", factor: 1, text: `required NEMA ${r.types.join(" or ")}; no NEMA type in the offered text`, reason: "The quoted evidence names no NEMA enclosure type." };
  if (o.mode === "options" && o.types.length > 1) return compareOptions(req, off, o.types.map((t) => `NEMA ${t}`), {});
  // required: "all" → each type must be met; "options" → any one suffices
  const meets = (rt: string) => o.types.map((ot) => ({ ot, ...nemaSatisfies(ot, rt) })).find((x) => x.ok);
  const checks = r.types.map((rt) => ({ rt, m: meets(rt) }));
  const ok = r.mode === "options" ? checks.some((c) => c.m) : checks.every((c) => c.m);
  const sub = { subValue: o.types.map((t) => `NEMA ${t}`) };
  const offTxt = `NEMA ${o.types.join("/")}`, reqTxt = `NEMA ${r.types.join(r.mode === "options" ? " or " : "/")}`;
  if (!ok) {
    const c = checks.find((c) => !c.m)!;
    const miss = nemaSatisfies(o.types[0], c.rt).missing.map((f) => FEATURE_TXT[f]).join(", ");
    return { ...base, ...sub, verdict: "DEVIATES", factor: 1, text: `${offTxt} does not provide every NEMA 250 protection of ${reqTxt} (missing: ${miss})` };
  }
  const exact = checks.every((c) => !c.m || c.m.same);
  return exact
    ? { ...base, ...sub, verdict: "COMPLIES", factor: 1, text: `${offTxt} = ${reqTxt} required` }
    : { ...base, ...sub, verdict: "COMPLIES", factor: 0.85, text: `${offTxt} provides every NEMA 250 protection of ${reqTxt} (a more protective type, not the same type)` };
}

// ---------- standards / listings ----------
/** Is standard `id` ("NEMA PB2", "UL 891", "CSA C22.2 No. 31") written in the evidence? Tolerates "PB-2", "UL891",
 *  "NEMA standards PB-2" (designator present + issuing body named somewhere in the evidence). */
export function stdIn(id: string, ev: string): boolean {
  const sq = (x: string) => normalize(x).replace(/[\s\-.]/g, "");
  const e = sq(ev);
  if (e.includes(sq(id))) return true;
  const [org, ...rest] = id.split(" ");
  const des = sq(rest.join(" ").replace(/^C(?=22)/, ""));
  if (des.length < 2 || !e.includes(sq(org))) return false;
  const re = new RegExp(`(^|[^0-9])${des.replace(/[^a-z0-9]/g, "")}($|[^0-9])`);
  return re.test(e);
}
function compareStandard(req: ReqIn, off: OfferIn): CompareOut {
  const r = parseStandards(req.valueText);
  const ev = `${off.valueText} ${off.quote}`;
  const o = parseStandards(ev);
  const base = { reqValue: r.ids.length ? r.ids : req.valueText };
  if (!r.ids.length && !r.genericUL) return compareFeature(req, off);
  if (!r.ids.length) { // spec just says "UL listed"
    const ok = o.genericUL || o.ids.some((i) => i.startsWith("UL "));
    return ok ? { ...base, verdict: "COMPLIES", factor: 1, subValue: o.ids.length ? o.ids : "UL listed", text: "UL listing stated, as required" }
      : { ...base, verdict: "NOT_SURE", factor: 1, text: "UL listing required; none stated in the quote", reason: "The quoted evidence does not state a UL listing." };
  }
  const missing = r.ids.filter((i) => !stdIn(i, ev));
  const sub = { subValue: o.ids.length ? o.ids : o.genericUL ? "UL listed (no standard number)" : off.valueText };
  if (!missing.length) return { ...base, ...sub, verdict: "COMPLIES", factor: 1, text: `${r.ids.join(", ")} stated, as required` };
  const sameBody = (m: string) => o.ids.some((i) => i.split(" ")[0] === m.split(" ")[0]);
  if (o.genericUL && missing.every((m) => m.startsWith("UL ")))
    return { ...base, ...sub, verdict: "NOT_SURE", factor: 1, text: `required ${missing.join(", ")}; datasheet says "UL listed" without a standard number`,
      reason: "\"UL listed\" alone does not say which UL standard (e.g. UL 891 vs UL 1558)." };
  // A deviation only when the evidence names a different standard of the same kind (UL 1558 for UL 891, CSA instead of UL);
  // a datasheet that lists some other, unrelated standards is not evidence against this one.
  if (missing.every((m) => sameBody(m) || (m.startsWith("UL ") && o.ids.some((i) => i.startsWith("CSA ")))))
    return { ...base, ...sub, verdict: "DEVIATES", factor: 0.9, text: `required ${missing.join(", ")}; datasheet states ${o.ids.join(", ")} instead` };
  return { ...base, ...sub, verdict: "NOT_SURE", factor: 1, text: `required ${missing.join(", ")}; not in the quoted evidence${o.ids.length ? ` (it names ${o.ids.join(", ")})` : ""}`, reason: "The quote names no comparable standard." };
}

// ---------- features (text) ----------
const OPTION_WORDS = /\b(optional|option|options|available|if selected|if specified|upon request|on request|when specified)\b/;
const NEGATION = /\b(not|no|without|excluding|except)\b/;
function termHit(term: string, text: string): boolean {
  const t = normalize(term).replace(/[\s-]/g, ""), x = normalize(text).replace(/[\s-]/g, "");
  return t.length > 0 && x.includes(t);
}
function compareFeature(req: ReqIn, off: OfferIn): CompareOut {
  const terms = (req.keyTerms ?? []).filter((t) => t.trim());
  const ev = `${off.valueText} ${off.quote}`;
  const base = { reqValue: req.valueText, subValue: off.valueText };
  if (!terms.length) return { ...base, verdict: "NOT_SURE", factor: 1, text: `requires "${req.valueText}"; offered "${off.valueText}"`, reason: "No checkable key terms for this requirement." };
  const hit = terms.filter((t) => termHit(t, ev)), miss = terms.filter((t) => !termHit(t, ev));
  const nev = normalize(ev);
  if (!miss.length) {
    if (OPTION_WORDS.test(nev))
      return { ...base, verdict: "NOT_SURE", factor: 1, text: `"${hit.join('", "')}" appears, but as an option`, reason: "The datasheet offers this as an option and does not mark it as supplied." };
    if (NEGATION.test(nev))
      return { ...base, verdict: "NOT_SURE", factor: 1, text: `"${hit.join('", "')}" appears next to a negation`, reason: "The evidence contains a negation (not/no/without); a person should read it." };
    return { ...base, verdict: "COMPLIES", factor: 0.9, text: `datasheet states "${hit.join('", "')}" as required` };
  }
  if (off.statesDifferent && !hit.length)
    return { ...base, verdict: "DEVIATES", factor: 0.8, text: `requires "${req.valueText}"; datasheet states "${off.valueText}" instead` };
  return { ...base, verdict: "NOT_SURE", factor: 1, text: `requires "${terms.join('", "')}"; evidence has ${hit.length ? `"${hit.join('", "')}" but not` : "none of"} "${miss.join('", "')}"`,
    reason: "Only part of the required wording is in the evidence." };
}

// ---------- manufacturer ----------
// Same company under another name (corporate history, not a guess): Cutler-Hammer and Westinghouse distribution → Eaton;
// Square D → Schneider Electric; GE Industrial Solutions → ABB (2018).
// Eval dev finding: "General Electric Company" listed + ABB submitted was COMPLIES via this alias. Only GE *Industrial
// Solutions* became ABB; a plain "GE" listing is not ABB. Also Cat = Caterpillar.
const ALIASES = [["eaton", "cutlerhammer", "westinghouse"], ["squared", "schneider"], ["geindustrial", "abb"], ["generalelectric", "ge"], ["caterpillar", "cat"]];
const canon = (s: string) => normalize(s).replace(/\b(inc|co|corp|corporation|company|llc|ltd|limited|the)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
export function sameMaker(a: string, b: string): boolean {
  const x = canon(a), y = canon(b);
  if (!x || !y) return false;
  if (x === y || (x.length >= 4 && y.includes(x)) || (y.length >= 4 && x.includes(y))) return true;
  // same leading company word ("Hammond Power Solutions" / "Hammond EnduraCoil", "Siemens Canada" / "Siemens Energy").
  // ponytail: two different firms sharing a first word (e.g. "General ...") would collide; hence ≥ 5 letters and not generic.
  const w1 = (s: string) => normalize(s).split(/[^a-z0-9]+/).find(Boolean) ?? "";
  const a1 = w1(a), b1 = w1(b);
  if (a1 === b1 && a1.length >= 5 && !["general", "american", "national", "international", "united", "power", "electric"].includes(a1)) return true;
  return ALIASES.some((g) => g.some((n) => n.length >= 4 ? x.includes(n) : x === n) && g.some((n) => n.length >= 4 ? y.includes(n) : y === n));
}
function compareMaker(req: ReqIn, off: OfferIn): CompareOut {
  const list = req.manufacturers ?? [];
  const who = off.valueText.trim();
  const base = { reqValue: list, subValue: who };
  if (!who) return { ...base, verdict: "NOT_SURE", factor: 1, text: "manufacturer not identified", reason: "The submittal does not identify its manufacturer." };
  const i = list.findIndex((m) => sameMaker(m, who));
  if (i >= 0) {
    const bod = req.basisOfDesign && !sameMaker(req.basisOfDesign, who) ? `; basis of design is ${req.basisOfDesign}` : "";
    return { ...base, verdict: "COMPLIES", factor: 1, text: `${who} is a listed manufacturer (${list[i]})${bod}` };
  }
  if (req.orEqual)
    return { ...base, verdict: "NOT_SURE", factor: 1, text: `${who} is not among the listed manufacturers (${list.join(", ")}); spec allows an approved equal`,
      reason: "A substitution under \"or approved equal\" needs the engineer's approval; it is never approved automatically." };
  return { ...base, verdict: "DEVIATES", factor: 1, text: `${who} is not among the listed manufacturers (${list.join(", ")}) and the spec allows no equal` };
}

function ns(req: ReqIn, reason: string): CompareOut {
  return { verdict: "NOT_SURE", text: reason, reason, factor: 1, reqValue: req.valueText };
}
