import { describe, expect, it } from "vitest";
import { addDays } from "../cpm.js";
import { assessRisk, leadCdf, type RiskContext } from "../risk.js";
import type { LeadTime, Source } from "../schema.js";

// Tiny hand-worked network (calendar days from 2027-01-04):
// SITE 0–60 → SHELL 60–180 → SWGR install 180–200 (critical) and GEN install 180–195 (TF 5, FF 5) → COMM 200–230 → ENERGIZE (milestone) at 230.
const START = "2027-01-04";
const src = (quote: string): Source => ({ doc: "fixture", quote, verified: true });
const ctx: RiskContext = {
  start_date: START,
  milestone_id: "ENERGIZE",
  milestone_name: "Energization",
  mw: 10,
  usd_per_mw_day: { value: 1000, source: src("fixture $/MW/day") },
  resubmittal_days: { value: 21, source: src("fixture review cycle") },
  activities: [
    { id: "SITE", duration: 60 },
    { id: "SHELL", duration: 120, preds: ["SITE"] },
    { id: "SWGR", duration: 20, preds: ["SHELL"] },
    { id: "GEN", duration: 15, preds: ["SHELL"] },
    { id: "COMM", duration: 30, preds: ["SWGR", "GEN"] },
    { id: "ENERGIZE", duration: 0, preds: ["COMM"] },
  ],
};
const lt = (p10: number, p50: number, p90: number): LeadTime => ({
  item_id: "x", equipment_type: "t", weeks: { p10, p50, p90 }, clock_start: "ARO", drivers: [], sources: [src("fixture lead time")], status: "OK",
});
const D180 = addDays(START, 180); // planned start of SWGR and GEN = 2027-07-03

