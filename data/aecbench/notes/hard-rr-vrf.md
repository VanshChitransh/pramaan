# hard-rr-vrf

## 1. Header
- Instance: hard-rr-vrf
- Project: WPL
- Spec: 23 81 29 Variable Refrigerant Flow System, manual pp 525-535
- Product: Carrier 38VMR VRF Heat Recovery System (38VMR072-336)
- expected_determination: revise_and_resubmit
- Difficulty: hard
- Verifier: 1 finding, per-finding scoring

## 2. Submittal
- Carrier "38VMR072-336 Outdoor Unit for Variable Refrigerant Flow (VRF) Heat Recovery System **Installation and Maintenance Instructions**", Form 38VMR-8SI, edition 06/21. 36 pages (the text file has 37 \f chunks; the last is empty).
- Text layer: clean two-column prose. Tables are readable. Dimension and figure pages (pp10-12, 16-21) are partly garbled but irrelevant.
- No specific unit size or voltage is selected for the project.
- Even though it is an installation manual, **it contains full product data**:
  - pp4-9: "38VMR Physical Data" Tables 2-7 for all 13 sizes at 208/230-3-60 and 460-3-60, giving capacity, IEER/COP/SCHE, compressor type, fan, operating range, max indoor units, connected-capacity range, and sound pressure.
  - p23: Table 11 permitted pipe lengths and heights.
  - p28: Table 25 electrical data.
- Coverage: I read pp1-5, 7, 13, 24, and 28 fully, and the piping table on p23. I listed the opening text of all 36 pages and grepped the whole file for ETL / UL / AHRI / 3-pipe / MDC / length / height / salt / warranty / sound.

## 3. Spec requirements relevant to this product
Same rows as hard-approved-vrf: 1.1.A-D, 1.3.A-C, 1.5.A, 2.1.A.1, A.4, C.1, D.1, G.1, H.2-H.5.

## 4. Per GT finding

### F1. 1.2.A submittal type, CANNOT_VERIFY
- Spec (p525): "1.2 SUBMITTALS A. Product Data: For each type of product indicated."
- Submittal (p1): "Installation and Maintenance Instructions"; p2: "Tables 2-7 lists physical data for each unit size."
- GT note: "Installation manual submitted instead of product data. Cannot verify performance specifications."
- Verdict: **DEBATABLE.**
  - The clause is real and numbered correctly.
  - It is defensible that the document is not the proper Product Data submittal: there is no selected model or tonnage, no ETL listing, and no warranty terms.
  - But "cannot verify performance specifications" is factually overstated. The manual gives performance for every size: capacities, IEER, sound "58.40 ... 67.20 db(A)", "Cooling (F db) 5~125", "Heating (F wb) -13~64", and the piping table.
  - This is a document-level judgement, not a requirement-level finding.

## 5. Approved check
Not applicable.

## 6. Missed issues (not in GT); these are verifiable from the manual
- **2.1.D.1 NOT_MET.** Spec: "two or three inverter-driven twin rotary compressors". Submittal p4: "COMPRESSOR Type INVERTER-driven Scroll Hermetic".
- **2.1.H.4 NOT_MET.** Spec: "furthest fan coil shall not exceed 591 ft actual or 656 ft equivalent". Submittal p23 Table 11: "Furthest Piping Length ... Actual Length ≤ 541", "Equivalent Length ≤ 623".
- **2.1.H.5 NOT_MET.** Spec: "height difference between the upper and the lower fan coil is 130 ft". Submittal: "Height Between Indoor Units ≤ 98".
- **2.1.H.3 marginal.** Spec: 165 ft. Submittal: "Outdoor Unit Above ≤ 164"; "Outdoor Unit Below ≤ 131". So it is about 1 ft short. NOT_MET literally.
- **2.1.A.1 depends on size.** Single-cabinet 240RDS: "67.10 dBA" exceeds 63.5. Sizes 072-120 (58.4-62.7) pass. CANNOT_VERIFY without a selected size.
- **1.3.A ETL, 1.5.A warranty**: absent, so CANNOT_VERIFY.
- Met for reference:
  - 1.1.A: 3-pipe heat recovery, shown by HP, LP, and liquid pipes with MDC (Table 15).
  - 2.1.A.4: 5 F cooling and -13 F WB heating.
  - 2.1.G.1: 208/230-3-60 and 460-3-60 both offered.
  - 2.1.H.2: "Total Extension of Pipe ... Actual Length ≤ 3280".
- Drawings: same context as the other instances. Only 3 new Daikin fan coils are connected to an existing Daikin BS-2. No new outdoor unit is scheduled.

## 7. Mapping to our schema
- F1 1.2.A -> **document-level flag** ("installation manual, not product data; no model selected"). It is not a per-requirement verdict. If forced, use NOT_SURE.
- A per-requirement engine run on this manual would produce DEVIATES on D.1, H.4, and H.5, and COMPLIES on most others. That is more informative than the GT, and none of it is credited.

## 8. Recommendation
**MAYBE** (leaning DISCARD for per-requirement scoring). The only GT label is document-level, and its premise ("cannot verify performance") is contradicted by the physical-data tables in the manual. The PDF itself is a good per-requirement test input if we write our own labels (D.1, H.4, H.5 DEVIATES; A.1, 1.3.A, 1.5.A NOT_SURE / MISSING).
