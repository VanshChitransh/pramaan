import { expect, test } from "vitest";
import { bootstrap, counts, matchCase, normRef, prf, type KeyRow, type SysRow } from "./lib.js";

const k = (o: Partial<KeyRow>): KeyRow => ({ case_id: "X", req_id: "R1", article_ref: "2.2.1.a", attribute: "system voltage", operator: "=", req_value: "480Y/277", spec_page: 1,
  expected_verdict: "COMPLIES", trap_type: "clean", trap_detail: null, ambiguous: false, spec_quote: "Voltage rating: 480Y/277 volts AC, three-phase, 4-wire.", submittal_quote: "", acceptable_verdicts: ["COMPLIES"], notes: "", ...o });

test("normRef: parentheses, case, trailing dots", () => {
  expect(normRef("2.2.2.2.a(1)")).toBe("2.2.2.2.a.1");
  expect(normRef("Part 2.01.B.")).toBe("2.01.b");
});

test("matching picks the row with the same quote and attribute; unrelated rows stay extra", () => {
  const rows: SysRow[] = [
    { article_ref: "2.2.1.a", attribute: "phase", verdict: "COMPLIES", spec_quote: "Voltage rating: 480Y/277 volts AC, three-phase, 4-wire.", required_value: "3-phase" },
    { article_ref: "2.2.1.a", attribute: "system voltage", verdict: "DEVIATES", spec_quote: "Voltage rating: 480Y/277 volts AC, three-phase, 4-wire.", required_value: "480Y/277V" },
    { article_ref: "3.1", attribute: "installation", verdict: "MISSING", spec_quote: "Install per manufacturer." },
  ];
  const { pairs, extra } = matchCase([k({})], rows);
  expect(pairs[0].r?.attribute).toBe("system voltage");
  expect(extra.map((e) => e.article_ref)).toEqual(["2.2.1.a", "3.1"]);
  expect(matchCase([k({ article_ref: "9.9", spec_quote: "nothing alike here", attribute: "zzz" })], rows).pairs[0].r).toBeUndefined();
});

test("deviates precision/recall use acceptable verdicts; bootstrap brackets the point", () => {
  const c = counts([
    { k: k({ expected_verdict: "DEVIATES", acceptable_verdicts: ["DEVIATES"] }), pred: "DEVIATES" },  // TP
    { k: k({ expected_verdict: "DEVIATES", acceptable_verdicts: ["DEVIATES", "NOT_SURE"] }), pred: "NOT_SURE" }, // FN (acceptable, but not a catch)
    { k: k({}), pred: "DEVIATES" },                                                                       // FP
    { k: k({ expected_verdict: "NOT_SURE", acceptable_verdicts: ["NOT_SURE", "DEVIATES"] }), pred: "DEVIATES" }, // neither
  ]);
  expect([c.tp, c.fp, c.fn, c.correct]).toEqual([1, 1, 1, 3]);
  expect(prf(c).f1).toBeCloseTo(0.5);
  const b = bootstrap([c, { ...c, tp: 0 }], (x) => prf(x).recall);
  expect(b.lo).toBeLessThanOrEqual(b.v); expect(b.hi).toBeGreaterThanOrEqual(b.v);
});
