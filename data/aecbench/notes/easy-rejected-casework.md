# easy-rejected-casework

## 1. Header
- Instance: easy-rejected-casework | Project: WPL
- Spec: 06 41 00, manual pp 166-171 (2.4.A on p169)
- Product: Grass Roller Slide System (6600 side mount / 6610 bottom mount, epoxy roller)
- expected_determination: rejected | difficulty: easy | 3 GT findings (NOT_MET)

## 2. Submittal
- Grass America product data sheet (RSS-03/25), 1 PDF page (+ empty p2 in text).
- Text clean; SPECIFICATIONS/RATING list readable; cross-section dimension drawings partially in text (not needed).

## 3. Spec requirements relevant
2.4.A.1 BOD Accuride; 2.4.A.2.a.1 medium duty 100 lb min; 2.4.A.3.a full extension; 2.4.A.3.b soft-close, stay-closed.

## 4. Per GT finding
**F1: 2.4.A.2.a.1, load capacity, NOT_MET**
- Spec p169: "a. Rated medium duty grade for drawer size indicated. 1) Drawer slides rated for 100 lbs. minimum; soft-close feature available."
- Submittal p1: "Roller Slide System 75 lb load capacity"; "RATING Load: 75 lb,".
- Verdict: **AGREE.** Clause numbering matches spec structure exactly.

**F2: 2.4.A.3.a, extension type, NOT_MET**
- Spec p169: "3. Features: a. Full extension."
- Submittal p1: "Slide Extension: 3/4"".
- Verdict: **AGREE.**

**F3: 2.4.A.3.b, soft-close, NOT_MET**
- Spec p169: "b. Soft-close, stay-closed feature where indicated above."
- Submittal p1: "The slides feature a bottom lip for easy location, parallel self-closing action".
- Verdict: **AGREE (mildly debatable).** Self-closing (gravity/roller detent) is not damped soft-close; no "soft" anywhere. Some reviewers might call this CANNOT_VERIFY, but NOT_MET is defensible.

## 5. N/A

## 6. Missed issues
- 2.4.A.1 non-BOD manufacturer (Grass, not Accuride) - substitution note.
- Side Mount vs Bottom Mount options both listed; model not designated (6600 vs 6610) - minor.
- "meet and exceed ANSI/BHMA A156.9 Grade 1" - spec silent.

## 7. Mapping to our schema
- F1 -> DEVIATES (numeric 75 < 100).
- F2 -> DEVIATES (3/4 vs full).
- F3 -> DEVIATES (self-closing vs soft-close); accept NOT_SURE as near-miss.
All requirement-level.

## 8. Recommendation
**USE.** Textbook spec-vs-datasheet case; clause numbers exact; values in clean text.
