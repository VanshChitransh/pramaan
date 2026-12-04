# hard-rejected-vrf

## 1. Header
- Instance: hard-rejected-vrf
- Project: WPL
- Spec: 23 81 29 Variable Refrigerant Flow System, manual pp 525-535
- Product: Carrier 38VMA VRF Heat Pump Outdoor Unit (38VMA120HDS6-1)
- expected_determination: rejected
- Difficulty: hard
- Verifier: 1 finding, per-finding scoring

## 2. Submittal
- Carrier "Submittal Data" sheet, Form 38VMH1206-C-2SD, 2 pages (the text file has 3 \f chunks; the last is empty). The job-data fields are blank. Text is clean but in two interleaved columns: a feature-bullet column next to a spec table. All values are readable as text. p2 is the dimensional drawing.

## 3. Spec requirements relevant to this product
Same rows as hard-approved-vrf. The key ones here:
- 1.1.A: three-pipe heat recovery
- 1.1.B: simultaneous heating and cooling
- 1.1.D: connected capacity 80-125%
- 2.1.A.1: sound <= 63.5 dBA
- 2.1.A.4: cooling to 14 F DB; heating to -4 F WB
- 2.1.C.1: fan with 64 steps
- 2.1.D.1: 2-3 twin-rotary compressors
- 2.1.G.1: power
- 2.1.H.2: 985 ft connected length
- 2.1.H.4: <= 591 ft to furthest fan coil
- 1.5.A: warranty

## 4. Per GT finding

### F1. 1.1.A system type, NOT_MET
- Spec (p525): "The heat recovery variable refrigerant flow system is a three-pipe system consisting of a single or multiple outdoor units, multiple indoor units of various types and capacities, and multiple flow selector boxes..."
- Spec 1.1.B (p525): "The system shall be fully capable of simultaneous heating and cooling operation..."
- Submittal (p1): "VRF Outdoor Unit 38VMA120HDS6-1 - Heat Pump"; "Heat Pump Features"; pipe connections are only "Liquid ... 1/2" and "Gas (Low Pressure) ... 1-1/8" plus a "Balance 1/4". That is 2-pipe, with no high-pressure gas line.
- Verdict: **AGREE.** The clause is correct (the three-pipe language is in 1.1.A). A heat pump cannot do simultaneous heating and cooling, so 1.1.B is also NOT_MET; GT folds that into 1.1.A via its keywords.

## 5. Approved check
Not applicable.

## 6. Missed issues (not in GT)
- **2.1.D.1 NOT_MET.** Spec: "two or three inverter-driven twin rotary compressors". Submittal: "Type (Number) Inverter Hermetic Scroll (1)". That is a scroll compressor, and only one.
- **2.1.C.1 NOT_MET.** Spec: "DC-inverter variable-speed motor with 64 steps". Submittal: "Motor Type (Steps) Inverter Direct Driven (13)".
- **1.3.A ETL**: not stated, so CANNOT_VERIFY. 1.3.C is MET ("Rated per AHRI ... 1230").
- **Drawings**: the building is 208Y/120V; the unit is "460/3/60". Same coordination concern as hard-approved-vrf. The drawings schedule only Daikin fan coils on an existing Daikin BS-2.
- Met for reference:
  - 2.1.A.1: "Sound Pressure dBA 63" is under 63.5.
  - 2.1.A.4: "Cooling (db): 5 to 125F" and "Heating (wb): -13 to 64F".
  - 2.1.H.2: "3280 ft (1000 m) actual total system piping".
  - 2.1.H.4: "656 ft (200 m) actual piping length ... furthest fan coil" is at least 591.
  - 1.5.A: 7-yr compressor and 5-yr parts.
  - 2.1.B.5: "500-hour salt spray".

## 7. Mapping to our schema
- F1 1.1.A -> **DEVIATES** (heat pump vs 3-pipe heat recovery). Requirement-level, with a clear quote on both sides.

## 8. Recommendation
**USE.** The label is unambiguous and the submittal is a clean short data sheet. GT recall is incomplete (it misses the scroll compressor, 13-step fan, and ETL items), but that is not penalised and is easy to add for our own scoring.
