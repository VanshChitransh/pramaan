# hard-rejected-panelboard

## 1. Header
- Instance: hard-rejected-panelboard | Project: uccs
- Spec: Section 26 24 16 Panelboards, manual pp 893-902
- Product per gt.json: "Square D Homeline Load Center HOM4080M200PQCVP". **Actual submittal: HOM2040M100PC** ("HOM INDR 100A MB 20/40CIR"). GT product name does not match the document.
- expected_determination: rejected | difficulty: hard

## 2. Submittal
- Schneider Electric online product data sheet, one catalog number, dated Jul 27, 2018. 2 PDF pages, clean key/value text.
- Key values: "Product or component type Load Center", "Range of product Homeline", "Line Rated Current 100 A", "Short-circuit current 22 kA", "Phase 1 phase", "System Voltage 120/240 V AC", "Wiring configuration 3-wire", "Material Tin plated aluminium busbar", "NEMA 1 indoor", "Cover type Combination flush/surface cover", "Product certifications UL E-6294".

## 3. Spec requirements relevant
1.2.A (distribution and L&A branch-circuit panelboards); 2.4.B "NEMA PB 1, lighting and appliance branch-circuit type"; 2.4.D bolt-on breakers; 2.4.E door-in-door; 2.1.H.1 tin-plated aluminum bus; 2.1.L SCCR >=10 kA at <=240 V; 1.10.A.2.b altitude 6600 ft; 2.1.A IEEE 344. Phase/voltage come from drawings, not the spec text.

## 4. GT findings
**F1. 1.2.A panelboard type, NOT_MET**
- Spec p893: "1.2 SUMMARY A. Section Includes: 1. Distribution panelboards. 2. Lighting and appliance branch-circuit panelboards."
- Submittal p1: "Product or component type Load Center", "Range of product Homeline".
- Verdict: **AGREE on substance, clause DEBATABLE.** Note spec 2.1 is titled "PANELBOARDS AND LOAD CENTERS COMMON REQUIREMENTS" and 2.1.J/K say "Panelboards or load centers", so "load center" alone is not excluded by the text. The stronger citation is 2.4.B "NEMA PB 1, lighting and appliance branch-circuit type". Combined with 1-phase/100 A/120-240 V, rejection is clearly right.

**F2. 2.1 voltage and phase, NOT_MET**
- Spec 2.1 (pp 895-897) contains no phase or voltage requirement (only 2.1.L.1/2 voltage-tiered SCCR, and 2.6.A label shows "number of phases"). Searched spec section for "phase": only 2.6.A and bus headings.
- Drawings (uccs-drawings.txt p107 sheet E8.1, p108 sheet E8.2, panelboard schedules): every panelboard (UCCSHA, UCCSSA, UCCSLA, UCCSLB, UCCSLC, UCCSLD, ISACHA, ISACSA, ISACWA, ISACLA) shows "Phases: 3" "Wires: 4" at "Volts: 208Y/120" or "Volts: 480Y/277"; mains/bus 100-400 A (e.g. "Bus Rating: 400 A", "Mains Rating: 225 A"). Only the inverters U-INV / I-INV are "Phases: 1", 277 V. Drawing p103 notes "4000A/480-277/3PH/4W".
- Submittal p1: "Phase 1 phase", "System Voltage 120/240 V AC", "Wiring configuration 3-wire".
- Verdict: **AGREE on substance (drawings confirm three-phase 4-wire 208Y/120 / 480Y/277), DISAGREE on clause.** Requirement lives in drawings E8.1/E8.2, not spec 2.1. 120/240 V also mismatches even before phase. Verifier needs exact "2.1", so any model citing the drawings or 2.4.B cannot score this row.

**F3. 1.10.A.2.b altitude, CANNOT_VERIFY**
- Spec p895: "2. Rate equipment for continuous operation under the following conditions unless otherwise indicated: ... b. Altitude: Not exceeding 6600 feet." (also 1.10.B.2).
- Submittal: absent after searching "altitude", "elevation", "6600", "feet", "service conditions".
- Verdict: **AGREE (clause correct), but low value.** No panelboard data sheet in this set states altitude (NQ equal instance not flagged), so it is inconsistently applied. Genuine MISSING though.

## 5. Approved audit
N/A.

## 6. Missed issues
- Ampacity: 100 A main vs schedule bus/mains 100-400 A (most 225/400 A).
- 2.4.D bolt-on breakers: not stated (Homeline is plug-on; not in document) -> MISSING.
- 2.4.E door-in-door / multipoint latch: "Combination flush/surface cover"; not stated.
- 2.1.A IEEE 344: absent.
- Things that DO comply (would be false positives if flagged): 2.1.H.1 "Tin plated aluminium busbar"; 2.1.L.1 "Short-circuit current 22 kA" (>=10 kA); UL listed.

## 7. Mapping to our schema
- F1 -> DEVIATES (requirement-level; better anchored to 2.4.B).
- F2 -> DEVIATES, but source is drawings (E8.1/E8.2) not spec; our spec-only engine would not extract it unless we ingest panel schedules.
- F3 -> MISSING.

## 8. Recommendation
**MAYBE.** Clear rejection case and the submittal is clean, but: GT product name is wrong (HOM4080M200PQCVP vs HOM2040M100PC); F2 is cited to spec 2.1 though the requirement exists only in drawing schedules; F1 clause is 1.2.A (scope) rather than 2.4.B. Usable for our own scoring if we re-anchor F1 to 2.4.B and treat F2 as a drawings-derived requirement.
