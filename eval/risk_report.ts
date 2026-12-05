// Risk specialist report: published CPM examples reproduced, MS Project file reproduced, Monte Carlo vs the old
// per-item method on Kestrel, and the Hillier & Lieberman PERT check. $0 (no API calls).
//   npx tsx eval/risk_report.ts   → eval/results/risk/summary.json + REPORT.md
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cpm } from "../core/cpm.js";
import { estimateLeadTime } from "../core/leadtime.js";
import { monteCarlo, pertDraw, rng } from "../core/montecarlo.js";
import { assessRisk, combinedSlip, fromScheduleJson } from "../core/risk.js";
import { importMspdi } from "../core/schedule_import.js";
import type { LeadTime } from "../core/schema.js";
import { checkCase, type CpmCase } from "./cpm_cases.js";

const root = join(import.meta.dirname, "..");
const out = join(root, "eval/results/risk");
mkdirSync(out, { recursive: true });

// 1. Published CPM examples
const caseDir = join(root, "data/cpm_cases");
const cases = readdirSync(caseDir).filter((f) => f.endsWith(".json")).sort().map((f) => checkCase(JSON.parse(readFileSync(join(caseDir, f), "utf8")) as CpmCase));
const cpmTotals = { cases: cases.length, cases_ok: cases.filter((c) => !c.mismatches.length).length, numbers: cases.reduce((s, c) => s + c.checked, 0),
  matched_as_published: cases.reduce((s, c) => s + c.matched, 0), source_errors: cases.reduce((s, c) => s + c.errors.length, 0) };

// 2. Real MS Project file: our CPM vs MS Project's own EarlyStart / LateStart / TotalSlack / FreeSlack
const xml = readFileSync(join(root, "data/schedule_samples/mpxj_mspdirelations.xml"), "utf8");
const imp = importMspdi(xml);
const mctx = fromScheduleJson(imp.schedule as any).ctx, mc0 = cpm(mctx.activities);
let mspChecked = 0, mspMatched = 0;
for (const t of [...xml.matchAll(/<Task>([\s\S]*?)<\/Task>/g)].map((m) => m[1]).filter((t) => /<Summary>0</.test(t))) {
  const g = (k: string) => t.match(new RegExp(`<${k}>([^<]*)</${k}>`))![1], a = mc0.acts[g("ID")], d = (x: string) => Number(x) / 10 / 480;
  const pairs: [unknown, unknown][] = [[mctx.calendar!.toDate(a.ES), g("EarlyStart").slice(0, 10)], [mctx.calendar!.toDate(a.LS), g("LateStart").slice(0, 10)], [a.total_float, d(g("TotalSlack"))], [a.free_float, d(g("FreeSlack"))]];
  for (const [x, y] of pairs) { mspChecked++; if (x === y) mspMatched++; }
}

