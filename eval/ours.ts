// Our engine as an eval system. Every paid model reading is saved (eval/results/readings/), so every later
// re-score, τ sweep and ablation is a $0 replay of the same readings through today's decision code.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkCompliance, extractRequirements, type CheckOptions, type Readings, type SpecReading } from "../core/engine.js";
import { loadPdf, type LoadedPdf } from "../core/pdf.js";
import { hash } from "../core/cache.js";
import type { ComplianceResult } from "../core/schema.js";
import { RESULTS, type SysOutput, type SysRow } from "./lib.js";

const RD = join(RESULTS, "readings");
const rd = (sub: string, name: string) => { mkdirSync(join(RD, sub), { recursive: true }); return join(RD, sub, `${name}.json`); };

/** Pass 1 once per spec (by content hash + model); saved so cases sharing a spec reuse it. */
export async function specReadingFor(spec: LoadedPdf, model?: string): Promise<{ sr: SpecReading; fresh: boolean }> {
  const f = rd("spec", `${hash(spec.bytes)}${model ? "_" + model : ""}`);
  if (existsSync(f)) return { sr: JSON.parse(readFileSync(f, "utf8")), fresh: false };
  const sr = await extractRequirements(spec, { model });
  writeFileSync(f, JSON.stringify(sr));
  return { sr, fresh: true };
}

export interface Saved { spec_hash: string; sub_hash: string; readings: Readings; pass2_usd: number; spec_usd: number; latency_ms: number; model: string }

/** Run (or replay) our engine on one spec/submittal pair. `tag` names the saved readings file. */
export async function runOurs(tag: string, specPath: string | LoadedPdf, subPath: string | LoadedPdf, opts: CheckOptions = {}, replayOnly = false): Promise<{ res: ComplianceResult; saved: Saved; specUsd: number }> {
  const [spec, sub] = await Promise.all([typeof specPath === "string" ? loadPdf(specPath) : specPath, typeof subPath === "string" ? loadPdf(subPath) : subPath]);
  const model = opts.model ?? "gemini-3.8-flash";
  const f = rd("ours", tag);
  const prev: Saved | undefined = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : undefined;
  const sameInputs = prev && !!prev.readings?.primary && prev.spec_hash === hash(spec.bytes) && prev.sub_hash === hash(sub.bytes) && prev.model === model;
  if (replayOnly && !sameInputs) throw new Error(`no saved readings for ${tag}`);
  const { sr, fresh } = await specReadingFor(spec, opts.model);
  if (sameInputs) {
    const res = await checkCompliance({ spec, submittal: sub, options: { ...opts, specReading: sr, replay: prev!.readings } });
    return { res: { ...res, cost_usd: prev!.pass2_usd, latency_ms: prev!.latency_ms }, saved: prev!, specUsd: sr.usd };
  }
  let readings: Readings = {};
  const res = await checkCompliance({ spec, submittal: sub, options: { ...opts, specReading: sr, onReadings: (r) => (readings = r) } });
  const saved: Saved = { spec_hash: hash(spec.bytes), sub_hash: hash(sub.bytes), readings, pass2_usd: res.cost_usd, spec_usd: fresh ? sr.usd : 0, latency_ms: res.latency_ms, model };
  writeFileSync(f, JSON.stringify(saved));
  return { res, saved, specUsd: sr.usd };
}

export function toRows(res: ComplianceResult): SysRow[] {
  const val = (v: unknown) => (v === undefined ? undefined : Array.isArray(v) ? v.join(" / ") : typeof v === "object" && v ? JSON.stringify(v) : String(v));
  const rows: SysRow[] = res.findings.map((f) => ({
    article_ref: f.req.article_ref, attribute: f.req.attribute, verdict: f.verdict, required_value: val(f.req.value),
    spec_quote: f.spec_source.quote, spec_page: f.spec_source.page,
    submitted_value: val(f.submitted?.value), submittal_quote: f.submitted?.source.quote, submittal_page: f.submitted?.source.page,
    confidence: f.confidence, note: [f.comparison_text, f.reason_if_not_sure, f.unverified_reason].filter(Boolean).join(" | "),
    ...(f.verified !== undefined ? { verified: f.verified } : {}),
  }));
  for (const n of res.not_checkable ?? []) rows.push({ article_ref: n.article_ref, attribute: n.text.slice(0, 80), verdict: "NOT_CHECKABLE", spec_quote: n.text, spec_page: n.page, note: n.reason });
  return rows;
}

export async function oursOutput(case_id: string, spec: string, sub: string, opts: CheckOptions = {}, replayOnly = false, system = "ours"): Promise<SysOutput> {
  const t0 = performance.now();
  try {
    const { res, saved, specUsd } = await runOurs(case_id, spec, sub, opts, replayOnly);
    return { system, case_id, model: saved.model, rows: toRows(res), cost_usd: saved.pass2_usd, latency_ms: saved.latency_ms,
      meta: { spec_usd: specUsd, summary: res.summary, manufacturer: res.manufacturer, model: res.model, replay_ms: Math.round(performance.now() - t0) } };
  } catch (e: any) {
    return { system, case_id, model: opts.model ?? "gemini-3.8-flash", rows: [], cost_usd: e?.usd ?? 0, latency_ms: Math.round(performance.now() - t0), error: String(e?.message ?? e) };
  }
}
