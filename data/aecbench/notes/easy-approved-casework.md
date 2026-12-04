# easy-approved-casework

## 1. Header
- Instance: easy-approved-casework | Project: WPL (Wenatchee Public Library Phase II)
- Spec: 06 41 00 Architectural Wood Casework, manual pp 166-171 (drawer slides at 2.4.A, p169)
- Product: Accuride 3832EC Easy-Close Drawer Slide
- expected_determination: approved | difficulty: easy | GT findings: none

## 2. Submittal
- Accuride product data sheet + installation instructions, 3 PDF pages (+ empty p4 in text).
- Text clean. Spec values in a left-hand list (Lengths, Load Rating, Travel, Mounting) plus a part-number dimension table (dimensions columns slightly scrambled, not needed).

## 3. Spec requirements relevant (p169)
| Clause | Requirement | Value |
|---|---|---|
| 2.4.A.1 | BOD | Accuride International, Inc. |
| 2.4.A.2.a.1 | Medium duty | rated 100 lbs min; soft-close available |
| 2.4.A.2.b.1 | Extra heavy duty | 250 lbs min; soft-close not available |
| 2.4.A.3.a | Extension | Full extension |
| 2.4.A.3.b | Soft-close, stay-closed | where indicated above |
| 1.4.B | Product data for hardware | required |
| 1.4.F | Manufacturer's installation instructions for hardware | required |
No mounting type (side/under) is specified anywhere in 06 41 00; grep of the drawings text found no drawer slide callout.

## 4. GT findings
None.

## 5. Approved: anything to flag?
- Load: p1 "Load Rating: Up to 100 lbs. [45.5 kg.] per pair*" with "*Load rating based on 18" slides mounted in a 16" wide drawer". Meets 100 lb for medium duty (borderline "up to", but equal to minimum).
- Full extension: p1 "Travel: Full extension". Meets.
- Soft-close: p1 "Features: Easy-Close action brings drawer to a gentle close." Meets.
- Manufacturer: Accuride = BOD. Meets.
- Possible note: does not cover 2.4.A.2.b extra-heavy-duty (250 lb) drawers, if any exist; a reviewer might note that a separate slide is needed. Not a NOT_MET for this product.
- "Not intended for lateral file drawer applications" - no spec conflict.
Verdict: zero findings is **defensible**. A reviewer might add a MET_WITH_NOTE (fine, doesn't zero the score).

## 6. Missed issues
None material. Optional note on 250 lb drawers.

## 7. Mapping to our schema
Expect COMPLIES for 2.4.A.1, 2.4.A.2.a.1, 2.4.A.3.a, 2.4.A.3.b; 2.4.A.2.b.1 -> not applicable / NOT_SURE (risk: our engine flagging 250 lb as DEVIATES would be a false positive; it is an alternate grade, not a requirement on this slide).

## 8. Recommendation
**USE.** Clean data sheet, explicit values for every requirement, label defensible. Good negative control, and tests that we treat 2.4.A.2.b as an alternative grade.
