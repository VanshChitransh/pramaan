// Eval core: one row format for every system, the key↔row matching rule, metrics, bootstrap CIs.
// Every system (ours, regex, raw Gemini, raw Claude) is scored by THIS file with the same rules (docs/learn/eval.md).
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { findQuote, normalize, numbersIn } from "../core/quote.js";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const RESULTS = join(ROOT, "eval", "results");
export const HIDDEN = ["SB05", "GN05", "TX04"];
export const FREEZE = join(RESULTS, "FREEZE.json");
export const frozen = () => existsSync(FREEZE);

export type Verdict = "COMPLIES" | "DEVIATES" | "MISSING" | "NOT_SURE";
export const VERDICTS: Verdict[] = ["COMPLIES", "DEVIATES", "MISSING", "NOT_SURE"];

/** What every system emits per requirement row (same schema for ours and every baseline). */
export interface SysRow {
  article_ref: string;
  attribute: string;
  verdict: Verdict | "NOT_CHECKABLE";   // NOT_CHECKABLE = ours only (not_checkable[]); scored as an abstention
  required_value?: string;
  spec_quote?: string; spec_page?: number;
  submitted_value?: string; submittal_quote?: string; submittal_page?: number;
  confidence?: number;
  note?: string;
  verified?: boolean;                   // v3: false on a DEVIATES our checks could not confirm ("possible deviation")
}
export interface SysOutput {
  system: string; case_id: string; model: string; rows: SysRow[];
  cost_usd: number; latency_ms: number; error?: string; meta?: Record<string, unknown>;
}

export interface KeyRow {
  case_id: string; req_id: string; article_ref: string; attribute: string; operator: string; req_value: unknown;
  spec_page: number; expected_verdict: Verdict; trap_type: string; trap_detail: string | null; ambiguous: boolean;
  spec_quote: string; submittal_quote: string; acceptable_verdicts: Verdict[]; notes: string;
}
export interface Case { case_id: string; spec_pdf: string; submittal_pdf: string; equipment_type: string; split: "dev" | "test"; hidden?: boolean; description: string }

export const loadCases = (): Case[] => JSON.parse(readFileSync(join(ROOT, "data/cases/cases.json"), "utf8"));
export const splitOf = (c: Case) => (c.hidden ? "hidden" : c.split);

