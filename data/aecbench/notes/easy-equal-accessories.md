# easy-equal-accessories

## 1. Header
- Instance: easy-equal-accessories
- Project: REES
- Spec: 10 28 00 Toilet, Bath, and Laundry Accessories, manual pp 365-366
- Product: ASI 0620 Series Channel-Frame Mirror
- expected_determination: approved_as_noted; difficulty: easy; GT findings: 2 (both MET_WITH_NOTE)

## 2. Submittal
ASI Technical Data Sheet, 2 pages (PDF), "Revision: R5 ... Revised: 11/26/2025". Clean text layer. The properties table on p2 extracts cleanly. The dimension drawing on p1 is a line drawing whose labels come through as text.

## 3. Spec requirements for this product
Same table as easy-approved-accessories: 2.01.A/B, 2.02.C (Type 304), 2.02.E (annealed float, ASTM C1036 Type I Class 1 Q2, C1503), 2.03.A (satin), 2.04.F (1/4 in annealed float), 2.04.F.1 (sizes 36x48, 18x30), 2.04.F.2 (0.05 in angle, mitered welded ground corners, tamperproof hanging, satin), 2.04.F.3 (0.03 in galvanized steel backing + filler).

## 4. Per GT finding

### GT1: 2.01.A, MET_WITH_NOTE, "basis of design manufacturer"
- Spec p365: "A. Basis of Design: Bobrick Washroom Equipment, Inc.." and "B. Commercial Toilet, Shower, and Bath Accessories: ... 2. ASI - American Specialties, Inc: www.americanspecialties.com."
- Submittal p1: "American Specialties, Inc. | 441 Saw Mill River Road, Yonkers, NY 10701".
- **Verdict: AGREE on status, DEBATABLE on clause.** The finding is real: ASI is a listed alternate to the BOD, which is acceptable per Div 01 01 60 00 2.02.D (manual p83). But the clause that actually lists ASI is 2.01.B (2.01.B.2), and the GT's own note says so. An engine that cites 2.01.B or 2.01.B.2 scores 0 for this finding even with the right status and keywords.

### GT2: 2.04.F.2, MET_WITH_NOTE, "frame construction detail"
- Spec p366: "2. Frame: 0.05 inchangle shapes, with mitered and welded and ground corners, and tamperproof hanging system; satin finish."
- Submittal p1: "1/2" [13] x 5/8" [16] 20 gauge type 304 satin finish stainless steel channel is a one-piece roll formed member that encases mirror and backing revealing a tight mitered corner. Mirror is installed on wall bracket and held secure by theft-resistant screws."
- **Verdict: DEBATABLE, leaning NOT_MET.** 20 ga stainless is about 0.0375 in, below the 0.05 in the spec requires. Roll-formed channel with mitered corners is not angle with welded and ground corners. The GT note excuses the difference because the BOD B-165 is also a channel, which is reasonable intent-wise. But on the numeric thickness, MET_WITH_NOTE is generous. Satin finish and theft-resistant screws do match.

## 5. Not approved: n/a

## 6. Missed issues
- **2.04.F.3 backing:** the spec requires "Full-mirror sized, minimum 0.03 inch galvanized steel sheet and nonabsorptive filler material." Sub p1 drawing labels "MIRROR BACKPLATE" but gives no material or gauge. Sub p2 gives "Filler: Expanded polyethylene microcell foam ... 1/8" [3.2] total layer thickness". The galvanized steel and 0.03 in are not shown, so this is CANNOT_VERIFY. The GT note even says "Verify backing material meets spec 2.04.F.3", but there is no standalone finding.
- **2.04.F.1 sizes:** 18x30 is listed (0620-1830). 36x48 is listed (0620-3648). OK.
- **2.02.E / 2.04.F glass:** Sub p2 says "#1 quality, 1/4" [6.4] thick plate/float ... Mirrors meet ... ASTM C-1503, and ASTM C-1036-91." Type/Class/Quality Q2 and "annealed" are not stated explicitly. Minor.
- **Glazing options:** the sheet also offers tempered, metal, and other glazings. The submittal does not pin the model suffix. Minor.

## 7. Mapping to our schema
- GT1: COMPLIES with a substitution/listed-alternate flag. Clause: our engine would likely anchor on 2.01.B.2, which is a clause-match risk against the GT's 2.01.A.
- GT2: we would likely output DEVIATES (gauge 20 ≈ 0.0375 < 0.05) or COMPLIES-with-note. The GT expects the note.
- Both are requirement-level, not document-level.

## 8. Recommendation
**MAYBE.** The task shape is good: a clean 2-page data sheet with concrete values. But GT2's status is arguable (the numeric thickness shortfall), and GT1's clause choice (2.01.A vs 2.01.B.2) is arbitrary. For our own scoring, accept 2.01.A/2.01.B/2.01.B.2 as equivalent, and accept DEVIATES or COMPLIES-with-note on 2.04.F.2.
