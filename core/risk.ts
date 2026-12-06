// Schedule risk for one procured item: when is it needed, when will it arrive, and what breaks if it is late.
// All math in code, ISO dates; schedule offsets via core/calendar.ts (calendar days by default, or a stated working-day week). The CPM engine is core/cpm.ts. Conventions follow data/schedule.json:
//
//   required_on_site (ROS)  = start_date + ES(install activity) − install_buffer   (the date the plan needs it)
//   latest_safe_arrival     = last arrival date that leaves the milestone unchanged — the BREAKING POINT.
//                             Found by binary search over CPM re-runs (FOREMAN's idea); equals LS(install) − buffer
//                             when the milestone is the project finish.
//   lead days               = ceil(weeks × 7) + resubmittal days (only when compliance DEVIATES; sourced number)
//   arrival                 = two ways, depending on the schedule:
//     (a) the schedule models procurement (item.fab_activity): FAB duration := lead days; FAB starts at the
//         approval activity's FINISH (clock after_approval, or unstated → treated as after_approval, flagged)
//         or at the PO activity's START (clock ARO). Arrival = EF(FAB). The install activity already waits for FAB (FS).
//     (b) no FAB activity: arrival = order_date (ARO/unstated) or approval_date (after_approval) + lead days, and the
//         install activity gets "start no earlier than arrival + buffer".
//   slip_days               = max(0, arrival − ROS)   (late versus the plan)
//   milestone_slip_days     = milestone EF in the re-run − baseline milestone EF (exact CPM, not "slip − float" by hand)
//   p_miss                  = P(arrival after the breaking point) = 1 − F(safe lead weeks), where F is the lead-time CDF
//                             implied by P10/P50/P90: piecewise-LINEAR through (P10,0.1), (P50,0.5), (P90,0.9); each tail
//                             continues its neighbouring segment's slope until it reaches 0 / 1 (so the tails are short:
//                             (P50−P10)/4 below P10, (P90−P50)/4 above P90). Least-assumption choice: we only know 3 quantiles.
//                             ponytail: thin tails → p_miss beyond P90 is likely UNDER-stated; a fitted lognormal is the upgrade.
//   expected_milestone_slip = E[max(0, lead days − safe lead days)] under the same CDF (milestone moves 1:1 past the
//                             breaking point; the schedule.json test checks this slope against full CPM re-runs).
// Risk levels (judgment thresholds, written down, same for every item; likelihood bands in the spirit of 5-level risk matrices):
//   CRITICAL = p_miss ≥ 50%                       (the median forecast already moves the milestone)
//   HIGH     = p_miss ≥ 25%  OR  P90 milestone slip ≥ 60 days   (1-in-4 odds, or a ≥2-month tail ≈ $28M at the upper-end $/day)
//   MEDIUM   = p_miss ≥ 5%   OR  P90 arrival exceeds the install activity's FREE float (follow-on work moves)
//   LOW      = otherwise (includes LATE_BUT_SAFE inside free float)
//   null     = NOT_SURE (no sourced lead time, or no date to start the clock)
// Arrival state per percentile: ON_TIME (≤ ROS) · LATE_BUT_SAFE (ROS < arrival ≤ breaking point) · SLIPS_MILESTONE.
import { addDays, cpm, daysBetween, type Activity, type CpmResult } from "./cpm.js";
import { makeCalendar, type Calendar, type WorkingCalendarSpec } from "./calendar.js";
import type { LeadTime, RiskItem, Source } from "./schema.js";

