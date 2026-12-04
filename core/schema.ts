// Shared data format for every Pramaan module (source of truth; mirrors BUILD_CONTEXT §6).
// Each zod schema validates at trust boundaries (API input, LLM output, files); the TS type is inferred from it.
// Refinements vs §6 are listed in docs/AGENT_LOG.md under "Schema changes".
import { z } from "zod";

// ---------- building blocks ----------

/** A requirement or submitted value: number, text, list (for "in"), or a closed range. */
export const Value = z.union([
  z.number(),
  z.string(),
  z.array(z.string()),
  z.object({ min: z.number(), max: z.number() }),
]);
export type Value = z.infer<typeof Value>;

/** How a quote was matched against the unpdf text of its cited page (set by core/quote.ts). */
export const QuoteMatch = z.enum(["exact", "normalized", "fuzzy", "none"]);
export type QuoteMatch = z.infer<typeof QuoteMatch>;

export const Source = z.object({
  doc: z.string(),                         // file name or doc label, e.g. "26 24 13 spec"
  page: z.int().min(1).optional(),         // 1-based, same numbering as loadPdf().pages
  row: z.string().optional(),              // table row / line label when the source is a table (e.g. leadtimes.csv)
  url: z.string().optional(),
  quote: z.string(),                       // verbatim text; must be found on `page` to be verified
  verified: z.boolean(),                   // true only if the quote gate found it on the cited page
  match: QuoteMatch.optional(),
  // v2: the quote was checked against OCR text of a scanned page (UI: "read from a scanned page").
  // "tesseract" = independent open-source OCR; "model" = Gemini's own transcription (fallback, weaker proof)
  ocr: z.enum(["tesseract", "model"]).optional(),
});
export type Source = z.infer<typeof Source>;

export const Operator = z.enum(["=", ">=", "<=", "in", "present", "range"]);
export type Operator = z.infer<typeof Operator>;

export const Requirement = z.object({
  id: z.string(),                          // stable within a run, e.g. "R07"
  article_ref: z.string(),                 // e.g. "2.3.B.4"
  attribute: z.string(),                   // e.g. "short-circuit current rating"
  operator: Operator,
  value: Value,                            // "present" → the feature name; "range" → {min,max}; "in" → string[]
  unit: z.string().optional(),
  tolerance: z.string().optional(),        // as written, e.g. "±5%"; interpreted by core/compare.ts
  quote: z.string(),
  page: z.int().min(1),
});
export type Requirement = z.infer<typeof Requirement>;

export const Verdict = z.enum(["COMPLIES", "DEVIATES", "MISSING", "NOT_SURE"]);
export type Verdict = z.infer<typeof Verdict>;

export const Finding = z.object({
  req: Requirement,
  verdict: Verdict,
  submitted: z.object({ value: Value, unit: z.string().optional(), source: Source }).optional(),
  spec_source: Source,
  comparison_text: z.string(),             // built from the numbers, e.g. "65,000 A ≥ 65,000 A required"
  confidence: z.number().min(0).max(1),    // from evidence, never the model's self-rating
  reason_if_not_sure: z.string().optional(),
  // v3 (asymmetricVeto): a DEVIATES our checks could not confirm is kept, never hidden as NOT_SURE.
  // verified: false → show as "Possible deviation, check this"; unverified_reason says which check failed.
  verified: z.boolean().optional(),
  unverified_reason: z.string().optional(),
});
export type Finding = z.infer<typeof Finding>;

