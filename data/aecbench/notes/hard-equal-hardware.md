# hard-equal-hardware

## 1. Header
- Instance: hard-equal-hardware
- Project: REES (OMD Raymond F. Rees Training Center - Enlisted Barracks EB6)
- Spec section: 08 71 00 Door Hardware, manual pp 293-304
- Product: LCN 4000 Series Surface Mounted Door Closers
- expected_determination: approved_as_noted; difficulty: hard; 2 GT findings (both MET_WITH_NOTE)

## 2. Submittal
- LCN 4000 Series full product catalog, 76 pp (77 splits, last empty). Text clean for prose/spec boxes; "Product Configurations" matrices (check-mark grids with rotated headers) are garbled/unusable in text. Ordering tables readable.
- Read fully: pp1-10 (intro, selection guide, common features p5, 4010 series p6-9). TOC is the side-tab list (4010/4020/4030/4040XP/4050A/4110/4000T). Grep-read every page mentioning 4011, 4111, SCUSH, EDA, 4110-30, WMS, warranty, forged, 689, UL 10C (pp 5-14, 25-30, 39-44, 53-58, 64-72), read 64-67 (4110 series) fully.

## 3. Spec requirements relevant to closers
| Clause | Requirement | Value / submittal evidence |
|---|---|---|
| 2.01.B.6 | Surface closers mfr | "LCN (LCN) None- Owner Standard" (p295). Submittal is LCN -> MET |
| 3.05 | Models | 4111 SCUSH WMS + 4110-30 (groups 01,07,08,09); 4111 EDA WMS (02,06); 4011 WMS (03,04,05); finish 689 (pp300-304). Catalog p67: "4111 (adjustable from size 1 to 5)", arms "Extra Duty Arm (EDA)", "Spring Cush-n-Stop Arm (SCUSH)", "CUSH shoe support, 4110-30", "Wood and machine screws (WMS)", "Aluminum (689)"; p9: "4011 (adjustable from size 1 to 5)", WMS, 689 -> MET |
| 2.04.A.2 | Parallel arms for all overhead closers; forged main arm; completely forged arm at parallel units (p296) | p5 "Forged steel main arms"; p66 SCUSH/EDA "solid forged steel main arm and forearm" -> MET for 4111. **4011: p6 "Mounting Hinge (Pull side)", "Arms Regular arm" - not parallel arm** (spec-internal conflict, see 6) |
| 2.04.B | A117.1 adjustable, opening force, delayed action | p6/p64 "ADA"; p65 "Delay action ... CYLDEL" option -> MET |
| 2.04.C | "Hydraulic closers to carry 30-year published manufacturer's warranty" (p296) | p5 "30 year limited warranty; 25 year limited warranty (4050A)"; p64 "Warranty 30 years" -> MET |
| 1.06.C.1 | UL/FM listed for fire-rated openings (p295) | p5 "UL listed for self-closing doors without hold open ... file R1943"; "certified for three hours by UL to be in compliance with UL 10C" -> MET |
| 2.03.B | Phillips flat-head screws | p5 "Phillips head SRT screws"; WMS "Phillips head wood and machine screws" -> MET |

## 4. GT findings
### F1 3.05 MET_WITH_NOTE "closer model verification per hardware group"
- Spec p300 Group 01: "2 EA SURFACE CLOSER 4111 SCUSH WMS 689 LCN"; p301 Group 03: "1 EA SURFACE CLOSER 4011 WMS 689 LCN".
- Submittal p67: "4111 (adjustable from size 1 to 5)"; "Spring Cush-n-Stop Arm (SCUSH)"; p9 "4011 (adjustable from size 1 to 5)".
- Verdict: AGREE (status/clause). A catalog covering the whole series without marking selected models is a classic "approved as noted - confirm models per group". Clause 3.05 is the real Schedule clause. Note text has errors: it says groups 01/02/06/07/08 use 4111 and omits **Group 09** (also 4111 SCUSH); it calls EDA "hold-open" (EDA = Extra Duty Arm, non-hold-open; hold-open is HEDA) and SCUSH "cushion shoe" (it is Spring Cush-n-Stop). Keywords still fine.
### F2 1.06.C.1 MET_WITH_NOTE "fire-rated door compliance"
- Spec p295: "Provide only hardware which has been tested and listed by UL or FM for types and sizes of doors required ... provide hardware, including gasketing, that meets UBC7-2 and UL10C".
- Submittal p5: "LCN closers have been certified for three hours by UL to be in compliance with UL 10C. Contact LCN for specific details on door closer fire ratings."; "UL listed for self-closing doors without hold open".
- Verdict: AGREE-ish / DEBATABLE. Clause correct. Arguably plain MET (UL 10C 3-hour, all 4000 series). MET_WITH_NOTE is defensible because the catalog says "without hold open" and to "contact LCN" for fire ratings. Note mentions NFPA 80 which is in 1.06.C.1 text. OK.

Why approved_as_noted not approved: LCN IS the owner standard (2.01.B.6), so the "equal" in the instance name is a misnomer (it is not a substitution). The "as noted" comes only from the generic-catalog / confirm-models notes. Defensible but judgement-driven; an equally careful reviewer could call this "approved".

## 6. Missed issues
- Spec-internal conflict: 2.04.A.2 "Provide parallel arms for all overhead closers" vs schedule 4011 (catalog p6: hinge/pull-side mount, regular arm). A reviewer could note 4011 is not a parallel-arm closer; GT does not mention.
- Hold-open: p5 UL listing is "without hold open"; no hold-open arms are scheduled, so OK.
- 1.03.B templates: catalog references "Peel-n-Stick templates" and mounting dimensions (p65), so partially covered; no installation instructions.
- 1.03.E hardware schedule absent (same as rr; not flagged here -> inconsistency).

## 7. Mapping to our schema
- F1 -> COMPLIES with note "generic catalog; confirm selected model/arm per group" (requirement-level per 3.05 line; our engine should emit one row per scheduled closer line). Could also be NOT_SURE if we demand the submittal to mark selections. Prefer COMPLIES+note.
- F2 -> COMPLIES with note (UL 10C 3-hr stated).
- Other rows (2.01.B.6, 2.04.A.2, 2.04.C, 2.04.B) -> COMPLIES.

## 8. Recommendation
USE (with soft scoring). Real spec-vs-catalog task with clean, verifiable values (30-yr warranty, forged arms, UL 10C, model/arm/finish codes). Both GT labels are defensible as MET_WITH_NOTE; neither is an error. Caveat: MET_WITH_NOTE vs MET is judgement, and the verifier needs exact status match, so treat a COMPLIES-without-note as a near-miss rather than a failure in our own scoring.