export interface Sourced { value: number; source: Source }
export interface RiskContext {
  start_date: string;                 // ISO date of project day 0
  activities: Activity[];
  milestone_id: string;               // the milestone we protect (contract / handover)
  milestone_name?: string;
  mw?: number;                        // facility IT load, for cost scaling
  usd_per_mw_day?: Sourced;           // VERIFIED $/MW/day (data/value_numbers.md A1: STL "as much as" → an UPPER END); absent → no $ figure
  usd_per_day?: UserCost;             // the user's own $/calendar day of milestone delay (point or range); overrides usd_per_mw_day
  resubmittal_days?: Sourced;         // sourced review-cycle length, added when compliance DEVIATES
  calendar?: Calendar;                // schedule offsets ↔ dates; absent = calendar days from start_date (core/calendar.ts)
}
export interface UserCost { low: number; high: number; source?: string }  // low = high for a point figure
export interface ProcuredItem {
  item_id: string;
  activity_id: string;                // the activity that installs it (ROS activity)
  fab_activity?: string;              // mode (a): schedule has a manufacture-and-ship activity for this item
  po_activity?: string;               //   its start = PO date (ARO clock)
  approval_activity?: string;         //   its finish = submittal approval / release (after_approval clock)
  order_date?: string;                // mode (b): ISO dates when there is no FAB activity
  approval_date?: string;
  install_buffer_days?: number;       // must be on site this many days before install starts (default 0)
  compliance?: "DEVIATES" | "COMPLIES" | "NOT_SURE";
}
type K = "p10" | "p50" | "p90";
type P3 = Record<K, number>;
type State = "ON_TIME" | "LATE_BUT_SAFE" | "SLIPS_MILESTONE";
export type RiskResult = RiskItem & {
  cost_of_delay_range_usd?: { p50: { low: number; high: number }; p90: { low: number; high: number } };
  cost_basis?: "user_supplied" | "sourced_upper_end";
  float_unit?: string;                // "working days" on a working-day schedule (floats/ROS are in schedule days)
  calendar?: string;
  latest_safe_arrival: string | null;
  milestone_slip_days: P3 | null;
  free_float_days: number;
  lead_days: P3 | null;
  arrival_state: Record<K, State> | null;
  clock_note?: string;
  risk_rule?: string;                 // which row of the risk table fired, with the numbers
};
export const RISK_THRESHOLDS = { critical_p: 0.5, high_p: 0.25, high_p90_slip_days: 60, medium_p: 0.05 };

/** Lead-time CDF implied by three quantiles (see header). Degenerate (equal) quantiles become steps. */
export function leadCdf(w: { p10: number; p50: number; p90: number }) {
  const pts: [number, number][] = [[w.p10 - (w.p50 - w.p10) / 4, 0], [w.p10, 0.1], [w.p50, 0.5], [w.p90, 0.9], [w.p90 + (w.p90 - w.p50) / 4, 1]];
  return (x: number) => {
    if (x < pts[0][0]) return 0;
    for (let i = 1; i < pts.length; i++) {
      const [[x0, p0], [x1, p1]] = [pts[i - 1], pts[i]];
      if (x < x1) return x1 === x0 ? p0 : p0 + ((p1 - p0) * (x - x0)) / (x1 - x0);
    }
    return 1;
  };
}
const KEYS: K[] = ["p10", "p50", "p90"];

/** A "scenario" = the schedule with this item's lead time set to `days`. Returns arrival offset + the re-run CPM. */
const calOf = (ctx: RiskContext) => ctx.calendar ?? makeCalendar(ctx.start_date);

/** FAB activity for a lead of `days` CALENDAR days starting at schedule offset `anchorOff`: its predecessor link and its
 *  duration in schedule days (in a working-day schedule the gear is usable from the first working day on/after arrival). */
export function fabFor(ctx: RiskContext, base: CpmResult, item: ProcuredItem, clock: "ARO" | "after_approval") {
  const anchor = clock === "ARO" ? item.po_activity : item.approval_activity;
  if (!anchor || !base.acts[anchor]) throw new Error(`item ${item.item_id}: ${clock === "ARO" ? "po_activity" : "approval_activity"} missing from schedule`);
  const pred = clock === "ARO" ? { id: anchor, type: "SS" as const, lag: 0 } : { id: anchor, type: "FS" as const, lag: 0 };
  const anchorOff = clock === "ARO" ? base.acts[anchor].ES : base.acts[anchor].EF; // FAB comes after its anchor, so this is fixed
  const cal = calOf(ctx), anchorDate = cal.toDate(anchorOff);
  return { pred, anchorDate, duration: (days: number) => cal.toOffsetCeil(addDays(anchorDate, days)) - anchorOff };
}

