// Compliance engine: spec PDF + submittal PDF → one Finding per atomic requirement.
// Principle: THE MODEL PROPOSES, CODE VERIFIES AND CAN VETO.
//   1. primary reading: one model pass sees both PDFs and proposes a verdict per requirement, with quotes + pages
//   2. quote gate: every spec and submittal quote must be on its page; a C/D whose evidence is not there → NOT_SURE
//   3. code re-check: when both values parse as the same quantity, code computes the verdict; disagreement → NOT_SURE
//      (both readings shown); hard rules (kW≠kVA, rating kinds, standby/prime, or-equal makers, standards named)
//   4. silence check: a MISSING is re-searched in the submittal text; found → NOT_SURE with the found line
//   5. optional verify re-read (off by default): flips a DEVIATES only on a contradiction with a VERIFIED quote
// Pass 1 (extractRequirements) is kept for the not-checkable list (shop drawings, tests, warranty...) and the maker list.
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { z } from "zod";
import { loadPdf, type LoadedPdf, type OcrEngine } from "./pdf.js";
import { ocrScannedPages } from "./ocr.js";
import { extractJSON } from "./llm.js";
import { findQuote, normalize, numbersIn, tokens, type QuoteCheck } from "./quote.js";
import { compare, sameMaker, stdIn, type CompareOut } from "./compare.js";
import { parseAll, parseNema, parseStandards, ratingKindOf, ratingKindsOf, type Quantity } from "./units.js";
import type { ComplianceResult, Finding, Operator, Source, Value } from "./schema.js";

export interface CheckOptions {
  itemId?: string;
  product?: string;            // optional hint, e.g. "Square D NQ panelboard"
  model?: string;              // LLM model id or "flash"/"pro"
  noQuoteGate?: boolean;       // ablation: accept model verdicts whose quotes are not on the cited page
  noCodeRecheck?: boolean;     // ablation: never let code recompute / veto a numeric, NEMA, standard or maker verdict
  noSilenceCheck?: boolean;    // ablation: accept every MISSING without searching the submittal text
  noOcr?: boolean;             // v1 behaviour: no OCR of scanned pages (their quotes can't be verified → NOT_SURE)
  legacyRecheck?: boolean;     // v1 behaviour: every code/model disagreement vetoes, even when code's own parse is shaky
  asymmetricVeto?: boolean;    // v3, DEFAULT ON: checks may downgrade a COMPLIES, never a DEVIATES (kept as verified:false); quote needs only the claimed number
  verify?: boolean;            // optional second read of DEVIATES rows (default off)
  notSureBelow?: number;       // abstention threshold τ on evidence confidence (default 0.5)
  specReading?: SpecReading;   // pass-1 result (same spec, many submittals): not-checkable list + maker list
  requirementIds?: string[];   // check only these rows ("R07"; "M" = manufacturer); ids = order of the primary reading
  replay?: Readings;           // re-decide from saved model readings (no LLM calls): same readings, today's code
  onReadings?: (r: Readings) => void; // receives every raw model reading of this run (save them for replay)
}

export interface CheckInput {
  spec: string | LoadedPdf;       // https URL, local path, or an already-loaded PDF
  submittal: string | LoadedPdf;
  options?: CheckOptions;
}

const TAU_DEFAULT = 0.5;
const SPEC_SLICE_PAGES = 1;    // pages extracted per parallel pass-1 call
const SPEC_CONTEXT_PAGES = 3;  // neighbouring pages given as read-only context (whole section if ≤ SPEC_FULL_CONTEXT pages)
const SPEC_FULL_CONTEXT = 30;

// ---------------- LLM schemas (what the model may say) ----------------
const ReqLLM = z.object({
  article_ref: z.string(),
  attribute: z.string(),
  kind: z.enum(["numeric", "enclosure", "standard", "feature"]),
  operator: z.enum([">=", "<=", "=", "in", "range", "present"]),
  value_text: z.string(),
  unit: z.string(),
  tolerance: z.string(),
  key_terms: z.array(z.string()),
  quote: z.string(),
  page: z.int(),
  bracketed: z.boolean(),
  checkable: z.boolean(),
  evidence: z.enum(["product_data", "component_data", "shop_drawing", "test_report", "sample_or_mockup", "warranty_or_admin", "execution"]),
  not_checkable_reason: z.string(),
});
const SpecLLM = z.object({
  section_number: z.string(),
  section_title: z.string(),
  equipment_type: z.string(),
  manufacturers: z.array(z.string()),
  basis_of_design: z.string(),
  or_equal: z.boolean(),
  manufacturers_article_ref: z.string(),
  manufacturers_quote: z.string(),
  manufacturers_page: z.int(),
  requirements: z.array(ReqLLM),
});
type SpecLLM = z.infer<typeof SpecLLM>;

/** One proposed row of the primary reading (same fields as the B1 baseline, so the two are comparable row for row). */
export const PrimaryRow = z.object({
  article_ref: z.string(),
  attribute: z.string(),
  required_value: z.string(),
  spec_quote: z.string(),
  spec_page: z.int(),
  verdict: z.enum(["COMPLIES", "DEVIATES", "MISSING", "NOT_SURE"]),
  submitted_value: z.string(),
  submittal_quote: z.string(),
  submittal_page: z.int(),
  reason: z.string(),
});
export type PrimaryRow = z.infer<typeof PrimaryRow>;
const PrimaryLLM = z.object({ requirements: z.array(PrimaryRow) });
const VerifyLLM = z.object({ rows: z.array(z.object({ id: z.string(), submitted_value: z.string(), submittal_quote: z.string(), submittal_page: z.int(), verdict: z.enum(["COMPLIES", "DEVIATES", "MISSING", "NOT_SURE"]) })) });
/** Raw model readings of one run (primary reading, optional verification). */
export interface Readings { primary?: z.infer<typeof PrimaryLLM>; verify?: z.infer<typeof VerifyLLM> }

