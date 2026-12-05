import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeCalendar } from "../calendar.js";
import { cpm } from "../cpm.js";
import { assessRisk, fromScheduleJson } from "../risk.js";
import { importCsv, importMspdi, parsePredToken, resolveSchedule } from "../schedule_import.js";
import type { LeadTime } from "../schema.js";

const samples = join(import.meta.dirname, "../../data/schedule_samples");
const csv = readFileSync(join(samples, "sample_schedule.csv"), "utf8");
const MONFRI = { start_date: "2027-01-04", calendar: "working_days" as const, weekend: ["Sat", "Sun"] };

describe("working-day calendar", () => {
  const c = makeCalendar("2027-01-04", { weekend: [0, 6] }); // Mon 4 Jan 2027
  it("offset ↔ date skips weekends", () => {
    expect([c.toDate(0), c.toDate(4), c.toDate(5), c.toDate(130)]).toEqual(["2027-01-04", "2027-01-08", "2027-01-11", "2027-07-05"]);
    expect([c.toDate(-1), c.toOffsetCeil("2027-01-03"), c.toOffsetCeil("2026-12-31")]).toEqual(["2027-01-01", 0, -2]);
  });
  it("gear arriving on a Saturday is usable Monday", () => expect(c.toOffsetCeil("2027-01-09")).toBe(c.toOffsetCeil("2027-01-11")));
  it("rejects a start on a non-working day", () => expect(() => makeCalendar("2027-01-02", { weekend: [0, 6] })).toThrow(/not a working day/));
});

describe("CSV import", () => {
  it("predecessor tokens", () => {
    expect(parsePredToken("A20FS+5")).toEqual({ id: "A20", type: "FS", lag_days: 5 });
    expect(parsePredToken("A30SS-2")).toEqual({ id: "A30", type: "SS", lag_days: -2 });
    expect(parsePredToken("B1FF+3days")).toEqual({ id: "B1", type: "FF", lag_days: 3 });
    expect(parsePredToken("M0")).toEqual({ id: "M0", type: "FS", lag_days: 0 });
    expect(parsePredToken("A20FS+5w")).toHaveProperty("error");
  });

  it("sample (Mon–Fri): hand-worked CPM, items from columns, honest warnings", () => {
    const r = importCsv(csv, MONFRI);
    expect(r.status).toBe("OK");
    expect(r.schedule!.project.milestone_id).toBe("M90");                          // inferred: the only network end …
    expect(r.issues.map((i) => i.code)).toContain("MILESTONE_INFERRED");            // … and said so
    expect(r.issues.find((i) => i.code === "ITEM_NO_CLOCK_DATE")?.message).toMatch(/UPS/);
    const { ctx, items } = fromScheduleJson(r.schedule as any);
    const c = cpm(ctx.activities);
    // Hand-worked (working days): A30 SS+20 → 50–75; GEN A10 FS+40 → 70–78; SWGR max(75, 90) → 90–100;
    // A50 max(SWGR 100, UPS 81, GEN FF+5 → 83−20 = 63) → 100–120; M90 130. GEN LF = LF(A50) − 5 = 115 → TF 37.
    expect([c.finish, c.acts["A30"].ES, c.acts["SWGR-INS"].ES, c.acts["A50"].ES, c.acts["GEN-INS"].total_float, c.acts["UPS-INS"].total_float, c.acts["A30"].total_float])
      .toEqual([130, 50, 90, 100, 37, 19, 15]);
    expect(items.map((i) => i.item_id)).toEqual(["GEN", "SWGR", "UPS"]);
    expect(ctx.calendar!.toDate(c.finish)).toBe("2027-07-05");
  });

  it("working-day risk: ROS, breaking point, late-but-safe and milestone slip in calendar days (hand-worked)", () => {
    const { ctx, items } = fromScheduleJson(importCsv(csv, MONFRI).schedule as any);
    const gen = items.find((i) => i.item_id === "GEN")!;
    const lt: LeadTime = { item_id: "GEN", equipment_type: "t", weeks: { p10: 10, p50: 20, p90: 30 }, clock_start: "ARO", drivers: [], sources: [{ doc: "fixture", quote: "q", verified: true }], status: "OK" };
    const r = assessRisk(ctx, gen, lt);
    expect(r.required_on_site).toBe("2027-04-12");      // offset 70 = 14 weeks after Mon 4 Jan
    expect(r.latest_safe_arrival).toBe("2027-06-02");   // LS 107 = 21 weeks + 2 working days
    expect(r.expected_arrival).toEqual({ p10: "2027-02-09", p50: "2027-04-20", p90: "2027-06-29" }); // order 2026-12-01 + 70/140/210 calendar days
    expect(r.arrival_state).toEqual({ p10: "ON_TIME", p50: "LATE_BUT_SAFE", p90: "SLIPS_MILESTONE" });
    // P90 lands Tue 29 Jun = offset 126 → GEN 126–134 → A50 FF+5 → 119–139 → M90 149 (Fri 30 Jul) vs 130 (Mon 5 Jul) = 25 calendar days.
    expect(r.milestone_slip_days).toEqual({ p10: 0, p50: 0, p90: 25 });
    expect(r.explanation).toContain("37 working days total float");
  });

  it("never guesses: no calendar / no start / no weekend → NOT_SURE with the reason", () => {
    expect(importCsv(csv, { start_date: "2027-01-04" }).issues.map((i) => i.code)).toContain("CALENDAR_NOT_STATED");
    expect(importCsv(csv, { calendar: "calendar_days" }).issues.map((i) => i.code)).toContain("NO_START_DATE");
    const r = importCsv(csv, { start_date: "2027-01-04", calendar: "working_days" });
    expect([r.status, r.schedule, r.issues.some((i) => i.code === "WEEKEND_NOT_STATED")]).toEqual(["NOT_SURE", null, true]);
  });

  it("reports the loop itself, dangling predecessors and open ends", () => {
    const bad = "id,duration,predecessors\nS,0,\nA,5,S;C\nB,3,A\nC,2,B\nD,4,Z9\nE,1,S\nF,2,";
    const r = importCsv(bad, { start_date: "2027-01-04", calendar: "calendar_days", milestone_id: "E" });
    expect(r.status).toBe("NOT_SURE");
    expect(r.issues.find((i) => i.code === "LOOP")?.message).toBe("logic loop: A → B → C → A");
    expect(r.issues.find((i) => i.code === "DANGLING_PREDECESSOR")?.message).toMatch(/"D" lists predecessor "Z9"/);
    expect(r.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["OPEN_START", "OPEN_END"]));
  });
});

