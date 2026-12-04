# hard-rr-panelboard

## 1. Header
- Instance: hard-rr-panelboard | Project: uccs
- Spec: Section 26 24 16 Panelboards, manual pp 893-902
- Product: Siemens P1 Ready to Assemble Panelboard (Revised P1 RTAP) | expected_determination: revise_and_resubmit | difficulty: hard

## 2. Submittal
- Siemens Canada brochure "Revised P1 Panels Ready to Assemble Panelboards", siemens.ca, "Order No.: SI-EP-1706", "(c) 2025 Siemens Canada Limited". 8 PDF pages: cover, marketing text, feature callouts, ordering tables (interiors/box/trim, main breaker kits, lug kits, accessories, branch breakers), back cover.
- Text layer clean; tables extract readably. Uses Canadian voltages (600Y/347V) and "Catalogue" spelling.
- No "UL", "CSA", "listed", "seismic", "IEEE", "NRTL", "tin", "plated" anywhere (grep: zero relevant hits; only "QF3-UL" filler plate part number).

## 3. Spec requirements relevant
1.4.A product data; 2.1.A IEEE 344; 2.1.C/J NRTL listing/label; 2.1.H.1 tin-plated Al bus; 2.1.L SCCR (>=10 kA <=240 V, >=14 kA >240 V, NRTL listed 100% interrupting); 2.1.G.2 field-convertible MLO to 400 A; 2.4.D bolt-on; 2.4.E door-in-door; 2.1.H.4 200% neutral; 2.2.A SPD.

## 4. GT findings
**F1. 1.4.A product data vs brochure, CANNOT_VERIFY**
- Spec p893: "A. Product Data: For each type of panelboard. 1. Include materials, switching and overcurrent protective devices, SPDs, accessories... 2. Include dimensions and manufacturers' technical data on features, performance, electrical characteristics, ratings, and finishes."
- Submittal p1 "THE SIEMENS ADVANTAGE ... siemens.ca/powerdistribution"; p2 "we are proud to announce that we are an Authorized Siemens RTAP Distributor"; p8 "Published by Siemens Canada Limited".
- Verdict: **AGREE, document-level.** It is a distributor ordering brochure: no specific configuration selected, no finishes, no listing info. It does include some ratings (see F3).

**F2. 2.1.A IEEE 344, CANNOT_VERIFY**
- Spec p895 (quoted in other files). Submittal: absent after searching "seismic", "IEEE", "344", "IBC".
- Verdict: **AGREE.**

**F3. 2.1.L NRTL listing and SCCR, CANNOT_VERIFY**
- Spec p897: "L. Panelboard Short-Circuit Current Rating: Fully rated to interrupt symmetrical short-circuit current available at terminals. Assembly listed by an NRTL for 100 percent interrupting capacity."
- Submittal p7: branch breakers "Up to 100 Amps 10k BL / 22k BLH / 65k HBL" at "120/208V 120/240V"; p6 main kits "Max IR (kA) at 240V 600V", e.g. "MBKED33100A 3 pole | ED6 100A 65 18". No panelboard assembly SCCR and no NRTL/UL/CSA listing statement.
- Verdict: **AGREE with caveat.** GT note says "No ... short-circuit current ratings provided", which is overstated: device interrupting ratings are given. What is truly missing is the assembly SCCR and NRTL listing. CANNOT_VERIFY is right.

## 5. Approved audit
N/A.

## 6. Missed issues
- 2.1.H.1 bus: interiors offered in "Aluminum" or "Copper" (p4-5); no tin plating stated; no option selected.
- 2.1.G.2: p2 "field convertible main breaker and main lug kits, (through 400 amps)" -> MET (good negative test).
- 2.1.H.4: "Optional 200% neutral kits" (p3) -> MET as option.
- 2.4.E door-in-door: "optional, field-installable door-in-door or hinged style trims" (p3) -> option, not confirmed.
- 2.2.A SPD: "TPS4 (SPD) kit" space (p3) -> partial; no UL 1449 statement.
- 480Y/277 panels: brochure only offers 120/240, 120/208, 600Y/347 interiors; no 480Y/277 option for the project's 480 V panels (drawings E8.1/E8.2).
- Canadian brochure; US market listing unverified (covered by F3 in spirit).

## 7. Mapping to our schema
- F1 -> document-level NOT_SURE ("submittal is a brochure"). Our per-requirement engine would express it as many MISSING rows, not one 1.4.A row; need a document-type flag.
- F2 -> MISSING.
- F3 -> MISSING (NRTL listing/assembly SCCR); device AICs would show COMPLIES for the device-level part.

## 8. Recommendation
**USE (F1 as document-level).** Labels are defensible and clauses correctly numbered. Good test that the engine distinguishes device AIC (present) from assembly SCCR/NRTL listing (absent). F1 is document-level; F3's note overstates absence of ratings.