// ---------------- prompts ----------------
const SPEC_SYSTEM = `You decompose ONE construction specification section (CSI MasterFormat, any trade: electrical, mechanical, plumbing, fire protection, architectural, finishes) into atomic requirements for submittal review. You only extract. You never judge compliance.

Scope: every product requirement in PART 2 PRODUCTS, plus PART 1 product requirements (listings, certifications, standards the product must meet, performance criteria). PART 1 submittal procedures and PART 3 execution/installation/testing are listed with checkable=false.

Rules:
1. ATOMIC: one property per row. "480Y/277V, 3-phase, 4-wire, 65 kAIC" is 4 rows. "Type 304 stainless, satin finish" is 2 rows.
2. article_ref: the clause number EXACTLY in the spec's own numbering style: the article number as printed ("2.01" or "2.1") followed by the paragraph labels, joined by dots, without trailing periods or parentheses: e.g. "2.01.B.3", "2.4.A.2.a.1", "1.4.B". Use the deepest paragraph containing the quote. Never renumber or reformat.
3. quote: copy the spec text VERBATIM (same words, numbers, symbols) as one contiguous passage from a single page, max 300 characters, containing value_text. No "...", no paraphrase. page: the number in the <<<PAGE n>>> marker before the quote.
4. kind: "numeric" (a number with a unit), "enclosure" (NEMA/IP enclosure type), "standard" (a listing/standard/certification, e.g. "UL 891", "ASTM E84", "UL classified"), "feature" (a property in words: material, finish, configuration, function, product type).
5. operator: ">=" minimum ("at least", "minimum", "not less than", ratings that must be met or exceeded such as interrupting/short-circuit ratings, capacity, load rating); "<=" maximum ("maximum", "not to exceed", temperature rise, VOC, leakage, sound level, consumption); "=" exact (system voltage, frequency, phase, wires, a specific type); "in" one of a list; "range" between two values; "present" for features and standards.
6. value_text: the value exactly as written in the quote, with its unit ("65,000 amperes", "480Y/277V", "NEMA 1", "UL 891", "1.28 gpf", "silver-plated copper"). unit: the unit if written separately, else "". tolerance: as written (e.g. "±7.5%") or "".
7. key_terms: for "feature" rows, 1-3 short distinctive words or phrases a datasheet must contain to show the property (e.g. ["silver", "copper"], ["soft-close"], ["floor-mounted"]). For other rows, 1-4 words a datasheet would use for this property (e.g. ["interrupting", "AIC"]).
8. bracketed: true if the value is an unedited bracketed choice of a guide specification, e.g. "[NEMA 1]" or "[65,000 amperes minimum] [____]". Then value_text is the first filled-in choice.
9. evidence: which submittal document can prove this requirement (any trade):
   "product_data" = a manufacturer's product data sheet / catalog / cut sheet for the product states it (ratings, capacities, performance values, materials, finishes, construction, listings and standards, enclosure type, product type and configuration options, features of the product itself);
   "component_data" = product data of a separate component or accessory inside the assembly that normally has its own cut sheet (e.g. meters, circuit breakers and trip units, instrument transformers, fuses, controllers, valves, motors, fixtures' trim);
   "shop_drawing" = project-specific drawings or schedules (dimensions and layout for this project, wiring/schematics, device schedules, settings, quantities, locations, provisions "where shown");
   "test_report" = a test report or certificate for this specific unit or job (factory/field tests, test data "if requested");
   "sample_or_mockup"; "warranty_or_admin" = warranty, delivery, storage, handling, training, maintenance materials, submittal procedures, coordination studies;
   "execution" = installation, field work, field testing (PART 3).
   When in doubt between product_data and another class, choose product_data.
10. checkable=false with a short not_checkable_reason (and a short quote, max 100 characters) when: the value is only "as shown/scheduled/indicated on the drawings" with no value in the spec; installation, execution, field testing, warranty, delivery, training, submittal-procedure or coordination-study items; anything a product datasheet cannot show. Still list them (article_ref, attribute, quote, page).
11. Manufacturers: do NOT emit manufacturer rows in requirements. Put every listed manufacturer (as written) in manufacturers, basis_of_design if the spec names one (else ""), or_equal=true if the spec allows "or equal", "approved equal", "equivalent" or substitutions, and the verbatim manufacturers_quote, its article_ref and page. If none listed: empty list, "" and page 1.
12. Never invent requirements. Use only the text given.`;

/** Primary reading prompt = eval/baselines/PROMPT.md verbatim (a test asserts they are equal), so our reading and the B1
 *  baseline are the same model call; what we add is the proof layer below. Trade-agnostic; nothing case-specific. */
export const PRIMARY_PROMPT = `You are a senior submittal reviewer for mission-critical construction. You get two documents: (1) one specification section and (2) a manufacturer's submittal (product data / datasheet / catalog). Review the submittal against the specification.

Scope: every product requirement a product data sheet could show: PART 2 PRODUCTS, plus PART 1 product requirements (listings, certifications, standards the product must meet, performance criteria), including values given in any project schedule page of the specification. Skip installation / execution (PART 3), warranty, delivery, training, submittal procedures, field tests, and items only "as shown on drawings" with no value in the spec.

Output one row per ATOMIC requirement (one property per row: "480Y/277V, 3-phase, 4-wire" is 3 rows). Also output one row for the manufacturer requirement if the spec lists manufacturers (attribute "manufacturer").

For each row:
- article_ref: the clause number exactly in the spec's own numbering style: article number as printed followed by paragraph labels joined by dots, no trailing periods or parentheses (e.g. "2.2.1.b", "2.01.B.3", "2.4.A.2.a.1"). Use the deepest paragraph that contains the requirement.
- attribute: short name of the property (e.g. "short-circuit current rating").
- required_value: the required value as written in the spec, with its unit.
- spec_quote: the spec text VERBATIM (one contiguous passage, max 300 characters) that states the requirement; spec_page: its 1-based PDF page in document 1.
- verdict, exactly one of:
  - COMPLIES: the submittal states a value for the submitted product that meets the requirement.
  - DEVIATES: the submittal states a value for the submitted product that fails the requirement.
  - MISSING: the submittal does not state this property at all.
  - NOT_SURE: there is evidence but it does not settle the question, e.g. the submittal lists several options / a range / a product family and does not mark which one is supplied (unless every option meets it, then COMPLIES; or none meets it, then DEVIATES); the document states two conflicting values; the rating is of a different kind than required (e.g. bus bracing vs interrupting rating, kW vs kVA, standby vs prime); the page is unreadable; the manufacturer is not listed but the spec allows "or approved equal" / substitutions (a substitution needs the engineer's approval). An unlisted manufacturer where the spec allows no equal is DEVIATES.
- submitted_value: the value the submittal states (verbatim, with unit), or "" if MISSING.
- submittal_quote: the submittal text VERBATIM (one contiguous passage, max 250 characters, never joined from different places, no "...") that contains submitted_value; submittal_page: its 1-based PDF page index in document 2 (first page = 1, not the printed page label). "" and 0 if MISSING.
- reason: one short sentence.

Unit conversions are your job (e.g. 65 kA = 65,000 A; 12.47 kV = 12,470 V; a ±7.5% impedance tolerance is 7.5% of the nominal value). Do not guess values that are not in the documents.

Return JSON: {"requirements": [ {article_ref, attribute, required_value, spec_quote, spec_page, verdict, submitted_value, submittal_quote, submittal_page, reason}, ... ]}`;

