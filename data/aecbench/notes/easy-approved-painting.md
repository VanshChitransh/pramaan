# easy-approved-painting

## 1. Header
- Instance: easy-approved-painting | Project: UCCS (Cybersecurity & Space Ecosystem Expansion)
- Spec: Section 09 91 23 Interior Painting, manual pp 525-531
- Product: Sherwin-Williams ProMar 200 Zero VOC Interior Latex Flat (B30-2600 series)
- expected_determination: approved | difficulty: easy | GT findings: none

## 2. Submittal
- Sherwin-Williams Product Data Sheet 101.81A (10/2016), 2 PDF pages (text file shows 3; page 3 empty).
- Text layer clean; three-column layout but values readable. Compliance table (OTC/CARB/MPI "Yes") is a small grid, readable in text. Verified page 1 by rendering.

## 3. Spec requirements relevant to this product
| Clause | Requirement | Value |
|---|---|---|
| 1.4.A | Product data incl. prep + application instructions | required |
| 1.4.A.1 | Printout of MPI Approved Products List, product highlighted | required |
| 1.4.A.2 | Indicate VOC content | required |
| 2.1.A.1 / 2.2.A.2 | Manufacturer / BOD | Sherwin-Williams Pro-Mar 200 Zero VOC, or equal |
| 2.2.A | Listed in MPI Approved Products Lists | required |
| 2.2.A.1 | Premium or professional line | required |
| 2.2.C.1 | VOC, flat paints | 5 g/L max |
| 2.2.C.2 | VOC, nonflat | 5 g/L max |
| 3.7.E.1.c | Gypsum board topcoat | HP architectural latex, MPI Gloss Level 3 unless otherwise indicated |
| 1.3.A | MPI Gloss Level 1 definition | <=5 units @60 deg and <=10 @85 deg |

## 4. GT findings
None (approved).

## 5. Approved instance: anything a careful reviewer would flag?
Yes, at least one strong item:
- **VOC 2.2.C.1 (flat 5 g/L).** Spec p527: "1. Flat Paints and Coatings: 5 g/L." Submittal p1: "VOC (less exempt solvents): <50 g/L; 0.42 lb/gal As per 40 CFR 59.406". A declared "<50 g/L" (0.42 lb/gal = ~50 g/L) does not demonstrate <=5 g/L. Product name says "Zero VOC" but the only number on the sheet is <50 g/L. A careful reviewer writes CANNOT_VERIFY (or NOT_MET on the face of the document). This alone means "zero findings" is NOT defensible.
- **MPI APL printout 1.4.A.1.** Spec p525: "Include Printout of current "MPI Approved Products List" for each product category specified, with the proposed product highlighted." Submittal p1 only has a table row "MPI  Yes"; no MPI number, no APL printout. Note: easy-rr-painting's GT flags exactly this omission as CANNOT_VERIFY, so the dataset is internally inconsistent.
- **Gloss level (3.7.E.1.c).** Product is flat: "Finish: 1.5-3.5 units @ 85°" = MPI Gloss Level 1 per 1.3.A; gypsum schedule calls for Gloss Level 3 "unless otherwise indicated". easy-equal-painting's GT flags gloss mismatch as MET_WITH_NOTE; same logic applies here. Debatable (flat could be indicated for ceilings), but inconsistent with sibling labels.
- Product type: "interior vinyl acrylic finish" (Vehicle Type: Vinyl Acrylic) vs schedule "Latex, interior, high performance architectural" (MPI INT 9.2B). It is the named BOD, so most reviewers would accept.

Verdict: "zero findings" is not defensible. Any careful agent will emit at least a CANNOT_VERIFY on VOC, which scores 0.

## 6. Missed issues
VOC <50 g/L vs 5 g/L; missing MPI APL printout; Gloss Level 1 vs 3; no samples (document-level, normal for product data).

## 7. Mapping to our schema
No GT rows. Our engine should output: 2.2.C.1 VOC -> NOT_SURE (or DEVIATES if taken literally, "<50" does not prove <=5); 1.4.A.1 MPI APL -> MISSING; 2.1.A.1 manufacturer -> COMPLIES; 3.7.E.1.c gloss -> NOT_SURE/note.

## 8. Recommendation
**DISCARD** (as an approved/zero-findings case). The submittal's own VOC value (<50 g/L) fails to show the 5 g/L limit, so the "approved" label punishes a correct reviewer. Could be reused for our own scoring only if relabelled with a VOC finding.
