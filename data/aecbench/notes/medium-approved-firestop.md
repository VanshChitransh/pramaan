# medium-approved-firestop

## 1. Header
- Instance: medium-approved-firestop | Project: uccs
- Spec: Section 07 84 13 Penetration Firestopping, manual pp 343-347
- Product: Hilti CFS-S SIL GG Firestop Silicone Sealant | expected_determination: approved | difficulty: medium | GT findings: none

## 2. Submittal
- Hilti one-page "Product information" data sheet (DBS 03/22). 1 PDF page.
- Text layer mostly clean but two-column layout interleaves technical-data table with order info; the classification marks (cUL Classified "SEE UL FIRE RESISTANCE DIRECTORY 5BP5", FM Approved, FBC, W-rated) are logos with small text (verified by render). Some garbled font text in the FM block ("$33529('", ")RU3HQHWUDWLRQ...").

## 3. Spec requirements relevant
| Clause | Requirement | Value |
|---|---|---|
| 1.4.A | Product data | for each type |
| 1.4.B | Product schedule | per system, with testing-agency design designation (separate submittal) |
| 2.1.A.2.a(1)/(2) | Classification marking | UL Fire Resistance Directory or Intertek |
| 2.2.A | Systems resist fire/smoke; compatible with substrates/penetrants | - |
| 2.2.A.1 | Manufacturers | 3M, Hilti, STI ("include, but are not limited to") |
| 2.2.B/C | Rating standard | ASTM E814 or UL 1479; F-rating >= assembly; T >= 1 h (floors) |
| 2.2.D | Smoke barriers | UL 1479 L-rating <= 5.0 cfm/sq ft |
| 2.2.E | Exposed systems | flame spread < 25, smoke developed < 450 (ASTM E84) |
| 2.2.E.1 | VOC | <= 250 g/L |

## 4. GT findings
None.

## 5. Approved-instance audit
- 2.1.A.2.a(1): cUL Classified mark "FILL, VOID OR CAVITY MATERIAL FOR USE IN THROUGH-PENETRATION FIRESTOP SYSTEMS AND JOINT SYSTEMS SEE UL FIRE RESISTANCE DIRECTORY 5BP5" -> MET (product level).
- 2.2.B/C: "Tested in accordance with UL 2079, ASTM E 814, ASTM E 1966, ASTM C 920, UL 1479, ASTM E 84..."; "Wall and floor assemblies rated up to 4 hours" -> MET at product level; actual F/T/L ratings are system-specific (not on a data sheet).
- 2.2.E: "Surface burning characteristics (ASTM E84-12) Flame spread: 0 Smoke development: 25" -> MET (<25, <450).
- 2.2.E.1: "LEED VOC 48 g/L" -> MET.
- 2.2.A.1: Hilti named -> MET.
- 2.2.D L-rating: not stated ("Smoke, fume, water and UV resistant" only). System-specific; a strict engine might say NOT_SURE.
- 1.4.B product schedule / UL system numbers: not in this submittal. The same dataset marks this exact gap MET_WITH_NOTE for the 3M "equal" instance, which is allowed in approved scoring.
- Verdict: **zero NOT_MET/CANNOT_VERIFY is defensible**, provided the reviewer treats F/T/L ratings and system numbers as belonging to the 1.4.B product-schedule submittal, not to product data.

## 6. Missed issues
- 2.2.D L-rating and 1.4.B system designations not provided (expected in a separate submittal). Note-level only.
- Silicone is "Intumescent No"; fine, spec has no intumescent requirement.

## 7. Mapping to our schema
- Expected: all COMPLIES; 2.2.B/C/D could be COMPLIES-with-note ("system-specific; confirm in product schedule"). Risk: our engine emits NOT_SURE on L-rating / F-T rating values.

## 8. Recommendation
**USE.** Clean single-page data sheet, every hard requirement that a product data sheet can show is shown, including the UL classification. Good "should be all clear" test; the engine must not demand system-level ratings from a product data sheet.