/** A "scenario" = the schedule with this item's lead time set to `days` (calendar days). Returns arrival offset + date + the re-run CPM. */
function scenarioFn(ctx: RiskContext, item: ProcuredItem, clock: "ARO" | "after_approval", base: CpmResult) {
  const buf = item.install_buffer_days ?? 0;
  const cal = calOf(ctx);
  if (item.fab_activity) {
    const f = fabFor(ctx, base, item, clock);
    const run = (days: number) => {
      const r = cpm(ctx.activities.map((a) => (a.id === item.fab_activity ? { ...a, duration: f.duration(days), preds: [f.pred] } : a)));
      return { arrival: r.acts[item.fab_activity!].EF, arrivalDate: addDays(f.anchorDate, days), r };
    };
    return { run, safeDays: 0, anchorDate: f.anchorDate }; // a zero-day lead arrives no later than the baseline → always safe
  }
  const clockDate = clock === "after_approval" ? item.approval_date : item.order_date;
  if (!clockDate) return null;
  const run = (days: number) => {
    const arrivalDate = addDays(clockDate, days), arrival = cal.toOffsetCeil(arrivalDate);
    return { arrival, arrivalDate, r: cpm(ctx.activities.map((a) => (a.id === item.activity_id ? { ...a, earliest_start: Math.max(a.earliest_start ?? 0, arrival + buf) } : a))) };
  };
  return { run, safeDays: daysBetween(clockDate, cal.toDate(-buf)), anchorDate: clockDate }; // arriving by schedule day −buffer never constrains anything
}

