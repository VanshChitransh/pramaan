// CLI: lead time + CPM risk for every procured item in a schedule.
//   npx tsx scripts/risk.ts [schedule.json] [--deviates=MVS,UPS] [--date=2026-12-04] [--json]
// --deviates marks items whose submittal compliance came back DEVIATES (adds the sourced resubmittal cycle).
import { readFileSync } from "node:fs";
import { cpm } from "../core/cpm.js";
import { estimateLeadTime } from "../core/leadtime.js";
import { assessRisk, combinedSlip, fromScheduleJson } from "../core/risk.js";
import type { LeadTime } from "../core/schema.js";

const args = process.argv.slice(2);
const flag = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const path = args.find((a) => !a.startsWith("--")) ?? "data/schedule.json";
const deviates = new Set((flag("deviates") ?? "").split(",").filter(Boolean));
const json = JSON.parse(readFileSync(path, "utf8"));
const { ctx, items } = fromScheduleJson(json);
const base = cpm(ctx.activities);

const leads = new Map<string, LeadTime>();
const results = items.map((it) => {
  const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, description: it.description, size: it.size }, { query_date: flag("date") });
  leads.set(it.item_id, lt);
  return assessRisk(ctx, { ...it, compliance: deviates.has(it.item_id) ? "DEVIATES" : undefined }, lt, base);
});
const combo = combinedSlip(ctx, items, leads, results, base);

if (args.includes("--json")) {
  console.log(JSON.stringify({ baseline_finish: base.finish, critical_paths: base.critical_paths, leads: Object.fromEntries(leads), results, combined: combo }, null, 2));
  process.exit(0);
}

const $ = (n?: number) => (n === undefined ? "-" : "$" + (n / 1e6).toFixed(1) + "M");
console.log(`${json.project.name}\nstart ${ctx.start_date} · milestone ${ctx.milestone_name} baseline day ${base.acts[ctx.milestone_id].EF} · critical path: ${base.critical_paths.map((p) => p.join("→")).join(" | ")}`);
if (ctx.usd_per_mw_day) console.log(`cost of delay: $${Math.round(ctx.usd_per_mw_day.value).toLocaleString("en-US")}/MW/day × ${ctx.mw} MW (STL Partners "as much as" figure → upper end)${deviates.size ? ` · DEVIATES: ${[...deviates].join(",")} (+${ctx.resubmittal_days?.value} d)` : ""}\n`);
const rows = results.map((r) => {
  const lt = leads.get(r.item_id)!;
  return {
    item: r.item_id,
    "lead wk P10/50/90": lt.weeks ? `${lt.weeks.p10}/${lt.weeks.p50}/${lt.weeks.p90}` : "NOT_SURE",
    pubs: lt.sources.length ? new Set(lt.sources.map((s) => s.doc)).size : 0,
    ROS: r.required_on_site,
    "breaking pt": r.latest_safe_arrival ?? "-",
    TF: r.total_float_days,
    "arrive P50": r.expected_arrival?.p50 ?? "-",
    "P50 state": r.arrival_state?.p50 ?? "-",
    "P(miss)": r.p_miss === undefined ? "-" : `${Math.round(r.p_miss * 100)}%`,
    "E[slip] d": r.expected_milestone_slip_days ?? "-",
    "MS slip P50/P90": r.milestone_slip_days ? `${r.milestone_slip_days.p50}/${r.milestone_slip_days.p90}` : "-",
    "$ P50/P90 (upper end)": r.cost_of_delay_usd ? `${$(r.cost_of_delay_usd.p50)}/${$(r.cost_of_delay_usd.p90)}` : "-",
    risk: r.risk_level ?? "NOT_SURE",
  };
});
console.table(rows);
console.log(`\nAll items together (shared float, not a sum): milestone slips ${combo.milestone_slip_days.p50} d at P50, ${combo.milestone_slip_days.p90} d at P90` +
  (combo.items_at_schedule_assumption.length ? ` (NOT_SURE items left at the schedule's own assumption: ${combo.items_at_schedule_assumption.join(", ")})` : ""));
console.log("Risk table: CRITICAL P(miss)≥50% · HIGH P(miss)≥25% or P90 slip≥60 d · MEDIUM P(miss)≥5% or P90 beyond free float · LOW otherwise. P(miss) = P(arrival after breaking point), piecewise-linear CDF through P10/P50/P90.");
console.log("\nWhy:");
for (const r of results) console.log(`- ${r.explanation}${r.clock_note ? ` [${r.clock_note}]` : ""}`);
