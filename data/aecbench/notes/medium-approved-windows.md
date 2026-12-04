# medium-approved-windows

## 1. Header
- Instance: medium-approved-windows
- Project: REES
- Spec: 08 53 13 Vinyl Windows, manual pp 285-291
- Product: VPI Quality Windows Endurance Series Single Hung (the BOD in 2.02.A.1)
- expected_determination: approved; difficulty: medium; GT findings: none

## 2. Submittal
VPI 4-page marketing brochure/sell sheet (text split = 5, the last empty):
- p1: marketing copy.
- p2: performance table and glass configuration table.
- p3: CAD section details with dimensions.
- p4: testimonials and contact.

The text layer is decent. Tables extract with columns preserved. CAD dimension text on p3 is scattered but "Single Hung 3 ½" Frame Depth" and "3.500" are readable.

## 3. Spec requirements relevant (key rows)
| Clause | Requirement | Value | Submittal (p) | Result |
|---|---|---|---|---|
| 2.02.A.1 | BOD | VPI Endurance | p1 "Endurance Series ... VPI Quality Windows" | MET |
| 2.03.A.1 | Performance class | CW | p2 "SH 56" x 96" CW-PG30" | MET |
| 2.03.A.3 | SH PG/DP | 30, DP ≥ 30.08 psf | PG30 (= 1440 Pa = 30.08 psf) | MET |
| 2.03.A.3.a | Fixed PG/DP | 40 / 40.10 psf | "Fixed 72" x 96" CW-PG40" | MET |
| 2.03.C.1/2 | Water | SH 5.43 psf, Fixed 6.04 psf | SH 5.43, Fixed 6.04 | MET (exact) |
| 2.03.D.1 | Air, SH | ≤ 0.09 cfm/sf @ 6.24 psf | "0.09" (test pressure not stated) | MET at limit |
| 2.03.D.2 | Air, Fixed | < 0.01 | "<0.01" | MET |
| 2.03.E | U-factor | ≤ 0.27 | SH 0.27, Fixed 0.26 ("Assumes Cardinal LoE 366") | MET |
| 2.03.F | CRF | ≥ 50 (AAMA 1503) | absent | CANNOT_VERIFY |
| 2.04.A.2 | Frame depth | 3-1/2 in | p3 "Single Hung 3 ½" Frame Depth" | MET |
| 2.04.A.4 | Color | White | not stated ("color diversity") | CANNOT_VERIFY |
| 2.04.D | Weatherstrip | TPE, AAMA 701/702 | absent | CANNOT_VERIFY |
| 2.04.C | Screens | 18x16 vinyl-coated fiberglass, aluminum frame | absent | CANNOT_VERIFY |
| 2.04.E/2.09.A | Fasteners | stainless | absent | CANNOT_VERIFY |
| 2.05.B.1 | Glazing SHGC/VT | 0.27 / 65% | whole-unit SHGC 0.22, VT 0.51 | ambiguous (spec values are glass center-of-glass) |
| 2.05.C.4/5 | IGU | inboard laminated 1/8 in min; total 3/4 in | SH "1" - (1/4" - 0.030" - 9/16" AS - 3/16")" | 1 in total ≠ 3/4 in; laminate appears to be the outboard lite |
| 2.07 | Hardware | spiral balances, cam lock, WOCD ASTM F2006 | absent | CANNOT_VERIFY |
| 2.08.A | Fusion welded | yes | p2 "FUSION WELDED CORNERS" | MET |
| 2.08.I | Triple weatherstrip | yes | p2 "provide a triple weather seal" | MET |
| 1.08.B/C | Warranty | 5 yr; 10 yr IGU | p4 "ten year seal failure coverage on most glass units" | partial |
| 1.03.C | Product data | dimensions, anchors, fasteners, glass, internal drainage | anchors, fasteners, drainage absent | CANNOT_VERIFY |

## 4. Per GT finding
None.

## 5. Approved instance: candidates a careful reviewer would flag (any one scores 0)
1. **2.05.C.5 total IGU thickness.** Spec p288: "5. Total Thickness: 3/4 inch." Sub p2: "SH  1" - (1/4" - 0.030" - 9/16" AS - 3/16")". This is a numeric mismatch. The table is acoustic "select configurations", so it is arguable, but a literal checker says NOT_MET.
2. **2.05.C.3/4 lite build-up.** The spec wants a laminated inboard lite and an annealed/tempered outboard lite with low-E on #2. VPI's SH listing puts the 0.030 interlayer on the first (exterior) lite.
3. **2.03.F CRF 50.** Not given anywhere: CANNOT_VERIFY.
4. **1.03.C product data content** (anchors, fasteners, internal drainage): absent. The document is a 4-page marketing piece.
5. **2.04.A.4 color white, 2.04.D TPE weatherstripping, 2.04.C screens, 2.07 hardware, 1.08 warranty terms:** not shown.
6. **2.03.D.1:** 0.09 is exactly at the limit, and the test pressure is not stated (the spec requires 6.24 psf). Arguably CANNOT_VERIFY.

**Is "zero findings" defensible?** Only for the headline performance values (class, PG, water, air, U, frame depth), which all match exactly. Those numbers look like they were written from this sheet. The sheet does not show CRF, IGU build-up, hardware, weatherstrip material, or screens, and the IGU thickness listed contradicts the spec.

**Consistency problem:** this 4-page brochure is approved, while medium-rr-windows (a 28-page Pella overview) is labelled CANNOT_VERIFY on 1.03.C for being a brochure. A careful engine will almost certainly emit at least one CANNOT_VERIFY and score 0.

## 6. Missed issues
Items 1-6 above. The strongest are 2.05.C.5 (1 in vs 3/4 in) and 2.03.F (CRF absent).

## 7. Mapping to our schema
- Headline values: COMPLIES.
- CRF, color, weatherstrip, screens, hardware, anchors, fasteners: MISSING.
- IGU thickness: DEVIATES or NOT_SURE.
- BOD product: COMPLIES with a BOD flag.

Our engine will not produce an all-COMPLIES output.

## 8. Recommendation
**MAYBE leaning DISCARD** for the binary verifier, because the 0/1 rule punishes legitimate CANNOT_VERIFY rows. For our own scoring it is **useful as a precision test on the headline rows**: class, PG, DP, water, air, U-factor, and frame depth should all be COMPLIES. Score only those rows and ignore the unverifiable remainder.
