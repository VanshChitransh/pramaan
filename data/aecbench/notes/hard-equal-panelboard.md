# hard-equal-panelboard

## 1. Header
- Instance: hard-equal-panelboard | Project: uccs
- Spec: Section 26 24 16 Panelboards, manual pp 893-902
- Product: Square D NQ Panelboard (data sheet NQ442L2C) | expected_determination: approved_as_noted | difficulty: hard
- Note: Square D is a named manufacturer in 2.3.A.4 / 2.4.A.4, so this is not a true "or equal" substitution; the deviation is product configuration (bus material).

## 2. Submittal
- Schneider Electric online product data sheet for one catalog number, NQ442L2C "NQ Pnlbrd Interior 225A, 3 PH, 4 Wire, 42 CCT, Mn Lug, Cu", dated Jun 1, 2020. 3 PDF pages.
- Text clean for p1-2 (key/value table). p3 "Dimensions Drawings" is image-only in the text layer: it holds a table (verified by render) "Catalog / Phase/Wire / Bus Thickness / Bus Material / Lug Size": NQ442L2C 3P 4W .25 CU; NQ42L2C 1P 3W CU; NQ442L2 3P 4W AL; NQ42L2 1P 3W AL.
- Interior only: no box, trim, door, SPD, breakers.

## 3. Spec requirements relevant to this product
Same list as hard-approved-panelboard; key rows here: 2.1.A IEEE 344; 2.1.H.1 tin-plated aluminum bus; 2.1.L SCCR (>=10 kA at <=240 V; >=14 kA above 240 V); 2.4.B NEMA PB 1 L&A type; 2.4.D bolt-on breakers; 2.4.E door-in-door; 2.1.F enclosure/finish; 1.10 altitude 6600 ft; 1.11.A.1 warranty 18 months; 2.2.A integral SPD.

## 4. GT findings
**F1. 2.1.H.1 bus material, MET_WITH_NOTE**
- Spec p896: "H. Phase, Neutral, and Ground Buses: 1. Material: Tin-plated aluminum. a. Plating shall run entire length of bus."
- Submittal p1: "Busbar Material Copper"; title "Mn Lug, Cu"; p3 table (image) "NQ442L2C 3P 4W .25 CU".
- Verdict: **DEBATABLE (substance AGREE, status debatable).** Clause number correct. Copper differs from the specified tin-plated aluminum; a reviewer may accept copper as an upgrade (MET_WITH_NOTE) or call it a deviation (NOT_MET). The AL variant NQ442L2 exists on the same sheet, so the compliant option was available. Copper plating (tin) is also not stated.

**F2. 2.1.A IEEE 344, CANNOT_VERIFY**
- Spec p895: "Fabricate and test panelboards according to IEEE 344 to withstand seismic forces defined in Section 260548.16 'Seismic Controls for Electrical Systems.'"
- Submittal: absent after searching "seismic", "IEEE", "344", "IBC", "certif". Only standards listed: p2 "Standards CSA UL".
- Verdict: **AGREE.** Clause correct, status correct (silent data sheet).

## 5. Approved-instance audit
N/A.

## 6. Missed issues
- 2.1.L / 2.1.L.2: "Voltage Rating 240 V AC". NQ cannot serve the project's 480Y/277 panelboards (drawings E8.1/E8.2 show UCCSHA, ISACHA at 480Y/277). OK only for 208Y/120 panels. "[Iu] rated interrupted current 10 kA 22 kA 65 kA" meets >=10 kA.
- Enclosure, trim, door-in-door, latch, finish (2.1.F, 2.4.E): absent; interior-only data sheet.
- 1.10.A.2.b altitude 6600 ft: absent (GT flags this on the rejected instance but not here: inconsistent).
- 2.2.A SPD, 2.1.H.4 200% neutral, 2.1.I.1 tin-plated Al connectors, 1.8.A ISO 9001: absent.
- 2.4.D bolt-on breakers: "Branch Circuit Breaker Type QOB QOB-VH QHB" (QOB = bolt-on) -> MET.
- 1.11.A.1 warranty: "Warranty 18 months" -> MET.

## 7. Mapping to our schema
- F1 -> DEVIATES (with "acceptable upgrade?" note), or COMPLIES-with-note if we model reviewer acceptance. Our engine should say DEVIATES; scoring must tolerate DEVIATES vs MET_WITH_NOTE here.
- F2 -> MISSING (requirement simply not addressed).
- Both requirement-level.

## 8. Recommendation
**USE (with tolerance on F1).** Short clean data sheet, both GT rows are real spec clauses with correct numbering. Caveats: F1 status is a judgement call (copper vs tin-plated Al = DEVIATES in a strict engine); key bus value is also in an image table on p3 (text layer has it on p1 too). GT omits several unverifiable items (enclosure, altitude, 240 V max).