const docLabel = (src: string) => decodeURIComponent(basename(src.split("?")[0])) || src;
const withPages = (pages: string[], from = 1) => pages.map((t, i) => `<<<PAGE ${from + i}>>>\n${t}`).join("\n\n");
const clamp = (x: number) => Math.max(0, Math.min(1, Math.round(x * 100) / 100));
/** Evidence checked against OCR text of a scanned page is weaker than the PDF's own text layer (OCR noise), so its
 *  confidence is capped: Tesseract (independent reader) 0.6; Gemini's own transcription (fallback; model checked against
 *  model) 0.5, the abstention threshold's edge. */
export const OCR_CONF_CAP: Record<OcrEngine, number> = { tesseract: 0.6, model: 0.5 };

interface Cost { usd: number }
async function call<T>(cost: Cost, o: Parameters<typeof extractJSON<T>>[0]): Promise<T> {
  try {
    const r = await extractJSON(o);
    cost.usd += r.usd;
    return r.data;
  } catch (e: any) {
    cost.usd += e?.usd ?? 0;
    throw e;
  }
}

// ---------------- pass 1: requirements ----------------
export interface SpecReading extends SpecLLM { usd: number }

export async function extractRequirements(spec: LoadedPdf, o: { model?: string } = {}): Promise<SpecReading> {
  const cost = { usd: 0 };
  const scanned = spec.isLikelyScanned.filter(Boolean).length > spec.pageCount / 2;
  // Speed: output tokens dominate (≈150 tokens per row), so the section is read in parallel slices of
  // SPEC_SLICE_PAGES pages. Each call sees the surrounding pages as context (article headings, numbering)
  // but extracts only requirements whose quote sits on its own slice.
  const slices: { from: number; to: number }[] = [];
  for (let p = 1; p <= spec.pageCount; p += SPEC_SLICE_PAGES) slices.push({ from: p, to: Math.min(spec.pageCount, p + SPEC_SLICE_PAGES - 1) });
  const full = spec.pageCount <= SPEC_FULL_CONTEXT;
  const ctxFrom = (sl: { from: number; to: number }) => (full ? 1 : Math.max(1, sl.from - SPEC_CONTEXT_PAGES));
  const ctxTo = (sl: { from: number; to: number }) => (full ? spec.pageCount : Math.min(spec.pageCount, sl.to + SPEC_CONTEXT_PAGES));
  const reads = await Promise.all(
    (scanned ? [null] : slices).map((sl) =>
      call(cost, {
        model: o.model, op: "extract_requirements", system: SPEC_SYSTEM, schema: SpecLLM, thinking: "LOW",
        parts: sl
          ? [`Specification text (context pages ${ctxFrom(sl)}–${ctxTo(sl)} of ${spec.pageCount}):\n\n${withPages(spec.pages.slice(ctxFrom(sl) - 1, ctxTo(sl)), ctxFrom(sl))}\n\n` +
             `TASK: extract ONLY requirements whose quote is on page${sl.from === sl.to ? ` ${sl.from}` : `s ${sl.from}–${sl.to}`}. Other pages are context for article numbers. ` +
             `Fill the manufacturers fields only if the manufacturers list is on ${sl.from === sl.to ? "that page" : "those pages"}; else leave them empty.`]
          : [{ pdf: spec.bytes }, "The specification is the attached PDF (scanned; page = 1-based PDF page)."],
      }),
    ),
  );
  const withMakers = reads.find((r) => r.manufacturers.length) ?? reads[0];
  const head = reads.find((r) => r.section_number.trim()) ?? reads[0];
  const seen = new Set<string>();
  const requirements = reads.flatMap((r, i) => r.requirements.filter((q) => { const sl = (scanned ? [null] : slices)[i]; return !sl || (q.page >= sl.from && q.page <= sl.to); }))
    .filter((q) => { const k = `${q.article_ref}|${normalize(q.attribute)}|${normalize(q.value_text)}`; return seen.has(k) ? false : (seen.add(k), true); });
  return {
    ...head,
    manufacturers: withMakers.manufacturers, basis_of_design: withMakers.basis_of_design, or_equal: reads.some((r) => r.or_equal),
    manufacturers_article_ref: withMakers.manufacturers_article_ref, manufacturers_quote: withMakers.manufacturers_quote, manufacturers_page: withMakers.manufacturers_page,
    requirements,
    usd: cost.usd,
  };
}

// ---------------- primary reading (the model proposes) ----------------
async function primaryRead(spec: LoadedPdf, sub: LoadedPdf, cost: Cost, model?: string, product?: string) {
  return call(cost, {
    model, op: "primary_review", system: PRIMARY_PROMPT, schema: PrimaryLLM, timeoutMs: 600_000, maxAttempts: 2,
    parts: ["DOCUMENT 1: SPECIFICATION SECTION (PDF)", { pdf: spec.bytes }, "DOCUMENT 2: SUBMITTAL (PDF)", { pdf: sub.bytes },
      `${product ? `The submitted product is: ${product}. ` : ""}Review the submittal against the specification now. Return the JSON.`],
  });
}

