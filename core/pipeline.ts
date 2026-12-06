// Orchestrator: compliance → lead time → schedule risk → (if needed) discovery. Returns one PipelineResult.
// Also the single entry point for each specialist, so MCP tools and the website call identical code.
// The spec is read ONCE (extractRequirements) and reused for the submittal and every discovery candidate:
// same requirement ids everywhere, and no paying twice for the same spec.
import { z } from "zod";
import { discoverAlternatives, DiscoveryResult } from "./discovery.js";
import { checkCompliance, extractRequirements, type SpecReading } from "./engine.js";
import { estimateLeadTime, classify, compareStated, type LeadTimeQuery } from "./leadtime.js";
import { cached, hash } from "./cache.js";
import { loadPdf, type LoadedPdf } from "./pdf.js";
import { assessRisk, combinedSlip, fromScheduleJson, type UserCost } from "./risk.js";
import { monteCarlo } from "./montecarlo.js";
import { cpm } from "./cpm.js";
import { decide } from "./disposition.js";
import { ComplianceResult, LeadTime, PipelineResult, RiskItem, type Finding } from "./schema.js";

export type Progress = (message: string) => void;
const quiet: Progress = () => {};

// Output shapes for MCP outputSchema. `.loose()` because the engine/risk modules add useful extra fields
// (not_checkable, milestone_slip_days, latest_safe_arrival, ...) and a strict JSON Schema would reject them.
export const ComplianceOut = ComplianceResult.loose();
export const LeadTimeOut = LeadTime.loose();
export const RiskOut = z.object({
  results: z.array(RiskItem.loose()),
  combined: z.looseObject({}).describe("All items together: the combined milestone slip (not the sum; float is shared)."),
  // [risk-agent] Monte Carlo over all items at once (merge bias), and which schedule was used (user's or the fictional sample).
  monte_carlo: z.looseObject({}).optional().describe("Seeded Monte Carlo: P(milestone slips) and slip quantiles with every item drawn together; independent and fully-correlated cases."),
  schedule: z.looseObject({}).optional().describe("Which schedule was assessed: source (user import or the FICTIONAL sample), calendar, import issues."),
});
export const DiscoveryOutput = DiscoveryResult;
export const PipelineOut = PipelineResult.extend({
  compliance: ComplianceOut.nullable(),
  lead_time: LeadTimeOut.nullable(),
  risk: RiskItem.loose().nullable(),
  alternatives: DiscoveryResult.shape.alternatives.optional(),
  discovery: DiscoveryResult.omit({ alternatives: true }).optional().describe("Search query, every candidate considered and why, cost."),
}).loose();
export type PipelineOut = z.infer<typeof PipelineOut>;

// ---------- the four specialists ----------

/**
 * Spec read once (cached by its bytes), submittal checked against that reading (cached by both files' bytes).
 * `spent` = money spent by THIS call (0 on a cache hit); compliance.cost_usd = what the analysis cost when it ran.
 */
async function analyze(specRef: string, submittalRef: string, progress: Progress) {
  const t0 = performance.now();
  progress("Downloading the spec and the submittal…");
  const [spec, sub] = await Promise.all([loadPdf(specRef), loadPdf(submittalRef)]);
  const maxRun = Number(process.env.PRAMAAN_MAX_RUN_PAGES) || Infinity; // live-site cap, set by api/_guard.ts
  if (spec.pageCount + sub.pageCount > maxRun) throw new Error(`The two PDFs have ${spec.pageCount + sub.pageCount} pages together; the live limit is ${maxRun}. Upload just the spec section and the product data pages.`);
  const specKey = hash(spec.bytes);
  progress("Reading the spec's requirements…");
  const r = await cached("spec", hash({ spec: specKey }), () => extractRequirements(spec));
  progress("Checking the submittal against the spec (two independent readings, then quote verification)…");
  // engine tag in the key: results cached by an older engine (v1, 2026-12-04) must not be served as v3 verdicts
  const c = await cached("compliance", hash({ spec: specKey, sub: hash(sub.bytes), engine: "v3-tesseract" }), async () => {
    const x = await checkCompliance({ spec, submittal: sub, options: { specReading: r.value } });
    return { ...x, cost_usd: Math.round((x.cost_usd + r.value.usd) * 1e6) / 1e6, latency_ms: Math.round(performance.now() - t0) };
  });
  const spent = c.hit ? 0 : c.value.cost_usd - (r.hit ? r.value.usd : 0);
  const compliance: ComplianceResult = c.hit ? Object.assign(c.value, { cached: true }) : c.value;
  return { spec, sub, specKey, reading: r.value, compliance, spent };
}

/** Adds the review decision (Approved / as noted / revise and resubmit / rejected + numbered comments + letter). Pure code, $0. */
const withDisposition = (c: ComplianceResult) => ({ ...c, disposition: decide(c) });

