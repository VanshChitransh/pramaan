import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classify, compareStated, estimateLeadTime, findStatedLeadTime, loadRows, parseCsv, parseSize } from "../leadtime.js";
import { cpm } from "../cpm.js";
import { assessRisk, fromScheduleJson } from "../risk.js";

// The golden table and the schedule hand values below were computed on the 2026-12-04 data (first 70 rows) with the
// original §3 method, so they are pinned to exactly that: they test the method, not the growing data set.
const ALL = loadRows();
const V1_ROWS = ALL.slice(0, 70);
const V1 = { query_date: "2026-12-04", rows: V1_ROWS, method: "v1" as const };
it("v1 snapshot is the original 70 rows (append-only data)", () => expect([V1_ROWS[0].row_id, V1_ROWS[69].row_id]).toEqual(["SE-01", "HO-06"]));

// Golden values: data/leadtimes_SOURCES.md §4, produced by the data agent's independent Python reference (query 2026-12-04).
const golden: [string, { value: number; unit: string } | undefined, [number, number, number] | null, string][] = [
  ["switchgear_mv", { value: 15, unit: "kV" }, [27, 56, 98], "OK"],
  ["transformer_padmount", { value: 3000, unit: "kVA" }, [43, 58, 78], "OK"],
  ["switchboard_lv", undefined, [20, 32, 39], "OK"],
  ["switchgear_lv", undefined, [35, 48, 63], "OK"],
  ["generator_diesel", { value: 3000, unit: "kW" }, [30, 72, 122], "OK"],
  ["ups", { value: 1250, unit: "kVA" }, [18, 37, 46], "OK"],
  ["ats", { value: 4000, unit: "A" }, [13, 25, 35], "OK"],
  ["busway", undefined, null, "NOT_SURE"],      // 1 publisher (indicative 22/26/43 in the reason)
  ["panelboard", undefined, null, "NOT_SURE"],  // 1 publisher
  ["sts", undefined, null, "NOT_SURE"],         // 0 publishers
];

describe("estimateLeadTime vs SOURCES.md §4 golden table", () => {
  for (const [type, size, w, status] of golden) it(`${type} ${size ? size.value + size.unit : ""}`, () => {
    const r = estimateLeadTime({ item_id: type, equipment_type: type, size }, V1);
    expect(r.status).toBe(status);
    expect(r.weeks ? [r.weeks.p10, r.weeks.p50, r.weeks.p90] : null).toEqual(w);
    if (status === "OK") expect(r.sources.every((s) => s.url && s.quote && s.row)).toBe(true);
  });
  it("single publisher shows indicative numbers only in the reason", () =>
    expect(estimateLeadTime({ item_id: "b", equipment_type: "busway" }, V1).reason_if_not_sure).toMatch(/22\/26\/43/));
  it("reports disagreeing publishers and mixed clocks", () => {
    const r = estimateLeadTime({ item_id: "g", equipment_type: "generator_diesel", size: { value: 3, unit: "MW" } }, V1);
    expect(r.weeks).toEqual({ p10: 30, p50: 72, p90: 122 }); // 3 MW = 3000 kW
    expect(r.clock_start).toBe("unstated");
    expect(r.drivers.some((d) => d.startsWith("sources disagree: skanska") || d.includes("skanska says"))).toBe(true);
    expect(r.drivers.some((d) => d.startsWith("mixed clocks"))).toBe(true);
  });
  it("free text maps to a type and size", () => {
    expect(classify("3,000 kW diesel standby generators")).toBe("generator_diesel");
    expect(classify("15 kV metal-clad MV switchgear")).toBe("switchgear_mv");
    expect(classify("800 A static transfer switches")).toBe("sts");
    expect(classify("4000 A bypass-isolation automatic transfer switches")).toBe("ats");
    expect(classify("chilled water pump")).toBeUndefined();
    expect(parseSize("2.5 MW genset")).toEqual({ value: 2500, unit: "kW" });
    expect(estimateLeadTime({ item_id: "x", description: "chilled water pump" }).status).toBe("NOT_SURE");
  });
  it("csv parser handles quotes, escaped quotes and embedded commas/newlines", () =>
    expect(parseCsv('a,b\n"x, ""y""","1\n2"\n')).toEqual([["a", "b"], ['x, "y"', "1\n2"]]));
});

