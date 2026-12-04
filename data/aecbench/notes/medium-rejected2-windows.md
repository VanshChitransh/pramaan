# medium-rejected2-windows

## 1. Header
- Instance: medium-rejected2-windows
- Project: REES
- Spec: 08 53 13 Vinyl Windows, manual pp 285-291
- Product: Milgard Trinsic V300 Series Single Hung Window
- expected_determination: rejected; difficulty: medium; GT findings: 4 (3 NOT_MET, 1 CANNOT_VERIFY)

## 2. Submittal
Milgard "Trinsic Series Vinyl Windows & Patio Doors Architectural Manual" (Rev0918), 154 pages (text split 155). It covers awning, casement, horizontal slider, picture, single hung, and sliding patio door.
- pp 1-8: general components, options, hardware, finishes, warranty.
- The rest are per-type pages of configurations and section drawings.
- Drawing pages are mostly vector or image with almost no extractable text (only titles and "Go back to Quick Links").

**Long-document rule applied:** I read pp 1-10 fully, including the TOC on p3. I then read the Single Hung section intro and quick-links pp 101-104 and the page titles of all 154 pages. I grepped the whole text for frame depth, 2-7/8, PG/CW/LC/R ratings, AAMA, design pressure, U-factor, cfm, NFRC, and test report. The only hits were p4 (frame depth, AAMA glazing tape) and p5 (U-Factor/ENERGY STAR sentence).

## 3. Spec requirements relevant
2.02.A.1 VPI BOD; 2.03.A.1 CW; 2.03.A.3 SH PG30; 2.03.C/D water and air; 2.03.E U 0.27; 2.03.F CRF 50; 2.04.A.2 frame depth 3-1/2 in; 2.04.A.4 white; 2.04.D TPE weatherstrip; 1.03.C product data; 1.03.G test reports.

## 4. Per GT finding

### GT1: 2.04.A.2, NOT_MET, frame depth
- Spec p287: "2. Frame Depth: 3-1/2 inch."
- Sub p4: "Standard window frame depth is 2-7/8”, ideal for both new construction and use as a replacement window."
- **Verdict: AGREE.**

### GT2: 2.03.A.1, NOT_MET, performance class
- Spec p287: "1. Performance Class (PC): CW."
- Submittal: **absent** after searching for PG, CW, LC, R-PG, AAMA rating, design pressure, and performance class. There is no rating anywhere in the 154 pages. Residential positioning is implied: p4 "ideal for contemporary homes"; p8 warranty "for as long as the homeowner owns their home".
- **Verdict: DEBATABLE.** The product is probably residential-class in reality, but the document does not state a class. On document evidence alone the defensible status is CANNOT_VERIFY. The NOT_MET label relies on outside knowledge or inference from marketing language.

### GT3: 2.02.A, NOT_MET, listed manufacturer
- Spec p287: "1. Basis of Design: VPI Quality Windows; Endurance Series". Div 01 2.02.B (manual p83): "no options or substitutions allowed".
- Sub: "© Milgard Manufacturing, Inc." on every page.
- **Verdict: AGREE.**

### GT4: 1.03.C, CANNOT_VERIFY, submittal document type
- Spec p285: "C. Product Data: Provide component dimensions, anchors, fasteners, glass, and internal drainage."
- Sub p2: "This document has been designed for easy navigation ... Revit, SketchUp, .PDF and .DWG files can be accessed at milgard.com". It is multi-product, with no project-specific configuration. Glass is described only as "dual glazed panes are butyl sealed" (p4). There is no anchor or fastener data. Drainage is described (p4 "Weep System").
- **Verdict: AGREE.** The clause is correct. Document-level.

## 6. Missed issues
- **2.03.C/D/E water, air, U-factor:** none given: CANNOT_VERIFY. p5 only says "Milgard adheres to ENERGY STAR® v6 requirements" and points to an online calculator.
- **2.04.D weatherstrip:** p5 "Silicone-treated water-repellent polypropylene fin seal weatherstripping". The spec requires TPE: NOT_MET.
- **2.04.C screens:** p5 "fiberglass charcoal screen mesh". The mesh count and vinyl coating are not stated.
- **1.03.G test reports:** none.
- **2.04.A.4 color:** white is available (p4, p7). OK.

## 7. Mapping to our schema
- GT1 → DEVIATES
- GT2 → our engine should say MISSING/NOT_SURE (no class stated). This will mismatch the GT's NOT_MET.
- GT3 → DEVIATES
- GT4 → MISSING, document-level

## 8. Recommendation
**MAYBE.** GT1, GT3, and GT4 are solid. GT2 (NOT_MET on performance class) is not supported by any text in the submittal. Accept NOT_MET or CANNOT_VERIFY for GT2 in our own scoring. The 154-page manual is mostly image-only drawing pages, which makes it a good long-document and retrieval test.
