// AEC-Bench submittal-review adapter (data/aecbench/ADAPTER.md). Usage:
//   npx tsx eval/aecbench.ts [--only USE|MAYBE|DISCARD] [--ids a,b] [--concurrency 3]
// Per instance: slice the spec section out of the project manual (pages pre-located in selected.json), run OUR engine
// (frozen config), map findings to their JSONL (one line per finding, canonical status), score with THEIR grader (TS port).
// gt.json is read ONLY after the output file is written.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { listInstances, loadGt, scoreTheirs, type Instance, type OutLine } from "../data/aecbench/load.js";
import { sameMaker } from "../core/compare.js";
import { loadPdf } from "../core/pdf.js";
import { totalSpent } from "../core/spend.js";
import type { ComplianceResult } from "../core/schema.js";
import { FREEZE, RESULTS, ROOT, frozen } from "./lib.js";
import { runOurs, specReadingFor } from "./ours.js";

const args = process.argv.slice(2);
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const DATE = new Date().toISOString().slice(0, 10);
const SYS = val("system") ?? "ours";           // ours | b1 (raw Gemini Flash, same PROMPT.md as the case baselines)
const TAG = SYS === "ours" ? "" : `-${SYS}`;
const OUT = join(RESULTS, `aecbench-${DATE}${TAG}`);
const SECT = join(ROOT, "data/aecbench/files/sections"); // gitignored with files/

async function sectionPdf(inst: Instance): Promise<string> {
  const [a, b] = inst.paths.spec_pages;
  const f = join(SECT, `${inst.project_key}_${inst.spec_section.replace(/\s+/g, "")}_${a}-${b}.pdf`);
  if (existsSync(f)) return f;
  mkdirSync(SECT, { recursive: true });
  const src = await PDFDocument.load(readFileSync(inst.paths.spec_pdf), { ignoreEncryption: true });
  const doc = await PDFDocument.create();
  for (const p of await doc.copyPages(src, Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i))) doc.addPage(p);
  writeFileSync(f, await doc.save());
  return f;
}

/** B1 on AEC-Bench: raw Flash with PROMPT.md, cached per instance. Its rows become Findings so the SAME mapping applies;
 *  MET_WITH_NOTE uses the spec's basis-of-design from the cached pass-1 reading, exactly as for ours. */
async function baselineResult(inst: Instance, spec: Awaited<ReturnType<typeof loadPdf>>): Promise<{ res: ComplianceResult; costUsd: number; latency: number }> {
  const f = join(RESULTS, "raw", `${SYS}_aec`, `${inst.id}.json`);
  let out: any = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : undefined;
  if (!out) {
    const { rawLlm } = await import("./baselines/raw_llm.js");
    out = await rawLlm(SYS, SYS === "b1" ? "flash" : "pro", inst.id, await sectionPdf(inst), inst.paths.submittal_pdf);
    if (out.error) throw new Error(out.error);
    mkdirSync(join(RESULTS, "raw", `${SYS}_aec`), { recursive: true }); writeFileSync(f, JSON.stringify(out, null, 1));
  }
  const { sr } = await specReadingFor(spec);
  const maker = out.rows.find((r: any) => /manufactur/i.test(r.attribute))?.submitted_value;
  const findings = out.rows.map((r: any) => ({
    req: { id: /manufactur/i.test(r.attribute) ? "M" : "R", article_ref: r.article_ref, attribute: r.attribute, operator: "=", value: r.required_value, quote: r.spec_quote, page: r.spec_page ?? 1 },
    verdict: r.verdict, comparison_text: r.note ?? "", confidence: 0,
    spec_source: { doc: "spec", quote: r.spec_quote ?? "", page: r.spec_page, verified: false },
    ...(r.submittal_quote ? { submitted: { value: r.submitted_value ?? "", source: { doc: "sub", quote: r.submittal_quote, page: r.submittal_page, verified: false } } } : {}),
  }));
  const res = { findings, basis_of_design: sr.basis_of_design || undefined, manufacturer: maker } as unknown as ComplianceResult;
  return { res, costUsd: out.cost_usd, latency: out.latency_ms };
}

/** Our findings → their JSONL lines (ADAPTER.md §2). One line per finding, never duplicated, title = our evidence only. */
export function toTheirLines(res: ComplianceResult, pageOffset: number): OutLine[] {
  const lines: OutLine[] = [];
  for (const f of res.findings) {
    let status: string;
    if (f.verdict === "DEVIATES") status = "NOT_MET";
    else if (f.verdict === "MISSING" || f.verdict === "NOT_SURE") status = "CANNOT_VERIFY";
    else status = f.req.id === "M" && res.basis_of_design && res.manufacturer && !sameMaker(res.basis_of_design, res.manufacturer) ? "MET_WITH_NOTE" : "MET";
    const sp = f.spec_source.page ? ` (p.${f.spec_source.page + pageOffset})` : "";
    const sub = f.submitted ? ` | submittal: "${f.submitted.source.quote}"${f.submitted.source.page ? ` (p.${f.submitted.source.page})` : ""}` : " | submittal: not stated";
    lines.push({ status, spec_clause: f.req.article_ref, requirement: f.req.attribute, title: `${f.comparison_text} | spec: "${f.spec_source.quote}"${sp}${sub}` });
  }
  return lines;
}

/** Our lenient diagnostic (NOT their score): clause may be a dotted prefix either way. */
function lenient(gt: ReturnType<typeof loadGt>, lines: OutLine[]) {
  const pre = (a: string, b: string) => a === b || a.startsWith(b + ".") || b.startsWith(a + ".");
  return gt.map((g) => lines.some((f) => {
    const text = Object.values(f).map(String).join(" ").toLowerCase();
    return pre(String(f.spec_clause ?? "").toLowerCase().trim(), g.spec_clause.toLowerCase()) && String(f.status) === g.status && g.eval_keywords.filter((k) => text.includes(k.toLowerCase())).length >= 2;
  }));
}

