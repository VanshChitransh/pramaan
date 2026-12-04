import { expect, test } from "vitest";
import { fill, values } from "./fill-numbers.js";

const sys = (f1: number) => ({
  n_cases: 11, n_rows: 190, n_deviates: 50, deviates: { precision: { v: 1 }, recall: { v: f1 }, f1: { v: f1, lo: f1 - 0.1, hi: 1 }, tp: 40, fn: 10, fp: 0 },
  accuracy: { v: 0.9 }, coverage: { v: 0.85 }, invented_value_rate: 0.09, unsupported_decision_rate: 0.125, citation_validity: 0.94, cost_usd_per_case: 0.05, latency_s_p50: 60,
  not_sure: { count: 7 }, per_case: [{ rows_detail: [{ ok: true }, { ok: false }] }],
});

test("fills from the held-out group, never publishes ours before the freeze, labels a missing Claude run", () => {
  const groups = { test: { ours: sys(0.9), b1: sys(0.97) } };
  const v = values({ frozen: { at: "x" }, groups }, { scoreA: { all: 20.5, n: 36, approvedPass: "3/8", nonApproved: 18, lenient_clause_ours_not_theirs: 30 }, cost_usd: 4, comparable_to_paper: true });
  expect(fill("F1 {{OURS_F1}} [{{OURS_F1_LO}}, {{OURS_F1_HI}}], B1 unsupported {{B1_UNSUP}}, B3 {{B3_F1}}, wrong {{OURS_WRONG}}, AEC {{AEC_SCORE}}, {{VIDEO_URL}}", v))
    .toBe("F1 0.90 [0.80, 1.00], B1 unsupported 12.5%, B3 not run, wrong 1, AEC 20.5, {{VIDEO_URL}}");
  const unfrozen = values({ frozen: null, groups }, null);
  expect(unfrozen.OURS_F1).toBeUndefined();
  expect(unfrozen.B1_F1).toBe("0.97");
  expect(unfrozen.AEC_SCORE).toBeUndefined();
});
