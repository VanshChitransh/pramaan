// Engine v2 (D8): development checks on the OLD set (now seen → "not held-out") and the single run on the fresh set test2.
//   npx tsx eval/test2.ts v1check            $0: replay saved readings with v1 flags; must reproduce the frozen v1 outputs row for row
//   npx tsx eval/test2.ts dev                v2 on the old set (saved readings; OCR is the only new spend) → eval/results/v2_oldset/
//   npx tsx eval/test2.ts freeze             writes eval/results/FREEZE_v2.json (file hashes); unlocks test2
//   npx tsx eval/test2.ts run                ONCE: ours v2 (live) + B1 raw Flash on data/cases2, then v1 = same readings, v1 flags ($0)
//   npx tsx eval/test2.ts replay2            $0 (cached OCR): re-decide ours_v2 from the run's SAVED readings with today's frozen code
//   npx tsx eval/test2.ts score              eval/results/test2/summary.json + REPORT.md
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadPdf } from "../core/pdf.js";
import { ocrScannedPages } from "../core/ocr.js";
import type { CheckOptions } from "../core/engine.js";
import { loadCases, loadKey, RESULTS, ROOT, splitOf, type Case, type KeyRow, type SysOutput } from "./lib.js";
import { oursOutput } from "./ours.js";
import { evalSystem, loadRaw, type EvalSrc } from "./report.js";

const FREEZE2 = join(RESULTS, "FREEZE_v2.json");
const T2 = join(RESULTS, "test2");
const OLD = join(RESULTS, "v2_oldset");
const V1: CheckOptions = { notSureBelow: 0.5, noOcr: true, legacyRecheck: true, asymmetricVeto: false };   // frozen v1 = FREEZE.json config + v2 features off
const V2: CheckOptions = { notSureBelow: 0.5, asymmetricVeto: false }; // v2 as frozen (v3's asymmetric default didn't exist yet)
const save = (dir: string, o: SysOutput) => { const d = join(dir, "raw", o.system); mkdirSync(d, { recursive: true }); writeFileSync(join(d, `${o.case_id}.json`), JSON.stringify(o, null, 1)); };
const sha = (b: string | Buffer) => createHash("sha256").update(b).digest("hex").slice(0, 16);
// compliance path only (other agents edit lead time / risk / discovery concurrently; those don't touch these numbers)
const FROZEN_FILES = () => [...["pdf", "ocr", "quote", "units", "compare", "engine", "llm", "schema", "cache", "spend"].map((f) => `core/${f}.ts`),
  "eval/lib.ts", "eval/ours.ts", "eval/report.ts", "eval/test2.ts", "eval/baselines/PROMPT.md", "eval/baselines/raw_llm.ts"];

