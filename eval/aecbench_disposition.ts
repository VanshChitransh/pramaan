// $0 offline rescore of AEC-Bench with the review-decision layer (core/disposition.ts). NO model calls:
// it reads only the cached JSONL lines our 2026-12-04 runs already wrote (eval/results/aecbench-2026-12-04*/),
// turns each line back into a row (verdict, attribute, spec quote, comparison text — all text we wrote), re-maps the
// status through the disposition layer, and grades with THEIR grader port (data/aecbench/load.ts scoreTheirs).
// Also checks the severity table against our own 16 cases' answer key (data/cases/key.jsonl).
//   npx tsx eval/aecbench_disposition.ts
// NOT HELD-OUT: the AEC tasks (and their lines) were looked at while the severity table was designed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decide, severityOf, type Decision } from "../core/disposition.js";
import { listInstances, loadGt, parseJsonl, scoreTheirs, type OutLine } from "../data/aecbench/load.js";
import type { Finding } from "../core/schema.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RES = join(ROOT, "eval/results");
const OUT = join(RES, "aecbench-disposition");

/** One of our AEC lines → a Finding (only the fields severity/decide read). Format from eval/aecbench.ts toTheirLines. */
export function lineToFinding(l: OutLine): Finding {
  const title = String(l.title ?? "");
  const m = title.match(/^([\s\S]*?) \| spec: "([\s\S]*?)"(?: \(p\.(\d+)\))? \| submittal: (?:"([\s\S]*)"(?: \(p\.(\d+)\))?|not stated)$/);
  const st = String(l.status);
  const verdict = st === "NOT_MET" ? "DEVIATES" : st === "CANNOT_VERIFY" ? (m && m[4] === undefined ? "MISSING" : "NOT_SURE") : "COMPLIES";
  const page = m?.[3] ? Number(m[3]) : 1;
  return {
    req: { id: "R", article_ref: String(l.spec_clause ?? ""), attribute: String(l.requirement ?? ""), operator: "present", value: "", quote: m?.[2] ?? "", page },
    verdict, comparison_text: m?.[1] ?? title, confidence: 0,
    spec_source: { doc: "spec", quote: m?.[2] ?? "", page, verified: true },
    ...(m?.[4] !== undefined ? { submitted: { value: "", source: { doc: "submittal", quote: m[4], page: m[5] ? Number(m[5]) : undefined, verified: !/evidence not found/.test(title) } } } : {}),
  } as Finding;
}

/** The disposition mapping: a CANNOT_VERIFY on a row that does not block approval becomes MET_WITH_NOTE.
 *  `minorOnly` = stricter variant (only minor rows are relaxed; major silence stays CANNOT_VERIFY). NOT_MET never changes. */
export function remap(lines: OutLine[], minorOnly = false): OutLine[] {
  return lines.map((l) => {
    if (l.status !== "CANNOT_VERIFY") return l;
    const s = severityOf(lineToFinding(l)).severity;
    const relax = minorOnly ? s === "minor" : s !== "critical";
    return relax ? { ...l, status: "MET_WITH_NOTE" } : l; // status only: no added words (their keywords include "note")
  });
}

const OUTCOME: Record<string, Decision> = { approved: "Approved", approved_as_noted: "Approved as noted", revise_and_resubmit: "Revise and resubmit", rejected: "Rejected" };
const mean = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 1000) / 10;