describe("assessRisk", () => {
  it("late-but-safe: generator 3 days late at P90 inside 5 days float → LOW, zero milestone slip", () => {
    const order = addDays(D180, 3 - 98); // P90 = 14 wk = 98 days → arrives D180 + 3
    const r = assessRisk(ctx, { item_id: "GEN-1", activity_id: "GEN", order_date: order }, lt(10, 12, 14));
    expect(r.total_float_days).toBe(5);
    expect(r.required_on_site).toBe(D180);                  // ROS = planned (early) start of the install activity
    expect(r.latest_safe_arrival).toBe(addDays(START, 185)); // breaking point = late start
    expect(r.slip_days!.p90).toBe(3);                         // 3 days late vs plan …
    expect(r.expected_arrival!.p90).toBe(addDays(D180, 3));
    expect(r.arrival_state!.p90).toBe("LATE_BUT_SAFE");
    expect(r.milestone_slip_days).toEqual({ p10: 0, p50: 0, p90: 0 });
    expect(r.slip_days).toEqual({ p50: 0, p90: 3 });         // … but the milestone does not move
    expect(r.risk_level).toBe("LOW");
    expect(r.cost_of_delay_usd).toEqual({ p50: 0, p90: 0 });
  });

  it("critical item: switchgear 4 days late at P50 → milestone slips exactly 4 days, CRITICAL, $ = 4 × 1000 × 10", () => {
    const order = addDays(D180, 4 - 84); // P50 = 12 wk = 84 days → arrives 4 days after ROS (ROS = ES, zero float)
    const r = assessRisk(ctx, { item_id: "SWGR-1", activity_id: "SWGR", order_date: order }, lt(10, 12, 14));
    expect(r.on_critical_path).toBe(true);
    expect(r.required_on_site).toBe(D180);
    expect(r.slip_days).toEqual({ p50: 4, p90: 18 });
    expect(r.milestone_slip_days).toEqual({ p10: 0, p50: 4, p90: 18 });
    expect(r.risk_level).toBe("CRITICAL");
    expect(r.cost_of_delay_usd).toEqual({ p50: 40_000, p90: 180_000 });
    // explanation is built from the same numbers
    expect(r.explanation).toContain("Energization slips 4 days");
    expect(r.explanation).toContain("$40,000 at P50");
  });

  it("HIGH at 25% ≤ P(miss) < 50%: safe lead 13 wk on a 10/12/14 CDF → F = 0.7 → P(miss) 30%", () => {
    const r = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: addDays(START, 180 - 91) }, lt(10, 12, 14));
    expect(r.p_miss).toBeCloseTo(0.3, 3);
    expect([r.risk_level, r.risk_rule]).toEqual(["HIGH", "P(miss) 30% ≥ 25%"]);
    expect(r.explanation).toContain("30% chance");
  });

  it("P(miss) on the critical case = 1 − F(80/7 wk) = 61.4%; late-but-safe case 4.3% → LOW", () => {
    const crit = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: addDays(D180, 4 - 84) }, lt(10, 12, 14));
    expect(crit.p_miss).toBeCloseTo(1 - (0.1 + 0.4 * (80 / 7 - 10) / 2), 3);
    const safe = assessRisk(ctx, { item_id: "G", activity_id: "GEN", order_date: addDays(D180, 3 - 98) }, lt(10, 12, 14));
    expect(safe.p_miss).toBeCloseTo(1 - (0.9 + 0.1 * (100 / 7 - 14) / 0.5), 3);
  });

  it("leadCdf: piecewise-linear through the quantiles with short linear tails", () => {
    const F = leadCdf({ p10: 10, p50: 20, p90: 40 });
    expect([F(7.4), F(7.5), F(10), F(15), F(20), F(30), F(40), F(45), F(46)]).toEqual([0, 0, 0.1, 0.30000000000000004, 0.5, 0.7, 0.9, 1, 1]);
  });

  it("breaking point (binary search over CPM) equals LS(install) − buffer when the milestone is the project finish", () => {
    for (const [a, ls] of [["SWGR", 180], ["GEN", 185], ["SHELL", 60]] as const) {
      const r = assessRisk(ctx, { item_id: a, activity_id: a, order_date: START, install_buffer_days: 2 }, lt(1, 2, 3));
      expect(r.latest_safe_arrival).toBe(addDays(START, ls - 2));
    }
    // order placed late (already past the breaking point) — the search must still find the right date
    const late = assessRisk(ctx, { item_id: "G", activity_id: "GEN", order_date: addDays(START, 300) }, lt(1, 2, 3));
    expect(late.latest_safe_arrival).toBe(addDays(START, 185));
  });

  it("install buffer moves ROS earlier", () => {
    const r = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START, install_buffer_days: 7 }, lt(1, 2, 3));
    expect(r.required_on_site).toBe(addDays(D180, -7));
  });

  it("unsourced lead time → NOT_SURE, no arrival, no risk level", () => {
    const none: LeadTime = { ...lt(1, 1, 1), weeks: null, status: "NOT_SURE", sources: [], reason_if_not_sure: "fewer than 2 independent sources" };
    const r = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START }, none);
    expect([r.status, r.risk_level, r.expected_arrival]).toEqual(["NOT_SURE", null, null]);
    expect(r.required_on_site).toBe(D180); // the need date is still known and reported
  });

  it("DEVIATES adds the sourced resubmittal days to every arrival", () => {
    const base = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START }, lt(10, 12, 14));
    const dev = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START, compliance: "DEVIATES" }, lt(10, 12, 14));
    for (const k of ["p10", "p50", "p90"] as const) expect(dev.expected_arrival![k]).toBe(addDays(base.expected_arrival![k], 21));
    expect(dev.sources.map((s) => s.quote)).toContain("fixture review cycle");
  });

  it("after_approval clock without an approval date → NOT_SURE (never defaults a date)", () => {
    const r = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START }, { ...lt(1, 2, 3), clock_start: "after_approval" });
    expect(r.status).toBe("NOT_SURE");
  });

  it("weeks round up to whole days (46.4 wk = 325 days)", () => {
    const r = assessRisk(ctx, { item_id: "S", activity_id: "SWGR", order_date: START }, lt(46.4, 46.4, 46.4));
    expect(r.expected_arrival!.p50).toBe(addDays(START, 325));
  });
});
