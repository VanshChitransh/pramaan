# medium-equal-firestop

## 1. Header
- Instance: medium-equal-firestop | Project: uccs
- Spec: Section 07 84 13 Penetration Firestopping, manual pp 343-347
- Product: 3M Fire Barrier Sealant CP 25WB+ | expected_determination: approved_as_noted | difficulty: medium
- Note: 3M is a named manufacturer (2.2.A.1.a "3M Fire Protection Products"), so this is not a true "or equal" substitution.

## 2. Submittal
- 3M Technical Data Sheet, July 2025, "Page 1 of 4" ... "Page 4 of 4". 4 PDF pages, clean text, no image-only values.

## 3. Spec requirements relevant
Same as medium-approved-firestop: 2.1.A.2.a(1)/(2) UL/Intertek classification marking; 2.2.A fire/smoke + compatibility with substrates and penetrants; 2.2.A.1 manufacturers; 2.2.B/C ASTM E814/UL 1479 F/T ratings; 2.2.D L-rating; 2.2.E E84 FS<25/SD<450; 2.2.E.1 VOC <= 250 g/L.

## 4. GT findings
**F1. 2.2 sealant technology type, MET_WITH_NOTE**
- Spec p344-345 heading "2.2 PENETRATION FIRESTOPPING SYSTEMS"; the only related text is 2.2.A: "Penetration firestopping systems shall be compatible with one another, with the substrates forming openings, and with penetrating items if any." No sealant-technology (silicone/latex/intumescent) requirement exists in the spec.
- Submittal p1: "ready-to-use, gun-grade, latex-based, intumescent sealant"; p2 "plastic pipe (excluding CPVC)"; p3 "Do not apply ... to building materials that bleed oil, plasticizers or solvent".
- Verdict: **DEBATABLE.** "Technology type" is not a spec requirement; the defensible version is a 2.2.A compatibility note (CPVC exclusion, no wet/immersed areas). Clause "2.2" is a heading, not the paragraph (should be 2.2.A). Status MET_WITH_NOTE is fine as a note.

**F2. 2.1.A.2.a system-specific UL listings, MET_WITH_NOTE**
- Spec p344: "a. Penetration firestopping systems shall bear classification marking of a qualified testing agency. 1) UL in its 'Fire Resistance Directory.' 2) Intertek Group in its 'Directory of Listed Building Products.'"
- Submittal p2: "The sealant shall be listed by independent test agencies such as UL, Intertek or FM"; p1 "Firestop tested up to 4 hours in accordance with ASTM E 814 (UL 1479)"; p3 "Consult a 3M Authorized ... Distributor ... for applicable UL, ULC, Intertek or other third-party drawings and system details." No UL Directory category/file number or system numbers.
- Verdict: **AGREE.** Clause correct. Note-level: system numbers belong in the 1.4.B product schedule. (Inconsistency: the Hilti approved instance has the same gap with no finding, though Hilti shows the cUL Classified mark and 3M does not.)

## 5. Approved audit
N/A.

## 6. Missed issues
- None material. Compliant values present: E84 "Flame Spread 0 Smoke Development 0" (2.2.E); "VOC ... <1 g/L" and "<250 g/L" (2.2.E.1); ASTM E814/UL 1479 (2.2.B/C).
- L-rating (2.2.D) not stated; system-specific.

## 7. Mapping to our schema
- F1 -> COMPLIES with note (compatibility caveat) anchored to 2.2.A; our engine probably would not generate a "technology type" row at all, since no spec value exists.
- F2 -> COMPLIES with note (or NOT_SURE if we require directory designation). Requirement-level.

## 8. Recommendation
**MAYBE.** Clean data sheet, but both GT rows are soft notes; F1 is not grounded in a real spec requirement and cites a heading clause. Useful mainly as a "no false DEVIATES" test: correct output is all COMPLIES, with optional notes.
