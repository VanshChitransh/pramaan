// The 5 MCP tools, registered once and served by BOTH transports: api/mcp.ts (remote HTTP) and mcp/cli.ts (npx stdio).
// Tools are thin: validate input (zod) → call core/pipeline.ts → return a short text summary + typed structuredContent.
// Descriptions are written for the calling AI agent (e.g. Kaya's Amber): when to use, inputs, outputs, honesty rules.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  assessDeliveryRisk, checkSubmittal, findAlternatives, predictLeadTime, runPipeline,
  ComplianceOut, DiscoveryOutput, LeadTimeOut, PipelineOut, RiskOut, type Progress,
} from "./pipeline.js";
import { resolveSchedule } from "./schedule_import.js";
import type { ComplianceResult } from "./schema.js";

const pdfRef = (what: string) =>
  z.string().min(1).describe(
    `${what}: an https URL that returns the PDF bytes (e.g. a Vercel Blob / S3 / vendor link). ` +
    "A local file path also works when the server runs locally via `npx pramaan-mcp`. Do not pass base64.",
  );

const HONESTY =
  " Every value carries a source (document, page, verbatim quote, verified flag). NOT_SURE means a human must check: " +
  "relay it as such, never upgrade it to a pass. Results include cost_usd and latency_ms.";

const ItemInput = z.object({
  item_id: z.string().default("ITEM-1").describe("Your id for the line item, echoed back."),
  equipment_type: z.string().optional().describe(
    "Equipment type, free text or canonical, e.g. 'low voltage switchboard', 'diesel generator', 'pad-mounted transformer', 'switchgear_mv'.",
  ),
  description: z.string().optional().describe("Free-text description incl. size, e.g. '3,000 kW diesel standby generator' or '4000 A 480 V switchboard'."),
  size: z.object({ value: z.number(), unit: z.string() }).optional().describe("Size if known separately: unit one of kW, MW, kVA, MVA, kV, A."),
});

const ScheduleInput = z.looseObject({
  project: z.looseObject({}).describe("Project header: start_date (ISO), milestone_id, optional it_load_mw and cost_of_delay with source."),
  activities: z.array(z.looseObject({})).describe("Activities: id, name, duration_days, predecessors (ids or {id,type,lag}), optional procured-item fields."),
}).describe(
  "Project schedule in Pramaan's schedule.json format (calendar days from project.start_date). See " +
  "https://usepramaan.vercel.app for the sample. Omit to skip schedule risk.",
);

/** Wraps a result as MCP output: short text for the model + typed JSON for the caller's code. */
const out = <T extends object>(summary: string, data: T) => ({
  content: [{ type: "text" as const, text: summary }],
  structuredContent: data as Record<string, unknown>,
});

/** MCP progress notifications, only when the client sent a progressToken (some clients reset their timeout on each). */
function progressOf(ctx: any): Progress {
  const token = ctx?.mcpReq?._meta?.progressToken;
  let n = 0;
  return (message) => {
    if (token === undefined) return;
    void ctx.mcpReq.notify({ method: "notifications/progress", params: { progressToken: token, progress: ++n, message } }).catch(() => {});
  };
}

