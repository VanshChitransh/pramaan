# easy-rejected-accessories

## 1. Header
- Instance: easy-rejected-accessories
- Project: REES
- Spec: 10 28 00 Toilet, Bath, and Laundry Accessories, manual pp 365-366
- Product: Frost 941TG Stock Series Mirror, Tempered Glass
- expected_determination: rejected; difficulty: easy; GT findings: 4 (all NOT_MET)

## 2. Submittal
Frost Products Ltd. "Tech Reference" spec sheet, 1 page (PDF; the text split shows a 2nd empty page). It is a printed web page dated 27/07/2010 and carries a "Handy Washroom Direct" reseller logo.
- Text layer: mostly clean, but the model/size list is interleaved.
- **Important:** the text layer contains "with 4mm glass with" (pdftotext -bbox: words "with", "4mm", "glass" at x≈412-471, y≈523). In the rendered page that line visibly reads only "...three way mounting with shock resistant primary back". The "4mm glass" text is overlaid or hidden and **not visible** at 250 dpi (checked by rendering).
- So the thickness value exists only in the hidden text layer. A vision-only reader would not see it.

## 3. Spec requirements for this product
2.01.A/B (Bobrick BOD; AJW, ASI, Bradley), 2.02.C (Type 304), 2.02.E (annealed float, ASTM C1036 Type I Class 1 Q2, C1503), 2.03.A (satin), 2.04.F (SS framed, 1/4 in annealed float, ASTM C1036), 2.04.F.1 (sizes 36x48, 18x30), 2.04.F.2 (0.05 in angle, welded ground corners, tamperproof hanging, satin), 2.04.F.3 (0.03 in galvanized backing).

## 4. Per GT finding

### GT1: 2.01.B, NOT_MET, approved manufacturer
- Spec p365: "B. Commercial Toilet, Shower, and Bath Accessories: 1. AJW ... 2. ASI ... 3. Bradley Corporation". Div 01 01 60 00 2.02.B (manual p83): "Use a product of one of the manufacturers named ... no options or substitutions allowed."
- Submittal p1: "Specification sheet, Frost Products Ltd. Code 941".
- **Verdict: AGREE.** The clause is correct.

### GT2: 2.02.E, NOT_MET, mirror glass type
- Spec p365: "E. Mirror Glass: Annealed float glass, ASTM C1036 Type I, Class 1, Quality Q2..."
- Submittal p1: "Stock Series Mirrors, Tempered Glass" and "Vandal resistant mirror, Tempered glass" and "Note: tempering process may produce slight distortion".
- **Verdict: AGREE.** 2.04.F ("annealed float glass") would be an equally valid clause.

### GT3: 2.04.F, NOT_MET, glass thickness (4 mm vs 1/4 in)
- Spec p366: "F. Framed Mirrors: Stainless steel framed, 1/4 inch thick annealed float glass; ASTM C1036."
- Submittal p1 (text layer only): "Vandal resistant concealed three way mounting.with 4mm glass with shock resistant primary back." Not visible in the rendered page.
- **Verdict: AGREE on substance** (4 mm ≈ 0.157 in < 0.25 in), and the clause is correct. **Caveat:** the evidence is hidden text. An engine that works from rendered images, or a human, would mark this CANNOT_VERIFY (thickness not stated), not NOT_MET. With pdftotext it is fine.

### GT4: 2.03.A, NOT_MET, finish (bright annealed vs satin)
- Spec p365: "A. Stainless Steel: Satin finish, unless otherwise noted." Also 2.04.F.2 "...; satin finish."
- Submittal p1: "One piece 24 ga. stainless steel channel frame provides rigid assembly. Comes in bright annealed finish."
- **Verdict: AGREE.** "Bright annealed" (BA) is a stainless-steel mill finish on the frame, not the glass, and it is not satin. The GT keyword list includes "annealed", which may collide with glass "annealed" text, but that is harmless for matching.

## 6. Missed issues
- **2.04.F.2 frame gauge:** "24 ga." stainless (≈0.025 in) < 0.05 in. It is a channel, not angle with welded corners: NOT_MET.
- **2.02.C:** the stainless type (304) is not stated: CANNOT_VERIFY.
- **2.04.F.1 sizes:** 18x30 is offered (941-1830TG). 36x48 is not offered: NOT_MET / CANNOT_VERIFY for the SLQ size.
- **2.04.F.3 backing:** "Full galvanized back panel" with no thickness: CANNOT_VERIFY.
- **Inconsistency:** the BOD Bobrick B-165 (approved instance) also has a non-satin "bright polished" finish, yet that one is approved.

## 7. Mapping to our schema
- GT1 → DEVIATES (unlisted manufacturer, no substitution route).
- GT2 → DEVIATES.
- GT3 → DEVIATES only if the text layer is used. With a visual reader it becomes MISSING.
- GT4 → DEVIATES.
All are requirement-level.

## 8. Recommendation
**USE**, with the hidden-text caveat on GT3. The labels are defensible and the clauses match the spec's real numbering. Our engine reads pdftotext, so it will see "4mm". Note in the dataset that GT3's evidence is invisible on the rendered page.
