# medium-rr-watercloset

## 1. Header
- Instance: medium-rr-watercloset | Project: WPL
- Spec: 22 42 13.13, manual pp 423-426
- Product: Kohler Wellworth K-3998 two-piece elongated 1.28 gpf toilet (K-4467 tank + K-4198 bowl)
- expected_determination: **rejected** (gt.json) despite the "rr" instance name | difficulty: medium | 3 GT findings (NOT_MET)

## 2. Submittal
- Kohler specification sheet, 2 PDF pages (+ empty p3 in text). Text clean.

## 3. Spec requirements relevant
2.1.A floor mounted, bottom outlet, top spud; 2.1.A.1.a BOD Kohler "product indicated on Drawings"; 2.1.A.2.d style flushometer valve; 2.1.A.2.g 1.28/1.6 gpf; 2.1.A.2.h NPS 1-1/2 top spud; 3.2.B mentions "tanks for accessible, tank-type water closets".
**Drawings p33 (P001):** "WC-1 WATER CLOSET, FLOOR MOUNT, FLUSH TANK (ACCESSIBLE) KOHLER HIGHLINE K-3519-0 (1.0 GPF)", CW 1/2". The drawings schedule a tank-type toilet, contradicting 2.1.A.2.d.

## 4. Per GT finding
**F1: 2.1.A.2.d, flush style, NOT_MET**
- Spec p424: "d. Style: Flushometer valve."
- Submittal p1: "Single-flush gravity uses the force of gravity and a precision-engineered tank"; "K-4467 Toilet tank, 1.28 gpf"; p2 "Toilet type: Two-piece, Floor-mount", "Flush type: Class Five®".
- Verdict: **AGREE vs spec text; DEBATABLE overall.** Clause correct. But the drawings (which 2.1.A.1 explicitly defers to) schedule a flush-tank Kohler Highline. A reviewer using the drawings would raise an RFI rather than reject outright.

**F2: 2.1.A, commercial application, NOT_MET**
- Spec p423: "A. Water Closets: Floor mounted, bottom outlet, top spud." Section title "COMMERCIAL WATER CLOSETS".
- Submittal p1: "Eligible for consumer rebates"; no "residential" wording; p2 "Two-piece, Floor-mount", "Waste Outlet" not stated, floor outlet implied (12" rough-in).
- Verdict: **DEBATABLE.** No spec clause says "commercial" or forbids residential/two-piece. The only 2.1.A violation is "top spud" (no spud at all). Keywords ("residential", "two-piece") make it a judgement finding; floor-mounted and bottom outlet are actually met. Largely duplicates F1/F3.

**F3: 2.1.A.2.h, spud size and type, NOT_MET**
- Spec p424: "h. Spud Size and Location: NPS 1-1/2; top."
- Submittal p2: "3/8" NPT Supply"; no spud listed.
- Verdict: **AGREE vs spec text.** Clause correct. Same drawings caveat (scheduled tank toilet would also have no spud).

Determination: "rejected" in gt.json vs "rr" in name. Given it's a different product type (not a document problem), "rejected" fits the README's definitions; the instance name is just mislabelled.

## 5. N/A

## 6. Missed issues
- 2.1.A.2.a ASME A112.19.5 not cited (A112.19.2 is).
- 2.1.A.2.e accessible height: not stated (no rim height; scheduled WC-1 is accessible).
- Drawings conflict (spec flushometer vs schedule flush tank, 1.28/1.6 vs 1.0 gpf) - should be an RFI.
- Complies: elongated, 1.28 gpf, vitreous china (implied), Kohler manufacturer, white available.

## 7. Mapping to our schema
- F1 -> DEVIATES (2.1.A.2.d). Requirement-level.
- F2 -> judgement/document-level ("residential product"); our engine would at most give DEVIATES on 2.1.A top spud. Don't count as a miss if we don't emit "commercial".
- F3 -> DEVIATES (2.1.A.2.h).

## 8. Recommendation
**MAYBE.** F1 and F3 are correct against spec text and in clean data; F2 is a judgement call; the project's own fixture schedule calls for a tank toilet, so the "rejected" outcome is contestable if drawings are considered. Use spec-only scoring on F1/F3.
