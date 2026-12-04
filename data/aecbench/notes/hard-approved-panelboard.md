# hard-approved-panelboard

## 1. Header
- Instance: hard-approved-panelboard | Project: uccs (UCCS Cybersecurity and Space Ecosystem Expansion)
- Spec: Section 26 24 16 Panelboards, manual pp 893-902
- Product: Eaton Pow-R-Line C Panelboard | expected_determination: approved | difficulty: hard | GT findings: none

## 2. Submittal
- Eaton catalog chapter (Volume 2 Commercial Distribution CA08100003E, April 2014, section 3.3 pp V2-T3-7..11 and V2-T3-13; V2-T3-12 is MISSING) + Eaton "Test certificate of seismic withstand capability" (April 2017).
- PDF 8 pages: p1-6 catalog, p7 = Eaton logo back cover (image only, verified by render), p8 = seismic certificate. Text layer clean but multi-column prose interleaves; selection-guide table (p5) extracts cleanly.
- Generic family catalog: no project-specific panel, catalog numbers, bus material, or schedule. Refers to series-rating tables "starting on Page V2-T3-16" that are not included.

## 3. Spec requirements relevant to this product
| Clause | Requirement | Value |
|---|---|---|
| 1.4.A.1-2 | Product data | materials, devices, SPDs, dims, ratings, finishes |
| 1.8.A | Manufacturer qualifications | ISO 9001 or 9002 |
| 1.10.A.2.a/b, 1.10.B | Service conditions | 23-104 F; altitude not exceeding 6600 ft |
| 1.11.A.1 | Warranty | 18 months |
| 2.1.A | Seismic | "Fabricate and test panelboards according to IEEE 344" |
| 2.1.D/E | Standards | NEMA PB 1, NFPA 70 |
| 2.1.F.1 | Enclosure | NEMA 250 Type 1 indoor / 3R outdoor |
| 2.1.F.7.a/b | Finish | two-coat baked (prime + thermosetting topcoat); back boxes galvanized |
| 2.1.G.2 | Main lug interiors | field convertible to main breaker up to 400 A |
| 2.1.H.1 | Bus material | "Tin-plated aluminum", plating full length, fully rated |
| 2.1.H.4 | Neutral | 200% neutral, NRTL listed for nonlinear loads |
| 2.1.I.1-2 | Connectors | tin-plated aluminum; 75 C conductors |
| 2.1.L.1/2 | SCCR | >=10 kA (<=240 V), >=14 kA (>240 V); 100% interrupting, NRTL listed |
| 2.2.A | SPD | integral, UL 1449 Type 2 |
| 2.3.C / 2.4.E | Doors | vault-type latch (power); door-in-door, concealed hinges, multipoint latch (L&A) |
| 2.3.E / 2.4.D | Branch breakers | bolt-on |

## 4. GT findings
None (approved).

## 5. Approved-instance audit (anything that would cause a 0)
- **2.1.A IEEE 344 seismic: not demonstrated.** Spec p895: "Fabricate and test panelboards according to IEEE 344 to withstand seismic forces defined in Section 260548.16". Submittal p4: "All Eaton panelboards are seismic qualified at the highest possible level, and have been tested in accordance with ANSI C37.81." Submittal p8: "tested in accordance with the combined requirements specified in the International Building Code, the California Building Code, and the Uniform Building Code" ... "IBC 2015, CBC 2016 UBC Zone 4 Requirement" ... "TESTED BY Wyle Laboratories". IEEE 344 never named (grep "IEEE|344" = 0 hits). Equivalence is a reviewer judgement; Section 260548.16 is not in the manual (grep), drawings p5 say "SEISMIC DESIGN CATEGORY = B". A strict reviewer would flag CANNOT_VERIFY; a pragmatic one would accept the Wyle certificate.
- **2.1.H.1 bus material: absent.** Searched "alumin|copper|tin|plat|bus material": only hits are "Main lugs ... approved for copper or aluminum conductors" (p1) and "Pressure-Type Al/Cu Terminals" (p5). Bus material/plating never stated. The same dataset flags bus material on the Square D "equal" instance, so it treats bus material as checkable; here it is unverifiable.
- Other unverifiable items (softer): 2.1.G.2 field-convertible MLO (not stated); 2.1.I.1 connector material (only "Al/Cu"); 1.8.A ISO 9001 (absent); 1.11 warranty (absent); 2.3.C vault-type latch (p1 says "A flush-type latch and lock assembly"); 2.4.E multipoint latch (not stated); 2.1.F.7.a finish is "baked-on polyester powder coating" (not explicitly prime + topcoat).
- Items that are MET: door-in-door "EZ Trim Features Standard Door-in-Door with No Exposed Hardware" (p1) -> 2.1.F.3/4, 2.4.E partially; galvanized boxes (p1); UL 67/UL 50/NEMA PB 1 (p4); 200% neutral "UL listed as suitable for use with non-linear loads" (p4); 75 C terminals (p5); SCCR table e.g. PRL2a 480Y/277 fully rated 14 kA, 240 V 65 kA (p5) meets 2.1.L; SPD integral option (p4); altitude: p4 lists "Altitudes above 6600 feet (2011.7m)" as a special condition, implying standard rating up to 6600 ft (MET by inference).
- Verdict: "zero findings" is only defensible under a lenient review. Under a strict per-requirement reading, 2.1.A (IEEE 344) and 2.1.H.1 (bus material) are at least CANNOT_VERIFY, which would score 0 on this instance.

## 6. Missed issues
- 2.1.A IEEE 344 not cited (ANSI C37.81 / IBC / CBC / UBC instead).
- 2.1.H.1 bus material and plating not stated.
- Submittal is a generic catalog for many PRL types; does not identify which type is offered for 208Y/120 vs 480Y/277 panels (1.4.A "For each type of panelboard"). Catalog page V2-T3-12 and the referenced series-rating pages are missing.

## 7. Mapping to our schema
- No GT rows. Our engine would likely output NOT_SURE for 2.1.A (equivalent standard cited) and MISSING for 2.1.H.1. Those are correct per strict reading, so an "approved = all COMPLIES" target would penalise correct behaviour.

## 8. Recommendation
**MAYBE (do not use as-is as an "all clear" case).** Good real-world catalog input for panelboards, but the "approved" label conflicts with the spec: IEEE 344 and tin-plated aluminum bus are not shown. Use only if we relabel to: 2.1.A NOT_SURE (alternative seismic standard), 2.1.H.1 MISSING, rest COMPLIES.
