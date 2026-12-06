// Review decision: what a submittal reviewer sends back. Pure code, no LLM, $0.
//   per row:  severity = critical | major | minor   (keyword table below; unknown → major, the conservative default)
//   per item: decision = Approved | Approved as noted | Revise and resubmit | Rejected, with numbered comments
// Never changes the engine's verdicts: it only reads them (and their already-verified quotes) and decides what they mean
// for the package. Rules are about attribute WORDS only: no document names, ids or values.
import type { ComplianceResult, Finding, Source } from "./schema.js";

export type Severity = "critical" | "major" | "minor";
export type Decision = "Approved" | "Approved as noted" | "Revise and resubmit" | "Rejected";

/** The table. First matching row wins, in this order: critical, then major, then minor. */
export const SEVERITY_TABLE: { severity: Severity; class: string; re: RegExp }[] = [
  // critical: electrical / structural / life-safety ratings and listings (a wrong value here is a safety or code problem)
  { severity: "critical", class: "voltage / frequency", re: /\bvolt(s|age)?\b|\bkv\b|\bvac\b|\bvdc\b|\bfrequency\b|\bhz\b/ },
  { severity: "critical", class: "current / ampacity", re: /\bcurrent\b|\bamp(s|ere|eres|acity)?\b/ },
  { severity: "critical", class: "interrupting / withstand / SCCR", re: /interrupt|withstand|short[- ]?circuit|\bsccr\b|\baic\b|\bkaic\b|\bfault\b|bus bracing/ },
  { severity: "critical", class: "power rating", re: /\bk(va|w)\b|\bmva\b|\bmw\b|power rating|output rating|\bkw rating\b|standby rating|prime rating/ },
  { severity: "critical", class: "phases / wires / poles", re: /\bphases?\b|\bwires?\b|\bpoles?\b|\bwye\b|\bdelta\b/ },
  { severity: "critical", class: "listing / certification", re: /\bul\b|\bnrtl\b|\blist(ed|ing)\b|\blabell?ed\b|\bcertifi(ed|cation)\b|\betl\b|\bfm approv|service[- ]entrance|\bsuse\b/ },
  { severity: "critical", class: "seismic / structural", re: /seismic|ieee\s*344|\bosh?pd\b|structural|wind load|design pressure|anchorage/ },
  { severity: "critical", class: "fire / smoke / life safety", re: /\bfire|flame|smoke|\b[ftl][- ]rating|ul\s*\d{3,4}\b|astm\s*e\s*(84|119|814|1966|2307)\b|egress|panic|exit device|life[- ]safety/ },
  { severity: "critical", class: "enclosure / ingress", re: /\bnema\b|enclosure (type|rating)|\bip\s?\d\d\b|ingress/ },
  { severity: "critical", class: "temperature rise / insulation class", re: /temperature rise|\brise\b|insulation (class|system)|\bk[- ]?factor\b/ },
  { severity: "critical", class: "protection / grounding", re: /\bgrounding\b|\bground[- ]fault|\bequipment ground|\bgfci?\b|arc[- ]?fla(sh|t)|surge|\bspd\b|overcurrent|\btrip\b|breaker/ },
  { severity: "critical", class: "code-mandated efficiency", re: /efficien|\bseer2?\b|\beer\b|\bieer\b|\bhspf\b|\bcop\b|u[- ]?factor|u[- ]?value|\bshgc\b|solar heat gain|doe 2016|10 cfr/ },
  // major: performance values and fit (a wrong value means the product may not do its job or fit)
  { severity: "major", class: "capacity / performance", re: /capacit|\bflow\b|\bgpm\b|\bcfm\b|\bbtu|\btons?\b|pressure|\bpsi\b|head\b|speed|\brpm\b|load|performance|output|\bvoc\b|consumption|\bgpf\b/ },
  { severity: "major", class: "sound", re: /sound|noise|\bdba?\b|acoustic|\bstc\b|\bnrc\b/ },
  { severity: "major", class: "dimensions / fit", re: /dimension|\bsize\b|height|width|depth|length|thickness|gauge|\bweight\b|clearance|diameter|spud|connection|footprint|mounting|outlet/ },
  { severity: "major", class: "type / material / construction", re: /\btype\b|style|material|construction|configuration|function|grade|standard|compliance/ },
  // minor: appearance, accessories, paperwork
  { severity: "minor", class: "finish / colour", re: /colou?r|finish|texture|gloss|sheen|pattern|appearance/ },
  { severity: "minor", class: "accessories / trim", re: /accessor|\btrim\b|cover plate|escutcheon|\bscreens?\b|\bseat\b|hardware set|spare|attic stock|extra (stock|material)/ },
  { severity: "minor", class: "warranty / documentation", re: /warrant|guarantee|documentation|qualification|experience|literature|manual|o ?& ?m|maintenance data|nameplate|\blabel\b|packag|shipping|training|submittal format|cleaning/ },
];

