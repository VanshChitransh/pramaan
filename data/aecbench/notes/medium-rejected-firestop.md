# medium-rejected-firestop

## 1. Header
- Instance: medium-rejected-firestop | Project: uccs
- Spec: Section 07 84 13 Penetration Firestopping, manual pp 343-347
- Product: GE Advanced Silicone 2 Kitchen & Bath Sealant (Henkel) | expected_determination: rejected | difficulty: medium

## 2. Submittal
- Henkel/GE Technical Data Sheet, Revision August 15, 2025, "Page 1 of 5" ... "Page 5 of 5". 5 PDF pages, clean text.
- Content: description, features, limitations, coverage, technical data (ASTM C920 Type S, Grade NS, Class 35; VOC 31 g/L), directions, storage, label precautions, warranty ("for as long as you own your home").

## 3. Spec requirements relevant
2.1.A fire-test-response (qualified testing agency, classification marking UL/Intertek); 2.2 / 2.2.A firestopping systems; 2.2.A.1 manufacturers (3M, Hilti, STI, "not limited to"); 2.2.B/C ASTM E814/UL 1479 F/T; 2.2.D L-rating; 2.2.E E84; 2.2.E.1 VOC.

## 4. GT findings
**F1. 2.1.A fire resistance rating, NOT_MET**
- Spec p344: "A. Fire-Test-Response Characteristics: 1. Perform penetration firestopping system tests by a qualified testing agency... 2. ... Provide rated systems ... a. Penetration firestopping systems shall bear classification marking of a qualified testing agency."
- Submittal: absent after searching "fire", "UL", "E814", "1479", "E84", "rating", "listed". Only standard cited: p2 "Meets the performance requirements of: ASTM C-920, Type-S, Grade NS, Class 35". p2 "Cured form: Non-flammable, rubbery solid".
- Verdict: **AGREE.** Strictly the document is silent (MISSING), but a consumer kitchen & bath sealant with no fire test or listing cannot meet it; NOT_MET is the reviewer call.

**F2. 2.2.A.1 approved manufacturer, NOT_MET**
- Spec p345: "1. Manufacturers: Subject to compliance with requirements, available manufacturers offering products that may be incorporated into the Work include, but are not limited to, the following: a. 3M Fire Protection Products. b. Hilti, Inc. c. Specified Technologies, Inc."
- Submittal p5: "GE is a registered trademark of General Electric Company and is used under trademark license by Henkel."
- Verdict: **DEBATABLE.** Clause number correct, but the list is explicitly non-restrictive ("include, but are not limited to"), so an unlisted manufacturer is not by itself NOT_MET. The real failure is F1/F3.

**F3. 2.2 product type, NOT_MET**
- Spec p344: "2.2 PENETRATION FIRESTOPPING SYSTEMS A. ... Systems that resist spread of fire, passage of smoke and other gases, and maintain original fire-resistance rating of construction penetrated."
- Submittal p1: "Advanced Silicone 2 Kitchen & Bath Sealant ... ideal for kitchen and bath sealing projects"; "RECOMMENDED FOR ... showers, tubs, sinks, tile, countertops".
- Verdict: **AGREE on substance; clause is the heading (2.2), 2.2.A is more precise.**

## 5. Approved audit
N/A.

## 6. Missed issues
- 2.2.E surface burning (ASTM E84): absent.
- 2.2.B/C/D F/T/L ratings: absent (implied by F1).
- VOC "31 g/l SCAQMD rule 1168" meets 2.2.E.1 (correct COMPLIES row; good negative test).

## 7. Mapping to our schema
- F1 -> DEVIATES (or MISSING under a strict "silent document" rule; we should accept either, prefer DEVIATES when the product category is clearly wrong).
- F2 -> our engine should say NOT_SURE / note (non-restrictive list); NOT_MET is overcalled.
- F3 -> DEVIATES; partly document-level (wrong product category).

## 8. Recommendation
**USE.** Unambiguous wrong-product case with clean text; F1 and F3 are solid. Treat F2 as debatable (non-restrictive manufacturer list) and do not penalise NOT_SURE there.