const VERIFY_SYSTEM = `You check a submittal (product data) for specific properties. For each requirement id, find the passage of the submittal that states this property for the submitted product. Copy it VERBATIM (one contiguous passage, max 250 characters, no "...") with its 1-based PDF page, the stated value, and say whether that value meets the requirement. If the property is not stated, use verdict MISSING with empty quote and page 0.`;
async function verifyRead(sub: LoadedPdf, rows: Row[], cost: Cost, model?: string) {
  const list = rows.map((x) => `${x.id} | ${x.p.attribute} | spec requires: ${x.p.required_value} | spec text: "${x.p.spec_quote}"`).join("\n");
  return call(cost, {
    model, op: "verify_deviates", system: VERIFY_SYSTEM, schema: VerifyLLM, thinking: "LOW",
    parts: ["SUBMITTAL (PDF):", { pdf: sub.bytes }, `Requirements:\n${list}\n\nReturn {"rows":[{id, submitted_value, submittal_quote, submittal_page, verdict}]}.`],
  });
}

// ---------------- code checks ----------------
interface Row { id: string; p: PrimaryRow }
type Verdict = Finding["verdict"];
/** weak = code disagrees but its own parse is not confident (why); then the model's verified verdict stands (v2). */
interface Check { verdict: Verdict; text: string; reason?: string; conf: number; out?: CompareOut; weak?: string }

/** Every number of the value must be written in its quote (a k-prefix may scale it: "65,000 A" ↔ "65 kA"). */
function numbersInQuote(value: string, quote: string): boolean {
  const have = numbersIn(quote), near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
  return numbersIn(value).every((n) => have.some((h) => near(h, n) || near(h * 1000, n) || near(h, n * 1000)));
}

/** v3 number rule: every number of the value in its quote (v1 rule), OR at least the claimed figure (first quantity of the
 *  value, with its unit) is in the quote, so derived extra text ("6 spaces (14.3%)", "85kA at 480V Max") is allowed. */
function claimedNumberInQuote(value: string, quote: string): boolean {
  if (numbersInQuote(value, quote)) return true; // the strict rule passes → fine (this rule only ever relaxes it)
  const q = parseAll(value)[0];
  const temp = (x: Quantity) => (x.dim === "temperature_rise" ? "temperature" : x.dim); // "80 °C" vs "80 °C rise" in the quote
  if (q) return parseAll(quote, value).some((x) => temp(x) === temp(q) && (x.dim !== "other" || x.unit === q.unit) && Math.abs(x.value - q.value) <= 1e-9 * Math.max(1, Math.abs(q.value)));
  return false;
}
const UNVERIFIED_CONF = 0.3;

/** Direction of a numeric requirement from its own words; else from the kind of quantity (ratings: more is fine). */
const LE = /\b(maximum|max\.?|not (?:to )?exceed|shall not exceed|no more than|not more than|or less|less than|up to|rise)\b/;
const GE = /\b(minimum|min\.?|at least|not less than|no less than|or (?:greater|higher|more|larger)|exceeding)\b/;
function inferOp(p: PrimaryRow, r: Quantity): { op: Operator; explicit: boolean } {
  const own = normalize(`${p.attribute} ${p.required_value}`), quote = normalize(p.spec_quote);
  for (const t of [own, quote]) {
    const le = LE.test(t), ge = GE.test(t);
    if (le !== ge) return { op: le ? "<=" : ">=", explicit: true };
  }
  if (r.min !== undefined && r.max !== undefined) return { op: "range", explicit: true };
  // ponytail: default direction by quantity; "=" for everything else (a wrong guess only costs coverage: disagreement → NOT_SURE)
  if ((r.dim === "current" && (r.ratingKind || ratingKindOf(`${p.attribute} ${p.spec_quote}`))) || r.dim === "power_real" || r.dim === "power_apparent") return { op: ">=", explicit: false };
  return { op: "=", explicit: false };
}

const TOL = /±\s*(\d*\.?\d+)\s*%/;
const sameDim = (a: Quantity, b: Quantity) => a.dim === b.dim && (a.dim !== "other" || a.unit === b.unit);
const MAKER = /\b(manufacturer|manufacturers|maker|make)\b/;
// The product's own maker row (id "M"), not a component's ("meter manufacturer"), which must not reject the whole submittal.
const MAKER_ROW = /^(acceptable |approved |listed |named )?(manufacturer|maker|make|brand)s?$/;
const LISTING = /\b(listed|listing|labell?ed|certified|certification|complies|comply|compliance|conforms?|conformance|meets?|built to|manufactured to|designed to|tested to|approved|rated)\b/;
const OR_EQUAL = /\b(or (?:approved )?equal|approved equal|equivalent|substitut\w*|comparable product)\b/;

// ---- "is code's own parse confident enough to overrule the model?" (v2; each returns WHY NOT, or undefined) ----
// The rules are generic properties of the wording, never of a document: direction unknown, ranges, hedged or per-unit
// wording, several figures of one kind, a rating kind named twice, a standard cited only as the test method.
const MAKER_ONLY = new Set("manufacturer manufacturers maker makers make acceptable approved listed the of name equipment product".split(" "));
const makerWeak = (attr: string) =>
  normalize(attr).split(/[^a-z]+/).some((w) => w && !MAKER_ONLY.has(w)) ? "the row is about a component's maker, not the listed equipment makers" : undefined;