export function registerTools(server: McpServer): void {
  server.registerTool("check_submittal", {
    title: "Check a submittal against its spec section",
    description:
      "Compare a construction submittal / product datasheet PDF against the specification section PDF it must meet " +
      "(e.g. CSI 26 24 13 switchboards, 26 32 13 generators, 26 12 00 transformers). Returns one finding per spec " +
      "requirement: COMPLIES / DEVIATES / MISSING / NOT_SURE, with the spec quote+page, the datasheet quote+page, a " +
      "comparison built from the numbers (e.g. '65,000 A ≥ 65,000 A required') and an evidence-based confidence, plus " +
      "summary counts and coverage, and a reviewer-style `disposition` (Approved / Approved as noted / Revise and resubmit / Rejected, numbered comments citing clause + quotes, and a ready review letter). Use this first when asked to review or approve a submittal. Typically 20–90 s." + HONESTY,
    inputSchema: z.object({ spec_url: pdfRef("The specification section PDF"), submittal_url: pdfRef("The submittal / product datasheet PDF") }),
    outputSchema: ComplianceOut,
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ spec_url, submittal_url }, ctx) => {
    const r = await checkSubmittal(spec_url, submittal_url, progressOf(ctx));
    return out(summarizeCompliance(r), r);
  });

  server.registerTool("predict_lead_time", {
    title: "Predict lead time (P10/P50/P90 weeks)",
    description:
      "Estimate manufacturing + delivery lead time for one equipment item as P10/P50/P90 weeks, from published, dated " +
      "manufacturer and industry sources (each source row is returned with its URL and quote). Also says when the clock " +
      "starts (ARO = after order, after_approval = after submittal approval, unstated). If fewer than two independent " +
      "publishers cover the item it returns status NOT_SURE with weeks=null instead of guessing. Instant, no LLM cost." + HONESTY,
    inputSchema: z.object({ item: ItemInput }),
    outputSchema: LeadTimeOut,
    annotations: { readOnlyHint: true },
  }, async ({ item }) => {
    const r = predictLeadTime(item);
    return out(r.weeks ? `${r.item_id} (${r.equipment_type}): ${r.weeks.p10}/${r.weeks.p50}/${r.weeks.p90} weeks P10/P50/P90, clock ${r.clock_start}, ${r.sources.length} sources.`
      : `${r.item_id}: lead time NOT_SURE — ${r.reason_if_not_sure ?? "no sourced data"}.`, r);
  });

  server.registerTool("assess_delivery_risk", {
    title: "Assess delivery risk against the schedule (CPM)",
    description:
      "For procured items in a project schedule: compute (critical path method) each item's required-on-site " +
      "date, total float, P10/P50/P90 arrival date from its lead time, days late, days the milestone slips, risk level " +
      "LOW/MEDIUM/HIGH/CRITICAL, cost of delay, and a seeded Monte Carlo of the milestone with every item drawn at once " +
      "(merge bias). Give the user's own schedule as `schedule_file` (CSV or MS Project XML, inline text or https URL) " +
      "with `project` (start_date, calendar, milestone) — missing or ambiguous inputs come back NOT_SURE with the reason, " +
      "and loops / dangling predecessors / open ends are reported in `schedule.issues`. With no schedule at all it uses a " +
      "FICTIONAL sample project and says so in `schedule.label`; never present those dates as real. Cost of delay uses " +
      "`usd_per_day` if given; otherwise an upper-end published figure labelled 'up to'. " +
      "Pass `deviates` with item ids whose submittal came back DEVIATES (adds the sourced resubmittal cycle). " +
      "If an item's lead time or order date is unknown it returns NOT_SURE for that item. Instant, no LLM cost." + HONESTY,
    inputSchema: z.object({
      schedule: ScheduleInput.optional(),
      // [risk-agent] user's own schedule export + header + $/day (core/schedule_import.ts)
      schedule_file: z.object({
        format: z.enum(["csv", "mspdi"]).describe("csv: columns id, name, duration, predecessors (e.g. 'A10; A20 SS+5'), optional item_id, equipment_type, item_description, order_date, approval_date, start_no_earlier_than. mspdi: Microsoft Project XML."),
        text: z.string().optional().describe("The file content."),
        url: z.string().optional().describe("Or an https URL returning it."),
      }).optional().describe("The user's own schedule export. Takes precedence over `schedule`."),
      project: z.object({
        name: z.string().optional(),
        start_date: z.string().optional().describe("ISO date of schedule day 0. Required for CSV (MSPDI: read from the file)."),
        calendar: z.enum(["calendar_days", "working_days"]).optional().describe("What a duration of 1 means. Required for CSV (MSPDI: read from the file). Never assumed."),
        weekend: z.array(z.string()).optional().describe("working_days only: non-working weekdays, e.g. ['Sat','Sun']."),
        holidays: z.array(z.string()).optional().describe("working_days only: ISO dates not worked."),
        milestone_id: z.string().optional().describe("Activity whose date we protect (default: the single activity that ends the network)."),
        it_load_mw: z.number().optional().describe("Data-center IT load, MW (enables the upper-end $/MW/day default)."),
      }).optional(),
      procured_items: z.array(z.object({
        item_id: z.string(), ros_activity: z.string().describe("Activity id that installs it."),
        equipment_type: z.string(), description: z.string().default(""),
        order_date: z.string().optional(), approval_date: z.string().optional(),
      })).optional().describe("Procured items for an MSPDI file (CSV can mark them in columns)."),
      usd_per_day: z.object({ low: z.number().min(0), high: z.number().min(0), source: z.string().optional() }).optional()
        .describe("Your project's own cost of one day of milestone delay (low = high for a single figure). Overrides the published upper-end default."),
      items: z.array(z.string()).optional().describe("Only assess these item ids (default: every procured item in the schedule)."),
      deviates: z.array(z.string()).optional().describe("Item ids whose submittal compliance came back DEVIATES."),
    }),
    outputSchema: RiskOut,
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ schedule, schedule_file, project, procured_items, usd_per_day, items, deviates }) => {
    const { schedule: sched, info } = await resolveSchedule({ schedule, schedule_file, project, procured_items });
    if (!sched) {
      const empty = { results: [], combined: {}, schedule: info };
      return out(`Schedule NOT_SURE — not assessed:\n${info.issues.filter((x) => x.level === "blocking").map((x) => `- ${x.message}`).join("\n")}`, empty);
    }
    const r = { ...assessDeliveryRisk(sched, { only: items, deviates, usd_per_day }), schedule: info };
    const mc = r.monte_carlo?.independent;
    return out([
      info.source === "sample_fictional" ? info.label : `Schedule: ${info.label}${info.issues.length ? ` (${info.issues.length} import note(s), see schedule.issues)` : ""}.`,
      ...r.results.map((x) => `${x.item_id}: ${x.risk_level ?? "NOT_SURE"} — ${x.explanation}`),
      mc ? `All items together (${mc.method}): P(milestone slips) ${Math.round(mc.p_milestone_slips * 100)}%, slip P50 ${mc.slip_days.p50} d, P90 ${mc.slip_days.p90} d.` : "",
    ].filter(Boolean).join("\n"), r);
  });

  server.registerTool("find_alternatives", {
    title: "Find verified alternative products",
    description:
      "When a submittal DEVIATES from its spec, find real alternative products: searches the web for manufacturer " +
      "datasheets, downloads each PDF and runs it through the SAME compliance check against the SAME spec. Returns at " +
      "most 3 alternatives, each with its full spec_fit (findings with quotes) and lead time, plus `considered`: every URL " +
      "looked at and why it was kept or rejected. A product is only suggested if its datasheet was retrieved, its maker " +
      "and model appear in it, and every row the submittal failed is verifiably met. An empty list is a valid answer — do " +
      "not invent products to fill it. 30–120 s on first run; repeat runs are served from cache." + HONESTY,
    inputSchema: z.object({
      spec_url: pdfRef("The specification section PDF"),
      submittal_url: pdfRef("The submittal that failed (its DEVIATES rows define what the alternative must fix)"),
      requirement_ids: z.array(z.string()).optional().describe(
        "Optional: only these requirement ids (from check_submittal findings[].req.id) must be fixed; default = all DEVIATES rows.",
      ),
    }),
    outputSchema: DiscoveryOutput,
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ spec_url, submittal_url, requirement_ids }, ctx) => {
    const r = await findAlternatives(spec_url, submittal_url, { requirement_ids, progress: progressOf(ctx) });
    const lines = r.alternatives.map((a) => `- ${a.manufacturer} ${a.model}: ${a.spec_fit.summary.complies} complies, ${a.spec_fit.summary.deviates} deviates — ${a.datasheet_url}`);
    return out(r.alternatives.length ? `Verified alternatives (query "${r.query}"):\n${lines.join("\n")}`
      : `No verified alternative found (query "${r.query}", ${r.considered.length} candidates checked; see considered[] for reasons).`, r);
  });

  server.registerTool("run_pipeline", {
    title: "Full review: compliance → lead time → schedule risk → alternatives",
    description:
      "One call for the whole procurement check of a submittal: (1) compliance vs the spec, (2) lead time, (3) if a " +
      "schedule is given, CPM delivery risk for the item, (4) if any row DEVIATES or risk is HIGH/CRITICAL, verified " +
      "alternatives. Returns PipelineResult with status OK / NOT_SURE / ERROR, total_cost_usd and total_latency_ms. " +
      "Slowest tool (1–4 min); prefer check_submittal if you only need compliance." + HONESTY,
    inputSchema: z.object({
      spec_url: pdfRef("The specification section PDF"),
      submittal_url: pdfRef("The submittal / product datasheet PDF"),
      schedule: ScheduleInput.optional(),
      schedule_item_id: z.string().optional().describe("Which procured item in the schedule this submittal is for (required for risk when the schedule has several)."),
      discovery: z.enum(["auto", "never", "always"]).default("auto").describe("auto = only when DEVIATES or risk HIGH/CRITICAL."),
    }),
    outputSchema: PipelineOut,
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async (args, ctx) => {
    const r = await runPipeline({ ...args, progress: progressOf(ctx) });
    return out(summarizePipeline(r), r);
  });
}

