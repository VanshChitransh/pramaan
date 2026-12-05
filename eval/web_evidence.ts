// Adds the newer evidence to web/public/eval/results.json WITHOUT touching the frozen old-set fields
// (systems/cases/wrong = the 2026-12-04 v1 run, written by eval/report.ts writeWeb).
//   npx tsx eval/web_evidence.ts
// Adds: test2 (held-out v1/v2/Flash + the v3 replay as a separate "after the fix" line), specialists (one evidence
// card per specialist), aecbench.with_layer, extra_limits. Every sentence is built here from the summary numbers. $0.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const R = (p: string) => JSON.parse(readFileSync(join(root, "eval/results", p), "utf8"));
const WEB = join(root, "web/public/eval/results.json");
const web = JSON.parse(readFileSync(WEB, "utf8"));
const pct = (x: number) => `${Math.round(x * 100)}%`;

// ---- compliance: held-out test2 (v2 frozen) + v3 replay (not held-out)
const t2 = R("test2/summary.json"), v3 = R("test2_v3_replay/summary.json").sets.test2;
const LABEL: Record<string, { label: string; kind: string; model: string }> = {
  ours_v1: { label: "Pramaan v1, first engine (same reading)", kind: "ours", model: "gemini-3.8-flash + checks" },
  ours_v2: { label: "Pramaan v2, frozen before this run", kind: "ours_v2", model: "gemini-3.8-flash + checks + Tesseract OCR" },
  b1: { label: "Gemini Flash, both PDFs, one prompt", kind: "baseline", model: "gemini-3.8-flash" },
};
const sys = (id: string) => {
  const e = t2.systems[id];
  return {
    id, ...LABEL[id],
    deviates: { precision: e.deviates.precision, recall: e.deviates.recall, f1: e.deviates.f1, tp: e.deviates.tp, fp: e.deviates.fp, fn: e.deviates.fn },
    n_cases: e.n_cases, n_rows: e.n_rows,
    invented_value_rate: Math.round((1 - e.checkable_with_ocr) * 1000) / 1000, // checkable = quote on the cited page (text layer or Tesseract OCR)
    citation_validity: e.citation_validity, coverage: e.coverage.v, cost_usd_per_case: e.cost_usd_per_case, latency_s_p50: e.latency_s_mean,
    by_trap: Object.fromEntries(Object.entries(e.by_trap).map(([k, v]: [string, any]) => [k, v?.acc ?? null])),
  };
};
const v2 = t2.systems.ours_v2, b1 = t2.systems.b1, ocr = v2.decisions_on_scans;
web.test2 = {
  title: `New test set (${v2.n_cases} cases, ${v2.n_deviates} real problems, nothing had seen it)`,
  cases: v2.n_cases, rows: v2.n_rows, deviates_rows: v2.n_deviates,
  note: `One run, after the v2 code was frozen (file hashes in eval/results/FREEZE_v2.json). New makers and spec sections; answer key re-labelled blind by a second reviewer. 95% intervals bootstrap by case (n = ${v2.n_cases}, so they are wide). Checkable = the quote is on the cited page in the PDF text or in Tesseract's independent OCR of a scanned page.`,
  systems: ["ours_v1", "ours_v2", "b1"].map(sys),
  ocr: { tesseract: ocr.tesseract, model_read: ocr.model_read, of_decisions: ocr.of_decisions },
  after_fix: {
    label: "Pramaan v3 (now the default)",
    caveat: "After the fix (scored on documents we'd already seen; not a fair test)",
    caught: v3.ours_v3.caught, of: v3.ours_v3.of, false_alarms: v3.ours_v3.false_alarms, coverage: v3.ours_v3.coverage, checkable: v3.ours_v3.checkable,
    flagged: v3.ours_v3.deviates_flagged.flagged, flagged_checked: v3.ours_v3.deviates_flagged.verified, flagged_possible: v3.ours_v3.deviates_flagged.unverified,
    what: "v3 never lets a check hide a deviation the model found: an unproven one is shown as \"possible deviation, check this\". The rule was chosen after reading v2's misses on this set.",
    report: "eval/results/test2_v3_replay/REPORT.md",
  },
  report: "eval/results/test2/REPORT.md",
};

// ---- the other specialists
const aec = R("aecbench-disposition/summary.json"), lt = R("leadtime/summary.json"), risk = R("risk/summary.json"), disc = R("discovery/summary.json");
const cfg = (re: RegExp) => Object.entries(lt.configs).find(([k]) => re.test(k))![1] as any;
const ltPre = cfg(/symmetric/), ltShip = cfg(/shipped/);
const s2 = disc.stage2, perCase = disc.per_case.length, hits = Math.round(disc.after.hit_at_3 * perCase);
const noAlt = s2.cases_run - s2.cases_with_verified_alternative;
const pad = lt.shipped_by_type.transformer_padmount;
const fp = lt.shipped_rows.filter((r: any) => r.id.startsWith("FP-")); // the utility bid tab (one bid event)
const fpMin = Math.min(...fp.map((r: any) => r.value)), fpMax = Math.max(...fp.map((r: any) => r.value)), fpP10 = fp[0].p10;