export function assessRisk(ctx: RiskContext, item: ProcuredItem, lt: LeadTime, base: CpmResult = cpm(ctx.activities)): RiskResult {
  const act = base.acts[item.activity_id];
  if (!act) throw new Error(`item ${item.item_id}: activity "${item.activity_id}" not in schedule`);
  const ms = base.acts[ctx.milestone_id];
  if (!ms) throw new Error(`milestone "${ctx.milestone_id}" not in schedule`);
  const buf = item.install_buffer_days ?? 0;
  const cal = calOf(ctx), dateOf = (off: number) => cal.toDate(off);
  const unit = cal.kind === "working_days" ? "working days" : "days";
  const ros = dateOf(act.ES - buf);
  const msName = ctx.milestone_name ?? ctx.milestone_id;
  const clock = lt.clock_start === "unstated" ? "after_approval" : lt.clock_start; // later anchor = conservative
  const clock_note = lt.clock_start === "unstated" ? "lead-time clock start not stated by the sources; counted from submittal approval (the later, conservative anchor)" : undefined;
  const sc = scenarioFn(ctx, item, clock, base);
  const run = sc?.run;

  // Breaking point: largest lead (days) whose milestone is no later than baseline; milestone EF never decreases as days grow.
  let latestSafe: string | null = null, safeDays: number | null = null;
  if (sc && run) {
    // hi: a lead that lands well past the project finish (×2 + 30 is slack for working-day calendars; the search is log2).
    let lo = sc.safeDays, hi = 2 * (daysBetween(sc.anchorDate, dateOf(base.finish)) + 1 + Math.max(0, sc.safeDays)) + 30;
    if (run(hi).r.acts[ctx.milestone_id].EF > ms.EF) {
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; run(mid).r.acts[ctx.milestone_id].EF <= ms.EF ? (lo = mid) : (hi = mid); }
      latestSafe = run(lo).arrivalDate;
      safeDays = lo;
    }
  }
  const common = {
    item_id: item.item_id, activity_id: item.activity_id, required_on_site: ros, latest_safe_arrival: latestSafe,
    total_float_days: act.total_float, free_float_days: act.free_float, on_critical_path: act.critical, clock_note,
    ...(cal.kind === "working_days" ? { float_unit: "working days", calendar: cal.describe } : {}),
  };
  const notSure = (reason: string): RiskResult => ({
    ...common, expected_arrival: null, slip_days: null, milestone_slip_days: null, lead_days: null, risk_level: null, arrival_state: null,
    status: "NOT_SURE", reason_if_not_sure: reason, sources: lt.sources,
    explanation: `${item.item_id}: needed on site ${ros}${latestSafe ? `, breaking point ${latestSafe}` : ""} (${act.total_float} ${unit} total float). Risk NOT SURE: ${reason}`,
  });

  if (lt.status !== "OK" || !lt.weeks) return notSure(`lead time not established (${lt.reason_if_not_sure ?? "no sourced lead time"}).`);
  if (!run) return notSure(clock === "after_approval" ? "lead time counts from submittal approval, but no approval date was given." : "no order date was given, so there is no date to start the lead-time clock.");
  const resub = item.compliance === "DEVIATES" ? ctx.resubmittal_days : undefined;
  if (item.compliance === "DEVIATES" && !resub) return notSure("compliance found DEVIATES but no sourced resubmittal-cycle length is available.");

  const lead = {} as P3, arrival = {} as Record<K, string>, slip = {} as P3, msSlip = {} as P3, state = {} as Record<K, State>;
  for (const k of KEYS) {
    // ponytail: weeks → days rounds UP (46.4 wk = 325 days), the conservative side for an arrival date.
    lead[k] = Math.ceil(lt.weeks[k] * 7 - 1e-9) + (resub?.value ?? 0);
    const { arrivalDate, r } = run(lead[k]);
    arrival[k] = arrivalDate;
    // Both in CALENDAR days via dates (identical to offset arithmetic on a calendar-day schedule).
    slip[k] = Math.max(0, daysBetween(ros, arrivalDate));
    msSlip[k] = Math.max(0, daysBetween(dateOf(ms.EF), dateOf(r.acts[ctx.milestone_id].EF))); // an early arrival is not a negative slip
    state[k] = msSlip[k] > 0 ? "SLIPS_MILESTONE" : slip[k] > 0 ? "LATE_BUT_SAFE" : "ON_TIME";
  }
  // P(miss) and expected milestone slip from the 3-quantile CDF. lead days = ceil(7w) + resub ≤ safeDays ⇔ w ≤ (safeDays − resub)/7.
  const F = leadCdf(lt.weeks), r0 = resub?.value ?? 0;
  let p_miss = 0, expSlip = 0;
  if (safeDays !== null) {
    p_miss = 1 - F((safeDays - r0) / 7);
    const lo = lt.weeks.p10 - (lt.weeks.p50 - lt.weeks.p10) / 4, hi = lt.weeks.p90 + (lt.weeks.p90 - lt.weeks.p50) / 4, n = 4000;
    for (let i = 0; i < n; i++) { // midpoint rule over the CDF's support
      const a = lo + ((hi - lo) * i) / n, b = lo + ((hi - lo) * (i + 1)) / n;
      expSlip += (F(b) - F(a)) * Math.max(0, Math.ceil(7 * ((a + b) / 2)) + r0 - safeDays);
    }
  }
  p_miss = Math.round(p_miss * 1000) / 1000;
  const expected_milestone_slip_days = Math.round(expSlip * 10) / 10;
  const T = RISK_THRESHOLDS, pct = (x: number) => `${Math.round(x * 100)}%`;
  const [risk_level, risk_rule]: ["CRITICAL" | "HIGH" | "MEDIUM" | "LOW", string] =
    p_miss >= T.critical_p ? ["CRITICAL", `P(miss) ${pct(p_miss)} ≥ ${pct(T.critical_p)}`]
    : p_miss >= T.high_p ? ["HIGH", `P(miss) ${pct(p_miss)} ≥ ${pct(T.high_p)}`]
    : msSlip.p90 >= T.high_p90_slip_days ? ["HIGH", `P90 milestone slip ${msSlip.p90} d ≥ ${T.high_p90_slip_days} d`]
    : p_miss >= T.medium_p ? ["MEDIUM", `P(miss) ${pct(p_miss)} ≥ ${pct(T.medium_p)}`]
    : slip.p90 > act.free_float ? ["MEDIUM", `P90 arrival ${slip.p90} d late > ${act.free_float} d free float (follow-on work moves)`]
    : ["LOW", `P(miss) ${pct(p_miss)} < ${pct(T.medium_p)} and P90 within free float`];
  // Cost of delay. The user's own $/day wins. Otherwise the only VERIFIED figure is STL's "as much as" $14.2M/month
  // for 60 MW → an UPPER END, labelled as such (never "typical"). No verified lower end exists, so the default range is 0 … upper.
  const user = ctx.usd_per_day;
  const sourcedPerDay = ctx.usd_per_mw_day && ctx.mw ? ctx.usd_per_mw_day.value * ctx.mw : undefined;
  const [lowPerDay, highPerDay] = user ? [user.low, user.high] : sourcedPerDay !== undefined ? [0, sourcedPerDay] : [undefined, undefined];
  const cost = highPerDay !== undefined ? { p50: Math.round(msSlip.p50 * highPerDay), p90: Math.round(msSlip.p90 * highPerDay) } : undefined;
  const cost_range = highPerDay !== undefined ? {
    p50: { low: Math.round(msSlip.p50 * lowPerDay!), high: cost!.p50 }, p90: { low: Math.round(msSlip.p90 * lowPerDay!), high: cost!.p90 },
  } : undefined;
  const cost_basis = user ? "user_supplied" : cost ? "sourced_upper_end" : undefined;

  const $ = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
  const say = (k: K) => {
    const d = daysBetween(ros, arrival[k]);
    const vs = d > 0 ? `${d} days after ROS` : d < 0 ? `${-d} days before ROS` : "on ROS";
    const fx = state[k] === "SLIPS_MILESTONE" ? `${msName} slips ${msSlip[k]} days`
      : state[k] === "LATE_BUT_SAFE" ? `late but safe: float absorbs it, ${msName} holds${slip[k] > act.free_float ? `, but follow-on work moves (only ${act.free_float} days free float)` : ""}` : "on time";
    return `${k.toUpperCase()} ${arrival[k]} (${vs}; ${fx})`;
  };
  const sources = [...lt.sources, ...(resub ? [resub.source] : []), ...(cost_basis === "sourced_upper_end" ? [ctx.usd_per_mw_day!.source] : [])];
  const rangeTxt = (k: "p50" | "p90") => (cost_range![k].low === cost_range![k].high ? $(cost_range![k].high) : `${$(cost_range![k].low)}–${$(cost_range![k].high)}`);
  const explanation = [
    `${item.item_id} is installed by ${item.activity_id}: required on site ${ros}, ${act.total_float} ${unit} total float (${act.free_float} free)${act.critical ? ", on the critical path" : ""}.`,
    `Lead time ${lt.weeks.p10}/${lt.weeks.p50}/${lt.weeks.p90} weeks (P10/P50/P90) from ${clock === "ARO" ? "the PO" : "submittal approval"}${clock_note ? " (clock not stated by sources; conservative)" : ""}${resub ? `, plus ${resub.value} days for a resubmittal because the submittal DEVIATES` : ""}.`,
    `Arrival: ${KEYS.map(say).join("; ")}.`,
    latestSafe ? `Breaking point: arriving after ${latestSafe} moves ${msName}; ${pct(p_miss)} chance of that (P(miss)), expected slip ${expected_milestone_slip_days} d, P90 slip ${msSlip.p90} d.` : `This item does not drive ${msName}.`,
    `Risk ${risk_level}: ${risk_rule}.`,
    !cost || cost.p90 === 0 ? ""
      : cost_basis === "user_supplied" ? `Cost of delay: ${rangeTxt("p50")} at P50, ${rangeTxt("p90")} at P90 (${msName} slip days × your ${user!.low === user!.high ? $(user!.high) : `${$(user!.low)}–${$(user!.high)}`}/day${user!.source ? `, ${user!.source}` : ""}).`
      : `Cost of delay: ${cost.p50 ? `up to ${$(cost.p50)}` : "$0"} at P50, up to ${$(cost.p90)} at P90 (${msName} slip days × ${$(ctx.usd_per_mw_day!.value)}/MW/day × ${ctx.mw} MW). That rate is STL Partners' "as much as" figure, an upper end, not a typical cost; give your project's own $/day for a real number.`,
  ].filter(Boolean).join(" ");

  return {
    ...common, expected_arrival: arrival, slip_days: { p50: slip.p50, p90: slip.p90 }, milestone_slip_days: msSlip, lead_days: lead,
    risk_level, risk_rule, p_miss, expected_milestone_slip_days, cost_of_delay_usd: cost, cost_of_delay_range_usd: cost_range, cost_basis,
    arrival_state: state, explanation, sources, status: "OK",
  };
}