/** Key rows. Hidden-case rows are only readable after the config freeze (eval/results/FREEZE.json exists). */
export function loadKey(): KeyRow[] {
  const all: KeyRow[] = readFileSync(join(ROOT, "data/cases/key.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  return frozen() ? all : all.filter((r) => !HIDDEN.includes(r.case_id));
}

// ---------------- matching ----------------
// Rule (same for every system): for each key row pick the system row with the highest score, where
//   score = ref (2 if article refs equal after normalising, 1 if one is a dotted prefix of the other, else 0)
//         + spec-quote overlap (share of the key's spec-quote words found in the row's spec quote)
//         + 2 × attribute overlap (share of the key attribute's content words in the row's attribute + required value)
//         + 0.5 if every number of the key's required value appears in the row's spec quote / required value.
// Accepted only if (ref > 0 and quote+attr ≥ 0.3) or (quote ≥ 0.6 and attr ≥ 0.2) or (quote ≥ 0.8).
// One system row may match several key rows (a coarse row is not punished twice); unmatched key rows = misses
// (counted as "no answer"); system rows matching no key row are reported as extra rows, not scored (key isn't exhaustive).
export const normRef = (s: string) =>
  s.toLowerCase().replace(/^(part|article|section|paragraph|para\.?|§)\s*/g, "").replace(/\(/g, ".").replace(/[)\s]/g, "")
    .replace(/\.+/g, ".").replace(/^\.|\.$/g, "");
const STOP = new Set("the a an of and or to for in on at by with be is are shall per as each all any not no from that this which".split(" "));
const words = (s: string) => normalize(s).toLowerCase().split(/[^a-z0-9.]+/).map((w) => w.replace(/^\.|\.$/g, "")).filter((w) => w.length > 1 && !STOP.has(w));
const overlap = (a: string[], b: string[]) => { if (!a.length) return 0; const B = new Set(b); return a.filter((w) => B.has(w)).length / a.length; };

export function matchScore(k: KeyRow, r: SysRow): { total: number; ok: boolean } {
  const a = normRef(k.article_ref), b = normRef(r.article_ref ?? "");
  const ref = a && b && a === b ? 2 : a && b && (a.startsWith(b + ".") || b.startsWith(a + ".")) ? 1 : 0;
  const quote = overlap(words(k.spec_quote), words(r.spec_quote ?? ""));
  const attr = overlap(words(k.attribute), words(`${r.attribute} ${r.required_value ?? ""}`));
  const kn = numbersIn(String(k.req_value ?? ""));
  const have = new Set(numbersIn(`${r.spec_quote ?? ""} ${r.required_value ?? ""}`));
  const num = kn.length && kn.every((n) => have.has(n)) ? 0.5 : 0;
  const ok = (ref > 0 && quote + attr >= 0.3) || (quote >= 0.6 && attr >= 0.2) || quote >= 0.8;
  return { total: ref + quote + 2 * attr + num, ok };
}

export function matchCase(keyRows: KeyRow[], rows: SysRow[]): { pairs: { k: KeyRow; r?: SysRow }[]; extra: SysRow[] } {
  const used = new Set<SysRow>();
  const pairs = keyRows.map((k) => {
    let best: SysRow | undefined, bs = -1;
    for (const r of rows) { const m = matchScore(k, r); if (m.ok && m.total > bs) { bs = m.total; best = r; } }
    if (best) used.add(best);
    return { k, r: best };
  });
  return { pairs, extra: rows.filter((r) => !used.has(r)) };
}

// ---------------- citation checks (OUR quote gate, applied to every system) ----------------
/** A citation is valid when the quote is on the cited page (±1 for page breaks) and at least one number of the value is inside it.
 *  Spec citations are checked for the quote only (value ""), since systems normalise required values differently. */
export function citationValid(quote: string | undefined, page: number | undefined, value: string | undefined, pages: string[]): boolean {
  if (!quote?.trim()) return false;
  const c = findQuote(quote, pages, page);
  if (!c.verified || !c.page || !page || Math.abs(c.page - page) > 1) return false;
  // a value's number counts as quoted if the quote has it, or it scaled by a k-prefix (65000 A ↔ "65 kA"), for every system alike
  const have = numbersIn(quote), near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
  // lenient for every system: at least one of the value's numbers must be in the quote (option lists "A / B" cite one quote)
  const want = numbersIn(value ?? "");
  return !want.length || want.some((n) => have.some((h) => near(h, n) || near(h * 1000, n) || near(h, n * 1000)));
}

// ---------------- metrics ----------------
export type Pred = Verdict | "NO_ANSWER";
export interface Scored { k: KeyRow; pred: Pred; r?: SysRow }
const asVerdict = (r?: SysRow): Pred => (!r ? "NO_ANSWER" : r.verdict === "NOT_CHECKABLE" ? "NOT_SURE" : r.verdict);

export function scoreCase(keyRows: KeyRow[], out: SysOutput): { scored: Scored[]; extra: SysRow[] } {
  const { pairs, extra } = matchCase(keyRows, out.rows);
  return { scored: pairs.map(({ k, r }) => ({ k, r, pred: asVerdict(r) })), extra };
}

export interface Counts { tp: number; fp: number; fn: number; n: number; correct: number; strict: number; answered: number; ns: number; nsOk: number }
export function counts(s: Scored[]): Counts {
  const c: Counts = { tp: 0, fp: 0, fn: 0, n: s.length, correct: 0, strict: 0, answered: 0, ns: 0, nsOk: 0 };
  for (const { k, pred } of s) {
    const keyDev = k.expected_verdict === "DEVIATES";
    if (pred === "DEVIATES") {
      if (keyDev) c.tp++;
      else if (!k.acceptable_verdicts.includes("DEVIATES")) c.fp++;
    }
    if (keyDev && pred !== "DEVIATES") c.fn++;
    if (pred !== "NO_ANSWER" && k.acceptable_verdicts.includes(pred)) c.correct++;
    if (pred === k.expected_verdict) c.strict++;
    if (pred !== "NO_ANSWER" && pred !== "NOT_SURE") c.answered++;
    if (pred === "NOT_SURE") { c.ns++; if (k.ambiguous || k.acceptable_verdicts.includes("NOT_SURE")) c.nsOk++; }
  }
  return c;
}
// Precision counts a DEVIATES as right when the key accepts DEVIATES on that row; recall's positives are rows whose
// expected verdict is DEVIATES. A DEVIATES on a key row that only *accepts* DEVIATES (expected NOT_SURE) is neither TP nor FP.
export const prf = (c: Pick<Counts, "tp" | "fp" | "fn">) => {
  const p = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0, r = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
  return { precision: p, recall: r, f1: p + r ? (2 * p * r) / (p + r) : 0 };
};
const add = (a: Counts, b: Counts): Counts => Object.fromEntries(Object.keys(a).map((k) => [k, (a as any)[k] + (b as any)[k]])) as unknown as Counts;
export const sum = (cs: Counts[]) => cs.reduce(add, { tp: 0, fp: 0, fn: 0, n: 0, correct: 0, strict: 0, answered: 0, ns: 0, nsOk: 0 });

/** Deterministic PRNG so CIs are reproducible. */
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

/** 95% percentile bootstrap, resampling CASES (rows within a case are correlated). */
export function bootstrap(perCase: Counts[], stat: (c: Counts) => number, B = 2000, seed = 7): { v: number; lo: number; hi: number } {
  const v = stat(sum(perCase));
  if (perCase.length < 2) return { v, lo: v, hi: v };
  const r = rng(seed), xs: number[] = [];
  for (let b = 0; b < B; b++) xs.push(stat(sum(perCase.map(() => perCase[Math.floor(r() * perCase.length)]))));
  xs.sort((a, b) => a - b);
  const q = (p: number) => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))];
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return { v: round(v), lo: round(Math.min(q(0.025), v)), hi: round(Math.max(q(0.975), v)) };
}

export function confusion(s: Scored[]): Record<string, Record<string, number>> {
  const m: Record<string, Record<string, number>> = {};
  for (const v of VERDICTS) m[v] = Object.fromEntries([...VERDICTS, "NO_ANSWER"].map((p) => [p, 0]));
  for (const { k, pred } of s) m[k.expected_verdict][pred]++;
  return m;
}