function summarizeCompliance(r: ComplianceResult): string {
  const s = r.summary;
  const who = [r.manufacturer, r.model].filter(Boolean).join(" ") || "submittal";
  const d = (r as ComplianceResult & { disposition?: { decision: string; reason: string } }).disposition;
  const bad = r.findings.filter((f) => f.verdict === "DEVIATES" || f.verdict === "MISSING").slice(0, 8)
    .map((f) => `- ${f.verdict} ${f.req.article_ref} ${f.req.attribute}: ${f.comparison_text}`);
  return [`${who} vs spec ${r.spec_section} (${r.equipment_type}): ${s.complies} complies, ${s.deviates} deviates, ${s.missing} missing, ` +
    `${s.not_sure} not sure (coverage ${Math.round(s.coverage * 100)}%). Cost $${r.cost_usd.toFixed(3)}, ${(r.latency_ms / 1000).toFixed(1)} s.`,
    ...(d ? [`Review decision: ${d.decision.toUpperCase()} — ${d.reason} (full letter in structuredContent.disposition.letter)`] : []), ...bad].join("\n");
}

function summarizePipeline(r: PipelineOut): string {
  const parts = [`Status ${r.status}${r.error ? `: ${r.error}` : ""}. Total $${r.total_cost_usd.toFixed(3)}, ${(r.total_latency_ms / 1000).toFixed(1)} s.`];
  if (r.compliance) parts.push(summarizeCompliance(r.compliance));
  if (r.lead_time) parts.push(r.lead_time.weeks ? `Lead time ${r.lead_time.weeks.p10}/${r.lead_time.weeks.p50}/${r.lead_time.weeks.p90} weeks (P10/P50/P90).` : `Lead time NOT_SURE: ${r.lead_time.reason_if_not_sure ?? ""}`);
  if (r.risk) parts.push(`Risk ${r.risk.risk_level ?? "NOT_SURE"}: ${r.risk.explanation}`);
  if (r.alternatives) parts.push(r.alternatives.length ? `Alternatives: ${r.alternatives.map((a) => `${a.manufacturer} ${a.model}`).join("; ")}` : "Alternatives: none verified.");
  return parts.join("\n");
}

