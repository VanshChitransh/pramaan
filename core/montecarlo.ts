// Seeded Monte Carlo over the network: every procured item's lead time is drawn at once, the whole CPM is re-run,
// and the milestone slip is recorded. This is what the per-item P(miss) cannot see:
//   • several items late in the same draw, on paths that MERGE before the milestone ("merge bias": the milestone
//     waits for the LATEST of them, so P(milestone slips) ≥ the largest single-item P(miss));
//   • shared float: two items eating the same float.
// Deterministic: fixed seed (mulberry32), n draws reported. Same lead-time distribution as core/risk.ts by default
// (piecewise-linear through P10/P50/P90, sampled by inverting its CDF), so the single-item marginals match risk.ts's
// analytic P(miss) and any difference in the combined numbers is the network effect, not a new distribution.
// Options: correlation "independent" (each item its own draw) or "comonotonic" (one market-wide draw shared by all
// items — the extreme of correlated supply shocks); distribution "lognormal" (fitted through P10 and P90; fatter right
// tail) as a tail sensitivity. Activity durations may carry a PERT range {o, m, p} (beta-PERT, rounded to whole days).
import { addDays, cpm, daysBetween, type Activity, type CpmResult } from "./cpm.js";
import { makeCalendar } from "./calendar.js";
import { fabFor, type ProcuredItem, type RiskContext, type RiskResult } from "./risk.js";
import type { LeadTime } from "./schema.js";

