# hard-approved-vrf

## 1. Header
- Instance: hard-approved-vrf. The name says "approved", but **gt.json has expected_determination = "approved_as_noted"** with 4 findings. tests/test.sh header: "Verifier — expected_determination: approved_as_noted ... Overall reward = findings_found / 4". So it uses the per-finding (non-approved) verifier. The "approved" in the name is misleading.
- Project: WPL (Wenatchee Public Library Phase II Modernization)
- Spec: 23 81 29 Variable Refrigerant Flow System, manual pp 525-535
- Product: Daikin VRV IV Heat Recovery Outdoor Unit REYQ360TYDN (30 ton, 460 V, made of 3 x REYQ120TYDN modules)
- Difficulty: hard

## 2. Submittal
- Daikin "City Generated Submittal Data Sheet", 3 pages (the text file has 4 \f chunks; the last one is empty). Clean text layer in two-column key/value tables. I rendered p2 to PNG and confirmed the "Sound Pressure () (dBA):" and "Sound Power Level (dBA):" cells really are blank. Several other cells are also blank: rated piping length, rated height difference, MSC, additional charge, max height separation indoor-to-indoor. p3 has a "DIMENSIONAL DRAWING" heading but no drawing content.

## 3. Spec requirements relevant to this product (rows our engine should extract)
| Clause | Requirement | Value |
|---|---|---|
| 1.1.A | Heat recovery, three-pipe | 3-pipe HR |
| 1.1.B | Simultaneous heating and cooling | yes |
| 1.1.C | Max connected indoor units | <= 48 |
| 1.1.D | Connected IU capacity | 80-125% of OU |
| 1.3.A | ETL listed, UL 1995 4th ed. | listing |
| 1.3.B / 1.3.C | AHRI directory, AHRI 1230 tested | listing |
| 1.5.A | Warranty | 1 yr parts, 1 yr labor, 6 yr compressor |
| 2.1.A.1 | Sound pressure | 63.5/65.5 dBA single; 66.5/68.5 twin; 68.0/70.0 3-module, at 3 ft out / 4.5 ft up |
| 2.1.A.4 | Operating range | cooling to 14 F DB; heating to -4 F WB; simultaneous 14-60 F |
| 2.1.B.5 | Salt spray | 500 h |
| 2.1.C.1 | Fan | DC inverter, 64 steps, down to 60 rpm |
| 2.1.D.1 | Compressors | 2-3 inverter twin-rotary per module, +/-0.1 Hz |
| 2.1.E.2 / E.3 | Coil | 4-sided; "blue-fin" finish |
| 2.1.G.1 / G.2 | Power | 208/230-3-60 or 460-3-60; separate supply per module |
| 2.1.H.2 | Max connected line length | 985 ft actual |
| 2.1.H.3 | OU to lowest IU height | 165 ft |
| 2.1.H.4 | OU to furthest fan coil | <= 591 ft actual / 656 ft equivalent |
| 2.1.H.5 | IU to IU height | 130 ft |

Note: the spec is a Carrier/Toshiba-style VRF spec (PMV, "flow selector box", twin-rotary compressors, "blue-fin") with Mitsubishi controls text (2.3, BC controller, AE-200). Section 2.4 lists Daikin as an approved manufacturer.

## 4. Per GT finding

### F1. 2.1.A.1 sound pressure, CANNOT_VERIFY
- Spec (p526): "The maximum sound pressure rating for a single module shall not exceed 63.5 dBA sound pressure in cooling and 65.5 dBA in heating. ... For 3-module systems the sound pressure level shall not exceed 68.0 dBA and 70.0 dBA."
- Submittal (p2): "Sound Pressure () (dBA):" [blank] / "Sound Power Level (dBA):" [blank]. Confirmed blank in the PDF image.
- Verdict: **AGREE.** The clause number is correct. The data is absent, so CANNOT_VERIFY is the right status.

### F2. 2.1.A.4 cooling operation range, NOT_MET
- Spec (p526): "The outdoor unit shall be capable of operating in cooling mode down to 14 F dry bulb ambient air temperature and down to -4 F wet bulb ambient air temperature in heating."
- Submittal (p3): "Cooling Operation Range (°F DB): 23 - 122"; "Heating Operation Range (°F WB): -13 - 60"; "Cooling Range w/Baffle (°F DB): -".
- Verdict: **AGREE.** 23 F is above 14 F, so the requirement is not met. The clause number is correct. Heating (-13 F WB) meets the -4 F WB requirement.

### F3. 1.3.A ETL listing, CANNOT_VERIFY
- Spec (p525): "Units shall be listed by ETL (Engineering Testing Laboratory) and be evaluated in accordance with UL standard 1995, 4th. edition."
- Submittal: absent. I searched for ETL, UL, 1995, listed, certif, and AHRI, and none appear in the 3 pages.
- Verdict: **AGREE.** The clause number is correct. Data sheets often omit the listing mark, so CANNOT_VERIFY is fair.

