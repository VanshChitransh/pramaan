# easy-rr-casework

## 1. Header
- Instance: easy-rr-casework | Project: WPL
- Spec: 06 41 00, manual pp 166-171
- Product: OI-4100T Concealed Undermount Slide (manufacturer not named on the document)
- expected_determination: revise_and_resubmit | difficulty: easy | 2 GT findings

## 2. Submittal
- "Concealed Undermount Slide OI-4100T Series Installation Guide", 2 PDF pages (text file shows 3, p3 empty). Rendered both pages.
- p1: parts diagram + table (Part #, Nominal Length 9-21", Drawer Length, Inside Cabinet Length). p2: installation dimension drawings (image-heavy; text layer is scattered dimension numbers).
- **No load rating, no extension type, no soft-close statement, no manufacturer name** anywhere (text and rendered images).

## 3. Spec requirements relevant
1.4.B product data for hardware; 1.4.F installation instructions; 2.4.A.1 BOD Accuride; 2.4.A.2.a.1 100 lb min; 2.4.A.3.a full extension; 2.4.A.3.b soft-close. **No mounting type requirement exists in 06 41 00** (grep of the full manual and drawings text for "side mount", "undermount", "drawer slide": only 06 41 00's own lines and an unrelated MEP hanger line).

## 4. Per GT finding
**F1: 1.4.B, submittal type, CANNOT_VERIFY**
- Spec p166: "B. Product Data: Provide data for hardware, accessories, and finishes."
- Submittal p1: "Concealed Undermount Slide OI-4100T Series Installation Guide".
- Verdict: **AGREE.** Clause correct; installation instructions are a separate item (1.4.F), so product data is missing.

**F2: 2.4.A, slide type, NOT_MET**
- Spec p169: "A. Drawer Slides: 1. Basis of Design: Accuride International, Inc. 2. Performance Criteria: a. Rated medium duty ... 100 lbs. minimum ... 3. Features: a. Full extension. b. Soft-close, stay-closed feature".
- Submittal p1: "Concealed Undermount Slide".
- Verdict: **DISAGREE.** Confirmed the pre-noted issue: the spec never states side-mount (or any mounting type). The requirement is inferred from the BOD manufacturer only (Accuride makes undermount slides too). Undermount is not a spec violation. The correct findings are CANNOT_VERIFY on 2.4.A.2.a.1 (load), 2.4.A.3.a (extension), 2.4.A.3.b (soft-close), and a substitution note on 2.4.A.1. Also, scoring requires status NOT_MET + clause "2.4.A" exactly, so a correct reviewer would not get credit.

## 5. N/A

## 6. Missed issues
- 2.4.A.2.a.1 load rating: absent (searched "lb", "kg", "load", "capacity").
- 2.4.A.3.a extension: absent (searched "extension", "travel", "full").
- 2.4.A.3.b soft-close: absent (searched "soft", "close", "damp").
- Manufacturer unidentified -> 2.4.A.1 cannot verify / substitution.

## 7. Mapping to our schema
- F1 -> document-level ("installation guide, not product data"); per-requirement it becomes MISSING on 1.4.B.
- F2 -> our engine should NOT produce DEVIATES; correct output is MISSING for load/extension/soft-close. Treat GT F2 as a wrong label.

## 8. Recommendation
**MAYBE** (leaning DISCARD for scoring F2). F1 is fine; F2 is not supported by spec text. Usable for our own scoring only if we relabel F2 to MISSING on 2.4.A.2.a.1/2.4.A.3.a/2.4.A.3.b.