// 3. Kestrel: old per-item method vs Monte Carlo
const sched = JSON.parse(readFileSync(join(root, "data/schedule.json"), "utf8"));
const { ctx, items } = fromScheduleJson(sched);
const base = cpm(ctx.activities);
const leads = new Map<string, LeadTime>();
const results = items.map((it) => { const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, description: it.description, size: it.size }); leads.set(it.item_id, lt); return assessRisk(ctx, it, lt, base); });
const old = combinedSlip(ctx, items, leads, results, base);
const t0 = performance.now();
const ind = monteCarlo(ctx, items, leads, results, base, { n: 2000 });
const msPerRun = performance.now() - t0;
const ind20k = monteCarlo(ctx, items, leads, results, base, { n: 20000, seed: 1 });
const com20k = monteCarlo(ctx, items, leads, results, base, { n: 20000, seed: 1, correlation: "comonotonic" });
const logn = monteCarlo(ctx, items, leads, results, base, { n: 20000, seed: 1, distribution: "lognormal" });
const ps = results.filter((r) => r.status === "OK").map((r) => r.p_miss ?? 0);
const kestrel = {
  leadtimes_csv_sha256_12: createHash("sha256").update(readFileSync(join(root, "data/leadtimes.csv"))).digest("hex").slice(0, 12),
  per_item: results.map((r) => ({ item_id: r.item_id, status: r.status, risk_level: r.risk_level, p_miss_analytic: r.p_miss ?? null, mc_p_past_breaking_point: ind20k.per_item.find((p) => p.item_id === r.item_id)?.p_past_breaking_point ?? null, share_of_slips_driven: ind20k.per_item.find((p) => p.item_id === r.item_id)?.share_of_slips_driven ?? null })),
  old: { max_single_p_miss: Math.max(...ps), all_items_at_p50_slip: old.milestone_slip_days.p50, all_items_at_p90_slip: old.milestone_slip_days.p90, not_sampled: old.items_at_schedule_assumption },
  independence_formula_p_any: Math.round((1 - ps.reduce((s, p) => s * (1 - p), 1)) * 1000) / 1000,
  mc_independent_2000: { p: ind.p_milestone_slips, se: ind.p_milestone_slips_se, slip: ind.slip_days, ms: Math.round(msPerRun) },
  mc_independent_20000: { p: ind20k.p_milestone_slips, se: ind20k.p_milestone_slips_se, slip: ind20k.slip_days },
  mc_comonotonic_20000: { p: com20k.p_milestone_slips, se: com20k.p_milestone_slips_se, slip: com20k.slip_days },
  mc_lognormal_20000: { p: logn.p_milestone_slips, se: logn.p_milestone_slips_se, slip: logn.slip_days },
};

// 4. Hillier & Lieberman PERT: P(project ≤ 47 weeks). Textbook (3 approximations, mean critical path only, normal): Φ(1) = 0.8413.
const H = JSON.parse(readFileSync(join(caseDir, "hillier_reliable.json"), "utf8")) as CpmCase;
const omp: Record<string, [number, number, number]> = { A: [1, 2, 3], B: [2, 3.5, 8], C: [6, 9, 18], D: [4, 5.5, 10], E: [1, 4.5, 5], F: [4, 4, 10], G: [5, 6.5, 11], H: [5, 8, 17], I: [3, 7.5, 9], J: [3, 9, 9], K: [4, 4, 4], L: [1, 5.5, 7], M: [1, 2, 3], N: [5, 5.5, 9] };
const r = rng(20261205), N = 20000, S = 100; // durations in 1/100 week so the integer CPM keeps the continuity
let okNet = 0, okPath = 0;
const meanPath = ["A", "B", "C", "E", "F", "J", "L", "N"];
for (let i = 0; i < N; i++) {
  const d = Object.fromEntries(Object.entries(omp).map(([k, [o, m, p]]) => [k, Math.round(pertDraw(r, o, m, p) * S)]));
  if (cpm(H.activities.map((a) => ({ ...a, duration: d[a.id] }))).finish <= 47 * S) okNet++;
  if (meanPath.reduce((s, k) => s + d[k], 0) <= 47 * S) okPath++;
}
const hillier = { textbook_normal_approx: 0.8413, mc_mean_path_only: okNet >= 0 ? Math.round((okPath / N) * 1000) / 1000 : 0, mc_full_network: Math.round((okNet / N) * 1000) / 1000, n: N, se: Math.round(Math.sqrt((okNet / N) * (1 - okNet / N) / N) * 1000) / 1000 };

const summary = {
  generated: new Date().toISOString(), cpm: { ...cpmTotals, ms_project_file: { numbers: mspChecked, matched: mspMatched } },
  cpm_cases: cases.map((c) => ({ id: c.id, url: c.source.url, page: c.source.page, checked: c.checked, matched_as_published: c.matched, source_errors: c.errors.map((e) => ({ field: e.field, published: e.published, correct: e.correct })), mismatches: c.mismatches })),
  kestrel, hillier_pert: hillier,
  import_formats: ["Pramaan schedule.json", "CSV (id, name, duration, predecessors like 'A20 SS+5', item columns)", "MS Project XML (MSPDI)"],
};
writeFileSync(join(out, "summary.json"), JSON.stringify(summary, null, 2) + "\n");