export async function checkSubmittal(spec: string, submittal: string, progress: Progress = quiet): Promise<ComplianceResult & { disposition: ReturnType<typeof decide> }> {
  return withDisposition((await analyze(spec, submittal, progress)).compliance);
}

export function predictLeadTime(item: LeadTimeQuery): LeadTime {
  return estimateLeadTime(item);
}

export function assessDeliveryRisk(schedule: unknown, o: { only?: string[]; deviates?: string[]; usd_per_day?: UserCost; monte_carlo?: boolean } = {}) {
  const { ctx, items: all } = fromScheduleJson(schedule as Parameters<typeof fromScheduleJson>[0], { usd_per_day: o.usd_per_day });
  const items = o.only?.length ? all.filter((i) => o.only!.includes(i.item_id)) : all;
  if (o.only?.length && items.length !== o.only.length) {
    throw new Error(`Unknown item id(s): ${o.only.filter((id) => !all.some((i) => i.item_id === id)).join(", ")}. Known: ${all.map((i) => i.item_id).join(", ")}`);
  }
  const base = cpm(ctx.activities);
  const leads = new Map<string, LeadTime>();
  const results = items.map((it) => {
    const lt = estimateLeadTime({ item_id: it.item_id, equipment_type: it.equipment_type, description: it.description, size: it.size });
    leads.set(it.item_id, lt);
    return assessRisk(ctx, { ...it, compliance: o.deviates?.includes(it.item_id) ? "DEVIATES" : undefined }, lt, base);
  });
  const combined = combinedSlip(ctx, items, leads, results, base);
  if (o.monte_carlo === false) return { results, combined };
  // [risk-agent] all items drawn together; the comonotonic run is the "one market-wide shock" bound.
  const withC = items.map((it) => ({ ...it, compliance: o.deviates?.includes(it.item_id) ? ("DEVIATES" as const) : undefined }));
  const mc = (correlation: "independent" | "comonotonic") => monteCarlo(ctx, withC, leads, results, base, { correlation });
  return { results, combined, monte_carlo: { independent: mc("independent"), comonotonic: mc("comonotonic") } };
}

/** Load + read the spec, check the submittal, then search for alternatives that fix its failing rows. */
export async function findAlternatives(
  specRef: string, submittalRef: string,
  o: { requirement_ids?: string[]; progress?: Progress; maxCandidates?: number } = {},
): Promise<DiscoveryResult> {
  const progress = o.progress ?? quiet;
  const a = await analyze(specRef, submittalRef, progress);
  const failing = a.compliance.findings.filter((f) => (o.requirement_ids?.length ? o.requirement_ids.includes(f.req.id) : f.verdict === "DEVIATES"));
  const r = await discover(a.spec, a.specKey, a.reading, a.compliance, failing, submittalRef, progress, o.maxCandidates);
  return { ...r, cost_usd: Math.round((r.cost_usd + a.spent) * 1e6) / 1e6 };
}

function discover(spec: LoadedPdf, specKey: string, reading: SpecReading, compliance: ComplianceResult, failing: Finding[], submittalRef: string, progress: Progress, maxCandidates?: number, requiredOnSite?: string) {
  progress(`Searching for alternative datasheets (${failing.length} failing row(s) to fix)…`);
  return discoverAlternatives({
    compliance, failing, spec_key: specKey, exclude: [submittalRef], maxCandidates,
    makers: reading.manufacturers, orEqual: reading.or_equal,   // spec's named makers searched first; closed list screens others out
    // explicit anchor: a replacement is ordered today; compared with the schedule's need date when there is one
    needBy: { order_date: new Date().toISOString().slice(0, 10), ...(requiredOnSite ? { required_on_site: requiredOnSite } : {}) },
    check: (pdf) => { progress(`Checking candidate ${pdf.source}…`); return checkCompliance({ spec, submittal: pdf, options: { specReading: reading } }); },
    leadTime: async (fit) => estimateLeadTime(itemFromCompliance(fit)),
  });
}

function itemFromCompliance(c: ComplianceResult): LeadTimeQuery {
  // ponytail: no size from the compliance rows (the first "A" figure could be SCCR, not the bus rating); a wider range is honest.
  return { item_id: c.item_id, equipment_type: c.equipment_type, description: [c.manufacturer, c.model, c.equipment_type].filter(Boolean).join(" ") };
}

// ---------- the full pipeline ----------

export interface PipelineInput {
  spec_url: string;
  submittal_url: string;
  schedule?: unknown;               // data/schedule.json format
  schedule_item_id?: string;        // which procured item in the schedule this submittal is for
  discovery?: "auto" | "never" | "always";
  maxCandidates?: number;           // discovery: datasheets to check (default 3; the live site uses fewer)
  progress?: Progress;
}