export const ComplianceResult = z.object({
  item_id: z.string(),
  spec_section: z.string(),                // e.g. "26 24 13"
  equipment_type: z.string(),
  manufacturer: z.string().optional(),
  model: z.string().optional(),
  findings: z.array(Finding),
  summary: z.object({
    complies: z.int().min(0),
    deviates: z.int().min(0),
    missing: z.int().min(0),
    not_sure: z.int().min(0),
    coverage: z.number().min(0).max(1),    // share of rows answered (not NOT_SURE)
  }),
  expected_resubmit_days: z.number().optional(),
  // Spec clauses the engine read but cannot check against a datasheet (execution, warranty, "as shown on drawings").
  // Listed, never silently dropped; not counted in coverage. (engine agent, wave 2)
  not_checkable: z.array(z.object({
    article_ref: z.string(), text: z.string(), page: z.int().min(1).optional(), reason: z.string(),
    needs: z.string().optional(),            // document that can prove it: shop_drawing | test_report | warranty_or_admin | execution | ...
  })).optional(),
  basis_of_design: z.string().optional(),  // spec's basis-of-design maker, if it names one (for MET_WITH_NOTE mapping)
  cost_usd: z.number().min(0),
  latency_ms: z.number().min(0),
});
export type ComplianceResult = z.infer<typeof ComplianceResult>;

const P3 = z.object({ p10: z.number(), p50: z.number(), p90: z.number() });
const P3Date = z.object({ p10: z.iso.date(), p50: z.iso.date(), p90: z.iso.date() });

export const LeadTime = z.object({
  item_id: z.string(),
  equipment_type: z.string(),
  weeks: P3.nullable(),                    // null when NOT_SURE — never defaulted
  clock_start: z.enum(["ARO", "after_approval", "unstated"]),
  drivers: z.array(z.string()),
  sources: z.array(Source),
  status: z.enum(["OK", "NOT_SURE"]),
  reason_if_not_sure: z.string().optional(),
  // leadtime agent 2026-12-05 (additive): a lead time the submittal itself states, quote-gated, vs the market range above.
  vendor_stated: z.object({
    weeks: z.object({ low: z.number(), high: z.number() }).nullable(),   // null when the submittal states conflicting values
    clock_start: z.enum(["ARO", "after_approval", "unstated"]),
    sources: z.array(Source),
    vs_market: z.enum(["BELOW_MARKET_P10", "WITHIN_MARKET", "ABOVE_MARKET_P90", "NO_MARKET", "CONFLICT"]),
    note: z.string(),                                                      // built from the numbers
  }).optional(),
});
export type LeadTime = z.infer<typeof LeadTime>;

export const RiskItem = z.object({
  item_id: z.string(),
  activity_id: z.string(),
  required_on_site: z.iso.date(),          // ISO date (YYYY-MM-DD)
  expected_arrival: P3Date.nullable(),     // null when lead time is NOT_SURE
  total_float_days: z.number(),
  slip_days: z.object({ p50: z.number(), p90: z.number() }).nullable(),
  on_critical_path: z.boolean(),
  risk_level: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).nullable(), // null ⇔ status NOT_SURE
  cost_of_delay_usd: z.object({ p50: z.number(), p90: z.number() }).optional(),
  p_miss: z.number().min(0).max(1).optional(),                 // P(arrival after the breaking point); see core/risk.ts
  expected_milestone_slip_days: z.number().min(0).optional(),
  explanation: z.string(),                 // built from the computed numbers
  sources: z.array(Source),
  status: z.enum(["OK", "NOT_SURE"]),
  reason_if_not_sure: z.string().optional(),
});
export type RiskItem = z.infer<typeof RiskItem>;

export const Alternative = z.object({
  manufacturer: z.string(),
  model: z.string(),
  datasheet_url: z.string(),
  spec_fit: ComplianceResult,
  lead_time: LeadTime.optional(),
});
export type Alternative = z.infer<typeof Alternative>;

export const PipelineResult = z.object({
  compliance: ComplianceResult.nullable(),     // null only when status is ERROR before compliance ran
  lead_time: LeadTime.nullable(),
  risk: RiskItem.nullable(),
  alternatives: z.array(Alternative).optional(),
  status: z.enum(["OK", "NOT_SURE", "ERROR"]),
  error: z.string().optional(),
  total_cost_usd: z.number().min(0),
  total_latency_ms: z.number().min(0),
});
export type PipelineResult = z.infer<typeof PipelineResult>;