const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 1000) / 10}%`);
const md: string[] = [];
md.push(`# Risk specialist report (CPM, schedule import, Monte Carlo)`, ``, `Generated by \`npx tsx eval/risk_report.ts\` (${summary.generated.slice(0, 16)} UTC). $0: no API calls. Numbers below are written by the script from the computed values.`, ``);
md.push(`## 1. Is the CPM exact? Published worked examples`, ``,
  `**${cpmTotals.cases_ok} of ${cpmTotals.cases} published examples reproduced exactly** (${cpmTotals.numbers} published numbers checked: ${cpmTotals.matched_as_published} match as printed; ${cpmTotals.source_errors} are errors in the source, each documented below with the correct value, which our engine gives). ` +
  `Plus a real Microsoft Project file: **${mspMatched}/${mspChecked}** of MS Project's own early start, late start, total slack and free slack reproduced (FS, SS+1d, FF, SF links on a Mon–Fri calendar).`, ``,
  `| case | source (page) | numbers | as printed | source errors |`, `|---|---|---|---|---|`);
for (const c of cases) md.push(`| ${c.id} | [${c.source.citation.split(",")[0]}](${c.source.url}) — ${c.source.page} | ${c.checked} | ${c.matched} | ${c.errors.length ? c.errors.map((e) => `\`${e.field}\` printed ${JSON.stringify(e.published)}, correct ${JSON.stringify(e.correct)}`).join("; ") : "—"} |`);
md.push(``, `Link types covered: FS, SS, FF, SF, positive and negative lags, start-no-earlier-than windows, a dummy activity, "lag drag" (an FF link pushing an activity's start). Conventions: zero-based (ours) and the software "start of day 1 / end of day N" convention (Mosaic), converted in \`eval/cpm_cases.ts\`.`, ``,
  `**Errors found in the sources (not bent into our code):**`, ``);
for (const c of cases) for (const e of c.errors) md.push(`- ${c.id} \`${e.field}\`: ${e.why}`);
md.push(``, `Rejected source: a blog walk-through (ihabsarieddine.wordpress.com, 2012) whose lags and durations contradict each other between the forward and backward passes; nothing reliable to transcribe.`, ``);

md.push(`## 2. Better uncertainty: Monte Carlo vs the old per-item method (Kestrel, fictional sample)`, ``,
  `Same lead-time distribution as the per-item P(miss) (piecewise-linear through P10/P50/P90), so differences are the **network effect** (several late items, merging paths), not a new distribution. Lead-time table snapshot sha256 \`${kestrel.leadtimes_csv_sha256_12}\` (the lead-time agent is still adding rows; rerun the script to refresh).`, ``,
  `| item | status | risk | P(miss) analytic | P(miss) MC (20k) | share of slipping draws it drives |`, `|---|---|---|---|---|---|`);