/** All items at once (P50, then P90): the combined milestone slip is NOT the sum of single-item slips (shared float).
 *  Only mode (a) items with a usable lead time are substituted; NOT_SURE items stay at the schedule's own duration (listed). */
export function combinedSlip(ctx: RiskContext, items: ProcuredItem[], leads: Map<string, LeadTime>, results: RiskResult[], base: CpmResult = cpm(ctx.activities)) {
  const out = {} as Record<"p50" | "p90", number>;
  const kept = results.filter((r) => r.status === "NOT_SURE").map((r) => r.item_id);
  const cal = calOf(ctx);
  for (const k of ["p50", "p90"] as const) {
    const acts = ctx.activities.map((a) => {
      const it = items.find((i) => i.fab_activity === a.id);
      const res = it && results.find((r) => r.item_id === it.item_id);
      if (it && res?.lead_days) {
        const f = fabFor(ctx, base, it, leads.get(it.item_id)!.clock_start === "ARO" ? "ARO" : "after_approval");
        return { ...a, duration: f.duration(res.lead_days[k]), preds: [f.pred] };
      }
      // No fabrication activity (e.g. a CSV import): the delivery holds the install activity's earliest start, as montecarlo.ts does.
      const direct = items.find((i) => !i.fab_activity && i.activity_id === a.id);
      const r2 = direct && results.find((r) => r.item_id === direct.item_id);
      const clockDate = direct && (leads.get(direct.item_id)?.clock_start === "ARO" ? direct.order_date : direct.approval_date);
      if (!direct || !r2?.lead_days || !clockDate) return a;
      return { ...a, earliest_start: Math.max(a.earliest_start ?? 0, cal.toOffsetCeil(addDays(clockDate, r2.lead_days[k])) + (direct.install_buffer_days ?? 0)) };
    });
    out[k] = Math.max(0, daysBetween(cal.toDate(base.acts[ctx.milestone_id].EF), cal.toDate(cpm(acts).acts[ctx.milestone_id].EF)));
  }
  return { milestone_slip_days: out, items_at_schedule_assumption: kept };
}

