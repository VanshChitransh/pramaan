# easy-rr-painting

## 1. Header
- Instance: easy-rr-painting | Project: UCCS
- Spec: 09 91 23 Interior Painting, manual pp 525-531
- Product: Sherwin-Williams ProMar 200 Zero VOC Interior Latex Eg-Shel, Extra White B20W12651
- expected_determination: revise_and_resubmit | difficulty: easy | 2 GT findings (CANNOT_VERIFY)

## 2. Submittal
- Sherwin-Williams **Safety Data Sheet** (GHS, version 9.01, 10/30/2018), 10 PDF pages (+ empty p11 in text). Read all 10 pages.
- Text clean. Contains hazards, composition (TiO2), first aid, PPE, physical properties (pH 9.6, flash point >93.3 °C), regulatory. **No VOC value, no MPI reference, no gloss, no application/prep instructions.**

## 3. Spec requirements relevant
1.4.A product data incl. preparation requirements and application instructions; 1.4.A.1 MPI APL printout; 1.4.A.2 indicate VOC; 2.2.A MPI listed; 2.2.C.2 nonflat VOC 5 g/L; 3.7.E.1.c Gloss Level 3 (eg-shel is typically Level 3, but not stated).

## 4. Per GT finding
**F1: 1.4.A, submittal document type, CANNOT_VERIFY**
- Spec p525: "A. Product Data: For each type of product. Include preparation requirements and application instructions."
- Submittal p1: "SAFETY DATA SHEET ... Product name : PROMAR® 200 Zero VOC Interior Latex Eg-Shel Extra White". No product data / application section.
- Verdict: **AGREE.** Clause correct. Document-level finding.

**F2: 1.4.A.1, MPI APL printout, CANNOT_VERIFY**
- Spec p525: "1. Include Printout of current "MPI Approved Products List" for each product category specified, with the proposed product highlighted."
- Submittal: absent after search for "MPI", "Approved Products", "Master Painters".
- Verdict: **AGREE.** Clause correct. Note inconsistency: the approved and equal instances also lack this printout but are not flagged.

## 5. N/A

## 6. Missed issues
- 1.4.A.2 / 2.2.C.2 VOC: SDS gives no VOC number (search "VOC", "g/L" only hits product name and an LC50 "µg/l"). CANNOT_VERIFY.
- Gloss level (3.7.E.1.c): not stated.
- Prop 65 / carcinogen Cat 2 (TiO2) - not a spec requirement.

## 7. Mapping to our schema
- F1 -> document-level ("submittal is an SDS, not product data"). Our per-requirement engine would express it as MISSING on 1.4.A (prep/application instructions not provided). Need a doc-type flag.
- F2 -> MISSING (1.4.A.1).
- Also expect MISSING for VOC (1.4.A.2/2.2.C).

## 8. Recommendation
**MAYBE.** Labels are correct, but both findings are submittal-completeness / document-type checks rather than spec-value comparisons; useful for testing that our engine says MISSING instead of hallucinating COMPLIES from an SDS.
