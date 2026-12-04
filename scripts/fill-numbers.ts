// Fills {{KEY}} placeholders in the submission docs from the eval output, so the last pass is mechanical.
//   npx tsx scripts/fill-numbers.ts                 dry run: prints every value and every key still unfilled
//   npx tsx scripts/fill-numbers.ts --write         replaces in place (one-shot: placeholders are gone after this)
//   --set KEY=VALUE (repeatable) for the non-numbers: VIDEO_URL, TEAM_NAME, REPO_URL
// Sources: eval/results/summary.json (group test_plus_hidden if present, else test, same rule as eval/report.ts)
//          and the newest eval/results/aecbench-*.json. A key whose source is missing stays unfilled. Nothing is guessed.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const FILES = ["README.md", "deck/deck.html", "docs/VIDEO_SCRIPT.md", "docs/learn/pitch.md"];
const SYSTEMS = { OURS: "ours", B0: "b0", B1: "b1", B2: "b2", B3: "b3", OURS_ON_B1: "ours_on_b1" } as const; // ours_on_b1 = our checks on B1's exact readings
const OPTIONAL = new Set(["b3"]); // Claude baseline is a manual run; if absent it is labelled "not run", never filled with a number

const f2 = (x: number) => x.toFixed(2);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`;

export function values(summary: any, aec: any | null, aecB1: any | null = null): Record<string, string> {
  const v: Record<string, string> = {};
  const g = summary.groups?.test_plus_hidden && Object.keys(summary.groups.test_plus_hidden).length ? "test_plus_hidden" : "test";
  const S = summary.groups?.[g] ?? {};
  v.EVAL_SPLIT = g === "test_plus_hidden" ? "8 test + 3 hidden cases" : "8 test cases";
  for (const [K, id] of Object.entries(SYSTEMS)) {
    const e = S[id];
    if (!e) {
      if (OPTIONAL.has(id)) for (const k of ["P", "R", "F1", "F1_LO", "F1_HI", "ACC", "COV", "UNSUP", "CITE", "COST", "LAT", "CASES", "TP", "FN", "FP"]) v[`${K}_${k}`] = "not run";
      if (OPTIONAL.has(id)) Object.assign(v, { [`${K}_F1_W`]: "0", [`${K}_CI_L`]: "0", [`${K}_CI_W`]: "0" });
      continue;
    }
    const d = e.deviates;
    Object.assign(v, {
      [`${K}_P`]: f2(d.precision.v), [`${K}_R`]: f2(d.recall.v), [`${K}_F1`]: f2(d.f1.v),
      [`${K}_F1_LO`]: f2(d.f1.lo), [`${K}_F1_HI`]: f2(d.f1.hi), [`${K}_F1_W`]: String(Math.round(d.f1.v * 100)),
      [`${K}_CI_L`]: String(Math.round(d.f1.lo * 100)), [`${K}_CI_W`]: String(Math.round((d.f1.hi - d.f1.lo) * 100)), // deck whisker
      [`${K}_TP`]: String(d.tp), [`${K}_FN`]: String(d.fn), [`${K}_FP`]: String(d.fp),
      [`${K}_ACC`]: f2(e.accuracy.v), [`${K}_COV`]: pct(e.coverage.v),
      // UNSUP = share of COMPLIES/DEVIATES answers whose submittal quote is not on its cited page (the site shows this one)
      [`${K}_UNSUP`]: pct1(e.unsupported_decision_rate), [`${K}_CITE`]: pct(e.citation_validity),
      [`${K}_COST`]: `$${e.cost_usd_per_case.toFixed(3)}`, [`${K}_LAT`]: `${e.latency_s_p50} s`, [`${K}_CASES`]: String(e.n_cases),
    });
  }
  const ours = S.ours;
  if (ours && summary.frozen) {
    v.N_CASES = String(ours.n_cases);
    v.N_ROWS = String(ours.n_rows);
    v.N_DEV = String(ours.n_deviates);
    v.OURS_WRONG = String(ours.per_case.reduce((a: number, p: any) => a + p.rows_detail.filter((r: any) => !r.ok).length, 0));
    v.OURS_NS = String(ours.not_sure.count);
  } else for (const k of Object.keys(v)) if (k.startsWith("OURS")) delete v[k]; // never publish ours before the freeze
  const H = summary.groups?.hidden ?? {}; // hidden-only F1 (3 cases), quoted next to the pooled number
  if (H.ours && summary.frozen) v.HID_OURS_F1 = f2(H.ours.deviates.f1.v);
  if (H.b1) v.HID_B1_F1 = f2(H.b1.deviates.f1.v);
  if (aecB1?.scoreA) Object.assign(v, { AEC_B1: String(aecB1.scoreA.all), AEC_B1_W: String(Math.round(aecB1.scoreA.all)), AEC_B1_APPROVED: String(aecB1.scoreA.approvedPass) });
  if (aec?.scoreA) {
    const a = aec.scoreA;
    Object.assign(v, {
      AEC_SCORE: String(a.all), AEC_W: String(Math.round(a.all)), AEC_N: String(a.n), AEC_APPROVED: String(a.approvedPass),
      AEC_NONAPPROVED: String(a.nonApproved), AEC_LENIENT: String(a.lenient_clause_ours_not_theirs), AEC_COST: `$${aec.cost_usd.toFixed(2)}`,
      AEC_COMPARABLE: aec.comparable_to_paper ? "all 36 tasks, comparable to the paper" : `only ${a.n} of 36 tasks, NOT comparable to the paper's 23.1`,
    });
  }
  return v;
}

export function fill(text: string, v: Record<string, string>) {
  return text.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => v[k] ?? m);
}

function main() {
  const args = process.argv.slice(2);
  const summaryF = join(ROOT, "eval/results/summary.json");
  if (!existsSync(summaryF)) throw new Error("eval/results/summary.json not found: run the eval first");
  const summary = JSON.parse(readFileSync(summaryF, "utf8"));
  const aecF = readdirSync(join(ROOT, "eval/results")).filter((f) => /^aecbench-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().at(-1);
  const aec = aecF ? JSON.parse(readFileSync(join(ROOT, "eval/results", aecF), "utf8")) : null;
  const aecB1F = aecF?.replace(".json", "-b1.json");
  const aecB1 = aecB1F && existsSync(join(ROOT, "eval/results", aecB1F)) ? JSON.parse(readFileSync(join(ROOT, "eval/results", aecB1F), "utf8")) : null;
  const v = values(summary, aec, aecB1);
  args.forEach((a, i) => { if (a === "--set") { const [k, ...rest] = args[i + 1].split("="); v[k] = rest.join("="); } });
  console.log(`frozen: ${summary.frozen ? "yes" : "NO (ours left unfilled)"} · aecbench: ${aecF ?? "none"}`);
  console.table(v);
  let left = 0;
  for (const f of FILES) {
    const p = join(ROOT, f);
    if (!existsSync(p)) continue;
    const out = fill(readFileSync(p, "utf8"), v);
    const missing = [...new Set(out.match(/\{\{[A-Z0-9_]+\}\}/g) ?? [])];
    left += missing.length;
    console.log(`${f}: ${missing.length ? "unfilled " + missing.join(" ") : "all filled"}`);
    if (args.includes("--write")) writeFileSync(p, out);
  }
  if (!args.includes("--write")) console.log("dry run. Add --write to replace in place.");
  process.exitCode = left ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