const cases2 = (): Case[] => JSON.parse(readFileSync(join(ROOT, "data/cases2/cases.json"), "utf8"));
const key2 = (): KeyRow[] => readFileSync(join(ROOT, "data/cases2/key.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const p = (x: string) => join(ROOT, x);

/** Page text as the quote gate sees it: text layer, plus OCR text for scanned pages when `ocr` (cache only after a run). */
const pageCache = new Map<string, string[]>();
const pagesOf = (ocr: boolean) => async (pdf: string) => {
  const k = `${ocr}|${pdf}`;
  if (!pageCache.has(k)) { const d = await loadPdf(p(pdf)); pageCache.set(k, ocr ? (await ocrScannedPages(d)).pdf.pages : d.pages); }
  return pageCache.get(k)!;
};

async function v1check() {
  let rows = 0, diff = 0;
  for (const c of loadCases()) {
    const ref = loadRaw("ours", c.case_id);
    if (!ref) continue;
    const out = await oursOutput(c.case_id, p(c.spec_pdf), p(c.submittal_pdf), { ...V1, itemId: c.case_id }, true, "v1check");
    if (out.error) throw new Error(`${c.case_id}: ${out.error}`);
    for (let i = 0; i < Math.max(ref.rows.length, out.rows.length); i++) {
      rows++;
      const a = ref.rows[i], b = out.rows[i];
      if (JSON.stringify(a) !== JSON.stringify(b)) { diff++; console.log(c.case_id, i, a?.verdict, "→", b?.verdict, "|", (a?.note ?? "").slice(0, 90), "|", (b?.note ?? "").slice(0, 90)); }
    }
  }
  console.log(`v1check: ${rows} rows, ${diff} differ from the frozen v1 outputs`);
}

async function dev() {
  // our own saved readings with v2 code, and B1's saved reading through v2 checks (same prompt, so a second reading for free)
  const { checkCompliance } = await import("../core/engine.js");
  const { specReadingFor, toRows } = await import("./ours.js");
  for (const c of loadCases()) {
    save(OLD, await oursOutput(c.case_id, p(c.spec_pdf), p(c.submittal_pdf), { ...V2, itemId: c.case_id }, true, "ours_v2"));
    save(OLD, await oursOutput(c.case_id, p(c.spec_pdf), p(c.submittal_pdf), { ...V1, itemId: c.case_id }, true, "ours_v1"));
    const b1 = loadRaw("b1", c.case_id);
    if (!b1) continue;
    const primary = { requirements: b1.rows.map((r) => ({ article_ref: r.article_ref, attribute: r.attribute, required_value: r.required_value ?? "", spec_quote: r.spec_quote ?? "", spec_page: r.spec_page ?? 0,
      verdict: r.verdict as any, submitted_value: r.submitted_value ?? "", submittal_quote: r.submittal_quote ?? "", submittal_page: r.submittal_page ?? 0, reason: r.note ?? "" })) };
    const spec = await loadPdf(p(c.spec_pdf));
    const { sr } = await specReadingFor(spec);
    for (const [name, o] of [["v2_on_b1", V2], ["v1_on_b1", V1]] as const) {
      const res = await checkCompliance({ spec, submittal: p(c.submittal_pdf), options: { ...o, specReading: sr, replay: { primary }, itemId: c.case_id } });
      save(OLD, { system: name, case_id: c.case_id, model: "b1 reading + checks", rows: toRows(res), cost_usd: b1.cost_usd, latency_ms: b1.latency_ms });
    }
  }
  const summary: any = { label: "NOT HELD-OUT: the old dev+test+hidden set was used to find and develop the v2 fixes", generated_at: new Date().toISOString(), groups: {} };
  const all = loadCases();
  for (const [g, cs] of Object.entries({ dev: all.filter((c) => splitOf(c) === "dev"), test_plus_hidden: all.filter((c) => splitOf(c) !== "dev") })) {
    summary.groups[g] = {};
    for (const s of ["ours_v1", "ours_v2", "v1_on_b1", "v2_on_b1"]) {
      const e = await evalSystem(s, cs, { rawDir: join(OLD, "raw"), key: loadKey(), cases: all, pages: pagesOf(true) });
      if (e) summary.groups[g][s] = brief(e);
    }
    const e = await evalSystem("b1", cs); if (e) summary.groups[g].b1 = brief(e);
    console.log(`\n== ${g} (not held-out) ==`); console.table(summary.groups[g]);
  }
  writeFileSync(join(OLD, "summary.json"), JSON.stringify(summary, null, 1));
}

const brief = (e: any) => ({ caught: e.deviates.tp, of: e.n_deviates, false_alarms: e.deviates.fp, P: e.deviates.precision.v, R: e.deviates.recall.v,
  F1: e.deviates.f1.v, F1_lo: e.deviates.f1.lo, F1_hi: e.deviates.f1.hi, acc: e.accuracy.v, coverage: e.coverage.v, checkable: Math.round((1 - e.unsupported_decision_rate) * 1000) / 1000 });

function freeze() {
  if (existsSync(FREEZE2)) throw new Error("already frozen");
  return import("../core/engine.js").then(async ({ PRIMARY_PROMPT }) => {
    const { MODELS } = await import("../core/llm.js");
    writeFileSync(FREEZE2, JSON.stringify({
      date: new Date().toISOString(), version: "v2", config: V2, v1_config_for_comparison: V1, model: MODELS.flash, prompt_sha256: sha(PRIMARY_PROMPT),
      file_sha256: Object.fromEntries(FROZEN_FILES().map((f) => [f, sha(readFileSync(join(ROOT, f)))])),
      developed_on: "dev + old test + hidden (data/cases), all SEEN; no engine or LLM run on data/cases2 before this file existed",
      note: "no git commit exists; per-file hashes at freeze. `eval/test2.ts run` refuses to start if any hash differs.",
    }, null, 1));
    console.log(readFileSync(FREEZE2, "utf8"));
  });
}

function checkFreeze() {
  if (!existsSync(FREEZE2)) throw new Error("freeze v2 first");
  const f = JSON.parse(readFileSync(FREEZE2, "utf8"));
  const changed = Object.entries<string>(f.file_sha256).filter(([k, h]) => sha(readFileSync(join(ROOT, k))) !== h).map(([k]) => k);
  if (changed.length) throw new Error(`files changed since FREEZE_v2: ${changed.join(", ")}`);
}

async function run() {
  checkFreeze();
  const { rawLlm } = await import("./baselines/raw_llm.js");
  const ocrDone = new Set<string>();
  const { totalSpent } = await import("../core/spend.js");
  for (const c of cases2()) {
    const spent = totalSpent("gemini");
    if (spent > 23.5) throw new Error(`stopping before ${c.case_id}: ledger at ${spent.toFixed(2)} USD (agent hard stop 24.00)`);
    // OCR first (measured separately so v1's cost excludes it); the engine then reads it from the cache
    let ocrUsd = 0, ocrMs = 0;
    for (const d of [c.spec_pdf, c.submittal_pdf]) {
      if (ocrDone.has(d)) continue;
      ocrDone.add(d);
      const t = performance.now(); ocrUsd += (await ocrScannedPages(await loadPdf(p(d)))).usd; ocrMs += performance.now() - t;
    }
    const v2 = await oursOutput(`t2_${c.case_id}`, p(c.spec_pdf), p(c.submittal_pdf), { ...V2, itemId: c.case_id }, false, "ours_v2");
    v2.case_id = c.case_id;
    v2.meta = { ...v2.meta, ocr_usd: ocrUsd, ocr_ms: Math.round(ocrMs) };
    v2.cost_usd += ocrUsd; v2.latency_ms += Math.round(ocrMs);
    save(T2, v2);
    const v1 = await oursOutput(`t2_${c.case_id}`, p(c.spec_pdf), p(c.submittal_pdf), { ...V1, itemId: c.case_id }, true, "ours_v1");
    v1.case_id = c.case_id;
    v1.meta = { ...v1.meta, note: "same saved model reading as ours_v2, decided by the v1 code path (noOcr + legacyRecheck); cost = that reading, no OCR" };
    save(T2, v1);
    const b1 = await rawLlm("b1", "flash", c.case_id, p(c.spec_pdf), p(c.submittal_pdf));
    save(T2, b1);
    console.log(`${c.case_id}: v2 ${v2.error ?? v2.rows.length + " rows"} $${v2.cost_usd.toFixed(3)} (ocr $${ocrUsd.toFixed(3)}) | b1 ${b1.error ?? b1.rows.length + " rows"} $${b1.cost_usd.toFixed(3)}`);
  }
}

/** The first freeze (Gemini-only OCR) was superseded by Tesseract-first OCR before any test2 result was looked at
 *  (docs/AGENT_LOG [refreeze]). The model readings of that run are reused: same primary call, same B1. Only the decision
 *  code differs, so ours_v2 is re-decided from the saved readings. Cost = that reading + the Gemini OCR the run paid;
 *  latency adds the Tesseract time measured here. */
async function replay2() {
  checkFreeze();
  for (const c of cases2()) {
    const prev = loadRaw("ours_v2", c.case_id, join(T2, "raw"));
    if (!prev) throw new Error(`no first-run output for ${c.case_id}`);
    const t = performance.now();
    for (const d of [c.spec_pdf, c.submittal_pdf]) await ocrScannedPages(await loadPdf(p(d)));
    const ocrMs = Math.round(performance.now() - t);
    const v2 = await oursOutput(`t2_${c.case_id}`, p(c.spec_pdf), p(c.submittal_pdf), { ...V2, itemId: c.case_id }, true, "ours_v2");
    v2.case_id = c.case_id;
    const ocrUsd = Number(prev.meta?.ocr_usd ?? 0);
    v2.meta = { ...v2.meta, ocr_usd: ocrUsd, ocr_ms: ocrMs, note: "re-decided from the first run's saved model reading after the re-freeze (Tesseract-first OCR)" };
    v2.cost_usd += ocrUsd; v2.latency_ms += Math.round(Number(prev.meta?.ocr_ms ?? 0)) + ocrMs;
    save(T2, v2);
    console.log(`${c.case_id}: ours_v2 re-decided, ${v2.error ?? v2.rows.length + " rows"}`);
  }
}

async function score() {
  const cs = cases2();
  const src = (ocr: boolean): EvalSrc => ({ rawDir: join(T2, "raw"), key: key2(), cases: cs, pages: pagesOf(ocr) });
  const out: any = { set: "test2 (data/cases2, key v2), held-out: first and only run after FREEZE_v2.json", frozen: JSON.parse(readFileSync(FREEZE2, "utf8")), generated_at: new Date().toISOString(), systems: {} };
  for (const s of ["ours_v1", "ours_v2", "b1"]) {
    const e: any = await evalSystem(s, cs, src(false));
    if (!e) continue;
    const eo: any = await evalSystem(s, cs, src(true)); // same, but quotes on scanned pages checked against the OCR text
    out.systems[s] = { ...e, checkable_text_layer: Math.round((1 - e.unsupported_decision_rate) * 1000) / 1000, checkable_with_ocr: Math.round((1 - eo.unsupported_decision_rate) * 1000) / 1000,
      decisions_on_scans: (() => { const rows = e.per_case.flatMap((x: any) => loadRaw(s, x.case_id, join(T2, "raw"))!.rows).filter((r: any) => r.verdict === "COMPLIES" || r.verdict === "DEVIATES");
        return { tesseract: rows.filter((r: any) => /independent OCR/.test(r.note ?? "")).length, model_read: rows.filter((r: any) => /model-read/.test(r.note ?? "")).length, of_decisions: rows.length }; })(),
      latency_s_mean: Math.round(e.per_case.reduce((a: number, x: any) => a + x.latency_ms, 0) / e.per_case.length / 100) / 10 };
  }
  writeFileSync(join(T2, "summary.json"), JSON.stringify(out, null, 1));
  const S = out.systems, label: Record<string, string> = { ours_v1: "Pramaan v1 (frozen code path)", ours_v2: "Pramaan v2", b1: "Gemini Flash alone (B1)" };
  const row = (s: string) => { const e = S[s]; return `| ${label[s]} | ${e.deviates.tp} of ${e.n_deviates} | ${e.deviates.fp} | ${e.deviates.precision.v} | ${e.deviates.recall.v} | ${e.deviates.f1.v} [${e.deviates.f1.lo}, ${e.deviates.f1.hi}] | ${e.accuracy.v} | ${e.coverage.v} | ${e.checkable_text_layer} / ${e.checkable_with_ocr} | $${e.cost_usd_per_case} | ${e.latency_s_mean} |`; };
  const table = ["| System | Deviations caught | False alarms | Precision | Recall | F1 [95% CI] | Accuracy | Coverage | Checkable yes/no answers (PDF text layer / + Tesseract OCR) | $/case | s/case |",
    "|---|---|---|---|---|---|---|---|---|---|---|", ...["ours_v1", "ours_v2", "b1"].filter((s) => S[s]).map(row)].join("\n");
  writeFileSync(join(T2, "REPORT.md"), `# Held-out set test2: v1 vs v2 vs Gemini Flash\n\n${cs.length} cases, ${S.b1?.n_rows ?? "?"} key rows, ${S.b1?.n_deviates ?? "?"} DEVIATES. One run each, after FREEZE_v2.json. CIs: 95% bootstrap by case (n = ${cs.length}, so they are wide).\n\n${table}\n\n<!-- HONEST PARAGRAPH -->\n`);
  console.log(table);
}

// ---------- v3 (asymmetric veto): $0 replay of saved readings on test2 (now SEEN) and the old set ----------
const V3: CheckOptions = { notSureBelow: 0.5, asymmetricVeto: true };
const V3DIR = join(RESULTS, "test2_v3_replay");
async function v3() {
  const t2 = cases2(), old = loadCases();
  for (const c of t2) {
    const o = await oursOutput(`t2_${c.case_id}`, p(c.spec_pdf), p(c.submittal_pdf), { ...V3, itemId: c.case_id }, true, "ours_v3");
    o.case_id = c.case_id; save(join(V3DIR, "test2"), o);
  }
  for (const c of old) save(join(V3DIR, "oldset"), await oursOutput(c.case_id, p(c.spec_pdf), p(c.submittal_pdf), { ...V3, itemId: c.case_id }, true, "ours_v3"));
  const devs = (dir: string, cs: Case[], key: KeyRow[]) => {
    const rows = cs.flatMap((c) => { const o = loadRaw("ours_v3", c.case_id, join(dir, "raw")); return (o?.rows ?? []).map((r) => ({ c: c.case_id, r })); }).filter((x) => x.r.verdict === "DEVIATES");
    return { flagged: rows.length, verified: rows.filter((x) => x.r.verified !== false).length, unverified: rows.filter((x) => x.r.verified === false).length };
  };
  const sets: [string, Case[], KeyRow[], Record<string, string>][] = [
    ["test2", t2, key2(), { ours_v1: join(T2, "raw"), ours_v2: join(T2, "raw"), b1: join(T2, "raw"), ours_v3: join(V3DIR, "test2", "raw") }],
    ["old_test_plus_hidden", old.filter((c) => splitOf(c) !== "dev"), loadKey(), { ours_v1: join(RESULTS, "raw"), ours_v2: join(OLD, "raw"), b1: join(RESULTS, "raw"), ours_v3: join(V3DIR, "oldset", "raw") }],
    ["old_dev", old.filter((c) => splitOf(c) === "dev"), loadKey(), { ours_v1: join(RESULTS, "raw"), ours_v2: join(OLD, "raw"), b1: join(RESULTS, "raw"), ours_v3: join(V3DIR, "oldset", "raw") }],
  ];
  const out: any = { label: "NOT HELD-OUT: test2 was seen when v2 was scored; the old set was used to build v2. $0 replay of saved model readings.", generated_at: new Date().toISOString(), sets: {} };
  let md = `# v3 (asymmetric veto) replay: NOT held-out\n\nAll rows come from saved model readings ($0, no new Gemini calls). test2 was seen when v2 was scored and the old set was used to build v2, so none of these numbers is held-out. The held-out result is eval/results/test2/REPORT.md (v2).\n`;
  for (const [name, cs, key, dirs] of sets) {
    out.sets[name] = {};
    md += `\n## ${name} (${cs.length} cases)\n\n| System | Caught | False alarms | F1 [95% CI] | Accuracy | Coverage | Deviations flagged: checked proof / possible |\n|---|---|---|---|---|---|---|\n`;
    for (const [s, dir] of Object.entries(dirs)) {
      const sysName = s === "ours_v1" && dir === join(RESULTS, "raw") ? "ours" : s;
      const e: any = await evalSystem(sysName, cs, { rawDir: dir, key, cases: name === "test2" ? t2 : old, pages: pagesOf(true) });
      if (!e) continue;
      const d = s === "ours_v3" ? devs(dir.replace(/[\/]raw$/, ""), cs, key) : undefined;
      const tpVer = s === "ours_v3" ? e.per_case.flatMap((x: any) => x.rows_detail).filter((r: any) => r.got === "DEVIATES" && r.expected === "DEVIATES") : [];
      out.sets[name][s] = { ...brief(e), ...(d ? { deviates_flagged: d } : {}) };
      md += `| ${s} | ${e.deviates.tp} of ${e.n_deviates} | ${e.deviates.fp} | ${e.deviates.f1.v} [${e.deviates.f1.lo}, ${e.deviates.f1.hi}] | ${e.accuracy.v} | ${e.coverage.v} | ${d ? `${d.verified} / ${d.unverified} (of ${d.flagged} DEVIATES rows output)` : ""} |\n`;
    }
  }
  writeFileSync(join(V3DIR, "summary.json"), JSON.stringify(out, null, 1));
  writeFileSync(join(V3DIR, "REPORT.md"), md + "\n<!-- NOTES -->\n");
  console.log(md);
}

const cmd = process.argv[2];
const fns: Record<string, () => Promise<unknown> | unknown> = { v1check, dev, freeze, run, replay2, score, v3 };
if (!fns[cmd]) { console.error("see header for usage"); process.exit(1); }
Promise.resolve(fns[cmd]()).catch((e) => { console.error(e); process.exit(1); });
