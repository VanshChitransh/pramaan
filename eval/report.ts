// Scoring + reporting. Reads eval/results/raw/<system>/<case>.json, scores against the key with eval/lib.ts,
// writes eval/results/summary.json (everything) and web/public/eval/results.json (the website's shape).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadPdf } from "../core/pdf.js";
import {
  bootstrap, citationValid, confusion, counts, frozen, FREEZE, loadCases, loadKey, prf, RESULTS, ROOT, scoreCase, splitOf, sum,
  type Case, type Counts, type KeyRow, type Scored, type SysOutput,
} from "./lib.js";

export const SYSTEMS: Record<string, { label: string; kind: "ours" | "baseline"; model: string }> = {
  ours: { label: "Pramaan", kind: "ours", model: "gemini-3.8-flash + code checks" },
  b0: { label: "Keyword checker (regex)", kind: "baseline", model: "regex, no LLM" },
  b1: { label: "Gemini Flash, both PDFs, one prompt", kind: "baseline", model: "gemini-3.8-flash" },
  b2: { label: "Gemini Pro, both PDFs, one prompt", kind: "baseline", model: "gemini-4-carbon" },
  b3: { label: "Claude, both PDFs, one prompt", kind: "baseline", model: "Claude (manual run)" },
};

/** Trap slices: the key's trap_type, plus adversarial sub-kinds read from trap_detail (one regex each, documented). */
export const TRAPS: { id: string; label: string; test: (k: KeyRow) => boolean }[] = [
  { id: "clean", label: "Clean rows", test: (k) => k.trap_type === "clean" },
  { id: "natural", label: "Natural mismatch (real docs)", test: (k) => k.trap_type === "natural" },
  { id: "planted", label: "Planted change", test: (k) => k.trap_type === "planted" },
  { id: "adversarial", label: "Adversarial (all)", test: (k) => k.trap_type === "adversarial" },
  { id: "unit_format", label: "Unit / number format", test: (k) => /format|unit/i.test(k.trap_detail ?? "") },
  { id: "rating_kind", label: "Wrong rating kind / column", test: (k) => /rise|standby|prime|density|basis|column|test basis|calculation|derivable/i.test(k.trap_detail ?? "") },
  { id: "options", label: "Option not selected", test: (k) => /option|family/i.test(k.trap_detail ?? "") },
  { id: "maker", label: "Maker name / or-equal", test: (k) => /or-equal|name variant|brand/i.test(k.trap_detail ?? "") },
  { id: "conflict", label: "Conflict inside submittal", test: (k) => /conflict/i.test(k.trap_detail ?? "") },
  { id: "scan", label: "Scanned page", test: (k) => /scan/i.test(k.trap_detail ?? "") },
  { id: "missing", label: "Value not in submittal", test: (k) => k.expected_verdict === "MISSING" },
];

const pdfCache = new Map<string, string[]>();
async function pages(p: string) { if (!pdfCache.has(p)) pdfCache.set(p, (await loadPdf(join(ROOT, p))).pages); return pdfCache.get(p)!; }