export async function runPipeline(i: PipelineInput): Promise<PipelineOut> {
  const t0 = performance.now();
  const progress = i.progress ?? quiet;
  let cost = 0;
  const done = (r: Pick<PipelineOut, "compliance" | "lead_time" | "risk" | "status"> & Partial<PipelineOut>): PipelineOut =>
    ({ ...r, total_cost_usd: Math.round(cost * 1e6) / 1e6, total_latency_ms: Math.round(performance.now() - t0) });

  // 1. compliance (the spec is read once and reused by discovery)
  let a: Awaited<ReturnType<typeof analyze>>;
  try {
    a = await analyze(i.spec_url, i.submittal_url, (m) => progress(`1/4 ${m}`));
    cost += a.spent;
  } catch (e) {
    cost += Number((e as any)?.usd ?? 0);
    return done({ compliance: null, lead_time: null, risk: null, status: "ERROR", error: (e as Error).message });
  }
  const { spec, specKey, reading, compliance } = a;
  const deviates = compliance.findings.filter((f) => f.verdict === "DEVIATES");
  const notes: string[] = [];

  // 2 + 3. lead time and schedule risk (pure code, instant)
  progress("2/4 Lead time…");
  let lead_time: LeadTime = estimateLeadTime(itemFromCompliance(compliance));
  let risk: PipelineOut["risk"] = null;
  if (i.schedule) {
    progress("3/4 Schedule risk (CPM)…");
    try {
      const { items } = fromScheduleJson(i.schedule as Parameters<typeof fromScheduleJson>[0]);
      const type = classify(compliance.equipment_type);
      const match = i.schedule_item_id ? items.filter((x) => x.item_id === i.schedule_item_id) : items.filter((x) => type && classify(x.equipment_type) === type);
      if (match.length === 1) {
        // Whole schedule (so the Monte Carlo sees every item's lead time together), this item marked DEVIATES if it does.
        const r = assessDeliveryRisk(i.schedule, { deviates: deviates.length ? [match[0].item_id] : [] });
        risk = { ...r.results.find((x) => x.item_id === match[0].item_id)!, ...(r.monte_carlo ? { monte_carlo: r.monte_carlo } : {}) };
        // The schedule item carries its size, so its lead time is the sharper one; use it for the whole result.
        lead_time = estimateLeadTime({ item_id: match[0].item_id, equipment_type: match[0].equipment_type, description: match[0].description, size: match[0].size });
      } else {
        notes.push(`Schedule given but the item could not be identified (${match.length} matches); pass schedule_item_id, one of: ${items.map((x) => x.item_id).join(", ")}.`);
      }
    } catch (e) {
      notes.push(`Schedule risk failed: ${(e as Error).message}`);
    }
  }

  // 4. discovery: any DEVIATES row (every "shall" is a hard requirement), or the item threatens the milestone
  const slow = risk?.risk_level === "HIGH" || risk?.risk_level === "CRITICAL";
  let disc: DiscoveryResult | undefined;
  if (i.discovery === "always" || (i.discovery !== "never" && (deviates.length > 0 || slow))) {
    progress("4/4 Searching for verified alternatives…");
    try {
      disc = await discover(spec, specKey, reading, compliance, deviates, i.submittal_url, progress, i.maxCandidates, risk?.required_on_site);
      cost += disc.cost_usd;
    } catch (e) {
      notes.push(`Discovery failed: ${(e as Error).message}`);
    }
  }

  // Lead time the submittal itself states (regex over its page text, quote = the sentence on that page) vs the market range.
  const stated = compareStated(lead_time, a.sub.pages, a.sub.source);
  if (stated) lead_time = { ...lead_time, vendor_stated: stated };

  const unsure = compliance.summary.not_sure > 0 || compliance.findings.length === 0 || lead_time.status === "NOT_SURE" || risk?.status === "NOT_SURE" || notes.length > 0;
  const { alternatives, ...discovery } = disc ?? ({} as Partial<DiscoveryResult>);
  return done({
    compliance: withDisposition(compliance), lead_time, risk,
    ...(disc ? { alternatives, discovery: discovery as Omit<DiscoveryResult, "alternatives"> } : {}),
    status: unsure ? "NOT_SURE" : "OK",
    ...(notes.length ? { error: notes.join(" ") } : {}),
  });
}

/** Sets Source.url on every finding (and each alternative's findings) so a UI can open `url#page=N`. Mutates and returns r. */
export function stampUrls<T extends Pick<PipelineOut, "compliance" | "alternatives">>(r: T, specUrl: string, submittalUrl: string): T {
  const stamp = (c: ComplianceResult | null | undefined, subUrl: string) => c?.findings.forEach((f) => {
    f.spec_source.url ??= specUrl;
    if (f.submitted) f.submitted.source.url ??= subUrl;
  });
  stamp(r.compliance, submittalUrl);
  r.alternatives?.forEach((a) => stamp(a.spec_fit, a.datasheet_url));
  return r;
}