async function main() {
  if (!frozen()) throw new Error("freeze the engine config first (eval/run.ts freeze): AEC-Bench is held out");
  const cfg = JSON.parse(readFileSync(FREEZE, "utf8")).config;
  const only = val("only")?.split(",") as any, ids = val("ids")?.split(",");
  const insts = listInstances(only).filter((i) => !ids || ids.includes(i.id));
  mkdirSync(OUT, { recursive: true });
  const stop = Number(val("stopAt") ?? 20);
  const per: any[] = [];
  const q = [...insts];
  await Promise.all(Array.from({ length: Number(val("concurrency") ?? 3) }, async () => {
    while (q.length) {
      const inst = q.shift()!;
      if (totalSpent("gemini") >= stop) { per.push({ id: inst.id, decision: inst.decision, skipped: `ledger ≥ $${stop}` }); continue; }
      try {
        const spec = await loadPdf(await sectionPdf(inst)), sub = await loadPdf(inst.paths.submittal_pdf);
        const tag = `aec_${inst.id}`, product = `${inst.product} (spec section ${inst.spec_section})`;
        let res: ComplianceResult, costUsd: number, latency: number;
        if (SYS === "ours") {
          const live = await runOurs(tag, spec, sub, { ...cfg, product, itemId: inst.id }); // frozen config; readings saved
          // pass-1 spec cost is shared by the 4 instances of a section (cached), so each carries a quarter
          const share = listInstances().filter((x) => x.paths.spec_pdf === inst.paths.spec_pdf && x.spec_section === inst.spec_section).length;
          res = live.res; costUsd = live.saved.pass2_usd + live.specUsd / share; latency = live.saved.latency_ms;
        } else {
          ({ res, costUsd, latency } = await baselineResult(inst, spec));
        }
        const lines = toTheirLines(res, inst.paths.spec_pages[0] - 1);
        writeFileSync(join(OUT, `${inst.id}.jsonl`), lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
        const gt = loadGt(inst); // read only after our output is written
        const s = scoreTheirs(gt, lines);
        const len = lenient(gt, lines);
        per.push({ id: inst.id, decision: inst.decision, verifier: inst.verifier, reward: s.reward, found: s.found, gt: gt.map((g) => `${g.spec_clause} ${g.status}`),
          lenient_reward: gt.length ? len.filter(Boolean).length / gt.length : s.reward, lines: lines.length,
          fp_lines: gt.length ? undefined : lines.filter((l) => ["NOT_MET", "CANNOT_VERIFY"].includes(String(l.status))).map((l) => `${l.spec_clause} ${l.status} ${String(l.requirement)}`).slice(0, 10),
          summary: res.summary, cost_usd: costUsd, latency_ms: latency, submittal_pages: sub.pageCount });
        console.log(`${inst.id}: reward ${s.reward} (lenient ${per.at(-1).lenient_reward.toFixed(2)}) lines ${lines.length} $${per.at(-1).cost_usd.toFixed(3)}`);
      } catch (e: any) {
        per.push({ id: inst.id, decision: inst.decision, error: String(e?.message ?? e).slice(0, 300), reward: 0 });
        console.log(`${inst.id}: ERROR ${String(e?.message ?? e).slice(0, 200)}`);
      }
    }
  }));
  // merge with earlier runs of the same day (so a run can be resumed instance by instance)
  const fRes = join(RESULTS, `aecbench-${DATE}${TAG}.json`);
  const prev = existsSync(fRes) ? JSON.parse(readFileSync(fRes, "utf8")).per_instance as any[] : [];
  const all = [...prev.filter((p) => !per.some((x) => x.id === p.id) ), ...per].sort((a, b) => a.id.localeCompare(b.id));
  const done = all.filter((p) => !p.skipped && !p.error);
  const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 1000) / 10 : null);
  const appr = done.filter((p) => p.verifier === "approved_zero_fp"), non = done.filter((p) => p.verifier !== "approved_zero_fp");
  const errors = all.filter((p) => p.error);
  const scored = [...done, ...errors]; // an instance that errored scores 0, as in their harness (no output file)
  const out = {
    system: SYS, engine: { frozen_config: cfg, freeze: JSON.parse(readFileSync(FREEZE, "utf8")), model: "gemini-3.8-flash" }, date: DATE,
    comparable_to_paper: scored.length === 36,
    scoreA: {
      n: scored.length, all: mean(scored.map((p) => p.reward)), nonApproved: mean([...non, ...errors.filter((p) => true)].map((p) => p.reward)), approvedPass: appr.length ? `${appr.filter((p) => p.reward === 1).length}/${appr.length}` : null,
      lenient_clause_ours_not_theirs: mean(scored.map((p) => p.lenient_reward ?? 0)),
      note: "Their grader (TS port of tests/test.sh). Inputs differ from the paper: we give the pre-sliced spec section and no drawings; they gave the full manual, drawings and a sandbox. Tasks public since Apr 2026 (possible contamination).",
    },
    by_decision: Object.fromEntries(["USE", "MAYBE", "DISCARD"].map((d) => [d, mean(scored.filter((p) => p.decision === d).map((p) => p.reward))])),
    cost_usd: Math.round(done.reduce((a, p) => a + (p.cost_usd ?? 0), 0) * 1000) / 1000,
    per_instance: all,
  };
  writeFileSync(fRes, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ scoreA: out.scoreA, by_decision: out.by_decision, cost: out.cost_usd, comparable: out.comparable_to_paper }, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