### F4. 2.1.H.2 max piping length, CANNOT_VERIFY
- Spec (p528): "The unit shall be capable of operating with maximum connected refrigerant line lengths of 985 ft (actual)."
- Submittal: p3 "Max. Pipe Length (Total) (ft): 540" and p1 "Design flexibility with long piping lengths up to 3,280 ft. total and 100 ft. vertical separation between indoor units".
- Verdict: **AGREE, but the reasoning is debatable.** The document contradicts itself, so CANNOT_VERIFY is defensible. In real Daikin VRV IV literature, 540 ft is the longest actual run to the furthest indoor unit and 3,280 ft is the total, so the "(Total)" label on the 540 row is a Daikin template mislabel. On that reading:
  - H.2 (985 ft connected length) is MET (3,280 ft).
  - The real gap is **2.1.H.4**: furthest fan coil must allow 591 ft actual, and the unit allows only 540 ft, so H.4 is NOT_MET.
  - A literal reader who takes "Total = 540" at face value would mark H.2 NOT_MET instead.
  The clause number 2.1.H.2 is correct for the "985 ft" text.

## 5. Approved-instance check
Not applicable. This instance is scored as approved_as_noted with 4 findings. "Zero findings" would not be defensible for this submittal in any case.

## 6. Missed issues (not in GT)
- **2.1.H.5 NOT_MET.** Spec: "capable of operating when the height difference between the upper and the lower fan coil is 130 ft." Submittal p1: "100 ft. vertical separation between indoor units". 100 is less than 130.
- **2.1.H.4 NOT_MET** (if 540 ft is the furthest-run limit, see F4). Spec: "shall not exceed 591 ft actual or 656 ft equivalent".
- **Drawings coordination.** The drawings (M601 Fan Coil Unit Schedule) show only three new Daikin fan coils: "DAIKIN FXMQ36PBVJU 3.0 ...", "FXMQ24PBVJU 2.0", and "FXSQ05TAVJU 0.5", each marked "CONNECT TO EXISTING BS-2". No new outdoor unit is scheduled. The panel schedules show existing "HP-1A 70/3" on 208Y/120V panels, and the building service is 208Y/120V / 240/120V; I found no 480 V panel. A 30-ton, **460 V** REYQ360TYDN does not match the drawings. Spec 2.1.G.1 permits 460-3-60 only in the abstract. A careful reviewer would ask for this to be clarified (CANNOT_VERIFY or NOT_MET against the drawings).
- **2.1.A.4 simultaneous range** (14-60 F): not shown. CANNOT_VERIFY.
- **1.3.B / 1.3.C** (AHRI directory, AHRI 1230): not mentioned. CANNOT_VERIFY. GT only flagged ETL.
- **2.1.D.1** (2-3 twin-rotary compressors per module): the sheet says only "Compressor Type: Inverter". CANNOT_VERIFY. Daikin actually uses scroll compressors, so this would be NOT_MET in reality.
- **2.1.E.3** "blue-fin" vs p1 "Ultra gold fin coating". A different but equivalent coating, so MET_WITH_NOTE.
- **1.1.D** 80-125% connected capacity, and 2.1.C fan details (64 steps, 60 rpm): not shown. CANNOT_VERIFY.
- Met for reference:
  - 1.5.A: "10-year warranty on compressor and all parts" exceeds the required 6 yr / 1 yr.
  - 2.1.B.5: "salt spray test rating of 1000 hours" exceeds 500 h.
  - 2.1.E.2: "Heat exchanger coil wraps around on all 4 sides".
  - 2.1.G.2: separate supply per module ("MCA 21.1+21.1+21.1").
  - 2.1.H.3: "Max. Pipe Length (Vertical) (ft): 295" exceeds 165 ft.
  - 1.1.A: 3-pipe, shown by the H/L pressure connection.

## 7. Mapping to our schema
- F1 2.1.A.1 -> **MISSING** (field present but blank).
- F2 2.1.A.4 -> **DEVIATES** (23 F vs 14 F).
- F3 1.3.A -> **MISSING** (no listing info anywhere).
- F4 2.1.H.2 -> **NOT_SURE** (contradictory values 540 vs 3,280). Our engine may legitimately say COMPLIES (3,280 >= 985) and put the DEVIATES on H.4 instead. A scorer should accept either.
- All four findings are requirement-level; none are document-level.

## 8. Recommendation
**USE.** This is a clean 3-page data sheet against explicit numeric spec rows, which is exactly our task shape. F1-F3 are solid. F4 is defensible but sensitive to interpretation: score it as NOT_SURE-or-DEVIATES on H.2/H.4. Ignore the misleading "approved" in the instance name; it is approved_as_noted. For our own recall scoring, add the missed H.5 NOT_MET (100 vs 130 ft).
