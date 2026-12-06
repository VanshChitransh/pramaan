// Result types come straight from the pipeline's schema (type-only import, so zod never reaches the bundle).
export type {
  Alternative,
  ComplianceResult,
  Finding,
  LeadTime,
  PipelineResult,
  RiskItem,
  Source as Citation,
  Verdict,
} from "../../core/schema.ts";

import type { PipelineResult } from "../../core/schema.ts";

/** Review decision from core/disposition.ts (pure code over the findings). Local copy of the shape: no core import. */
export type Decision = "Approved" | "Approved as noted" | "Revise and resubmit" | "Rejected";
export type ReviewComment = {
  n: number; severity: "critical" | "major" | "minor"; verdict: string; blocking: boolean; article_ref: string; attribute: string;
  action: string; finding: string;
};
export type Disposition = { decision: Decision; reason: string; comments: ReviewComment[]; letter: string };

/** Whole-schedule Monte Carlo (core/montecarlo.ts), attached to the result's risk item by the pipeline. */
export type McRun = {
  p_milestone_slips: number; n: number; correlation: string;
  slip_days: { mean: number; p50: number; p80: number; p90: number; p95: number };
  per_item: { item_id: string; p_past_breaking_point: number; share_of_slips_driven: number }[];
  items_at_schedule_assumption: string[];
};
export type RiskExtra = {
  milestone_slip_days?: { p50: number; p90: number };
  latest_safe_arrival?: string;
  monte_carlo?: { independent: McRun; comonotonic: McRun };
};
/** Discovery's audit trail: every datasheet considered, with why it was not suggested. */
export type Considered = { url: string; title?: string; status: "kept" | "rejected" | "unverified"; reason: string; maker?: string };

/** A saved result may carry a note saying it is a hand-built placeholder. */
export type ShownResult = PipelineResult & {
  _placeholder?: string;
  compliance: (PipelineResult["compliance"] & { disposition?: Disposition }) | null;
  discovery?: { considered: Considered[] };
};

/** Shape of web/public/eval/results.json (written by the eval harness; see API_CONTRACT.md). */
export type Interval = { v: number; lo: number; hi: number };
export type EvalSystem = {
  id: string;
  label: string;
  /** "ours" = current engine; any other "ours_*" (e.g. "ours_v2") is a newer version of ours. */
  kind: "ours" | "baseline" | `ours_${string}`;
  model: string;
  /** tp/fp/fn = real problems caught / false alarms / real problems missed (counts; optional in older files). */
  deviates: { precision: Interval; recall: Interval; f1: Interval; tp?: number; fp?: number; fn?: number };
  n_cases?: number;
  n_rows?: number;
  invented_value_rate: number;
  citation_validity: number;
  coverage: number;
  cost_usd_per_case: number;
  latency_s_p50: number;
  by_trap: Record<string, number | null>;
};
export type EvalResults = {
  placeholder?: boolean;
  generated_at: string;
  test_set: { cases: number; rows: number; deviates_rows: number; note?: string };
  trap_types: { id: string; label: string }[];
  systems: EvalSystem[];
  ablation: { id: string; label: string; f1: number }[];
  cases: { id: string; title: string; spec: string; submittal: string; rows: number; correct: number; deviates_found: number; deviates_total: number; not_sure: number }[];
  wrong: { case_id: string; requirement: string; expected: string; got: string; why: string }[];
  /** Held-out set test2 (eval/web_evidence.ts): v1, v2, Flash, plus the v3 replay as a separate, labelled line. */
  test2?: {
    title: string; cases: number; rows: number; deviates_rows: number; note: string; report: string;
    systems: EvalSystem[];
    ocr: { tesseract: number; model_read: number; of_decisions: number };
    after_fix?: { label: string; caveat: string; caught: number; of: number; false_alarms: number; coverage: number; checkable: number; flagged: number; flagged_checked: number; flagged_possible: number; what: string; report: string };
  };
  specialists?: { id: string; name: string; question: string; number: string; detail: string; label: string; report: string }[];
  extra_limits?: { id: string; what: string; why: string; status: "fixed" | "improved" | "known" }[];
  aecbench?: {
    with_layer?: { ours: number; b1: number; approved_passed_ours: string; held_out: boolean };
    ours: number; b1_flash_one_prompt?: number; n: number; paper_best_with_tools: number; paper_best_plain_agent: number;
    approved_passed_ours?: string; approved_passed_b1?: string; note?: string;
  };
};