describe("data/schedule.json end to end", () => {
  const j = JSON.parse(readFileSync(new URL("../../data/schedule.json", import.meta.url), "utf8"));
  const { ctx, items } = fromScheduleJson(j);
  const base = cpm(ctx.activities);
  it("baseline finish and milestone date match the file", () => {
    expect(base.finish).toBe(j.project.baseline_finish_day);
  });
  it("ROS and breaking point match the file's own baseline for every item", () => {
    for (const it of items) {
      const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, size: it.size }, V1);
      const r = assessRisk(ctx, it, lt, base);
      const b = j.procured_items.find((p: any) => p.item_id === it.item_id).baseline;
      expect([it.item_id, r.required_on_site, r.latest_safe_arrival]).toEqual([it.item_id, b.required_on_site_date, b.latest_safe_arrival_date]);
    }
  });
  it("milestone slip equals the file's hand formula max(0,(LT−baseline)·7 − float) for single items", () => {
    for (const it of items) {
      const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, size: it.size }, V1);
      if (!lt.weeks) continue;
      const p = j.procured_items.find((x: any) => x.item_id === it.item_id);
      const slack = daysFloat(p);
      const r = assessRisk(ctx, it, lt, base);
      for (const k of ["p50", "p90"] as const) expect([it.item_id, k, r.milestone_slip_days![k]]).toEqual([it.item_id, k, Math.max(0, (lt.weeks[k] - p.baseline_lead_time_weeks) * 7 - slack)]);
    }
  });
});
describe("data/schedule.json risk levels (P(miss) hand-computed from the 3-quantile CDF)", () => {
  const j = JSON.parse(readFileSync(new URL("../../data/schedule.json", import.meta.url), "utf8"));
  const { ctx, items } = fromScheduleJson(j);
  const base = cpm(ctx.activities);
  const out = Object.fromEntries(items.map((it) => {
    const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, size: it.size }, V1);
    return [it.item_id, assessRisk(ctx, it, lt, base)];
  }));
  // safe lead weeks = file's slips_milestone_if_lead_time_weeks_gt; F by hand on the P10/P50/P90 segments.
  // Re-based 2026-12-05 (integration): planner fields now reflect today's market (see the file's _label).
  const hand: Record<string, number> = {
    MVS: 1 - (0.1 + (0.4 * (49 - 27)) / (56 - 27)),         // 0.597
    GEN: 1 - (0.5 + (0.4 * (92.571 - 72)) / (122 - 72)),    // 0.335
    PMT: 1 - (0.9 + (0.1 * (82.571 - 78)) / ((78 - 58) / 4)), // 0.009: upper tail past P90 (slope continues to F=1)
    LVS: 0, UPS: 0, ATS: 0,                                   // breaking point beyond the CDF's upper tail
  };
  it("P(miss) per item", () => { for (const [id, p] of Object.entries(hand)) expect([id, out[id].p_miss]).toEqual([id, expect.closeTo(p, 2)]); });
  it("levels: the late-but-safe ATS is NOT at the 5×-uncertain generator's level", () => {
    expect(Object.fromEntries(Object.entries(out).map(([k, r]) => [k, r.risk_level]))).toEqual(
      { MVS: "CRITICAL", GEN: "HIGH", UPS: "LOW", PMT: "LOW", LVS: "MEDIUM", ATS: "MEDIUM", STS: null });
    expect(out.ATS.arrival_state!.p50).toBe("LATE_BUT_SAFE");
    expect(out.ATS.p_miss).toBe(0);
    expect(out.LVS.risk_rule).toMatch(/free float/);
  });
});

// float between planned arrival and the breaking point, from the file's baseline block
const daysFloat = (p: any) => p.baseline.latest_safe_arrival_day - p.baseline.planned_arrival_day;

describe("v3 (shipped) method on the current data", () => {
  const q = (type: string, size?: { value: number; unit: string }) => estimateLeadTime({ item_id: type, equipment_type: type, size }, { query_date: "2026-12-04" });
  it("a size below every published band is NOT_SURE, not a guess", () => {
    const r = q("generator_diesel", { value: 200, unit: "kW" });
    expect(r.status).toBe("NOT_SURE");
    expect(r.reason_if_not_sure).toMatch(/smallest published size band starts at/);
  });
  it("a size above every published band falls back to unsized rows and says so", () => {
    const r = q("switchgear_lv", { value: 5000, unit: "A" });
    expect(r.status).toBe("OK");
    expect(r.drivers.some((d) => d.includes("above the largest published band"))).toBe(true);
  });
  it("range is ordered and wider than v1 (train-fitted widening)", () => {
    const r = q("switchgear_mv", { value: 15, unit: "kV" }).weeks!;
    expect(r.p10).toBeLessThanOrEqual(r.p50);
    expect(r.p50).toBeLessThanOrEqual(r.p90);
    const v1 = estimateLeadTime({ item_id: "m", equipment_type: "switchgear_mv", size: { value: 15, unit: "kV" } }, { query_date: "2026-12-04", method: "v1" }).weeks!;
    expect(r.p90 - r.p10).toBeGreaterThan(v1.p90 - v1.p10);
  });
});

describe("vendor-stated lead time from the submittal (regex, quote-gated)", () => {
  it("finds a weeks range with its clock and the exact sentence", () => {
    const f = findStatedLeadTime(["Warranty: 18 months from shipment.", "Lead time: 16-18 weeks ARO for standard units."], "sub.pdf");
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ weeks: { low: 16, high: 18 }, clock_start: "ARO" });
    expect(f[0].source).toMatchObject({ doc: "sub.pdf", page: 2, verified: true });
    expect("Lead time: 16-18 weeks ARO for standard units.").toContain(f[0].source.quote);
  });
  it("ignores warranty, battery runtime and quote validity numbers", () =>
    expect(findStatedLeadTime(["Battery runtime 5 minutes. Quote valid for 30 days. Warranty 24 months."], "s")).toEqual([]));
  it("flags a vendor figure below the market P10 as optimistic", () => {
    const lt = estimateLeadTime({ item_id: "m", equipment_type: "switchgear_mv", size: { value: 15, unit: "kV" } }, { query_date: "2026-12-04" });
    const v = compareStated(lt, ["Equipment ships in 12 weeks after approval of drawings."], "sub.pdf")!;
    expect(v.vs_market).toBe("BELOW_MARKET_P10");
    expect(v.clock_start).toBe("after_approval");
    expect(v.note).toMatch(/12/);
  });
  it("two different stated values → CONFLICT, no single number", () => {
    const lt = estimateLeadTime({ item_id: "m", equipment_type: "switchgear_mv", size: { value: 15, unit: "kV" } }, { query_date: "2026-12-04" });
    const v = compareStated(lt, ["Lead time 20 weeks ARO.", "Shipment: 30 weeks after receipt of order."], "s")!;
    expect(v.vs_market).toBe("CONFLICT");
    expect(v.weeks).toBeNull();
  });
  it("no stated lead time → undefined (nothing added to the result)", () =>
    expect(compareStated(estimateLeadTime({ item_id: "a", equipment_type: "ats" }), ["Rated 4000 A, 480 V."], "s")).toBeUndefined());
});