/** A standard is the whole requirement ("UL 891") vs. the test method of a number ("TIF < 50 per NEMA MG1"). */
function standardWeak(required: string, ids: string[]): string | undefined {
  const own = new Set(numbersIn(ids.join(" ")));
  return numbersIn(required).some((n) => !own.has(n)) ? "the standard is cited as the method for a number, not as a listing" : undefined;
}
const HEDGE = /\b(up to|or|optional|options?|available|approx\.?|approximately|typical)\b/;
const PER_UNIT = /\(\s*\d+\s*\)|\beach\b|\bper\b|\btotal\b|\bcombined\b|\bqty\b|\d\s*x\b|\bx\s*\d/;
function numericWeak(p: PrimaryRow, r: Quantity, s: Quantity, op: Operator, explicit: boolean, out: CompareOut): string | undefined {
  if (out.verdict === "NOT_SURE") return "code could not settle the comparison itself";
  if (!explicit && op === "=") return "the spec does not say whether more or less is acceptable";
  if (r.dim === "other") return `unit "${r.unit}" is not in code's unit table`;
  if ((r.min !== undefined && op !== "range") || s.min !== undefined) return "one side is a range of values";
  const same = new Set(parseAll(p.submittal_quote, `${p.attribute} ${p.submittal_quote}`).filter((q) => sameDim(q, r)).map((q) => q.value));
  if (same.size > 1) return "the quote gives several figures of this kind (alternate ratings)";
  if (HEDGE.test(normalize(`${p.submitted_value} ${p.submittal_quote}`))) return "the offered wording is hedged (up to / or / optional)";
  if (PER_UNIT.test(normalize(`${p.required_value} ${p.submitted_value} ${p.submittal_quote}`))) return "per-unit vs total quantity is unclear";
  return undefined;
}

/** Code's own reading of a C/D proposal. undefined = code has no independent way to decide (word property). */
function codeCheck(p: PrimaryRow, makers: string[], orEqual: boolean): Check | undefined {
  const mv = p.verdict as "COMPLIES" | "DEVIATES";
  const both = (code: string) => `model says ${mv} ("${p.submitted_value}"); code says ${code}`;
  const veto = (code: string, reason: string, out?: CompareOut, weak?: string): Check => ({ verdict: "NOT_SURE", text: both(code), reason, conf: 0, out, weak });
  const agree = (text: string, out?: CompareOut): Check => ({ verdict: mv, text, conf: 0.95, out });

  // manufacturer: listed → COMPLIES; unlisted + "or equal" → NOT_SURE (engineer approves substitutions); unlisted, no equal → DEVIATES
  if (MAKER.test(normalize(p.attribute))) {
    const list = makers.length ? makers : p.required_value.split(/[,;()]|\bor\b|\band\b|\d+\./i).map((x) => x.trim()).filter((x) => x.length > 2);
    const who = p.submitted_value.trim();
    const listed = list.find((m) => sameMaker(m, who));
    const eq = orEqual || OR_EQUAL.test(normalize(`${p.spec_quote} ${p.required_value}`));
    const code: Verdict = listed ? "COMPLIES" : eq ? "NOT_SURE" : "DEVIATES";
    const text = listed ? `${who} is a listed manufacturer (${listed})` : `${who} is not among the listed manufacturers (${list.join(", ")})${eq ? "; spec allows an approved equal" : " and the spec allows no equal"}`;
    if (code === mv) return agree(text);
    const weak = makerWeak(p.attribute);
    return code === "NOT_SURE"
      ? veto(`NOT_SURE: ${text}`, "A substitution under \"or approved equal\" needs the engineer's approval; it is never approved automatically.", undefined, weak)
      : veto(`${code}: ${text}`, "The model and the manufacturer-list check disagree; a person should decide.", undefined, weak);
  }

  // NEMA enclosure types (before standards: "NEMA ICS 6 Type 1" is an enclosure): NEMA 250 feature sets decide
  if (parseNema(p.required_value) && parseNema(p.submitted_value)) {
    const out = compare({ kind: "enclosure", operator: "=", attribute: p.attribute, valueText: p.required_value, quote: p.spec_quote }, { valueText: p.submitted_value, quote: p.submittal_quote });
    return out.verdict === mv ? agree(out.text, out) : veto(`${out.verdict}: ${out.text}`, out.reason ?? "NEMA 250 feature comparison disagrees with the model.", out);
  }

  // standards: the standard the spec names must be written in the evidence, in a listing / compliance sentence
  const std = parseStandards(p.required_value).ids;
  if (std.length) {
    const ev = `${p.submitted_value} ${p.submittal_quote}`;
    const missing = std.filter((id) => !stdIn(id, ev));
    const weak = standardWeak(p.required_value, std);
    if (mv === "COMPLIES" && missing.length) return veto(`${missing.join(", ")} is not written in the evidence`, "The quoted evidence does not name the required standard.", undefined, weak);
    // "Operating temperatures are in accordance with ... UL 891" names the standard but is not a listing of the product
    if (mv === "COMPLIES" && p.submittal_quote.length > 80 && !LISTING.test(normalize(p.submittal_quote)))
      return veto("the quote names the standard but does not say the product is listed / complies", "The quote mentions the standard in another context (not a listing or compliance statement for the product).", undefined, weak);
    return mv === "COMPLIES" ? agree(`${std.join(", ")} stated in the evidence`) : undefined;
  }

  // numbers: only when both sides parse cleanly as ONE quantity of the same kind
  const R = parseAll(p.required_value, `${p.attribute} ${p.spec_quote}`), S = parseAll(p.submitted_value, `${p.attribute} ${p.submittal_quote}`);
  const r = R[0];
  if (!r || R.filter((q) => q.dim === r.dim).length > 1) return undefined;
  const sAll = S.filter((q) => sameDim(q, r));
  const s0 = S[0];
  if (!sAll.length) {
    // kW (real) vs kVA (apparent): kW ≤ kVA always, so a few cases are still provable without the power factor
    const power = (q?: Quantity) => q?.dim === "power_real" || q?.dim === "power_apparent";
    if (power(r) && power(s0) && S.length === 1) {
      const out: CompareOut = { verdict: "NOT_SURE", factor: 1, mismatch: "power", reqValue: r.value, reqUnit: r.unit, subValue: s0.value, subUnit: s0.unit, text: "" };
      if (r.dim === "power_real" && s0.value < r.value && mv === "DEVIATES") return agree(`offered ${s0.value / 1e3} kVA < ${r.value / 1e3} kW required, and kW never exceeds kVA`, out);
      if (r.dim === "power_apparent" && s0.value >= r.value && mv === "COMPLIES") return agree(`offered ${s0.value / 1e3} kW ≥ ${r.value / 1e3} kVA required, and kVA is never below kW`, out);
      return veto(`NOT_SURE: required ${r.value / 1e3} ${r.unit}, offered ${s0.value / 1e3} ${s0.unit}`, "kW (real power) and kVA (apparent power) are different quantities; the power factor is not stated, so they are not converted.", out);
    }
    return undefined;
  }
  if (sAll.length > 1 && !(sAll.length === 2 && sAll[0].ln !== undefined)) return undefined; // several figures: leave to the model
  const { op, explicit } = inferOp(p, r);
  const tol = (p.required_value.match(TOL) ?? p.spec_quote.match(TOL))?.[0];
  const out = compare({ kind: "numeric", operator: op, attribute: p.attribute, valueText: p.required_value, quote: p.spec_quote, tolerance: tol },
    { valueText: p.submitted_value, quote: p.submittal_quote });
  if (out.mismatch === "kind") // e.g. 50 kA bus bracing offered for 65 kA SCCR: never a COMPLIES; a model DEVIATES may stand
    return mv === "COMPLIES"
      ? veto(`NOT_SURE: ${out.text}`, out.reason!, out, ratingKindsOf(`${p.attribute} ${p.required_value} ${p.spec_quote}`).length > 1 ? "the spec text names more than one kind of rating" : undefined)
      : { verdict: mv, text: `${out.text} (model reads it as a deviation)`, conf: 0.75, out };
  if (out.mismatch === "basis") {
    const sv = typeof out.subValue === "number" ? out.subValue : NaN, rv = typeof out.reqValue === "number" ? out.reqValue : NaN;
    const rb = r.basis, sb = sAll[0].basis;
    // a prime rating ≥ a standby requirement meets it (standby > prime for the same set); a standby figure below a prime requirement fails
    if (rb === "standby" && sb === "prime" && sv >= rv && mv === "COMPLIES") return agree(`prime ${out.text}; prime ≥ standby required`, out);
    if (rb === "prime" && sb === "standby" && sv < rv && mv === "DEVIATES") return agree(`standby ${out.text}; even the standby figure is below the prime requirement`, out);
    return veto(`NOT_SURE: ${out.text}`, out.reason!, out);
  }
  if (out.verdict === mv) return agree(out.text, out);
  const weak = numericWeak(p, r, sAll[0], op, explicit, out);
  if (out.verdict === "NOT_SURE") return veto(`NOT_SURE: ${out.text}`, out.reason ?? "Code could not settle the comparison.", out, weak);
  return veto(`${out.verdict}: ${out.text}${explicit ? "" : ` (direction assumed ${op})`}`, "The model's verdict and code's computed verdict disagree; both readings are shown, a person should decide.", out, weak);
}

