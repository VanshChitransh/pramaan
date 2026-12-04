# hard-equal-vrf

## 1. Header
- Instance: hard-equal-vrf
- Project: WPL
- Spec: 23 81 29 Variable Refrigerant Flow System, manual pp 525-535
- Product: Mitsubishi Electric CITY MULTI VRF System
- expected_determination: revise_and_resubmit
- Difficulty: hard
- Verifier: 3 findings, per-finding scoring

## 2. Submittal
- Mitsubishi Electric **UK** "City Multi VRF" marketing and product catalog, 46 pages (the text file has 47 \f chunks; the last is empty). It is metric and written for the UK market ("Buildings account for around half of all UK greenhouse emissions", BREEAM, EN378, Part L).
- Structure:
  - pp1-22: brochure (benefits, YLM, HVRF, Replace, controls, services)
  - pp24-27: case studies
  - pp28-31: range charts
  - pp32-44: specification tables (heat pump, R2 heat recovery, BC controllers, piping restrictions, water-cooled)
  - pp45-46: rating conditions and nomenclature
- Text layer: clean prose. The spec tables are long but readable with -layout. There are no image-only pages of consequence.
- No specific model, tonnage, or project configuration is identified.
- Coverage: I read pp1-10 fully, listed every page's opening text (pp1-46), and read pp37 (R2 heat recovery specs), 42-43 (R2 piping restrictions), 45, and 46 in full. I grepped the whole file for ETL / UL / AHRI / 60Hz / 208 / 460 / warranty / rotary / scroll / sound / operating range. ETL, UL, AHRI, 60 Hz, 208, 460, rotary, and scroll each had **0 hits**. Every electrical row reads "380-415v, 50Hz" or "220-240v, 50Hz".

## 3. Spec requirements relevant to this product
Same rows as hard-approved-vrf. The key ones here:
- 1.1.A: three-pipe heat recovery
- 1.2.A: Product Data for each type
- 1.3.A-C: ETL/UL 1995, AHRI directory, AHRI 1230
- 2.1.A.1: sound
- 2.1.A.4: 14 F cooling / -4 F WB heating
- 2.1.G.1: 208/230-3-60 or 460-3-60
- 2.1.H.2-H.5: piping (985 / 165 / 591 / 130 ft)
- 2.1.D.1: twin-rotary compressors

## 4. Per GT finding

### F1. 1.2.A submittal format, CANNOT_VERIFY
- Spec (p525): "1.2 SUBMITTALS A. Product Data: For each type of product indicated."
- Submittal: a general catalog covering the whole range (heat pump, heat recovery, water-cooled, replace, air curtains, indoor units, controls). There is no model selection. p1 is just "City Multi VRF". p4: "The latest VRF technology includes...".
- Verdict: **AGREE (document-level).** The clause exists and is numbered correctly. The status is a judgement call; CANNOT_VERIFY is reasonable.

### F2. 1.3.A US certifications, CANNOT_VERIFY
- Spec (p525): "Units shall be listed by ETL (Engineering Testing Laboratory) and be evaluated in accordance with UL standard 1995, 4th. edition." 1.3.B: "Units shall be listed in the AHRI directory."
- Submittal: absent. There are 0 hits for ETL/UL/AHRI. The only standards cited are UK/EU ones: "EN378", "BS EN 60947-2", "Ecodesign Directive ... EN14825".
- Verdict: **AGREE.** The clause is correct.

### F3. 2.1.A.1 performance verification (sound / operating range / piping), CANNOT_VERIFY
- Spec (p526) 2.1.A.1: "...single module shall not exceed 63.5 dBA ... cooling and 65.5 dBA in heating..."
- Spec 2.1.A.4: "...cooling mode down to 14 F dry bulb..."
- Spec 2.1.H.4 (p528): "...furthest fan coil shall not exceed 591 ft actual..."
- Submittal:
  - p37 R2 table: "SOUND PRESSURE LEVEL (dBA) 59 60 62.5 62.5 62.5 62.5" and "63.5 64.5 65.5 65.5 65.5"
  - p37: "GUARANTEED OPERATING RANGE (ºC) Heating / Cooling -20~15.5 / -5~46"
  - p42: "Furthest Piping Length A+B+d 165m"; "Height Between IU and IU h2 15m"
