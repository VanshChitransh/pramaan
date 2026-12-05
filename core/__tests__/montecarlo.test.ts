import { describe, expect, it } from "vitest";
import { addDays, cpm } from "../cpm.js";
import { leadCdf, assessRisk, type RiskContext, type ProcuredItem } from "../risk.js";
import { leadQuantile, monteCarlo, pertDraw, rng } from "../montecarlo.js";
import type { LeadTime } from "../schema.js";

const START = "2027-01-04";
const src = { doc: "fixture", quote: "q", verified: true };
// SITE 0–60 → X (20) and Y (20) in parallel, both critical → END. A late X or a late Y each moves END.
const ctx: RiskContext = {
  start_date: START, milestone_id: "END",
  activities: [
    { id: "SITE", duration: 60 }, { id: "X", duration: 20, preds: ["SITE"] }, { id: "Y", duration: 20, preds: ["SITE"] }, { id: "END", duration: 0, preds: ["X", "Y"] },
  ],
};
const lt = (id: string): LeadTime => ({ item_id: id, equipment_type: "t", weeks: { p10: 10, p50: 12, p90: 14 }, clock_start: "ARO", drivers: [], sources: [src], status: "OK" });
// Ordered so the P50 lead (84 d) lands exactly on ROS (day 60): each item alone misses with P = P(w > 12) = 0.5 exactly.
const items: ProcuredItem[] = ["X", "Y"].map((id) => ({ item_id: id, activity_id: id, order_date: addDays(START, 60 - 84) }));
const leads = new Map(items.map((i) => [i.item_id, lt(i.item_id)]));
const base = cpm(ctx.activities);
const results = items.map((i) => assessRisk(ctx, i, leads.get(i.item_id)!, base));

describe("monteCarlo", () => {
  it("inverse CDF is the inverse of risk.ts leadCdf", () => {
    const w = { p10: 10, p50: 20, p90: 40 }, F = leadCdf(w);
    for (const u of [0.01, 0.1, 0.3, 0.5, 0.77, 0.9, 0.99]) expect(F(leadQuantile(w, u))).toBeCloseTo(u, 9);
  });

  it("deterministic: same seed → identical result", () => {
    expect(monteCarlo(ctx, items, leads, results, base, { n: 500 })).toEqual(monteCarlo(ctx, items, leads, results, base, { n: 500 }));
  });

  it("each item's MC miss rate matches the analytic P(miss) (0.5) within 4 standard errors", () => {
    expect(results.map((r) => r.p_miss)).toEqual([0.5, 0.5]);
    const m = monteCarlo(ctx, items, leads, results, base, { n: 4000 });
    const se = Math.sqrt(0.25 / 4000);
    for (const p of m.per_item) expect(Math.abs(p.p_past_breaking_point - 0.5)).toBeLessThan(4 * se);
  });

  it("merge bias: two independent 50% items on merging paths → milestone slips ~75%, not 50%; fully correlated → ~50%", () => {
    const ind = monteCarlo(ctx, items, leads, results, base, { n: 4000 });
    const com = monteCarlo(ctx, items, leads, results, base, { n: 4000, correlation: "comonotonic" });
    const se = Math.sqrt(0.75 * 0.25 / 4000);
    expect(Math.abs(ind.p_milestone_slips - 0.75)).toBeLessThan(4 * se);
    expect(Math.abs(com.p_milestone_slips - 0.5)).toBeLessThan(4 * Math.sqrt(0.25 / 4000));
  });

  it("beta-PERT sampler: Hillier & Lieberman's mean critical path has mean 44 and variance 9 (Table 22.6)", () => {
    // o/m/p of A,B,C,E,F,J,L,N from Table 22.4 (weeks)
    const path = [[1, 2, 3], [2, 3.5, 8], [6, 9, 18], [1, 4.5, 5], [4, 4, 10], [3, 9, 9], [1, 5.5, 7], [5, 5.5, 9]];
    const r = rng(7), n = 40000, xs: number[] = [];
    for (let i = 0; i < n; i++) xs.push(path.reduce((s, [o, m, p]) => s + pertDraw(r, o, m, p), 0));
    const mean = xs.reduce((a, b) => a + b, 0) / n, v = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    expect(mean).toBeCloseTo(44, 1);
    // Beta-PERT's true variance is not exactly ((p−o)/6)² (PERT's approximation), so allow 10%.
    expect(Math.abs(v - 9) / 9).toBeLessThan(0.1);
  });
});