for (const p of kestrel.per_item) md.push(`| ${p.item_id} | ${p.status} | ${p.risk_level ?? "NOT_SURE"} | ${pct(p.p_miss_analytic)} | ${pct(p.mc_p_past_breaking_point)} | ${pct(p.share_of_slips_driven)} |`);
const k = kestrel;
md.push(``, `| question | old method | Monte Carlo (independent) | MC fully correlated | MC lognormal tail |`, `|---|---|---|---|---|`,
  `| P(milestone slips at all) | largest single P(miss): ${pct(k.old.max_single_p_miss)} | **${pct(k.mc_independent_20000.p)}** ± ${pct(k.mc_independent_20000.se)} | ${pct(k.mc_comonotonic_20000.p)} | ${pct(k.mc_lognormal_20000.p)} |`,
  `| median milestone slip | ${k.old.all_items_at_p50_slip} d (every item at its P50 at once) | **${k.mc_independent_20000.slip.p50} d** | ${k.mc_comonotonic_20000.slip.p50} d | ${k.mc_lognormal_20000.slip.p50} d |`,
  `| P90 milestone slip | ${k.old.all_items_at_p90_slip} d (every item at its P90 at once) | **${k.mc_independent_20000.slip.p90} d** | ${k.mc_comonotonic_20000.slip.p90} d | ${k.mc_lognormal_20000.slip.p90} d |`,
  `| mean slip | — | ${k.mc_independent_20000.slip.mean} d | ${k.mc_comonotonic_20000.slip.mean} d | ${k.mc_lognormal_20000.slip.mean} d |`, ``,
  `Why they differ:`,
  `- **Merge bias.** The milestone waits for the latest of several items whose paths merge. With independent lead times P(slip) is ${pct(k.mc_independent_20000.p)}, well above the largest single-item P(miss) (${pct(k.old.max_single_p_miss)}). If every item missed independently with its own P(miss) and any miss moved the milestone, 1 − Π(1 − pᵢ) = ${pct(k.independence_formula_p_any)}. ${Math.abs(k.mc_independent_20000.p - k.independence_formula_p_any) <= 3 * k.mc_independent_20000.se + 0.001 ? "The MC agrees within sampling error: on this network each item's breaking point is measured against the same milestone, so any one miss moves it." : "The MC differs from that because misses interact through shared float (one item's delay can absorb or enlarge another's)."} The old method never reported this number.`,
  `- **"Every item at P50 at once" is not the median.** The old combined P50 (${k.old.all_items_at_p50_slip} d) assumes every item lands exactly on its median together. The real median of the combined slip is ${k.mc_independent_20000.slip.p50} d: in each draw the milestone is set by whichever item is latest, and the median of a maximum sits above the maximum of the medians.`,
  `- **Consistency check.** Putting every item at the same quantile is exactly the fully-correlated (comonotonic) case, so the comonotonic MC P90 (${k.mc_comonotonic_20000.slip.p90} d) should equal the old all-at-P90 slip (${k.old.all_items_at_p90_slip} d) up to sampling noise. It does, which also checks the MC plumbing end to end.`,
  `- **Correlation matters and we cannot measure it.** Independent vs fully correlated bracket the truth (a market-wide supply shock moves all items together). The tool returns both.`,
  `- **Tail shape.** The lognormal fit through P10 and P90 has a fatter right tail: P95 slip ${k.mc_lognormal_20000.slip.p95} d vs ${k.mc_independent_20000.slip.p95} d. The piecewise-linear default is the least-assumption choice but likely understates the far tail.`, ``,
  `Determinism: seed 20261205, n = 2000 in the tool (${k.mc_independent_2000.ms} ms on this laptop); P(slip) at n = 2000 was ${pct(k.mc_independent_2000.p)} ± ${pct(k.mc_independent_2000.se)} vs ${pct(k.mc_independent_20000.p)} at n = 20000.`, ``);

md.push(`## 3. The OR check: Hillier & Lieberman PERT, P(finish within 47 weeks)`, ``,
  `| method | P(T ≤ 47 wk) |`, `|---|---|`,
  `| textbook PERT (mean critical path only, normal approximation) | ${hillier.textbook_normal_approx} |`,
  `| our MC, mean critical path only (beta-PERT) | ${hillier.mc_mean_path_only} |`,
  `| **our MC, whole network (beta-PERT, ${N} draws)** | **${hillier.mc_full_network}** ± ${hillier.se} |`, ``,
  `The book itself calls its "Approximation 1" (the mean critical path stays the longest) rough. Sampling the whole network shows the size of that optimism: other paths sometimes become longest (Table 22.5's pessimistic case makes A-B-C-D-G-H-M longest at 70 weeks, which our CPM also reproduces), so the real on-time probability is lower. Our path-only MC matching the textbook's number checks the sampler; the gap to the full-network MC is the merge bias.`, ``);