export function rng(seed: number) { // mulberry32: tiny, fast, good enough for MC (not crypto)
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Inverse of risk.ts leadCdf: u ∈ [0,1) → weeks, linear between (P10−(P50−P10)/4, 0), (P10, .1), (P50, .5), (P90, .9), (P90+(P90−P50)/4, 1). */
export function leadQuantile(w: { p10: number; p50: number; p90: number }, u: number) {
  const pts: [number, number][] = [[0, w.p10 - (w.p50 - w.p10) / 4], [0.1, w.p10], [0.5, w.p50], [0.9, w.p90], [1, w.p90 + (w.p90 - w.p50) / 4]];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [[u0, x0], [u1, x1]] = [pts[i - 1], pts[i]]; return x0 + ((x1 - x0) * (u - u0)) / (u1 - u0); }
  return pts[4][1];
}
// Acklam's inverse normal CDF (|rel err| < 1.2e-9): used for the lognormal sensitivity with the same uniform draw.
function invNorm(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const q = Math.min(Math.max(p, 1e-12), 1 - 1e-12);
  if (q < 0.02425) { const r = Math.sqrt(-2 * Math.log(q)); return (((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1); }
  if (q > 1 - 0.02425) return -invNorm(1 - q);
  const r = q - 0.5, s = r * r;
  return (((((a[0] * s + a[1]) * s + a[2]) * s + a[3]) * s + a[4]) * s + a[5]) * r / (((((b[0] * s + b[1]) * s + b[2]) * s + b[3]) * s + b[4]) * s + 1);
}
const Z90 = 1.2815515655446004;
export function lognormalQuantile(w: { p10: number; p90: number }, u: number) {
  const mu = (Math.log(w.p10) + Math.log(w.p90)) / 2, sigma = (Math.log(w.p90) - Math.log(w.p10)) / (2 * Z90);
  return Math.exp(mu + sigma * invNorm(u));
}
/** Beta-PERT draw for {o, m, p} (Marsaglia–Tsang gamma ×2). */
export function pertDraw(r: () => number, o: number, m: number, p: number) {
  if (p <= o) return m;
  const al = 1 + (4 * (m - o)) / (p - o), be = 1 + (4 * (p - m)) / (p - o);
  const x = gamma(r, al), y = gamma(r, be);
  return o + ((p - o) * x) / (x + y);
}
function gamma(r: () => number, k: number): number {
  if (k < 1) return gamma(r, k + 1) * Math.pow(r(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do { x = invNorm(r()); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = r();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

export interface McOptions { n?: number; seed?: number; correlation?: "independent" | "comonotonic"; distribution?: "piecewise" | "lognormal" }
export type PertActivity = Activity & { duration_range?: { o: number; m: number; p: number } };
const quant = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];

/** Milestone-slip distribution with every sampled item drawn together. Items whose lead time is NOT_SURE stay at the
 *  schedule's own duration (listed). `results` supply each item's breaking point for the per-item diagnostics. */
export function monteCarlo(ctx: RiskContext & { activities: PertActivity[] }, items: ProcuredItem[], leads: Map<string, LeadTime>, results: RiskResult[], base: CpmResult = cpm(ctx.activities), o: McOptions = {}) {
  const n = o.n ?? 2000, seed = o.seed ?? 20261205, corr = o.correlation ?? "independent", dist = o.distribution ?? "piecewise";
  const r = rng(seed), cal = ctx.calendar ?? makeCalendar(ctx.start_date);
  const msBase = base.acts[ctx.milestone_id].EF, msBaseDate = cal.toDate(msBase);
  const sampled = items.filter((it) => leads.get(it.item_id)?.status === "OK" && leads.get(it.item_id)?.weeks && results.find((x) => x.item_id === it.item_id)?.status === "OK");
  const fixed = items.filter((it) => !sampled.includes(it)).map((it) => it.item_id);
  // Per item: how a lead (calendar days) changes the network, and the arrival date for the diagnostics.
  const plan = sampled.map((it) => {
    const lt = leads.get(it.item_id)!, clock = lt.clock_start === "ARO" ? "ARO" : "after_approval";
    const resub = it.compliance === "DEVIATES" ? (ctx.resubmittal_days?.value ?? 0) : 0; // as risk.ts
    const res = results.find((x) => x.item_id === it.item_id)!;
    if (it.fab_activity) {
      const f = fabFor(ctx, base, it, clock);
      return { it, lt, resub, res, apply: (a: Activity, days: number) => (a.id === it.fab_activity ? { ...a, duration: f.duration(days), preds: [f.pred] } : a), arrival: (days: number) => addDays(f.anchorDate, days) };
    }
    const clockDate = (clock === "after_approval" ? it.approval_date : it.order_date)!;
    const buf = it.install_buffer_days ?? 0;
    return { it, lt, resub, res,
      apply: (a: Activity, days: number) => (a.id === it.activity_id ? { ...a, earliest_start: Math.max(a.earliest_start ?? 0, cal.toOffsetCeil(addDays(clockDate, days)) + buf) } : a),
      arrival: (days: number) => addDays(clockDate, days) };
  });
  const slips: number[] = [], late = new Map(sampled.map((s) => [s.item_id, 0])), worst = new Map(sampled.map((s) => [s.item_id, 0]));
  for (let i = 0; i < n; i++) {
    const shared = r();
    const draws = plan.map((p) => {
      const u = corr === "comonotonic" ? shared : r();
      const w = dist === "lognormal" ? lognormalQuantile(p.lt.weeks!, u) : leadQuantile(p.lt.weeks!, u);
      return Math.ceil(w * 7 - 1e-9) + p.resub; // same rounding as risk.ts: weeks → days rounds UP
    });
    let acts: Activity[] = ctx.activities.map((a) => {
      const pr = (a as PertActivity).duration_range;
      return pr ? { ...a, duration: Math.max(0, Math.round(pertDraw(r, pr.o, pr.m, pr.p))) } : a;
    });
    plan.forEach((p, j) => { acts = acts.map((a) => p.apply(a, draws[j])); });
    const ef = cpm(acts).acts[ctx.milestone_id].EF;
    const slip = Math.max(0, daysBetween(msBaseDate, cal.toDate(ef)));
    slips.push(slip);
    // Diagnostics: which items arrived past their own breaking point in this draw, and which was furthest past it.
    let wId = "", wBy = 0;
    plan.forEach((p, j) => {
      if (!p.res.latest_safe_arrival) return;
      const by = daysBetween(p.res.latest_safe_arrival, p.arrival(draws[j]));
      if (by > 0) { late.set(p.it.item_id, late.get(p.it.item_id)! + 1); if (by > wBy) { wBy = by; wId = p.it.item_id; } }
    });
    if (slip > 0 && wId) worst.set(wId, worst.get(wId)! + 1);
  }
  const sorted = [...slips].sort((a, b) => a - b), slipping = slips.filter((s) => s > 0).length;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  return {
    method: `Monte Carlo, ${n} draws, seed ${seed}, ${corr} lead times, ${dist === "piecewise" ? "piecewise-linear CDF through P10/P50/P90 (same as the per-item P(miss))" : "lognormal fitted through P10 and P90 (tail sensitivity)"}`,
    n, seed, correlation: corr, distribution: dist,
    items_sampled: sampled.map((s) => s.item_id), items_at_schedule_assumption: fixed,
    p_milestone_slips: r3(slipping / n),
    p_milestone_slips_se: r3(Math.sqrt((slipping / n) * (1 - slipping / n) / n)),
    slip_days: { mean: Math.round((slips.reduce((s, x) => s + x, 0) / n) * 10) / 10, p50: quant(sorted, 0.5), p80: quant(sorted, 0.8), p90: quant(sorted, 0.9), p95: quant(sorted, 0.95) },
    per_item: plan.map((p) => ({
      item_id: p.it.item_id,
      p_past_breaking_point: r3(late.get(p.it.item_id)! / n),          // MC estimate of the item's own P(miss)
      p_miss_analytic: p.res.p_miss ?? null,                               // risk.ts (same distribution) — should agree within MC error
      share_of_slips_driven: slipping ? r3(worst.get(p.it.item_id)! / slipping) : 0, // of slipping draws, how often this item was furthest past its breaking point
    })),
  };
}