/** Silence check: before accepting MISSING, look for a submittal line that names this property (and, for a number, has one of that kind). */
const GENERIC = new Set("rating rated type value values system requirement requirements provide provided shall with from equipment product unit units each total minimum maximum nominal standard standards".split(" "));
function findSilent(p: PrimaryRow, sub: LoadedPdf): { line: string; page: number } | undefined {
  const acr = (p.attribute.match(/\b[A-Z]{2,4}\b/g) ?? []).map((w) => w.toLowerCase());
  const terms = [...new Set([...normalize(p.attribute).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w)), ...acr])];
  if (!terms.length) return undefined;
  const need = Math.min(2, terms.length);
  const r = parseAll(p.required_value, `${p.attribute} ${p.spec_quote}`)[0];
  for (let i = 0; i < sub.pageCount; i++) {
    for (const raw of sub.pages[i].split("\n")) {
      const line = raw.trim();
      if (line.length > 300) continue;
      const n = normalize(line);
      if (terms.filter((t) => n.includes(t)).length < need) continue;
      if (r && !parseAll(line, `${p.attribute} ${line}`).some((q) => sameDim(q, r))) continue;
      return { line, page: i + 1 };
    }
  }
  return undefined;
}

/** Spec quote check. Spec tables come out of the PDF as separate cells, so a quote that reads a table row as one line
 *  ("Size (KVA) 1500, No. Load Losses (Watts) 3,800") fails as a string. Fallback for the SPEC only (the requirement
 *  exists; the evidence side stays strict): every word and number of the quote is on one page (cited page first), score 0.7. */
function specQuote(quote: string, spec: LoadedPdf, page: number): QuoteCheck {
  const c = findQuote(quote, spec.pages, page || undefined);
  if (c.verified) return c;
  const q = tokens(quote);
  if (q.length < 4) return c;
  const order = [page, ...spec.pages.map((_, i) => i + 1).filter((x) => x !== page)].filter((x) => x >= 1 && x <= spec.pageCount);
  for (const pg of order) {
    const have = new Set(tokens(spec.pages[pg - 1]));
    if (q.every((t) => have.has(t))) return { ...c, verified: true, page: pg, score: 0.7, method: "fuzzy", elided: true, pageCorrected: pg !== page };
  }
  return c;
}

