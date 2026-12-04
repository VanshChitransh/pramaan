# medium-rr-windows

## 1. Header
- Instance: medium-rr-windows
- Project: REES
- Spec: 08 53 13 Vinyl Windows, manual pp 285-291
- Product: Pella 250 Series Vinyl Windows and Patio Doors
- expected_determination: revise_and_resubmit; difficulty: medium; GT findings: 3 (2 CANNOT_VERIFY, 1 NOT_MET)

## 2. Submittal
The 28-page "Pella 250 Series" overview chapter from the Pella 2026 Architectural Design Manual (printed pp 236-263; text split 29, the last empty).
- p1: marketing intro.
- p2-3: frame types and depths.
- p4-6: finishes, grilles, combinations.
- Then one spread per product type (awning, casement, double-hung, fixed, **single-hung p15-16**, sliding, patio doors, bifold), each with performance class, air, water, DP, U-factor, sizes, and a section drawing.

Text layer is clean, with wide tables that extract row-wise. I read page summaries for all 28 pages and pp 1, 2, and 15 in full, and grepped for class, cfm, AAMA, and frame depth.

## 3. Spec requirements relevant
1.03.C product data; 1.03.G independent test reports; 2.02.A.1 VPI BOD; 2.03.A.1 CW; 2.03.D.1 air ≤ 0.09; 2.03.E U ≤ 0.27; 2.04.A.2 frame depth 3-1/2 in.

## 4. Per GT finding

### GT1: 1.03.C, CANNOT_VERIFY, product data vs marketing brochure
- Spec p285: "C. Product Data: Provide component dimensions, anchors, fasteners, glass, and internal drainage."
- Sub p1: "Pella 250 Series products offer innovative and enhanced security and privacy features for more peace of mind." The document covers 9 product types. It has no anchor or fastener data and no project configuration.
- **Verdict: AGREE, with nuance.** It is more than a "marketing brochure": it contains AAMA classes, air infiltration, U-factors, sizes, and sections. But it is a multi-product overview and lacks anchors, fasteners, and drainage. The clause is correct.

### GT2: 1.03.G, CANNOT_VERIFY, AAMA/WDMA test reports
- Spec p286: "G. Test Reports: Prior to submitting shop drawings or starting fabrication, submit test report(s) by independent testing agency showing compliance with performance requirements in excess of those prescribed by specified grade."
- Submittal: no test reports. It says only "Code Approvals: AAMA Certified; FPAS#: FL16812" (p15).
- **Verdict: AGREE.** The status is defensible. Note that 1.03.G is a timing-based requirement ("prior to submitting shop drawings"), so its absence from a product-data submittal is arguably normal. The same absence exists in the approved VPI instance and is not flagged there (inconsistent).

### GT3: 2.02.A, NOT_MET, listed manufacturer
- Spec p287: "1. Basis of Design: VPI Quality Windows; Endurance Series". Div 01 2.02.B (manual p83): "no options or substitutions allowed".
- Sub: "Pella 2026 Architectural Design Manual" on each page.
- **Verdict: AGREE.**

## 6. Missed issues (determinable from the document; the GT omits them)
- **2.03.A.1 class:** Sub p15 Single-Hung: "Performance Class & Grade Rating R-PG15 - R-PG50". The spec requires CW: **NOT_MET.** This is the same finding the GT gives in medium-rejected-windows.
- **2.03.D.1 air:** Sub p15: "Air Infiltration ... 0.13 - 0.14". The spec allows ≤ 0.09: **NOT_MET.**
- **2.04.A.2 frame depth:** Sub p2: "Base Frame Depth: 3-1/4"" (single-hung row "R15 – R50"). The spec requires 3-1/2 in: **NOT_MET.**
- **2.03.E U-factor:** p15 dual-pane 0.27-0.28: borderline.

So "revise and resubmit" understates the case. The document itself shows the product fails three performance and dimension requirements. The determination should arguably be "rejected".

## 7. Mapping to our schema
- GT1 → MISSING (document-level: no anchors, fasteners, or project configuration).
- GT2 → MISSING (test reports not provided).
- GT3 → DEVIATES.

Our engine will also emit DEVIATES on 2.03.A.1, 2.03.D.1, and 2.04.A.2. Those are true positives the GT lacks.

## 8. Recommendation
**MAYBE.** All three GT labels are defensible, but two are document-level, and the GT omits three clear requirement-level NOT_METs that are visible in the document. For our scoring, add 2.03.A.1, 2.03.D.1, and 2.04.A.2 as expected DEVIATES. Treat the 1.03.C/1.03.G rows as document-level checks.