web.specialists = [
  {
    id: "compliance", name: "Compliance",
    question: "Does it catch the real problems?",
    number: `${v2.deviates.tp} of ${v2.n_deviates} caught, ${v2.deviates.fp} false alarm${v2.deviates.fp === 1 ? "" : "s"}`,
    detail: `Pramaan v2 on ${v2.n_cases} cases nothing had seen. Gemini Flash alone caught ${b1.deviates.tp} of ${b1.n_deviates} (${b1.deviates.fp} false alarms), so on this set v2 did not beat the plain model. What v2 added over v1 is answers (${pct(t2.systems.ours_v1.coverage.v)} to ${pct(v2.coverage.v)} of rows), and ${pct(v2.checkable_with_ocr)} of its yes/no answers can be checked on the page they cite.`,
    label: "Held-out: one run after the code was frozen", report: "eval/results/test2/REPORT.md",
  },
  {
    id: "decision", name: "Review decision",
    question: "Does it make the reviewer's call?",
    number: `AEC-Bench ${aec.ours.original.all} to ${aec.ours.with_disposition.all}`,
    detail: `Adding the decision layer (Approved / Approved as noted / Revise and resubmit / Rejected, with numbered comments) moved our score on someone else's 36 tasks from ${aec.ours.original.all} to ${aec.ours.with_disposition.all} (published best 23.1). Gemini Flash with the same layer gets ${aec.b1.with_disposition.all}, so the gain is the layer, not our reading.`,
    label: "Not held-out: the severity table was designed after seeing these tasks", report: "eval/results/aecbench-disposition/REPORT.md",
  },
  {
    id: "leadtime", name: "Lead time",
    question: "Are its lead-time ranges honest?",
    number: `${pct(ltPre.coverage)} held-out, ${pct(ltShip.coverage)} after tuning`,
    detail: `Its P10 to P90 range contained ${ltPre.hits} of ${ltPre.n_answered} held-out published lead times and vendor quotes before tuning, and ${ltShip.hits} of ${ltShip.n_answered} after per-tail tuning (the goal is 80%). ${lt.data.rows} sourced rows from ${lt.data.publishers_all} publishers.`,
    label: `${pct(ltPre.coverage)} is the held-out number; the ${pct(ltShip.coverage)} tuning was chosen with holdout results in view`, report: "eval/results/leadtime/REPORT.md",
  },
  {
    id: "schedule", name: "Schedule math",
    question: "Is the schedule math exact?",
    number: `${risk.cpm.cases_ok} of ${risk.cpm.cases} textbook examples`,
    detail: `Reproduces ${risk.cpm.cases_ok} of ${risk.cpm.cases} published critical-path examples (${risk.cpm.matched_as_published} of ${risk.cpm.numbers} numbers as printed; the other ${risk.cpm.source_errors} are errors in the sources, each documented) and ${risk.cpm.ms_project_file.matched} of ${risk.cpm.ms_project_file.numbers} of MS Project's own dates and slack on a real file.`,
    label: "Exact: checked against textbooks and MS Project", report: "eval/results/risk/REPORT.md",
  },
  {
    id: "alternatives", name: "Alternatives",
    question: "Can it find a fix?",
    number: `${s2.cases_with_verified_alternative} verified in ${s2.cases_run} cases`,
    detail: `Search found a real maker's datasheet of the right type in ${hits} of ${perCase} cases. Run through the same compliance engine, ${s2.cases_with_verified_alternative} candidate fixed every failing row; for the other ${noAlt} cases it said "no verified alternative" and listed why each candidate failed.`,
    label: `Search tuned on these cases (not held-out); ${disc.cases - s2.cases_run} transformer cases not run (budget)`, report: "eval/results/discovery/REPORT.md",
  },
];

// ---- AEC-Bench with the decision layer (for the chart's note) and the limits that aren't wrong-row counts
web.aecbench = { ...web.aecbench, with_layer: { ours: aec.ours.with_disposition.all, b1: aec.b1.with_disposition.all, approved_passed_ours: aec.ours.with_disposition.approvedPass, held_out: false } };
web.extra_limits = [
  {
    id: "padmount",
    what: `Pad-mount transformer lead times: our range held ${pad.hits} of ${pad.n_answered} held-out quotes.`,
    why: `Utilities and data centers buy these in two different markets: one utility's bid tab quoted ${fpMin} to ${fpMax} weeks, while our range, built mostly from data-center sources, starts at ${fpP10}. We don't yet ask which market a buyer is in, so the low end misses.`,
    status: "known",
  },
  {
    id: "alternatives",
    what: `Alternatives are rarely provable from a datasheet: ${s2.cases_with_verified_alternative} verified in ${s2.cases_run} cases.`,
    why: "Project options (future spaces, paint, mimic bus, day tanks) are order choices, not catalogue facts, so a public datasheet can't prove them. We say \"no verified alternative\" with each candidate's failing requirement instead of guessing.",
    status: "known",
  },
];
writeFileSync(WEB, JSON.stringify(web, null, 2) + "\n");
console.log(`wrote ${WEB}: test2 (${web.test2.systems.length} systems + v3 line), ${web.specialists.length} specialist cards, ${web.extra_limits.length} extra limits`);