function rescore(system: "ours" | "b1") {
  const dir = join(RES, `aecbench-2026-12-04${system === "ours" ? "" : "-b1"}`);
  const per = listInstances().map((inst) => {
    const lines = parseJsonl(readFileSync(join(dir, `${inst.id}.jsonl`), "utf8"));
    const gt = loadGt(inst);
    const d = decide({ findings: lines.map(lineToFinding) });
    const r = (ls: OutLine[]) => scoreTheirs(gt, ls).reward;
    const outcome = inst.expected_determination; // their gt.json label
    return {
      id: inst.id, approved: gt.length === 0, decision_set: inst.decision,
      reward_original: r(lines), reward_disposition: r(remap(lines)), reward_minor_only: r(remap(lines, true)),
      lost_gt: gt.filter((_, i) => scoreTheirs(gt, lines).found[i] && !scoreTheirs(gt, remap(lines)).found[i]).map((g) => `${g.spec_clause} ${g.status}`),
      gained_gt: gt.filter((_, i) => !scoreTheirs(gt, lines).found[i] && scoreTheirs(gt, remap(lines)).found[i]).map((g) => `${g.spec_clause} ${g.status}`),
      our_decision: d.decision, task_outcome: OUTCOME[outcome] ?? outcome,
      blockers_left: d.comments.filter((c) => c.blocking).map((c) => `${c.article_ref} ${c.attribute} [${c.severity}/${c.class}] ${c.verdict}`),
    };
  });
  const appr = per.filter((p) => p.approved), non = per.filter((p) => !p.approved);
  const score = (k: "reward_original" | "reward_disposition" | "reward_minor_only") => ({
    all: mean(per.map((p) => p[k])), nonApproved: mean(non.map((p) => p[k])), approvedPass: `${appr.filter((p) => p[k] === 1).length}/${appr.length}`,
  });
  const decisions = ["Approved", "Approved as noted", "Revise and resubmit", "Rejected"];
  const confusion = Object.fromEntries(decisions.map((t) => [t, Object.fromEntries(decisions.map((o) => [o, per.filter((p) => p.task_outcome === t && p.our_decision === o).length]))]));
  return { system, original: score("reward_original"), with_disposition: score("reward_disposition"), minor_only_variant: score("reward_minor_only"),
    decision_vs_task_outcome: { exact: `${per.filter((p) => p.our_decision === p.task_outcome).length}/${per.length}`, confusion_rows_task_cols_ours: confusion }, per_instance: per };
}

function keyCheck() {
  const key = readFileSync(join(ROOT, "data/cases/key.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const asFinding = (k: any): Finding => ({ req: { id: /manufactur/i.test(k.attribute) ? "M" : k.req_id, article_ref: k.article_ref, attribute: k.attribute, operator: "present", value: "", quote: k.spec_quote ?? "", page: 1 },
    verdict: k.expected_verdict, comparison_text: "", confidence: 0, spec_source: { doc: "spec", quote: k.spec_quote ?? "", verified: true } }) as Finding;
  const dev = key.filter((k) => k.expected_verdict === "DEVIATES");
  const sev = dev.map((k) => ({ case: k.case_id, req: k.req_id, attribute: k.attribute, ...severityOf(asFinding(k)) }));
  const by = (s: string) => sev.filter((x) => x.severity === s).length;
  const cases = [...new Set(key.map((k) => k.case_id))];
  const keyDecisions = Object.fromEntries(cases.map((c) => [c, decide({ findings: key.filter((k) => k.case_id === c).map(asFinding) }).decision]));
  return { n_key_rows: key.length, n_cases: cases.length, deviates_rows: dev.length, deviates_by_severity: { critical: by("critical"), major: by("major"), minor: by("minor") },
    minor_share_of_deviates: Math.round((by("minor") / dev.length) * 1000) / 1000, minor_deviates: sev.filter((x) => x.severity === "minor"),
    major_deviates: sev.filter((x) => x.severity === "major"), decision_from_key_per_case: keyDecisions };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ours = rescore("ours"), b1 = rescore("b1"), key = keyCheck();
  const summary = {
    label: "NOT HELD-OUT: the AEC-Bench tasks and our cached lines were seen while designing the severity table. $0: no model call; cached lines from the 2026-12-04 runs, their grader port.",
    ours: { original: ours.original, with_disposition: ours.with_disposition, minor_only_variant: ours.minor_only_variant, decision_vs_task_outcome: ours.decision_vs_task_outcome },
    b1: { original: b1.original, with_disposition: b1.with_disposition, minor_only_variant: b1.minor_only_variant, decision_vs_task_outcome: b1.decision_vs_task_outcome },
    own_cases_key_check: key,
    per_instance_ours: ours.per_instance, per_instance_b1: b1.per_instance,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "summary.json"), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({ ours: summary.ours, b1: summary.b1, key: { ...key, minor_deviates: key.minor_deviates.length, major_deviates: key.major_deviates.length } }, null, 1));
}
