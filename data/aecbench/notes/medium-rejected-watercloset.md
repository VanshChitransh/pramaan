# medium-rejected-watercloset

## 1. Header
- Instance: medium-rejected-watercloset | Project: WPL
- Spec: 22 42 13.13, manual pp 423-426
- Product: TOTO CT708E(G) / CT708EV(G) Wall-Mounted Flushometer Toilet (GT names CT708EV)
- expected_determination: rejected | difficulty: medium | 1 GT finding (NOT_MET)

## 2. Submittal
- TOTO spec sheet SS-00210 v.14, 2 PDF pages (+ empty p3 in text). Text clean; specs in bullet lists.

## 3. Spec requirements relevant
2.1.A floor mounted, bottom outlet, top spud; 2.1.A.1.a BOD Kohler; 2.1.A.2.a-i (vitreous china, siphon jet, flushometer, elongated, 1.28/1.6 gpf, NPS 1-1/2 top spud, white). Drawings P001 WC-1 "WATER CLOSET, FLOOR MOUNT".

## 4. Per GT finding
**F1: 2.1.A, mounting type, NOT_MET**
- Spec p423: "A. Water Closets: Floor mounted, bottom outlet, top spud."
- Submittal p1: "Wall-Mounted Flushometer Toilet"; "• Wall-mounted outlet"; "CT708EV Commercial wall-mounted toilet with 1-1/2' back spud inlet".
- Verdict: **AGREE.** Clause correct; drawings (WC-1 "FLOOR MOUNT") agree with spec on mounting.

## 5. N/A

## 6. Missed issues
- **2.1.A / 2.1.A.2.h spud location:** CT708EV is "back spud inlet"; spec requires top spud. (CT708E is top spud; sheet covers both, GT names EV.) NOT_MET.
- **2.1.A bottom outlet:** "Wall-mounted outlet" vs bottom outlet - part of the same finding.
- 2.1.A.1.a non-BOD manufacturer (TOTO).
- Color "#01 Cotton" (TOTO off-white) vs spec "White" (2.1.A.2.i) - minor note.
- Complies: vitreous china, siphon jet, elongated, 1.28/1.6 gpf, ASME A112.19.2. A112.19.5 not cited.

## 7. Mapping to our schema
- F1 -> DEVIATES (floor vs wall). Requirement-level. We'd also emit DEVIATES on top-spud and bottom-outlet.

## 8. Recommendation
**USE.** Clear, spec-text-based deviation in clean text; only one GT finding but correct.
