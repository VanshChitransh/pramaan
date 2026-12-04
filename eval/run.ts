// Eval runner. Usage:
//   npx tsx eval/run.ts run <ours|b0|b1|b2> <dev|test|hidden|all> [--tau x] [--concurrency n]
//   npx tsx eval/run.ts replay <name> <split> [--tau x] [--verify] [--noQuoteGate] [--noCodeRecheck] [--noSilenceCheck]   ($0, saved readings)
//   npx tsx eval/run.ts tune                (τ sweep on DEV only, $0 replay)
//   npx tsx eval/run.ts freeze              (writes eval/results/FREEZE.json: config hash + date; unlocks hidden cases)
//   npx tsx eval/run.ts import-claude <dir> [split]  (B3: score JSON files from a manual Claude run)
//   npx tsx eval/run.ts score               (all raw outputs → eval/results/summary.json + web/public/eval/results.json)
// Raw outputs: eval/results/raw/<system>/<case>.json (SysOutput). Hidden cases refuse to run before the freeze.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { FREEZE, HIDDEN, RESULTS, ROOT, frozen, loadCases, splitOf, type Case, type SysOutput } from "./lib.js";
import { oursOutput } from "./ours.js";
import type { CheckOptions } from "../core/engine.js";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const rawDir = (sys: string) => { const d = join(RESULTS, "raw", sys); mkdirSync(d, { recursive: true }); return d; };
export const saveRaw = (o: SysOutput) => writeFileSync(join(rawDir(o.system), `${o.case_id}.json`), JSON.stringify(o, null, 1));

export function casesFor(split: string): Case[] {
  const cs = loadCases().filter((c) => split === "all" || splitOf(c) === split || (split === "test+hidden" && splitOf(c) !== "dev"));
  if (cs.some((c) => c.hidden) && !frozen()) throw new Error("hidden cases are locked until `eval/run.ts freeze`");
  return cs;
}

/** Frozen engine config (the only knobs we tune). Read from FREEZE.json once it exists. */
export function config(): CheckOptions {
  if (frozen()) return JSON.parse(readFileSync(FREEZE, "utf8")).config;
  return { notSureBelow: val("tau") ? Number(val("tau")) : 0.5 };
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()!); }));
}

async function runSystem(sys: string, split: string) {
  const cs = casesFor(split);
  const p = (c: Case) => join(ROOT, c.spec_pdf), s = (c: Case) => join(ROOT, c.submittal_pdf);
  let fn: (c: Case) => Promise<SysOutput>;
  // ours: one live run with the frozen config; its model readings are saved, so ablations are $0 replays.
  if (sys === "ours") fn = (c) => oursOutput(c.case_id, p(c), s(c), { ...config(), itemId: c.case_id });
  else if (sys === "b0") { const { regexBaseline } = await import("./baselines/b0_regex.js"); fn = (c) => regexBaseline(c.case_id, p(c), s(c)); }
  else if (sys === "b1" || sys === "b2") { const { rawLlm } = await import("./baselines/raw_llm.js"); fn = (c) => rawLlm(sys, sys === "b1" ? "flash" : "pro", c.case_id, p(c), s(c)); }
  else throw new Error(`unknown system ${sys}`);
  await pool(cs, Number(val("concurrency") ?? 3), async (c) => {
    const out = await fn(c);
    saveRaw(out);
    console.log(`${sys} ${c.case_id}: ${out.error ? "ERROR " + out.error.slice(0, 200) : out.rows.length + " rows"} $${out.cost_usd.toFixed(4)} ${(out.latency_ms / 1000).toFixed(1)}s`);
  });
}

/** $0: re-decide saved readings with other flags; output saved under raw/<name>/. */
export async function replay(name: string, split: string, opts: CheckOptions) {
  for (const c of casesFor(split)) {
    const out = await oursOutput(c.case_id, join(ROOT, c.spec_pdf), join(ROOT, c.submittal_pdf), { ...opts, itemId: c.case_id }, true, name);
    saveRaw(out);
  }
}