// ---------- data/schedule.json adapter (shared by the CLI and the MCP tool) ----------

/** data/value_numbers.md C3 (VERIFIED, vendor's own data): median submittal review = 21 days. One resubmittal = one
 *  more review cycle. ponytail: excludes the vendor's revision time, so it UNDER-states the delay; a real project log beats it. */
export const RESUBMITTAL_DAYS: Sourced = {
  value: 21,
  source: {
    doc: "SubmittalKit, Submittal resubmittal rates (updated 2026-10-28) — data/value_numbers.md C3",
    url: "https://submittalkit.com/learn/submittal-resubmittal-rates",
    quote: "25.4 percent of decided reviews (91 of 358) came back for resubmittal, and the median review took 21 days.",
    verified: true,
  },
};

type SchedJson = {
  project: { name: string; start_date: string; milestone_id: string; it_load_mw?: number;
    working_calendar?: WorkingCalendarSpec;  // absent = calendar days (core/calendar.ts)
    cost_of_delay?: { usd_per_month: number; basis_mw: number; source: { url: string; quote: string; quote2?: string; published?: string } } };
  activities: { id: string; name: string; duration_days: number; earliest_start_day?: number;
    predecessors: { id: string; type?: "FS" | "SS" | "FF" | "SF"; lag_days?: number }[] }[];
  procured_items: { item_id: string; description: string; equipment_type: string; size?: { value: number; unit: string };
    ros_activity: string; po_activity?: string; approval_activity?: string; fab_activity?: string; order_date?: string; approval_date?: string }[];
};

