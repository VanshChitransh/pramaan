// Integrity check for the answer key: every quote sits on the page the key cites, in the PDF the case points to.
// Catches a stale key after someone edits a case or rebuilds PDFs. No LLM, no network.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPdf } from "../../core/pdf.ts";
import { Verdict, Operator } from "../../core/schema.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const cases = JSON.parse(readFileSync(join(ROOT, "data/cases/cases.json"), "utf8"));
const key = readFileSync(join(ROOT, "data/cases/key.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

describe("test-case answer key", () => {
  it("has the promised shape", () => {
    expect(cases.length).toBeGreaterThanOrEqual(12);
    expect(key.length).toBeGreaterThanOrEqual(240);
    expect(key.filter((k) => k.expected_verdict === "DEVIATES").length).toBeGreaterThanOrEqual(60);
    expect(cases.filter((c: any) => c.hidden).every((c: any) => c.split === "test")).toBe(true);
    expect(cases.filter((c: any) => c.hidden).length).toBe(3);
    for (const k of key) {
      Verdict.parse(k.expected_verdict);
      Operator.parse(k.operator);
      expect(k.acceptable_verdicts[0]).toBe(k.expected_verdict);
      if (k.expected_verdict === "MISSING") expect(k.submittal_quote).toBeNull();
      else expect(k.submittal_quote).toBeTruthy();
    }
  });

  it("every quote is on its cited page", { timeout: 120_000 }, async () => {
    for (const c of cases) {
      const spec = await loadPdf(join(ROOT, c.spec_pdf));
      const sub = await loadPdf(join(ROOT, c.submittal_pdf));
      for (const k of key.filter((r) => r.case_id === c.case_id)) {
        expect(norm(spec.pages[k.spec_page - 1]), `${k.case_id} ${k.req_id} spec`).toContain(norm(k.spec_quote));
        if (k.submittal_quote && !sub.isLikelyScanned[k.submittal_page - 1])
          expect(norm(sub.pages[k.submittal_page - 1]), `${k.case_id} ${k.req_id} submittal`).toContain(norm(k.submittal_quote));
      }
    }
  });
});