/** Manufacturer rows are judged separately: "named manufacturer, no substitution" is critical. */
const MAKER_ROW = /^(acceptable |approved |listed |named )?(manufacturer|manufacturers|maker|make|brand)s?$/;
/** Words (in the spec quote or the engine's own comparison text) showing the spec lets the engineer accept an equal. */
const EQUAL_ALLOWED = /or (approved )?equal|approved equal|equivalent|substitut|basis[- ]of[- ]design|not limited to|comparable product|allows an approved equal/;

const norm = (s: string | undefined) => (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const isMakerRow = (f: Finding) => f.req.id === "M" || MAKER_ROW.test(norm(f.req.attribute));

export interface RowSeverity { severity: Severity; class: string; matched: string }

const GENERIC = "type / material / construction"; // words like "standard", "type": the spec quote says which kind

const match = (text: string, only?: Severity) => {
  for (const row of SEVERITY_TABLE) {
    if (only && row.severity !== only) continue;
    const m = text.match(row.re);
    if (m) return { severity: row.severity, class: row.class, matched: m[0] };
  }
};

/**
 * Severity of one requirement row. The attribute decides first. If it matched nothing, or only a generic word
 * ("test standard", "type"), the spec quote is read too, and a critical class there wins ("test standard" for a
 * firestop rated per ASTM E814 is a fire rating). The quote can only raise a generic row to critical, never lower one.
 */
export function severityOf(f: Finding): RowSeverity {
  if (isMakerRow(f)) {
    // An unlisted maker where the spec allows equals is the engine's NOT_SURE "needs the engineer's acceptance":
    // that is a note for the engineer, not a safety defect. A maker the spec forbids (DEVIATES) or a maker the
    // submittal never names (MISSING) stays critical.
    const equal = f.verdict === "NOT_SURE" && EQUAL_ALLOWED.test(norm(`${f.req.quote} ${f.comparison_text}`));
    return equal ? { severity: "major", class: "manufacturer (equal allowed)", matched: "manufacturer + equal allowed" }
      : { severity: "critical", class: "named manufacturer", matched: "manufacturer" };
  }
  const a = match(norm(f.req.attribute));
  if (a && a.class !== GENERIC) return a;
  const quote = norm(f.req.quote);
  return match(quote, "critical") ?? a ?? match(quote) ?? { severity: "major", class: "unclassified (conservative default)", matched: "" };
}

/** Is a DEVIATES on this row "wrong product" (→ Rejected) rather than a fixable value (→ Revise and resubmit)? */
const IDENTITY = /^(product |equipment |fixture |unit )?(type|style|product|product type|equipment type)$/;
// An unconfirmed ("possible") identity deviation blocks with Revise and resubmit, never Rejected.
const wrongProduct = (f: Finding) => f.verdict === "DEVIATES" && f.verified !== false && (isMakerRow(f) || IDENTITY.test(norm(f.req.attribute)));

export interface Comment {
  n: number;
  severity: Severity;
  class: string;
  verdict: Finding["verdict"];
  blocking: boolean;
  article_ref: string;
  attribute: string;
  action: string;                // what the submitter must do, built from the verdict
  finding: string;               // the engine's comparison_text, verbatim
  spec: { quote: string; page?: number; verified: boolean };
  submittal?: { quote: string; page?: number; verified: boolean };
}

export interface Disposition {
  decision: Decision;
  reason: string;                // one sentence, built from the counts below
  counts: Record<Severity, { deviates: number; unverified: number }>;   // unverified = MISSING + NOT_SURE
  comments: Comment[];
  letter: string;                // plain-text/markdown review response (reviewLetter)
}

const ACTION: Record<Finding["verdict"], string> = {
  DEVIATES: "Revise: the submitted value does not meet the spec. Resubmit a product that does, or a formal substitution/deviation request.",
  MISSING: "Provide data: the submittal does not state this. Resubmit product data showing it.",
  NOT_SURE: "Clarify: the evidence does not settle this. Confirm in writing which option/value is supplied, with the page that shows it.",
  COMPLIES: "",
};
const NOTE: Record<Finding["verdict"], string> = {   // same facts, worded as notes that do not hold up approval
  DEVIATES: "Note (not blocking): the submitted value differs from the spec. Correct it in the order or confirm the engineer accepts it.",
  MISSING: "Note (not blocking): the submittal does not state this. Confirm it in writing or in the closeout data.",
  NOT_SURE: "Note (not blocking): the evidence does not settle this. Confirm which option/value is supplied.",
  COMPLIES: "",
};

const src = (s: Source) => ({ quote: s.quote, page: s.page, verified: s.verified });

/**
 * Decision rule (most severe wins):
 *  - Rejected            : a DEVIATES on the product's identity (manufacturer the spec does not allow, wrong product type/style)
 *  - Revise and resubmit : any critical row DEVIATES / MISSING / NOT_SURE, or any major row DEVIATES
 *  - Approved as noted   : only major MISSING/NOT_SURE or minor issues → numbered comments, not blockers
 *  - Approved            : every row COMPLIES
 * (Major DEVIATES blocks: approving a product that is short on a performance value "as noted" would be the
 *  confidently-wrong answer the brief warns about. Major silence is a "confirm" note, not a blocker.)
 */
export function decide(c: Pick<ComplianceResult, "findings"> & Partial<ComplianceResult>): Disposition {
  const counts = { critical: { deviates: 0, unverified: 0 }, major: { deviates: 0, unverified: 0 }, minor: { deviates: 0, unverified: 0 } };
  const rank = { critical: 0, major: 1, minor: 2 };
  const issues = c.findings.filter((f) => f.verdict !== "COMPLIES").map((f) => ({ f, s: severityOf(f) }));
  let rejected = false;
  const raw = issues.map(({ f, s }) => {
    counts[s.severity][f.verdict === "DEVIATES" ? "deviates" : "unverified"]++;
    if (wrongProduct(f)) rejected = true;
    const blocking = s.severity === "critical" || (s.severity === "major" && f.verdict === "DEVIATES");
    return {
      severity: s.severity, class: s.class, verdict: f.verdict, blocking, article_ref: f.req.article_ref, attribute: f.req.attribute,
      action: (blocking ? ACTION : NOTE)[f.verdict],
      finding: [f.comparison_text, f.reason_if_not_sure].filter(Boolean).join(" | "),
      spec: src(f.spec_source), submittal: f.submitted ? src(f.submitted.source) : undefined,
    };
  });
  const comments: Comment[] = raw
    .sort((a, b) => Number(b.blocking) - Number(a.blocking) || rank[a.severity] - rank[b.severity])
    .map((x, i) => ({ n: i + 1, ...x }));
  const blockers = comments.filter((x) => x.blocking).length;
  const decision: Decision = !c.findings.length ? "Revise and resubmit" : rejected ? "Rejected" : blockers ? "Revise and resubmit" : comments.length ? "Approved as noted" : "Approved";
  const k = counts;
  const reason = !c.findings.length ? "No requirement could be read from these documents, so nothing was checked." : decision === "Rejected" ? "The submitted product itself is not what the spec allows (manufacturer or product type)."
    : decision === "Revise and resubmit" ? `${blockers} blocking item(s): ${k.critical.deviates} critical deviation(s), ${k.critical.unverified} critical row(s) not shown or unclear, ${k.major.deviates} performance deviation(s).`
    : decision === "Approved as noted" ? `No blocking items; ${comments.length} note(s) on performance, finish, accessory or documentation rows.`
    : "Every checked requirement complies.";
  const d: Disposition = { decision, reason, counts, comments, letter: "" };
  d.letter = reviewLetter(c, d);
  return d;
}

const q = (s: { quote: string; page?: number; verified: boolean }) =>
  `"${s.quote.replace(/\s+/g, " ").trim()}"${s.page ? ` (p.${s.page})` : ""}${s.verified ? "" : " [quote not verified on that page]"}`;

/** Plain-text / markdown submittal review response. Every comment quotes the spec clause and the finding; nothing new is written. */
export function reviewLetter(c: Partial<ComplianceResult>, d: Pick<Disposition, "decision" | "reason" | "comments">): string {
  const product = [c.manufacturer, c.model].filter(Boolean).join(" ") || "the submitted product";
  const out = [
    `# Submittal review response`,
    ``,
    `- Spec section: ${c.spec_section || "(not stated)"}${c.equipment_type ? ` (${c.equipment_type})` : ""}`,
    `- Product: ${product}`,
    `- **Decision: ${d.decision.toUpperCase()}**`,
    `- Basis: ${d.reason}`,
    ``,
  ];
  if (!d.comments.length) out.push("No comments.");
  else out.push("## Comments", "");
  for (const x of d.comments) {
    out.push(`${x.n}. [${x.severity.toUpperCase()}${x.blocking ? ", blocking" : ""}] Spec ${x.article_ref} (${x.attribute}): ${x.verdict}.`);
    out.push(`   - Spec: ${q(x.spec)}`);
    out.push(`   - Submittal: ${x.submittal ? q(x.submittal) : "not stated"}`);
    if (x.finding) out.push(`   - Finding: ${x.finding}`);
    out.push(`   - Action: ${x.action}`);
  }
  out.push("", "Generated by Pramaan from the row-by-row check; every quote above is copied from the documents. A reviewer signs off; this is a draft.");
  return out.join("\n");
}