/** data/value_numbers.md A1 (VERIFIED): STL Partners, 27 Mar 2025 — "as much as" USD 14.2M/month, typical 60 MW US data centre.
 *  14.2M × 12 / 365 / 60 = $7,781/MW/day. An UPPER END: used only when the user gives no $/day, and always labelled so. */
export const STL_COST = { usd_per_month: 14_200_000, basis_mw: 60, source: {
  url: "https://stlpartners.com/press/delays-in-data-centre-construction/", published: "2025-03-27",
  quote: "Delays in data centre construction can cost developers as much as USD14.2 million per month.",
  quote2: "This calculation is based on a typical 60 MW data centre in the US." } };

/** schedule.json → RiskContext + items. Cost: usd_per_month × 12 / 365 / basis_mw = $/MW/day (value_numbers.md A1/A2).
 *  A schedule with it_load_mw but no cost_of_delay gets the STL upper end; `usd_per_day` (the user's own figure) overrides both. */
export function fromScheduleJson(j: SchedJson, o: { usd_per_day?: UserCost } = {}) {
  const c = j.project.cost_of_delay ?? (j.project.it_load_mw ? STL_COST : undefined);
  const ctx: RiskContext = {
    start_date: j.project.start_date,
    milestone_id: j.project.milestone_id,
    milestone_name: `${j.project.milestone_id} (${j.activities.find((a) => a.id === j.project.milestone_id)?.name.split(":")[0] ?? "milestone"})`,
    mw: j.project.it_load_mw,
    resubmittal_days: RESUBMITTAL_DAYS,
    usd_per_mw_day: c && {
      value: (c.usd_per_month * 12) / 365 / c.basis_mw,
      source: { doc: "STL Partners press release " + (c.source.published ?? ""), url: c.source.url, quote: [c.source.quote, c.source.quote2].filter(Boolean).join(" "), verified: true },
    },
    ...(o.usd_per_day ? { usd_per_day: o.usd_per_day } : {}),
    ...(j.project.working_calendar ? { calendar: makeCalendar(j.project.start_date, j.project.working_calendar) } : {}),
    activities: j.activities.map((a) => ({
      id: a.id, duration: a.duration_days, preds: a.predecessors.map((p) => ({ id: p.id, type: p.type ?? "FS", lag: p.lag_days ?? 0 })),
      ...(a.earliest_start_day !== undefined ? { earliest_start: a.earliest_start_day } : {}),
    })),
  };
  const items = j.procured_items.map((i) => ({ ...i, activity_id: i.ros_activity }));
  return { ctx, items, names: Object.fromEntries(j.activities.map((a) => [a.id, a.name])) };
}
