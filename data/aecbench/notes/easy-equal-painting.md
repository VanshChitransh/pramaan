# easy-equal-painting

## 1. Header
- Instance: easy-equal-painting | Project: UCCS
- Spec: 09 91 23 Interior Painting, manual pp 525-531
- Product: Benjamin Moore Regal Select Premium Interior Paint & Primer Semi-Gloss 551
- expected_determination: approved_as_noted | difficulty: easy | 2 GT findings (both MET_WITH_NOTE)

## 2. Submittal
- Benjamin Moore Technical Data Sheet (551 US 030823), 2 PDF pages (+ empty page 3 in text).
- Text layer clean; Technical Data block is a two-column list, readable. Values in text, not images.

## 3. Spec requirements relevant
Same set as easy-approved-painting: 1.4.A/A.1/A.2; 2.1.A.1 & 2.2.A.2 BOD SW Pro-Mar 200 Zero VOC "or equal"; 2.2.A MPI listed; 2.2.A.1 premium/professional line; 2.2.C.2 nonflat VOC 5 g/L; 3.7.E.1.c gypsum topcoat MPI Gloss Level 3 unless otherwise indicated; 3.7.B/C/D steel/galv/aluminum topcoats semi-gloss Gloss Level 5; 1.3.C Gloss Level 5 = 35-70 units @60.

Submittal values: "VOC 0 g/L"; "MPI 54, 141, 147"; "Sheen / Gloss 50 – 60 @ 60°"; "100% acrylic"; "Zero VOC".

## 4. Per GT finding
**F1: 2.1.A.1, basis of design manufacturer, MET_WITH_NOTE**
- Spec p527: "1. Sherwin-Williams Company; “Pro-Mar 200 Zero VOC “." and 2.2.A.2: "Basis of Design: Sherwin Williams pro-mar 200 Zero VOC, or equal."
- Submittal p1: "Regal® Select PREMIUM INTERIOR PAINT & PRIMER SEMI-GLOSS 551" / "Benjamin Moore & Co." / "MPI 54, 141, 147".
- Verdict: **AGREE.** Clause 2.1.A.1 is valid (the manufacturer list item); 2.2.A.2 (the explicit "Basis of Design ... or equal") is equally defensible, so a model citing 2.2.A.2 would miss on exact-clause match. Minor scoring fragility.

**F2: 3.7.E.1, gloss level for gypsum board, MET_WITH_NOTE**
- Spec p531: "E. Gypsum Board Substrates: 1. High-Performance Architectural Latex System MPI INT 9.2B: ... c. Topcoat: Latex, interior, high performance architectural (MPI Gloss Level 3, unless otherwise indicated)."
- Submittal p1: "Sheen / Gloss 50 – 60 @ 60°" (= Gloss Level 5 per 1.3.C "35 to 70 units at 60 degrees").
- Verdict: **AGREE (clause numbering slightly loose).** Numbering checked: Part 3 schedule is 3.7, gypsum is 3.7.E, system is 3.7.E.1, gloss is literally in 3.7.E.1.c. GT's 3.7.E.1 is the system paragraph, acceptable but 3.7.E.1.c is more exact; exact-match scoring makes this fragile. Status MET_WITH_NOTE defensible (semi-gloss is correct for steel/galv/aluminum 3.7.B-D and "unless otherwise indicated" for gypsum). One could argue NOT_MET for gypsum use, but note is reasonable.

## 5. N/A (not approved)

## 6. Missed issues
- 1.4.A.1 MPI APL printout not included (only MPI numbers listed). Same omission that easy-rr-painting's GT flags as CANNOT_VERIFY.
- MPI #54 is "Latex, Interior, Semi-Gloss"; #141 is HP architectural semi-gloss G5 - fine. No real deviation.
- VOC 0 g/L meets 2.2.C.2. Max surface temp 90 °F vs spec field 50-95 °F (1.8.A) - minor, execution clause, ignore.

## 7. Mapping to our schema
- F1 -> COMPLIES + substitution/BOD flag (requirement-level, manufacturer row).
- F2 -> COMPLIES with note (or NOT_SURE "depends on where used"). Requirement-level.

## 8. Recommendation
**USE.** Clean TDS, values in text, labels defensible. Watch exact-clause brittleness (2.1.A.1 vs 2.2.A.2; 3.7.E.1 vs 3.7.E.1.c) when comparing our clause output.