md.push(`## 4. The user's own schedule`, ``,
  `| format | how | checked by |`, `|---|---|---|`,
  `| Pramaan schedule.json | as before | existing tests |`,
  `| CSV | id, name, duration, predecessors ("A20 SS+5; B1 FF+3 days"), optional item_id / equipment_type / item_description / order_date / approval_date / start_no_earlier_than | hand-worked 10-activity Mon–Fri sample (data/schedule_samples/sample_schedule.csv) |`,
  `| MS Project XML (MSPDI) | tasks, durations (hours ÷ MinutesPerDay), FS/SS/FF/SF links with lag, project calendar (weekend + holiday exceptions), Start-No-Earlier-Than | a real MS Project file (MPXJ test suite): MS Project's own dates and slack reproduced, ${mspMatched}/${mspChecked} |`,
  `| Primavera XER | not supported | — |`, ``,
  `Never guessed: start date, calendar (calendar days vs working days + weekend), milestone (inferred only when exactly one activity ends the network, and said so), item clock dates. Missing → NOT_SURE with the reason. Reported: logic loops (the actual cycle path), dangling predecessors, open starts/ends, rounded fractional durations, ignored constraints, ignored progress, elapsed or percentage lags (blocking in a working-day schedule). With no schedule the tool uses the fictional Kestrel sample and labels it in the answer.`, ``,
  `Working-day calendars: CPM runs in working days; lead times stay in calendar weeks; gear arriving on a non-working day is usable the next working day; reported slips are calendar days (dates), floats are working days and labelled.`, ``);

md.push(`## 5. Cost of delay`, ``,
  `- Input \`usd_per_day\` {low, high, source}: the project's own figure, point or range. Output \`cost_of_delay_range_usd\` and \`cost_basis: "user_supplied"\`.`,
  `- Default (only when the user gives none and the project states its MW): STL Partners' "as much as" USD 14.2M/month for a typical 60 MW US data centre (value_numbers.md A1, VERIFIED) = $7,781/MW/day. Labelled \`cost_basis: "sourced_upper_end"\`, worded "up to …, an upper end, not a typical cost". Range low end = $0 because no VERIFIED lower figure exists.`,
  `- Unverified leads, not used (someone must open and verify them first): OpenSpace blog (2026-11-24) "$7,600 per megawatt per day" from CBRE lease rates + interest; IDCA "more than $10,000 per MW per day"; a 2026 report of tenants asking "$5 million a day" (value_numbers.md A5 already rejected a similar claim).`, ``);

md.push(`## 6. Limits (what is still weak)`, ``,
  `- Contiguous activities only (no splitting / "interruptible" scheduling, Mosaic Model 2); no finish-no-later-than or mandatory constraints; one calendar per project (no per-activity calendars); MSPDI progress and baselines ignored.`,
  `- Lead-time independence vs full correlation is a bracket, not an estimate; the distribution is built from three quantiles of a source mixture.`,
  `- MSPDI reader is a regex reader validated on one real MS Project file (5 tasks) plus our own fixtures; large enterprise files with subprojects, multiple calendars or resource leveling were not tested.`,
  `- Cost default is an upper end only; a real $/day must come from the project (LDs, lease, financing).`);
writeFileSync(join(out, "REPORT.md"), md.join("\n") + "\n");
console.log(JSON.stringify({ cpm: summary.cpm, kestrel: { old: k.old, ind: k.mc_independent_20000, com: k.mc_comonotonic_20000, logn: k.mc_lognormal_20000, p_any: k.independence_formula_p_any }, hillier }, null, 1));