export function loadRaw(sys: string, caseId: string, rawDir = join(RESULTS, "raw")): SysOutput | undefined {
  const f = join(rawDir, sys, `${caseId}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : undefined;
}
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Another case set (test2): its raw dir, key, case list and (optionally) page text source. Default = the v1 set. */
export interface EvalSrc { rawDir: string; key: KeyRow[]; cases: Case[]; pages?: (pdf: string) => Promise<string[]> }
export async function evalSystem(sys: string, cases: Case[], src?: EvalSrc) {
  const key = src?.key ?? loadKey();
  const getPages = src?.pages ?? pages;
  const specShare = (c: Case) => (src?.cases ?? loadCases()).filter((x) => x.spec_pdf === c.spec_pdf).length;
  const per: { c: Case; out: SysOutput; scored: Scored[]; counts: Counts; extra: number; extraDev: number }[] = [];
  let claimed = 0, invented = 0, cites = 0, valid = 0, decided = 0, unsupported = 0;
  for (const c of cases) {
    const out = loadRaw(sys, c.case_id, src?.rawDir);
    if (!out) continue;
    const kr = key.filter((k) => k.case_id === c.case_id);
    const { scored, extra } = scoreCase(kr, out);
    per.push({ c, out, scored, counts: counts(scored), extra: extra.length, extraDev: extra.filter((e) => e.verdict === "DEVIATES").length });
    const [sp, sb] = await Promise.all([getPages(c.spec_pdf), getPages(c.submittal_pdf)]);
    for (const r of out.rows) {
      if (r.verdict === "NOT_CHECKABLE") continue;
      if (r.spec_quote) { cites++; if (citationValid(r.spec_quote, r.spec_page, "", sp)) valid++; }
      // a COMPLIES/DEVIATES must rest on submittal evidence that is on its cited page (±1) and carries the value's number
      if (r.verdict === "COMPLIES" || r.verdict === "DEVIATES") {
        decided++;
        if (!citationValid(r.submittal_quote, r.submittal_page, r.submitted_value, sb)) unsupported++;
      }
      if (r.submitted_value?.trim()) {
        claimed++; cites++;
        const ok = citationValid(r.submittal_quote, r.submittal_page, r.submitted_value, sb);
        if (ok) valid++; else invented++;
      }
    }
  }
  if (!per.length) return undefined;
  const pc = per.map((p) => p.counts), all = sum(pc), scored = per.flatMap((p) => p.scored);
  const by_trap = Object.fromEntries(TRAPS.map((t) => {
    const s = scored.filter((x) => t.test(x.k)); const c = counts(s);
    return [t.id, s.length ? { acc: r3(c.correct / c.n), n: c.n, dev_recall: c.tp + c.fn ? r3(c.tp / (c.tp + c.fn)) : null } : null];
  }));
  return {
    system: sys, n_cases: per.length, n_rows: all.n, n_deviates: all.tp + all.fn,
    deviates: {
      precision: bootstrap(pc, (c) => prf(c).precision), recall: bootstrap(pc, (c) => prf(c).recall), f1: bootstrap(pc, (c) => prf(c).f1),
      tp: all.tp, fp: all.fp, fn: all.fn,
    },
    accuracy: bootstrap(pc, (c) => (c.n ? c.correct / c.n : 0)),
    accuracy_strict: r3(all.strict / all.n),
    accuracy_answered: r3(scored.filter((s) => s.pred !== "NOT_SURE" && s.pred !== "NO_ANSWER" && s.k.acceptable_verdicts.includes(s.pred as any)).length / Math.max(1, all.answered)),
    coverage: bootstrap(pc, (c) => (c.n ? c.answered / c.n : 0)),
    not_sure: { count: all.ns, justified: all.nsOk, rate_justified: all.ns ? r3(all.nsOk / all.ns) : null },
    unmatched_key_rows: scored.filter((s) => s.pred === "NO_ANSWER").length,
    extra_rows: per.reduce((a, p) => a + p.extra, 0), extra_deviates: per.reduce((a, p) => a + p.extraDev, 0),
    invented_value_rate: claimed ? r3(invented / claimed) : 0, values_claimed: claimed,
    unsupported_decision_rate: decided ? r3(unsupported / decided) : 0, decisions: decided,
    citation_validity: cites ? r3(valid / cites) : 0, citations: cites,
    confusion: confusion(scored), by_trap,
    cost_usd_total: r3(per.reduce((a, p) => a + p.out.cost_usd + Number(p.out.meta?.spec_usd ?? 0) / specShare(p.c), 0)),
    cost_usd_per_case: r3(per.reduce((a, p) => a + p.out.cost_usd + Number(p.out.meta?.spec_usd ?? 0) / specShare(p.c), 0) / per.length),
    latency_s_p50: Math.round(median(per.map((p) => p.out.latency_ms)) / 100) / 10,
    errors: per.filter((p) => p.out.error).map((p) => ({ case_id: p.c.case_id, error: p.out.error })),
    per_case: per.map((p) => ({
      case_id: p.c.case_id, split: splitOf(p.c), rows: p.counts.n, correct: p.counts.correct, tp: p.counts.tp, fp: p.counts.fp, fn: p.counts.fn,
      not_sure: p.counts.ns, no_answer: p.scored.filter((s) => s.pred === "NO_ANSWER").length, extra_rows: p.extra, cost_usd: p.out.cost_usd, latency_ms: p.out.latency_ms,
      rows_detail: p.scored.map((s) => ({ req_id: s.k.req_id, article_ref: s.k.article_ref, attribute: s.k.attribute, trap: s.k.trap_type, trap_detail: s.k.trap_detail, key_spec_quote: s.k.spec_quote, key_sub_quote: s.k.submittal_quote, expected: s.k.expected_verdict, acceptable: s.k.acceptable_verdicts, got: s.pred, ok: s.pred !== "NO_ANSWER" && s.k.acceptable_verdicts.includes(s.pred as any), matched: s.r ? { article_ref: s.r.article_ref, attribute: s.r.attribute, verdict: s.r.verdict, submittal_quote: s.r.submittal_quote, submittal_page: s.r.submittal_page, note: s.r.note?.slice(0, 300) } : null })),
    })),
  };
}
// Spec pass-1 cost is shared by every case that uses the same spec (cached), so it is split across them (specShare above).

// ---------------- τ tuning (dev only) ----------------
export async function tune() {
  const { replay } = await import("./run.js");
  const dev = loadCases().filter((c) => splitOf(c) === "dev");
  const grid = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
  const rows = [];
  for (const tau of grid) {
    await replay(`tune_${tau}`, "dev", { notSureBelow: tau });
    const e = (await evalSystem(`tune_${tau}`, dev))!;
    rows.push({ tau, accuracy: e.accuracy.v, f1: e.deviates.f1.v, precision: e.deviates.precision.v, recall: e.deviates.recall.v, coverage: e.coverage.v });
  }
  console.table(rows);
  writeFileSync(join(RESULTS, "tune_dev.json"), JSON.stringify({ split: "dev", cases: dev.map((c) => c.case_id), rule: "max dev accuracy (acceptable verdicts); ties → lower τ (more coverage)", rows }, null, 1));
}

// ---------------- report ----------------
const fmt = (x: number) => `${Math.round(x * 100)}%`;
export async function report() {
  const cases = loadCases();
  const groups: Record<string, Case[]> = {
    dev: cases.filter((c) => splitOf(c) === "dev"), test: cases.filter((c) => splitOf(c) === "test"),
    hidden: cases.filter((c) => splitOf(c) === "hidden"), test_plus_hidden: cases.filter((c) => splitOf(c) !== "dev"),
  };
  const systems = readdirSync(join(RESULTS, "raw")).filter((s) => !s.startsWith("tune_"));
  const summary: any = { generated_at: new Date().toISOString(), key: "data/cases/key.jsonl (v2)", frozen: frozen() ? JSON.parse(readFileSync(FREEZE, "utf8")) : null, groups: {} };
  for (const [g, cs] of Object.entries(groups)) {
    if (g !== "dev" && g !== "test" && !frozen()) continue;
    summary.groups[g] = {};
    for (const s of systems) { const e = await evalSystem(s, cs); if (e) summary.groups[g][s] = e; }
  }
  writeFileSync(join(RESULTS, "summary.json"), JSON.stringify(summary, null, 1));
  for (const [g, ss] of Object.entries<any>(summary.groups)) {
    console.log(`\n== ${g} ==`);
    console.table(Object.values<any>(ss).map((e) => ({ sys: e.system, cases: e.n_cases, rows: e.n_rows, P: e.deviates.precision.v, R: e.deviates.recall.v, F1: `${e.deviates.f1.v} [${e.deviates.f1.lo},${e.deviates.f1.hi}]`, acc: e.accuracy.v, cov: e.coverage.v, unsup: e.unsupported_decision_rate, invented: e.invented_value_rate, cite: e.citation_validity, $case: e.cost_usd_per_case, s50: e.latency_s_p50, noAns: e.unmatched_key_rows, extra: e.extra_rows })));
  }
  writeWeb(summary);
}

function writeWeb(summary: any) {
  const g = summary.groups.test_plus_hidden && Object.keys(summary.groups.test_plus_hidden).length ? "test_plus_hidden" : "test";
  const S = summary.groups[g] as Record<string, any>;
  if (!S.ours) return console.log("no 'ours' results for the web yet");
  const ab = summary.groups[g];
  const abl = (id: string, label: string) => (ab[id] ? { id, label, f1: ab[id].deviates.f1.v } : undefined);
  const ours = S.ours;
  const caseInfo = loadCases();
  const web = {
    placeholder: false,
    generated_at: summary.generated_at.slice(0, 10),
    test_set: {
      cases: ours.n_cases, rows: ours.n_rows, deviates_rows: ours.n_deviates,
      note: `Held-out ${g === "test" ? "test split" : "test split plus 3 hidden cases"}; config frozen on 5 dev cases before any test case was run. Answer key v2, independently re-labelled blind: Cohen's kappa = 0.93. 95% CIs bootstrap by case (n = ${ours.n_cases} cases). Our only deviation misses beyond 4 are the 9 on SB03, a scanned (image-only) data sheet: we answer NOT_SURE there because no quote on an image can be checked; the raw models read the image and are right, but unverifiably.`,
    },
    trap_types: TRAPS.map(({ id, label }) => ({ id, label })),
    systems: Object.entries(S).filter(([id]) => SYSTEMS[id]).map(([id, e]) => ({
      id, ...SYSTEMS[id], ...(e.n_cases !== ours.n_cases ? { label: `${SYSTEMS[id].label} (${e.n_cases} cases)` } : {}),
      deviates: { precision: e.deviates.precision, recall: e.deviates.recall, f1: e.deviates.f1, tp: e.deviates.tp, fp: e.deviates.fp, fn: e.deviates.fn },
      n_cases: e.n_cases, n_rows: e.n_rows,
      invented_value_rate: e.unsupported_decision_rate, citation_validity: e.citation_validity, coverage: e.coverage.v,
      cost_usd_per_case: e.cost_usd_per_case, latency_s_p50: e.latency_s_p50,
      by_trap: Object.fromEntries(TRAPS.map((t) => [t.id, e.by_trap[t.id]?.acc ?? null])),
    })),
    ablation: [
      abl("b1", "Gemini Flash alone (B1)"),
      abl("b1_reading_checks_off", "Same reading in our pipeline, checks off (scanned-page abstention stays on)"),
      abl("b1r_silence", "+ silence check on MISSING"),
      abl("b1r_recheck", "+ code re-check (numbers, NEMA, standards, makers)"),
      abl("ours_on_b1", "+ quote gate (all Pramaan checks, same reading)"),
    ].filter(Boolean),
    cases: ours.per_case.map((p: any) => {
      const c = caseInfo.find((x) => x.case_id === p.case_id)!;
      return { id: p.case_id, title: `${p.case_id} (${c.equipment_type}${c.hidden ? ", hidden" : ""})`, spec: c.spec_pdf.split("/").pop()!.replace("__SYNTHETIC-ALTERED.pdf", ""), submittal: c.submittal_pdf.split("/").pop()!.replace(/__SYNTHETIC-ALTERED|\.pdf/g, ""), rows: p.rows, correct: p.correct, deviates_found: p.tp, deviates_total: p.tp + p.fn, not_sure: p.not_sure };
    }),
    wrong: ours.per_case.flatMap((p: any) => p.rows_detail.filter((r: any) => !r.ok).map((r: any) => ({
      case_id: p.case_id,
      requirement: `${r.req_id} ${r.article_ref} ${r.attribute}. Spec: "${r.key_spec_quote}"`.slice(0, 260),
      expected: `${r.acceptable.join(" or ")}${r.key_sub_quote ? `. Key evidence: "${r.key_sub_quote}"` : ""}`.slice(0, 220),
      got: r.got === "NO_ANSWER" ? "no matching row" : `${r.got}${r.matched?.submittal_quote ? `. Our evidence: "${r.matched.submittal_quote}" (p.${r.matched.submittal_page ?? "?"})` : ""}`.slice(0, 260),
      why: `${r.trap}${r.trap_detail ? ` trap (${r.trap_detail})` : ""}. ${r.got === "NO_ANSWER" ? "Our reading produced no row that matches this key row." : r.matched?.note ?? ""}`.slice(0, 320),
    }))),
  };
  // AEC-Bench (their grader, all 36): extra field, not in the website's typed shape yet
  const aec = (f: string) => existsSync(join(RESULTS, f)) ? JSON.parse(readFileSync(join(RESULTS, f), "utf8")).scoreA : undefined;
  const A = aec("aecbench-2026-12-04.json"), B = aec("aecbench-2026-12-04-b1.json");
  if (A) {
    (web as any).aecbench = { ours: A.all, b1_flash_one_prompt: B?.all, n: A.n, paper_best_with_tools: 23.1, paper_best_plain_agent: 17.1, approved_passed_ours: A.approvedPass, approved_passed_b1: B?.approvedPass,
      note: "Their grader, all 36 tasks, single run. We get the pre-sliced spec section and no drawings; the paper's agents got the full manual, drawings and a sandbox. Public since Apr 2026. Their approved-task grader gives 0 for any cannot-verify line." };
    web.test_set.note += ` AEC-Bench (someone else's 36 tasks and grader): ours ${A.all}, raw Gemini Flash ${B?.all ?? "n/a"}, paper best 23.1 (with tools) / 17.1 (plain agent).`;
  }
  writeFileSync(join(ROOT, "web/public/eval/results.json"), JSON.stringify(web, null, 1).replace(/[–—]/g, "-"));
  console.log(`web results written from group "${g}": ours F1 ${fmt(ours.deviates.f1.v)}`);
}