describe("MS Project XML (MSPDI)", () => {
  // A real MS Project 2007 file (MPXJ test suite, mspdirelations.xml): FS, SS+1d, FF, SF links on a Mon–Fri calendar.
  // MS Project's OWN computed EarlyStart / LateStart / TotalSlack / FreeSlack are in the file; we must match them.
  const xml = readFileSync(join(samples, "mpxj_mspdirelations.xml"), "utf8");
  it("reads calendar, durations, all four link types and reproduces MS Project's dates and slack", () => {
    const r = importMspdi(xml);
    expect(r.status).toBe("OK");
    expect(r.schedule!.project.start_date).toBe("2006-09-21");
    expect(r.schedule!.project.working_calendar!.weekend.sort()).toEqual([0, 6]);
    expect(r.schedule!.activities.map((a) => a.predecessors.map((p) => `${p.id}${p.type}${p.lag_days}`).join())).toEqual(["", "1FS0", "2SS1", "3FF0", "4SF0"]);
    const { ctx } = fromScheduleJson(r.schedule as any);
    const c = cpm(ctx.activities);
    const msp = [...xml.matchAll(/<Task>([\s\S]*?)<\/Task>/g)].map((m) => m[1]).filter((t) => /<Summary>0</.test(t));
    expect(msp.length).toBe(5);
    for (const t of msp) {
      const g = (k: string) => t.match(new RegExp(`<${k}>([^<]*)</${k}>`))![1];
      const a = c.acts[g("ID")], day = (tenthsMin: string) => Number(tenthsMin) / 10 / 480;
      expect([g("ID"), ctx.calendar!.toDate(a.ES), ctx.calendar!.toDate(a.LS), a.total_float, a.free_float])
        .toEqual([g("ID"), g("EarlyStart").slice(0, 10), g("LateStart").slice(0, 10), day(g("TotalSlack")), day(g("FreeSlack"))]);
    }
  });
  it("not an MSPDI file → NOT_SURE", () => expect(importMspdi("<html></html>").issues[0].code).toBe("NOT_MSPDI"));
});

describe("resolveSchedule", () => {
  it("no schedule → the fictional sample, labelled", async () => {
    const r = await resolveSchedule({});
    expect(r.info.source).toBe("sample_fictional");
    expect(r.info.label).toMatch(/FICTIONAL/);
  });
  it("inline CSV with a missing calendar → no schedule, blocking issue", async () => {
    const r = await resolveSchedule({ schedule_file: { format: "csv", text: csv }, project: { start_date: "2027-01-04" } });
    expect(r.schedule).toBeNull();
    expect(r.info.status).toBe("NOT_SURE");
  });
});
