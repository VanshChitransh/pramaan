// Spend ledger + hard budget stops. Every paid API call: assertBudget() BEFORE, record() AFTER.
// Ledger = append-only JSONL (one line per call), so the total is just a sum and nothing is ever overwritten.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type Provider = "gemini" | "exa";

export interface LedgerEntry {
  ts: string;          // ISO timestamp
  provider: Provider;
  model: string;
  op: string;          // what the call was for, e.g. "extract_requirements"
  usd: number;
  tokens_in: number;
  tokens_out: number;  // for Gemini this includes thinking tokens (billed as output)
}

/** Hard caps in USD. Only Vansh can raise these. */
export const CAPS: Record<Provider, number> = { gemini: 25.0, exa: 3.0 };

// ponytail: on Vercel the filesystem is read-only except /tmp, and /tmp is per-instance and ephemeral,
// so this ledger only enforces caps reliably for local dev/eval runs. Production needs a provider-side budget.
export function ledgerPath(): string {
  if (process.env.PRAMAAN_LEDGER) return process.env.PRAMAAN_LEDGER;
  return process.env.VERCEL ? "/tmp/.spend/ledger.jsonl" : join(process.cwd(), ".spend", "ledger.jsonl");
}

export function readLedger(): LedgerEntry[] {
  let text: string;
  try {
    text = readFileSync(ledgerPath(), "utf8");
  } catch (e: any) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export function totalSpent(provider: Provider): number {
  return readLedger().filter((e) => e.provider === provider).reduce((s, e) => s + e.usd, 0);
}

export class BudgetExceededError extends Error {}

/** Throws if spent + estimate would reach the cap. Call before every paid request. */
// ponytail: read-then-call is not atomic; parallel processes can overshoot by one call each (~cents).
export function assertBudget(provider: Provider, estimateUsd = 0): void {
  const spent = totalSpent(provider);
  if (spent + estimateUsd >= CAPS[provider]) {
    throw new BudgetExceededError(
      `${provider} budget stop: spent $${spent.toFixed(4)} + est $${estimateUsd.toFixed(4)} ≥ cap $${CAPS[provider].toFixed(2)}. Raise the cap in core/spend.ts if this is intended.`,
    );
  }
}

export function record(e: Omit<LedgerEntry, "ts">): LedgerEntry {
  const entry: LedgerEntry = { ts: new Date().toISOString(), ...e };
  const p = ledgerPath();
  mkdirSync(dirname(p), { recursive: true });
  appendFileSync(p, JSON.stringify(entry) + "\n"); // O_APPEND: one small write per line, safe across processes
  return entry;
}

// ---------- Gemini prices ----------
// Source: https://aistudio.google.com/docs/pricing (redirected from ai.google.dev/gemini-api/docs/pricing),
// paid tier "Standard", USD per 1M tokens, read 2026-12-04. Output price includes thinking tokens.
// Input price = text/image/video (PDF pages are billed as image/text input).
type Price = { in: number; out: number; inLong?: number; outLong?: number }; // *Long = prompts > 200k tokens
const dec2026 = Date.now() < Date.parse("2027-01-01T00:00:00Z");
export const GEMINI_PRICES: Record<string, Price> = {
  // 3.8 / 3.6 Flash: $0.75/$3.75 through 2026-12-31, then $1.50/$7.50 from 2027-01-01.
  "gemini-3.8-flash": dec2026 ? { in: 0.75, out: 3.75 } : { in: 1.5, out: 7.5 },
  "gemini-3.6-flash": dec2026 ? { in: 0.75, out: 3.75 } : { in: 1.5, out: 7.5 },
  "gemini-3.5-flash-lite": { in: 0.3, out: 2.5 },
  "gemini-3.1-flash-lite": { in: 0.25, out: 1.5 },
  "gemini-3-flash-preview": { in: 0.5, out: 3.0 },
  "gemini-2.5-flash-lite": { in: 0.1, out: 0.4 },
  "gemini-3.1-pro-preview": { in: 2.0, out: 12.0, inLong: 4.0, outLong: 18.0 },
  "gemini-4-hydrogen": { in: 1.5, out: 7.5 },
  "gemini-4-neon": { in: 3.0, out: 15.0 },
  "gemini-4-carbon": { in: 4.0, out: 20.0 },
};

/** USD for one Gemini call. Unknown model → throws (we never guess a price). */
export function geminiCost(model: string, tokensIn: number, tokensOut: number): number {
  const p = GEMINI_PRICES[model];
  if (!p) throw new Error(`No price for Gemini model "${model}". Add it to GEMINI_PRICES from the pricing page.`);
  const long = tokensIn > 200_000;
  const pin = long && p.inLong ? p.inLong : p.in;
  const pout = long && p.outLong ? p.outLong : p.out;
  return (tokensIn * pin + tokensOut * pout) / 1_000_000;
}
