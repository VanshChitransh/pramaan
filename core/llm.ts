// Gemini wrapper: the ONLY place that talks to the LLM. The LLM reads (extracts); our code decides.
// extractJSON = PDF/text in → JSON out, validated by a zod schema, with retries, timeout, cost + latency recorded.
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { z } from "zod";
import { apiKey } from "./keys.js";
import { assertBudget, BudgetExceededError, geminiCost, record } from "./spend.js";

/**
 * Default model ids (chosen 2026-12-04 from the live models.list + pricing page; see docs/AGENT_LOG.md).
 * flash = pipeline: "most intelligent Flash model", $0.75/$3.75 per 1M through 2026-12-31.
 * pro   = baseline: "most capable reasoning model", $4/$20 per 1M — used only for the comparison runs.
 */
export const MODELS = { flash: "gemini-3.8-flash", pro: "gemini-4-carbon" } as const;

export type InputPart = string | { pdf: Uint8Array };

export interface ExtractOptions<T> {
  model?: keyof typeof MODELS | (string & {});
  system: string;
  parts: InputPart[];
  schema: z.ZodType<T>;
  op: string;                    // ledger label, e.g. "extract_requirements"
  temperature?: number;          // default 0 (repeatable extraction)
  thinking?: keyof typeof ThinkingLevel; // e.g. "LOW"; omit for the model's default
  timeoutMs?: number;            // per attempt, default 120 s
  maxAttempts?: number;          // default 3
}

export interface ExtractResult<T> {
  data: T;
  model: string;
  usd: number;                   // summed over all billed attempts
  tokens_in: number;
  tokens_out: number;            // output + thinking tokens
  latency_ms: number;            // wall time including retries
  attempts: number;
}

let client: GoogleGenAI | undefined;
function getClient(): GoogleGenAI {
  // retryOptions.attempts=1: the SDK would otherwise retry silently; we retry ourselves so every billed attempt is recorded.
  client ??= new GoogleGenAI({ apiKey: loadKey(), httpOptions: { retryOptions: { attempts: 1 } } });
  return client;
}

const loadKey = () => apiKey("GEMINI_API_KEY"); // env, else pramaan/.env for local dev (core/keys.ts). Never logged.

/** zod → JSON Schema for Gemini's responseJsonSchema ($schema key dropped; Gemini doesn't need it). */
export function toGeminiSchema(schema: z.ZodType): object {
  const { $schema, ...rest } = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  return rest;
}

export async function extractJSON<T>(o: ExtractOptions<T>): Promise<ExtractResult<T>> {
  const model = o.model && o.model in MODELS ? MODELS[o.model as keyof typeof MODELS] : (o.model ?? MODELS.flash);
  geminiCost(model, 0, 0); // fail fast on a model we have no price for
  const maxAttempts = o.maxAttempts ?? 3;
  const contents: Part[] = o.parts.map((p) =>
    typeof p === "string" ? { text: p } : { inlineData: { mimeType: "application/pdf", data: Buffer.from(p.pdf).toString("base64") } },
  );
  const responseJsonSchema = toGeminiSchema(o.schema);

  const t0 = performance.now();
  let usd = 0, tin = 0, tout = 0, lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    assertBudget("gemini"); // throws BudgetExceededError → never retried
    try {
      const res = await getClient().models.generateContent({
        model,
        contents: [{ role: "user", parts: contents }],
        config: {
          systemInstruction: o.system,
          temperature: o.temperature ?? 0,
          responseMimeType: "application/json",
          responseJsonSchema,
          ...(o.thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel[o.thinking] } } : {}),
          abortSignal: AbortSignal.timeout(o.timeoutMs ?? 120_000),
        },
      });

      // Billed as soon as the API answered, even if the JSON turns out invalid → record before parsing.
      const u = res.usageMetadata ?? {};
      const inTok = u.promptTokenCount ?? 0;
      const outTok = (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
      const cost = geminiCost(model, inTok, outTok);
      record({ provider: "gemini", model, op: o.op, usd: cost, tokens_in: inTok, tokens_out: outTok });
      usd += cost; tin += inTok; tout += outTok;

      const text = res.text;
      if (!text) throw new RetryableError(`empty response (finishReason: ${res.candidates?.[0]?.finishReason ?? "?"})`);
      let json: unknown;
      try { json = JSON.parse(text); } catch { throw new RetryableError("response was not valid JSON"); }
      const parsed = o.schema.safeParse(json);
      if (!parsed.success) throw new RetryableError(`response failed schema: ${parsed.error.message.slice(0, 300)}`);

      return { data: parsed.data, model, usd, tokens_in: tin, tokens_out: tout, latency_ms: Math.round(performance.now() - t0), attempts: attempt };
    } catch (e) {
      lastErr = e;
      if (e instanceof BudgetExceededError || !isRetryable(e) || attempt === maxAttempts) break;
      const delay = 1000 * 2 ** (attempt - 1) * (0.75 + Math.random() * 0.5); // ~1s, 2s, 4s with jitter
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  throw Object.assign(new Error(`Gemini ${o.op} failed (${model}): ${msg}`), { cause: lastErr, usd });
}

class RetryableError extends Error {}

function isRetryable(e: unknown): boolean {
  if (e instanceof RetryableError) return true;
  if (e instanceof ApiError) return e.status === 408 || e.status === 429 || e.status >= 500;
  const name = (e as Error)?.name;
  return name === "TimeoutError" || name === "AbortError" || name === "TypeError"; // timeout / network failure
}
