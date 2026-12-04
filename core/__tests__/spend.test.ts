import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { assertBudget, BudgetExceededError, CAPS, geminiCost, readLedger, record, totalSpent } from "../spend.js";

beforeEach(() => {
  process.env.PRAMAAN_LEDGER = join(mkdtempSync(join(tmpdir(), "pramaan-spend-")), "ledger.jsonl");
});

const entry = (provider: "gemini" | "exa", usd: number) =>
  ({ provider, model: "m", op: "test", usd, tokens_in: 0, tokens_out: 0 });

test("empty ledger → zero spent, budget ok", () => {
  expect(totalSpent("gemini")).toBe(0);
  expect(() => assertBudget("gemini")).not.toThrow();
});

test("gemini and exa stop at their CAPS, providers counted separately", () => {
  record(entry("gemini", CAPS.gemini - 0.01));
  expect(() => assertBudget("gemini")).not.toThrow();
  expect(() => assertBudget("gemini", 0.02)).toThrow(BudgetExceededError); // estimate would cross the cap
  record(entry("gemini", 0.01));                                            // now exactly at the cap
  expect(() => assertBudget("gemini")).toThrow(BudgetExceededError);
  expect(() => assertBudget("exa")).not.toThrow();                          // gemini spend doesn't count for exa
  record(entry("exa", CAPS.exa));
  expect(() => assertBudget("exa")).toThrow(/exa budget stop/);
  expect(readLedger()).toHaveLength(3);
});

test("geminiCost uses per-1M prices incl. long-prompt tier; unknown model throws", () => {
  expect(geminiCost("gemini-4-carbon", 1_000_000, 1_000_000)).toBeCloseTo(24);
  expect(geminiCost("gemini-3.1-pro-preview", 300_000, 0)).toBeCloseTo(1.2); // >200k → $4/M
  expect(() => geminiCost("gemini-made-up", 1, 1)).toThrow(/No price/);
});