async function main() {
  const [cmd, a, b] = args;
  if (cmd === "run") return runSystem(a, b);
  if (cmd === "replay") return replay(a, b, { ...config(), ...(val("tau") ? { notSureBelow: Number(val("tau")) } : {}),
    verify: flag("verify"), noQuoteGate: flag("noQuoteGate"), noCodeRecheck: flag("noCodeRecheck"), noSilenceCheck: flag("noSilenceCheck") });
  if (cmd === "tune") return (await import("./report.js")).tune();
  if (cmd === "freeze") {
    if (frozen()) throw new Error("already frozen");
    const cfg: CheckOptions = { notSureBelow: Number(val("tau")), ...(flag("verify") ? { verify: true } : {}) };
    const { PRIMARY_PROMPT } = await import("../core/engine.js");
    const { MODELS } = await import("../core/llm.js");
    const sha = (b: string | Buffer) => createHash("sha256").update(b).digest("hex").slice(0, 16);
    const files = [...readdirSync(join(ROOT, "core")).filter((f) => f.endsWith(".ts")).map((f) => `core/${f}`), "eval/lib.ts", "eval/ours.ts", "eval/report.ts", "eval/baselines/PROMPT.md"];
    writeFileSync(FREEZE, JSON.stringify({
      date: new Date().toISOString(), config: cfg, model: MODELS.flash, prompt_sha256: sha(PRIMARY_PROMPT),
      file_sha256: Object.fromEntries(files.map((f) => [f, sha(readFileSync(join(ROOT, f)))])),
      tuned_on: "dev split only (SB01, SB04, GN02, TX03, TX05); test and hidden cases never run through our engine before this file existed",
      note: "no git commit exists; per-file hashes of the decision + eval code at freeze",
    }, null, 1));
    return console.log(readFileSync(FREEZE, "utf8"));
  }
  if (cmd === "proof-on") { // $0: feed another system's saved reading (same prompt, e.g. b1) through our proof layer
    const { checkCompliance } = await import("../core/engine.js");
    const { loadPdf } = await import("../core/pdf.js");
    const { specReadingFor, toRows } = await import("./ours.js");
    const name = val("name") ?? `ours_on_${a}`;
    const opts: CheckOptions = { ...config(), noQuoteGate: flag("noQuoteGate"), noCodeRecheck: flag("noCodeRecheck"), noSilenceCheck: flag("noSilenceCheck") };
    for (const c of casesFor(b)) {
      const src = JSON.parse(readFileSync(join(RESULTS, "raw", a, `${c.case_id}.json`), "utf8")) as SysOutput;
      const primary = { requirements: src.rows.map((r) => ({ article_ref: r.article_ref, attribute: r.attribute, required_value: r.required_value ?? "", spec_quote: r.spec_quote ?? "", spec_page: r.spec_page ?? 0,
        verdict: r.verdict as any, submitted_value: r.submitted_value ?? "", submittal_quote: r.submittal_quote ?? "", submittal_page: r.submittal_page ?? 0, reason: r.note ?? "" })) };
      const spec = await loadPdf(join(ROOT, c.spec_pdf));
      const { sr } = await specReadingFor(spec);
      const res = await checkCompliance({ spec, submittal: join(ROOT, c.submittal_pdf), options: { ...opts, specReading: sr, replay: { primary }, itemId: c.case_id } });
      saveRaw({ system: name, case_id: c.case_id, model: `${src.model} reading + our checks`, rows: toRows(res), cost_usd: src.cost_usd, latency_ms: src.latency_ms, meta: { spec_usd: sr.usd } });
    }
    return;
  }
  if (cmd === "import-claude") { // B3: JSON files written by a separate Claude agent (eval/baselines/claude_manual.md)
    const { OutSchema } = await import("./baselines/raw_llm.js");
    for (const c of casesFor(b ?? "test")) {
      const f = join(a, `${c.case_id}.json`);
      if (!existsSync(f)) { console.log(`b3 ${c.case_id}: no file`); continue; }
      const j = JSON.parse(readFileSync(f, "utf8"));
      const parsed = OutSchema.safeParse(j);
      const out: SysOutput = parsed.success
        ? { system: "b3", case_id: c.case_id, model: String(j.model ?? "claude (manual)"), cost_usd: 0, latency_ms: Number(j.latency_ms ?? 0), meta: { note: "cost not metered (Claude Code session)" },
            rows: parsed.data.requirements.map((x) => ({ ...x, spec_page: x.spec_page || undefined, submitted_value: x.submitted_value || undefined, submittal_quote: x.submittal_quote || undefined, submittal_page: x.submittal_page || undefined, note: x.reason })) }
        : { system: "b3", case_id: c.case_id, model: "claude (manual)", rows: [], cost_usd: 0, latency_ms: 0, error: `schema: ${parsed.error.message.slice(0, 300)}` };
      saveRaw(out); console.log(`b3 ${c.case_id}: ${out.error ?? out.rows.length + " rows"}`);
    }
    return;
  }
  if (cmd === "score") return (await import("./report.js")).report();
  console.error("see header for usage"); process.exit(1);
}
if (process.argv[1]?.endsWith("run.ts")) main().catch((e) => { console.error(e); process.exit(1); });
export { HIDDEN, existsSync, readdirSync };
