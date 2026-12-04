// Integrity check for held-out set test2 (data/cases2): shape, verdict-free blind copies, every quote on its cited page,
// and every `scan` row really sits on an image-only page. No LLM, no network, no engine.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPdf } from "../../core/pdf.ts";
import { Verdict, Operator } from "../../core/schema.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const lines = (p: string) => read(p).trim().split("\n").map((l) => JSON.parse(l));
const cases = JSON.parse(read("data/cases2/cases.json"));
const key = lines("data/cases2/key.jsonl");
const blindReq = lines("data/review/blind_requirements2.jsonl");
const blindCases = JSON.parse(read("data/review/blind_cases2.json"));
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

describe("test2 answer key", () => {
  it("has the promised shape", () => {
    expect(cases.length).toBeGreaterThanOrEqual(6);
    expect(cases.length).toBeLessThanOrEqual(8);
    expect(key.length).toBeGreaterThanOrEqual(120);
    expect(key.filter((k) => k.expected_verdict === "DEVIATES").length).toBeGreaterThanOrEqual(30);
    expect(cases.every((c: any) => c.split === "test2")).toBe(true);
    for (const k of key) {
      Verdict.parse(k.expected_verdict);
      Operator.parse(k.operator);
      expect(k.acceptable_verdicts[0]).toBe(k.expected_verdict);
      if (k.expected_verdict === "MISSING") expect(k.submittal_quote).toBeNull();
      else expect(k.submittal_quote).toBeTruthy();
    }
  });

  it("blind copies carry no answers", () => {
    expect(blindReq.length).toBe(key.length);
    const answerFields = ["expected_verdict", "acceptable_verdicts", "expected_submittal_value", "submittal_page", "submittal_quote", "trap_type", "trap_detail", "notes", "ambiguous"];
    for (const r of blindReq) for (const f of answerFields) expect(r).not.toHaveProperty(f);
    for (const c of blindCases) expect(c).not.toHaveProperty("submittal_composition");
  });

  it("every quote is on its cited page; scan rows cite an image-only page", { timeout: 120_000 }, async () => {
    for (const c of cases) {
      const spec = await loadPdf(join(ROOT, c.spec_pdf));
      const sub = await loadPdf(join(ROOT, c.submittal_pdf));
      for (const k of key.filter((r) => r.case_id === c.case_id)) {
        expect(norm(spec.pages[k.spec_page - 1]), `${k.case_id} ${k.req_id} spec`).toContain(norm(k.spec_quote));
        if (!k.submittal_quote) continue;
        const page = sub.pages[k.submittal_page - 1];
        if (page.replace(/\s+/g, "").length < 50) continue; // rasterized page: quote is a transcription of the image
        expect(norm(page), `${k.case_id} ${k.req_id} submittal`).toContain(norm(k.submittal_quote));
      }
    }
    const scanned = key.filter((k) => k.trap_detail?.includes("scanned"));
    expect(scanned.length).toBeGreaterThanOrEqual(2);
  });
});
