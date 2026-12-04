# medium-rejected-windows

## 1. Header
- Instance: medium-rejected-windows
- Project: REES
- Spec: 08 53 13 Vinyl Windows, manual pp 285-291
- Product: Pella 250 Series Single-Hung Window
- expected_determination: rejected; difficulty: medium; GT findings: 3 (all NOT_MET)

## 2. Submittal
The Single-Hung chapter of the "Pella 2026 Architectural Design Manual", 49 pages (SH-1 to SH-49; text split 50, the last empty). It is real manufacturer technical data:
- p1: contents and links to test reports
- p2: performance
- p3: features
- p4-6: NFRC glazing tables
- p9-42: size and design data tables
- p43: detailed product description (guide-spec style)
- p44-49: unit sections (drawings)

Text layer is clean. Tables extract row-wise. I read all page summaries, and read pp 1-6, 20, 43 and the section labels on 44-49 in full.

## 3. Spec requirements relevant
2.02.A.1 BOD VPI; 2.03.A.1 class CW; 2.03.A.3 SH PG30 / DP 30.08; 2.03.C.1 water 5.43 psf; 2.03.D.1 air ≤ 0.09 @ 6.24 psf; 2.03.E U ≤ 0.27; 2.03.F CRF ≥ 50; 2.04.A.2 frame depth 3-1/2 in; 2.04.A.4 white; 2.04.C screens 18x16; 2.04.D TPE weatherstrip; 2.05.C IGU build-up; 2.07.A.2 WOCD ASTM F2006.

## 4. Per GT finding

### GT1: 2.03.A.1, NOT_MET, performance class
- Spec p287: "A. Grade: AAMA/WDMA/CSA 101/I.S.2/A440 requirements for specific window type: 1. Performance Class (PC): CW."
- Sub p2: "Standard Performance R-PG35 ... Performance Upgrade R-PG50". Design data p20: "Class & Grade ... Standard Upgrade ... R35 R50".
- **Verdict: AGREE.** R class ≠ CW. The clause is correct.

### GT2: 2.03.D.1, NOT_MET, air infiltration
- Spec p287: "1. Single Hung: Maximum of 0.09 cu ft/min/sq ft at 6.24 pounds per square foot differential pressure, when tested in accordance with ASTM E283."
- Sub p2: "Air Infiltration 0.14 (cfm / ft 2 of frame @ 1.57 psf wind pressure.)"
- **Verdict: AGREE.** 0.14 > 0.09, and that is at a lower test pressure (1.57 psf vs 6.24 psf), so the real gap is larger. The clause is correct.

### GT3: 2.02.A, NOT_MET, listed manufacturer
- Spec p287: "2.02 MANUFACTURERS A. Vinyl Windows: 1. Basis of Design: VPI Quality Windows; Endurance Series". No alternates are listed. Div 01 01 60 00 2.02.B (manual p83): "Use a product of one of the manufacturers named and meeting specifications, no options or substitutions allowed." 2.01.A requires single-source.
- Sub: "Pella 2026 Architectural Design Manual" on every page.
- **Verdict: AGREE.** Confirmed: 2.02.A names only VPI, with no alternates. The clause choice 2.02.A vs 2.02.A.1 is arguable, but 2.02.A is fine.

## 6. Missed issues (real, determinable from the document)
- **2.04.A.2 frame depth:** Sub p43: "Overall frame depth: 3-1/4" on all frame types." The spec requires 3-1/2 in. **NOT_MET, clear and numeric, and the GT omits it.**
- **2.03.A.3 PG/DP:** R-PG35 (DP 35) exceeds 30 numerically, but in the wrong class. Covered by GT1.
- **2.04.D weatherstripping:** Sub p43: "fin-type, pile weatherstripping and vinyl wrapped foam weatherstrip". The spec requires TPE: NOT_MET.
- **2.04.C.2 screen mesh:** Sub p43: "Black vinyl coated 18/18 mesh fiberglass". The spec says 18 x 16: minor deviation.
- **2.05.C IGU:** standard is 3/4 in dual-pane 3 mm annealed (p4). The laminated inboard lite is not offered: NOT_MET / CANNOT_VERIFY.
- **2.03.F CRF 50:** p4 gives "CR" 55-58 (NFRC CR, not AAMA 1503 CRF). NOT_SURE.
- **2.07.A.2 WOCD:** Sub p43 says "Complies with ASTM F2090-10", while the spec cites ASTM F2006. Minor.
- **2.03.E U-factor:** 0.27-0.28 depending on option (p4: Advanced Low-E argon 0.28, foam 0.27). Borderline.

## 7. Mapping to our schema
- GT1 → DEVIATES
- GT2 → DEVIATES
- GT3 → DEVIATES (unlisted manufacturer, no substitutions allowed)

All three are requirement-level. Our engine should also emit DEVIATES for frame depth and weatherstrip, which are not in the GT, so a precision penalty from them would be unfair.

## 8. Recommendation
**USE.** This is real technical data with clear numeric values, and all three labels are correct with correct clauses. Add 2.04.A.2 (3-1/4 vs 3-1/2) as a known-true extra finding in our own scoring.
