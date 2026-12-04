// B1 / B2: a raw model given BOTH PDFs and ONE fair prompt; same verdict definitions and output schema as ours.
// No decomposition pipeline, no quote gate, no unit code, no second reading. Temperature 0, model's default thinking.
// The prompt text lives in eval/baselines/PROMPT.md (shared with the manual Claude baseline) and is logged with every output.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { extractJSON, MODELS } from "../../core/llm.js";
import { loadPdf } from "../../core/pdf.js";
import { ROOT, type SysOutput } from "../lib.js";

export const PROMPT = readFileSync(join(ROOT, "eval/baselines/PROMPT.md"), "utf8").split("<!-- PROMPT START -->")[1].split("<!-- PROMPT END -->")[0].trim();

export const RowSchema = z.object({
  article_ref: z.string(),
  attribute: z.string(),
  required_value: z.string(),
  spec_quote: z.string(),
  spec_page: z.int(),
  verdict: z.enum(["COMPLIES", "DEVIATES", "MISSING", "NOT_SURE"]),
  submitted_value: z.string(),
  submittal_quote: z.string(),
  submittal_page: z.int(),
  reason: z.string(),
});
export const OutSchema = z.object({ requirements: z.array(RowSchema) });

export async function rawLlm(system: string, model: keyof typeof MODELS, case_id: string, specPath: string, subPath: string): Promise<SysOutput> {
  const [spec, sub] = await Promise.all([loadPdf(specPath), loadPdf(subPath)]);
  const t0 = performance.now();
  try {
    const r = await extractJSON({
      model, op: `baseline_${system}`, system: PROMPT, schema: OutSchema, timeoutMs: 600_000, maxAttempts: 2,
      parts: ["DOCUMENT 1: SPECIFICATION SECTION (PDF)", { pdf: spec.bytes }, "DOCUMENT 2: SUBMITTAL (PDF)", { pdf: sub.bytes }, "Review the submittal against the specification now. Return the JSON."],
    });
    return {
      system, case_id, model: r.model, cost_usd: r.usd, latency_ms: r.latency_ms, meta: { tokens_in: r.tokens_in, tokens_out: r.tokens_out, attempts: r.attempts, prompt_file: "eval/baselines/PROMPT.md" },
      rows: r.data.requirements.map((x) => ({
        article_ref: x.article_ref, attribute: x.attribute, verdict: x.verdict, required_value: x.required_value,
        spec_quote: x.spec_quote, spec_page: x.spec_page || undefined,
        submitted_value: x.submitted_value || undefined, submittal_quote: x.submittal_quote || undefined, submittal_page: x.submittal_page || undefined,
        note: x.reason,
      })),
    };
  } catch (e: any) {
    return { system, case_id, model: MODELS[model], rows: [], cost_usd: e?.usd ?? 0, latency_ms: Math.round(performance.now() - t0), error: String(e?.message ?? e) };
  }
}