// ---------------- main ----------------
export async function checkCompliance(input: CheckInput): Promise<ComplianceResult> {
  const t0 = performance.now();
  const o = input.options ?? {};
  const tau = o.notSureBelow ?? TAU_DEFAULT;
  const asym = o.asymmetricVeto ?? true; // v3 default (replay evidence: eval/results/test2_v3_replay); false = v2 behaviour
  const cost: Cost = { usd: 0 };

  const [spec0, sub0] = await Promise.all([
    typeof input.spec === "string" ? loadPdf(input.spec) : input.spec,
    typeof input.submittal === "string" ? loadPdf(input.submittal) : input.submittal,
  ]);
  // v2: scanned pages get an OCR text layer, so quotes on them can be checked (findings marked ocr, confidence capped)
  const [spec, sub] = o.noOcr ? [spec0, sub0] : await Promise.all([spec0, sub0].map(async (d) => {
    const r = await ocrScannedPages(d, { model: o.model });
    cost.usd += r.usd;
    return r.pdf;
  }));
  const specDoc = docLabel(spec.source), subDoc = docLabel(sub.source);
  const sr = o.specReading;

  // 1. the model proposes
  if (o.replay && !o.replay.primary) throw new Error("saved readings have no primary reading (old engine format); re-run without replay");
  const primary = o.replay ? o.replay.primary! : await primaryRead(spec, sub, cost, o.model, o.product);
  const readings: Readings = { primary };
  const allRows: Row[] = primary.requirements.map((p, i) => ({ id: MAKER_ROW.test(normalize(p.attribute)) ? "M" : `R${String(i + 1).padStart(2, "0")}`, p }));
  const rows = o.requirementIds ? allRows.filter((x) => o.requirementIds!.includes(x.id)) : allRows;
  const makers = sr?.manufacturers ?? [];

  interface Draft { row: Row; specCheck: GCheck; subCheck?: GCheck; verdict: Verdict; text: string; reason?: string; conf: number; out?: CompareOut; found?: { line: string; page: number }; unverified?: string }
  // v3: a missed deviation (approving the wrong gear) costs far more than a false alarm, so a model DEVIATES that a check
  // would have turned into NOT_SURE stays DEVIATES, flagged unverified with the failed check as the reason.
  const guard = (d: Draft, nd: Draft): Draft =>
    asym && d.row.p.verdict === "DEVIATES" && nd.verdict === "NOT_SURE"
      ? { ...nd, verdict: "DEVIATES", conf: UNVERIFIED_CONF, unverified: nd.reason ?? "a check could not confirm it", reason: undefined }
      : nd;
  const drafts: Draft[] = rows.map(({ id, p }) => guard({ row: { id, p }, specCheck: undefined as any, verdict: p.verdict, text: "", conf: 0 }, ((): Draft => {
    const row = { id, p };
    const sc = gateQuote((x) => specQuote(p.spec_quote, x, p.spec_page), spec);
    const specOk = o.noQuoteGate || sc.verified;
    const hasEv = !!p.submittal_quote.trim();
    const qc = hasEv ? gateQuote((x) => findQuote(p.submittal_quote, x.pages, p.submittal_page || undefined), sub) : undefined;
    const d: Draft = { row, specCheck: sc, subCheck: qc, verdict: p.verdict, text: p.reason, conf: 0 };
    // 2a. the requirement itself must be in the spec
    if (!specOk) return { ...d, verdict: "NOT_SURE", text: `model proposed ${p.verdict}; spec quote not verified`, reason: `The quoted spec text was not found in the specification (cited p.${p.spec_page}); the requirement itself is unverified.` };
    if (p.verdict === "NOT_SURE") return { ...d, reason: p.reason || "The model could not settle it." };
    if (p.verdict === "MISSING") {
      const found = o.noSilenceCheck ? undefined : findSilent(p, sub);
      if (found) return { ...d, verdict: "NOT_SURE", found, text: `model says not stated, but p.${found.page} has "${found.line}"`, reason: "The submittal text mentions this property; a person should read that line before calling it missing." };
      return { ...d, conf: 0.85 * sc.score, text: p.reason || "not stated in the submittal" };
    }
    // 2b. a COMPLIES / DEVIATES needs its evidence on the cited page, with the value inside it
    const near = !!qc?.page && (!p.submittal_page || Math.abs(qc.page - p.submittal_page) <= 1);
    const evOk = !!qc?.verified && near && (asym ? claimedNumberInQuote(p.submitted_value, p.submittal_quote) : numbersInQuote(p.submitted_value, p.submittal_quote));
    if (!o.noQuoteGate && !evOk)
      return { ...d, verdict: "NOT_SURE", text: `model proposed ${p.verdict} ("${p.submitted_value}"); evidence not found on the cited page`,
        reason: !qc?.verified ? `evidence not found on the cited page (p.${p.submittal_page}): the quoted text is not in the submittal.` : !near ? `evidence not found on the cited page: the quote is on p.${qc!.page}, not p.${p.submittal_page}.` : `evidence not found on the cited page: the value "${p.submitted_value}" is not written in its quote.` };
    if (qc?.elided && p.verdict === "DEVIATES") return { ...d, verdict: "NOT_SURE", reason: "The evidence quote joins separate pieces of text (\"...\"); a deviation is never decided on a stitched quote." };
    const ev = (qc?.verified ? qc.score : 0.5) * sc.score;
    // 3. code re-check (or the model's verdict on verified quotes for word properties)
    const c = o.noCodeRecheck ? undefined : codeCheck(p, makers, !!sr?.or_equal);
    if (!c) return { ...d, conf: 0.75 * ev };
    // v2: code overrules only when its own parse is confident; otherwise the verified model verdict stands, with code's reading as a note
    if (c.weak && !o.legacyRecheck)
      return { ...d, conf: 0.75 * ev, out: c.out, text: `${p.reason || `model: ${p.verdict}`} [code's own reading, not used to overrule (${c.weak}): ${c.text}]` };
    return { ...d, verdict: c.verdict, text: c.text, reason: c.reason, out: c.out, conf: c.conf * ev };
  })()));

  // 5. optional verify re-read of DEVIATES: flips only when a VERIFIED quote contradicts it (never on "not found")
  const dev = drafts.filter((d) => d.verdict === "DEVIATES");
  if (o.verify && dev.length) {
    try {
      const ver = o.replay ? o.replay.verify : await verifyRead(sub, dev.map((d) => d.row), cost, o.model);
      readings.verify = ver;
      for (const d of dev) {
        const v = ver?.rows.find((x) => x.id === d.row.id);
        if (!v || v.verdict !== "COMPLIES") continue;
        const c = findQuote(v.submittal_quote, sub.pages, v.submittal_page || undefined);
        if (!c.verified || !numbersInQuote(v.submitted_value, v.submittal_quote)) continue;
        d.verdict = "NOT_SURE"; d.conf = 0;
        d.reason = `A second reading found "${v.submitted_value}" (p.${c.page}: "${v.submittal_quote}"), which meets the requirement; the readings contradict.`;
      }
    } catch (e: any) { for (const d of dev) d.text += ` (verification call failed: ${String(e?.message ?? e).slice(0, 80)})`; }
  }

  // not-checkable rows (pass 1): requirements a product data sheet cannot prove, listed with the document they need
  const NEEDS: Record<string, string> = { shop_drawing: "shop drawings", test_report: "a test report", sample_or_mockup: "a sample or mock-up", warranty_or_admin: "warranty / administrative documents", execution: "site work (PART 3), not a submittal", component_data: "that component's cut sheet" };
  const judgedRefs = new Set(allRows.map((x) => x.p.article_ref.replace(/\s/g, "").toLowerCase()));
  const notCheckable = o.requirementIds || !sr ? [] : sr.requirements
    .filter((r) => (!r.checkable || !r.value_text.trim() || !["product_data", "component_data"].includes(r.evidence)) && !judgedRefs.has(r.article_ref.replace(/\s/g, "").toLowerCase()))
    .map((r) => ({
      article_ref: r.article_ref, text: r.quote || r.attribute, page: r.page >= 1 ? r.page : undefined,
      reason: !r.checkable || !r.value_text.trim() ? r.not_checkable_reason || "no value stated in the spec" : `needs ${NEEDS[r.evidence] ?? r.evidence}, not a product data sheet`,
      needs: r.checkable ? r.evidence : "none",
    }));

  // confidence → abstention; build findings
  const findings: Finding[] = drafts.map((d) => {
    const p = d.row.p;
    let verdict = d.verdict, reason = d.reason;
    const subCheck = d.found ? gateQuote((x) => findQuote(d.found!.line, x.pages, d.found!.page), sub) : d.subCheck;
    const ocrSub = subCheck?.ocr, ocrSpec = d.specCheck.ocr;
    const conf = Math.min(d.conf, ...[ocrSub, ocrSpec].map((e) => (e ? OCR_CONF_CAP[e] : 1)));
    if ((verdict === "COMPLIES" || verdict === "DEVIATES") && conf < tau && !d.unverified) {
      if (asym && verdict === "DEVIATES") d.unverified = `evidence confidence ${conf.toFixed(2)} is below the ${tau} threshold`;
      else {
      reason = `Evidence confidence ${conf.toFixed(2)} is below the ${tau} threshold (${[d.subCheck?.method === "fuzzy" ? "fuzzy quote match" : "", d.subCheck?.pageCorrected ? "quote on another page" : ""].filter(Boolean).join(", ") || "weak evidence"}); proposed ${verdict}: ${d.text}.`;
      verdict = "NOT_SURE";
      }
    }
    const subQuote = d.found?.line ?? p.submittal_quote;
    const eng = ocrSub === "model" || ocrSpec === "model" ? "model" : ocrSub ?? ocrSpec;
    const scanNote = !eng ? "" : eng === "tesseract"
      ? ` (read from a scanned page: quote checked against independent OCR (Tesseract) of p.${(ocrSub ? subCheck : d.specCheck)!.page})`
      : ` (read from a scanned page, model-read, weaker proof: Tesseract could not read p.${(ocrSub ? subCheck : d.specCheck)!.page}, so the quote was checked against Gemini's own transcription)`;
    return {
      req: { id: d.row.id, article_ref: p.article_ref, attribute: p.attribute, operator: (d.row.id === "M" ? "in" : "=") as Operator, value: (d.out?.reqValue as Value) ?? p.required_value, unit: d.out?.reqUnit, quote: p.spec_quote, page: Math.max(1, d.specCheck.page ?? p.spec_page ?? 1) },
      verdict,
      submitted: subQuote.trim() && subCheck ? { value: d.found ? d.found.line : p.submitted_value, source: src(subDoc, subCheck, subQuote, d.found?.page ?? p.submittal_page, ocrSub) } : undefined,
      spec_source: src(specDoc, d.specCheck, p.spec_quote, p.spec_page, ocrSpec),
      comparison_text: d.text + scanNote,
      confidence: clamp(d.unverified ? Math.min(conf, UNVERIFIED_CONF) : conf),
      ...(verdict === "NOT_SURE" ? { reason_if_not_sure: reason ?? "Not enough verified evidence." } : {}),
      ...(asym && verdict === "DEVIATES" ? { verified: !d.unverified, ...(d.unverified ? { unverified_reason: `Possible deviation, check this: ${d.unverified}` } : {}) } : {}),
    };
  });

  const count = (v: Finding["verdict"]) => findings.filter((f) => f.verdict === v).length;
  const summary = { complies: count("COMPLIES"), deviates: count("DEVIATES"), missing: count("MISSING"), not_sure: count("NOT_SURE"), coverage: 0 };
  summary.coverage = findings.length ? clamp((findings.length - summary.not_sure) / findings.length) : 0;
  const maker = allRows.find((x) => x.id === "M")?.p.submitted_value || undefined;
  o.onReadings?.(readings);
  if (process.env.PRAMAAN_DEBUG) writeFileSync(process.env.PRAMAAN_DEBUG, JSON.stringify(readings)); // raw readings, for hand inspection / replay
  return {
    item_id: o.itemId ?? [sr?.section_number, maker].filter(Boolean).join(" · ").replace(/\s+/g, " "),
    spec_section: sr?.section_number ?? "", equipment_type: sr?.equipment_type || sr?.section_title || "",
    manufacturer: maker, findings, summary,
    not_checkable: notCheckable,
    ...(sr?.basis_of_design ? { basis_of_design: sr.basis_of_design } : {}),
    cost_usd: Math.round(cost.usd * 1e6) / 1e6,
    latency_ms: Math.round(performance.now() - t0),
  };
}

function src(doc: string, c: QuoteCheck, quote: string, page?: number, ocr?: OcrEngine): Source {
  const p = c.page ?? page;
  return { doc, ...(p && p >= 1 ? { page: p } : {}), quote, verified: c.verified, match: c.method, ...(ocr ? { ocr } : {}) };
}
/** A quote check that knows its proof text: the PDF's text layer, Tesseract's OCR ("tesseract"), or, only when the quote
 *  is not in either, Gemini's own transcription of a scanned page ("model", weaker proof: model checked against model). */
type GCheck = QuoteCheck & { ocr?: OcrEngine };
function gateQuote(check: (d: LoadedPdf) => QuoteCheck, d: LoadedPdf): GCheck {
  const c = check(d);
  if (c.verified) return { ...c, ocr: c.page ? d.ocr?.[c.page] : undefined };
  const alt = d.ocrModelText;
  if (!alt) return c;
  const m = check({ ...d, pages: d.pages.map((t, i) => alt[i + 1] ?? t) });
  return m.verified && m.page && alt[m.page] ? { ...m, ocr: "model" } : c;
}