- Verdict: **DEBATABLE.** Two problems:
  1. **It bundles three different requirements** (A.1, A.4, H) under clause 2.1.A.1.
  2. **Much of it is not "cannot verify". It is verifiable and fails for every R2 model in the catalog:**
     - Cooling minimum -5 °C = 23 °F, vs the required 14 °F. NOT_MET on 2.1.A.4.
     - Furthest run 165 m = 541 ft, vs the required 591 ft. NOT_MET on 2.1.H.4.
     - IU-to-IU height 15 m = 49 ft, vs the required 130 ft. NOT_MET on 2.1.H.5.
     - Sound cannot be pinned down without a model, so CANNOT_VERIFY on A.1 alone is fair.
  For scoring, an agent that correctly outputs NOT_MET on 2.1.A.4 would not match this GT line (wrong clause and wrong status). It only scores if it also writes a CANNOT_VERIFY line on 2.1.A.1 containing 2 or more of: sound, dba, operating range, piping, cannot verify.

## 5. Approved check
Not applicable.

## 6. Missed issues (not in GT); the most important ones are here
- **2.1.G.1 NOT_MET (strongest finding, missed by GT).** Spec (p528): "All sizes shall utilize 208/230-3-60 or 460-3-60 (V-Ph-Hz) field power supply." Submittal: every outdoor unit is "ELECTRICAL SUPPLY* 380-415v, 50Hz" (p37 and others). These are UK 50 Hz products and cannot be used in the US. A real reviewer would reject on this.
- **1.1.A NOT_MET (literal).** Spec: "three-pipe system ... flow selector boxes". Submittal p6: "World first and only 2 pipe VRF heat recovery system ... only requires 2 refrigerant pipes ... Traditional three-pipe systems need a separate pipe for each of the refrigerant phases." This is debatable because 2.4 lists Mitsubishi as an approved manufacturer and the spec's controls section is Mitsubishi text, but literally it is a deviation (MET_WITH_NOTE at best).
- 2.1.A.4, 2.1.H.4, 2.1.H.5: NOT_MET, as detailed under F3.
- 2.1.D.1 twin-rotary compressors: not stated, CANNOT_VERIFY.
- 1.5.A warranty: absent (p22 only says "Spare parts & warranty" as a heading), CANNOT_VERIFY.
- Drawings: the project adds Daikin fan coils to an existing Daikin BS-2 (M601). A Mitsubishi system does not fit the drawings at all.

## 7. Mapping to our schema
- F1 1.2.A -> **document-level flag** ("general catalog, not model-specific product data"). It does not map cleanly to a per-requirement verdict. At best it is a NOT_SURE on a "submittal type" pseudo-requirement.
- F2 1.3.A -> **MISSING**.
- F3 2.1.A.1 -> **NOT_SURE** for sound (the range spans pass and fail values, with no model chosen). Our engine should instead emit **DEVIATES** on 2.1.A.4 / H.4 / H.5, which GT does not credit.

## 8. Recommendation
**MAYBE.** The task shape (catalog vs spec) is useful as a hard negative, and F2 is solid. However, F1 is document-level and F3 is a bundled, partly wrong-status label (verifiable NOT_METs labelled CANNOT_VERIFY). GT also misses the decisive 50 Hz / 380-415 V deviation (2.1.G.1). For our own scoring:
- Re-label F3 into A.1 MISSING / NOT_SURE, A.4 DEVIATES, H.4 DEVIATES, and H.5 DEVIATES.
- Add G.1 DEVIATES and 1.1.A DEVIATES.
