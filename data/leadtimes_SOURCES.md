# Lead-time data: sources, rules, and the P10/P50/P90 spec

File: `data/leadtimes.csv` (**174 rows** since 2026-12-05: 119 train, 50 holdout, 5 excluded_stale; 31 source groups). Rows 1–70 were built 2026-12-04 by the lead-time & schedule data agent; rows 71–174 were added 2026-12-05 by the lead-time agent (section 7). Sections 1–6 describe the original 70 rows and the v1 method and are kept as written.
Every row carries the publisher, URL, date, the exact quote, and how the quote was checked (`quote_check`).
No row comes from model memory.

## 1. What is in the table

| split | rows | use |
|---|---|---|
| `train` | 59 | builds the P10/P50/P90 ranges |
| `holdout` | 6 | never used to build ranges; used to score P10–P90 coverage (section 5) |
| `excluded_stale` | 5 | Siemens 2022 letter, kept for history only |

Columns: `row_id, equipment_type, size_band, band_unit, band_min, band_max, weeks_low, weeks_high, bound (range|point|lower_bound|upper_bound), as_of, published, clock_start (ARO|after_approval|unstated), clock_start_raw, source_name, source_group, source_type, url, quote, split, notes, quote_check`.

`source_group` is the **publisher**. Use it to count independent sources. Six Schneider rows still count as one source.

### Publishers, ranked by trust

| group | what it is | as_of | clock | source_type | how I checked it |
|---|---|---|---|---|---|
| `schneider` | Schneider Electric **Lead Time Guide, November 2026 edition** ("Published 11/03/26"). OEM monthly PDF, a real schedule by product line | 2026-11-03 | "Lead times are based on release to manufacturing." → `after_approval` | oem_schedule | Downloaded the PDF from `download.schneider-electric.com/files?p_Doc_Ref=Monthly_Lead` (landing page: se.com/us/en/download/document/Monthly_Lead/) and ran `pdftotext -layout`. sha256 prefix `1d9ee05a1044a465`. Quotes are table cells written as `row \| value`. |
| `woodmac` | Wood Mackenzie Lead Time Benchmarking, Q2 2025 US averages, as printed in the "Making the connection" executive summary (Sep 2025, POWER Magazine PDF) | 2025-06-30 | chart axis "Weeks ARO" → `ARO` | industry_survey | PDF via pdftotext (sha `52d8dd6cce74f141`). Switchgear 44 and power transformers 128 also appear verbatim in WoodMac's own opinion page (2025-10-15). The **pad-mount 3-phase 46.4 wk value is read from chart labels**, so `quote_check=chart_read`. |
| `terrapin` | Terrapin Construction Group, a GC that **sells procurement services** ("Every range below comes from active 2026 manufacturer slot reservations and TCG project procurement data.") | "Updated November 2026" | "bars show the low to high range in weeks from order" → `ARO` | contractor_report | curl of the HTML; quotes are verbatim table rows. The page contradicts itself: its FAQ says 96–120 wk for "38 kV / 69 kV" but its table says 78–104 wk for 38 kV. |
| `dpr` | DPR Construction, **Q4 2026 Market Conditions Report** (posted 2026-11-03) | Oct 2026 (MV: July 2026 interviews) | not stated | contractor_report | Verbatim: "internal estimates of roughly 56 weeks for generators, 37 weeks for switchgear and switchboards, and 66 to 132 weeks for some medium-voltage equipment." DPR's own caveat: "Those numbers are project and supplier dependent, not universal industry benchmarks." |
| `skanska` | Skanska USA Building, **Fall 2026 Market Trends**, Supply Chain page (release dated 2026-11-19) | 2026-11-19 | not stated | contractor_report | curl of the HTML; verbatim sentences. |
| `origin` | Origin Partners, Equipment Lead Times Tracker Q2 2026 (2026-05-22). Consultant that **also sells refurbished and secondary equipment** | 2026-05-22 | not defined | consultant_tracker | The page is rendered by JavaScript, so curl gets an empty shell. Table cells come from the rendered page (`table_cells_rendered_js_page`). |
| `datacenteriq` | DatacenterIQ lead-time page. **Undated** ("Updated monthly"). Method: "Primary research data sourced from 6–8 equipment buyers and manufacturer reps per cycle." | none | not stated | aggregator | Verbatim HTML. It has no date, so it gets a low weight (section 3). |
| `siemens` (stale) | Siemens SI letter, April 25 2022 | 2022-04-25 | "after release not leadtime from order entry" | oem_letter | PDF verbatim. Excluded because it is 4.6 years old. |

### Sources I opened and **rejected** (not in the table)

- **Korthys** (generators 51, ATS 35, UPS 35, switchgear 43 wk): no date and no method. I can't say *when* these numbers were true.
- **VAWN "NEMA 30 wk"** and **Open-Factory CSV**: republished copies. I used them as an index and went back to the primary sources instead.
- **JLL regional bar-chart values** (for example "Americas switchgear ~43"): these were read off a JLL chart by NextMSC, a third party. JLL's own pages give only the global "33 weeks" figure.
- **Eaton "38 weeks custom switchgear"** (market newsletter): I couldn't trace it to anything Eaton published.
- **Linbeck Q1 2026 pulse**: GC primary source, but qualitative only ("Lead times for switchgear—especially 4,000-amp panels—have sharply increased"). It has no weeks.
- **CRB "ANSI switchgear 38 wk"**: appears only on a secondary blog. CRB's own publication wasn't found.
- **Cummins** "well into 2028": qualitative only.
- **Eaton, ABB, Siemens, Vertiv published lead-time schedules for 2026**: none found publicly. Siemens's current price and lead-time list sits behind a request form. **Distributors** (Graybar, CED, Border States): no public pages with week figures were found. **This is a real coverage gap.** Schneider is the only OEM with a public schedule.

### Disagreements I kept on purpose

- **Diesel gensets, about 3 MW:** DatacenterIQ 22 wk, Origin 26–40, DPR ~56, Terrapin 62–82, Skanska ">100" for large data-center units. The spread is about 5×. The P10–P90 band (~30–122 wk) reflects it honestly. Don't narrow it.
- **MV switchgear:** Schneider SureSeT 20–50, WoodMac 44 (2025), DatacenterIQ 52, Skanska ">52", Terrapin 60–80, DPR "some" 66–132, Origin 80–110. OEM-published figures run shorter than contractor and consultant figures. That pattern is plausible: OEM figures count from release to manufacturing, are averages, and exclude slot queueing, while contractors count from order.
- **LV switchgear:** DPR 37 vs Schneider LVDO 50 vs Skanska ">52".
- **Schneider edition drift:** the September 2026 edition (per the research index) gave SureSeT 18–30. The November 2026 edition gives 20–50. That is a 20-week move in two months for one product line.

### Coverage (publishers per type, train rows)

| type | publishers | status by rule |
|---|---|---|
| switchgear_mv | 7 | OK |
| generator_diesel | 5 | OK |
| switchgear_lv | 3 | OK |
| transformer_padmount | 3 | OK |
| switchboard_lv, ups, ats, transformer_drytype, generator_gas | 2 | OK (thin) |
| busway, panelboard, paralleling_gear, ups_rotary, transformer_substation, transformer_power | 1 | **NOT_SURE** |
| sts (static transfer switch), PDU, RPP, anything else | 0 | **NOT_SURE** |

Size-band traps:
- Schneider dry-type rows are **LV general-purpose units** (DOE2016 EX). Their band is open-ended above 300 kVA, so they also match a 2 MVA query, but a 2 MVA MV/LV unit-substation dry-type is a different product. If you need to be strict, query dry-type with `band_unit=kVA` and drop the SE dry rows when size > 1000 kVA.
- Schneider HVL/HVLCC rows are **load-interrupter** gear, which is lighter duty than data-center main breaker switchgear. The table has no subtype column. Add one only if the demo item needs it.

## 2. Clock start (when the lead-time clock starts)

| clock | meaning | anchor in the schedule |
|---|---|---|
| `after_approval` | counted from release to manufacturing, after the drawings are approved (Schneider, Siemens) | finish of the item's `*-SUB` activity (`release_day`) |
| `ARO` | counted from receipt of order (WoodMac, Terrapin) | start of `*-SUB` (`po_day`) |
| `unstated` | the source doesn't say | treat as `after_approval`. This anchor is later, so the forecast arrival is later (conservative). Flag it in `drivers`. |

When the sources behind one estimate use different clocks, return `clock_start: "unstated"` and add a driver such as "mixed clocks: Schneider = release, Terrapin = from order". **Never silently mix them.**

## 3. Spec: turning rows into P10/P50/P90 (for the Lead-time agent to implement in `core/leadtime.ts`)

A reference Python implementation of this spec exists, used only to check numbers. Its outputs are in section 4. Port the logic. Don't port the file.

**Input:** `equipment_type`, optional `size {value, unit}`, `query_date` (default today).

1. **Candidates.** Keep rows with `split == "train"` and a matching `equipment_type`.
2. **Size band.** If a size is given and the row has the same `band_unit` with a band_min or band_max, keep the row only if `band_min ≤ size ≤ band_max` (a blank bound is open). If a size is given but the row has no numeric band, keep it at **specificity weight 0.5**. If no size is given, keep everything at weight 1 and add the driver "size not given, range is wider".
3. **Recency.** `age_months = (query_date − as_of)/30.4375`. Drop the row if age > 24 months. Otherwise `w_recency = 0.5^(age/6)` (6-month half-life). If `as_of` is blank, `w_recency = 0.25` and add the driver "undated source".
4. **Source-type weight.** oem_schedule 1.0, oem_letter 1.0, industry_survey 0.9, contractor_report 0.8, consultant_tracker 0.6, aggregator 0.5, news 0.4.
5. **One vote per publisher.** Split a publisher's total weight equally across its surviving rows: `w_row = w_type × w_recency × w_spec / n_rows_of_that_group`.
6. **Turn each row into an interval in weeks.**
   - `range` → [low, high]
   - `point` p → [0.9p, 1.1p], because a published average hides spread
   - `lower_bound` X ("exceeds X") → [X, 1.3X], plus the driver "open-ended source"
   - `upper_bound` X ("up to X") → [0.5X, X]
7. **Mixture.** Treat each interval as a uniform distribution and form the weighted mixture CDF `F(x) = Σ w_i · clamp((x−a_i)/(b_i−a_i), 0, 1) / Σ w_i`. Then compute **P10 = floor(F⁻¹(0.10))**, **P50 = round(F⁻¹(0.50))**, **P90 = ceil(F⁻¹(0.90))**. Rounding P10 down and P90 up widens the band and never narrows it. When sources disagree, their intervals sit apart, so the mixture widens automatically. **Don't average the sources into one number.**
8. **Status.**
   - 0 publishers → `NOT_SURE`, no numbers, reason "no public source for <type>".
   - 1 publisher → `NOT_SURE`. Numbers may be shown as "single-source, indicative" with that source.
   - 2 or more → `OK`.
9. **Disagreement driver.** For any two publishers whose overall [min, max] intervals don't overlap, add the driver "sources disagree: A says a–b wk, B says c–d wk". Keep both in `sources[]`.
10. **Output.** `LeadTime {weeks:{p10,p50,p90}, clock_start, drivers[], sources[] (one Source per row used: url, quote, verified:true), status}`. Write explanations from these numbers only.

**Honesty notes for the README.** These are judgment weights, not fitted parameters. With 9 publishers there is nothing to fit them to. Their job is to be explicit and the same for every item. The 0.9/1.1 and 1.3× widening factors are assumptions too. Say so.

## 4. Reference outputs (golden values for a test, query_date 2026-12-04)

**v1 snapshot.** These values are for the first 70 rows with the original method (`method: "v1"`). The test pins exactly that (`loadRows().slice(0, 70)`), so it checks the method, not the growing data. The shipped v3 numbers are in section 7.

| item (type, size) | P10 | P50 | P90 | publishers | status |
|---|---|---|---|---|---|
| switchgear_mv, 15 kV | 27 | 56 | 98 | 7 | OK |
| transformer_padmount, 3000 kVA | 43 | 58 | 78 | 3 | OK |
| switchboard_lv (no size) | 20 | 32 | 39 | 2 | OK |
| switchgear_lv (no size) | 35 | 48 | 63 | 3 | OK |
| generator_diesel, 3000 kW | 30 | 72 | 122 | 5 | OK |
| ups, 1250 kVA | 18 | 37 | 46 | 2 | OK |
| ats, 4000 A | 13 | 25 | 35 | 2 | OK |
| busway | 22 | 26 | 43 | 1 | NOT_SURE |
| panelboard | 7 | 15 | 17 | 1 | NOT_SURE |
| sts | none | none | none | 0 | NOT_SURE |

If the TS port differs by more than ±1 week, one of the two implementations has a bug. Find it. Don't adjust the numbers to match.

## 5. Held-out check (P10–P90 coverage)

Six sourced points, `split=holdout`, are **never** used to build ranges. Each one is scored against the table's range for its type with no size given, because the hold-out points don't state a size:

| id | what | value | table P10–P90 | result |
|---|---|---|---|---|
| HO-01 | Telehouse via Capacity Media (2026-10-15): generators "can take two years" | 104 wk | 26–111 | HIT |
| HO-02 | Bisnow panel (2026-10-25): backup generators "more than a year" | >52 | 26–111 | HIT (P90 ≥ 52) |
| HO-03 | Bisnow panel: UPS "12 to 18 months" | 52–78 (mid 65) | 18–53 | **MISS** |
| HO-04 | Bisnow panel: switchgear "12 to 18 months" | 52–78 (mid 65) | 30–101 | HIT |
| HO-05 | DPR (Jul 2026 interviews): ATS "Up to 18 months" | ≤78 | 9–37 | HIT (P10 ≤ 78) |
| HO-06 | APPA via Utility Dive (2025-05-29): distribution transformers "one year" | 52 wk | 44–80 | HIT |

**Coverage 5/6 (83%) against a nominal 80%.** Scoring rules:
- point: P10 ≤ v ≤ P90
- range: its midpoint falls inside P10–P90
- lower bound X: P90 ≥ X
- upper bound X: P10 ≤ X

**Read it honestly.** n = 6 is far too small to claim calibration. A 95% interval for the true coverage is wide, roughly 36–100%. Two hits (HO-02, HO-05) are one-sided bounds and easy to pass. The UPS miss is informative: the only UPS sources are Terrapin and an undated aggregator (18 wk), and a recent panel says 52–78. **UPS is likely under-estimated.** Say so in the demo and don't hide it.

How to extend: whenever Amber gets a real vendor quote, store it as a `holdout` row first, score it, and only then promote it to `train`.

## 6. Re-running the check

The quotes were checked by downloading each page (curl) or PDF (pdftotext) and matching the sentence. If a page changes, re-fetch it and compare. Schneider publishes a new guide every month. Refresh SE-* rows by downloading the new PDF and updating `as_of`.


## 7. Update 2026-12-05 (lead-time agent): more evidence, a real holdout, calibration

### 7.1 New rows (104), all quote-checked

Each new document got a number D1, D2, … in the order its quote was verified. Every row has the exact quote, URL, `as_of`, `clock_start`, `source_type` and `quote_check` (`exact`, `exact_html`, `chart_json` for an infogram chart's embedded JSON, `derived` when a date was turned into weeks; the note says how). Raw downloads were kept outside the repo; nothing came from memory.

| D | source (group) | type | split | what it adds |
|---|---|---|---|---|
| D1 | ABB GPG Delivery Newsletter, Mar 2026, Richmond US factory, EXW weeks ARO (`abb`) | oem_schedule | train | STS by amp band, MegaFlex UPS, DPA UPS, TLE UPS |
| D2 | Cummins Q2 2026 earnings call (`cummins`) | oem_statement | holdout | "if you want a new one, it's going to be the second half of 2028" → lower bound 99 wk (derived) |
| D3 | Linesight, Apr 2026 (`linesight`) | consultant_tracker | train | generators >130 wk |
| D4 | Linesight LinkedIn, Aug 2026 (`linesight`) | consultant_tracker | holdout | generators 100–105 wk |
| D5 | CPM Pros, Q1–Q2 2026 (`cpmpros`) | consultant_tracker | train | LPT, MV gear, gensets 2 MW+, UPS, busway, dry-type, ATS |
| D6 | padmountsupply (own quotes) | distributor | holdout | pad-mount 21–30 wk |
| D7 | T&D Products lead-time sheet, 2025-12-11 (`tdproducts`) | manufacturer_rep | train | 17 rows: ATS, LV/MV/paralleling gear, UPS, pad-mounts, Hitachi substation/power transformers by MVA, cast-coil dry-type |
| D8 | DPR, Q3 2026 | contractor_report | holdout | generators 40 wk |
| D9 | Generac Q3 2026 call | oem_statement | train | 45–50 wk |
| D10 | Generac Q2 2026 call | oem_statement | holdout | 40–45 wk; competitors 70–80 |
| D11 | Subian (manufacturer) | oem_statement | train | transformers |
| D12 | MegaGrid | distributor | holdout | 76; >80 wk |
| D13 | Linesight June 2026 equipment chart, Q1 2026 (e) column | consultant_tracker | train | size-banded rows (LVS 3,200–4,000 A, STS >1,800 A, …) |
| D14 | Elmhurst / NRECA (`elmhurst_nreca`) | news | holdout | distribution transformers |
| D15 | Miami Transformers | distributor | train | pad-mounts |
| D16 | Manwell | distributor | holdout | 3-phase pad-mount 60–120 wk |
| D17 | Caterpillar Q3 2026 call | oem_statement | train | derived floors: 113 wk gas, 61 wk diesel |
| D18 | NGI / Evercore | news | holdout | gas gensets ≥70 wk |
| D19 | Data Power Supply | oem_statement | train | gas gensets |
| D20 | Fayetteville PWC bid PWC2526016, 16 vendor quotes (`faypwc_2526016`) | bid_tab | holdout | pad-mount quotes, 10–24 wk |
| D21 | Fayetteville PWC bid PWC2425077, 8 quotes, 24–44.8 MVA (`faypwc_2425077`) | bid_tab | train | substation transformers |
| D22 | ControlCom Engineering, 2026-05-20 | distributor | holdout | LV gear 52–78 ARO; paralleling gear 96 |
| D23 | Advance Switchboard (manufacturer) | oem_statement | train | switchboards 20–40 wk |
| D24 | Global Power Supply (gensets and ATS by size) | distributor | holdout | 11 size-banded rows |
| — | Terrapin (existing document) | contractor_report | train | TE-18 substation 25–50 MVA 85–110; TE-19 GSU 50–150 MVA 100–150 |

New source-type weights (judgment, same for every item): `manufacturer_rep 0.9, bid_tab 0.9, oem_statement 0.7, distributor 0.5` (existing ones unchanged). Distributors and resellers may inflate lead times to sell stock; that is why they sit at 0.5.

**Rejected (opened, not used):** republishers (eindustrify, datacenterindex, atek: copies of Global Power Supply / Terrapin; industrialsage; sourcebyspec, which reads as AI-written; VAWN; CRS/NLR republishing Wood Mackenzie); UK/EU/APAC-only reports (Find Critical Supply, Linesight APAC); electronate (UK/AU, unsourced); Bay City bid tabs (original behind Cloudflare, so the quote could not be checked); Ocala bid ("gear" product ambiguous); undated dealer pages; a JLL chart with no numbers.

Train publishers per type now: switchgear_mv 10, generator_diesel 9, transformer_padmount 7, ups 6, switchgear_lv 5, transformer_drytype 5, transformer_power 5, ats 4, generator_gas 4, switchboard_lv 3, transformer_substation 3, busway 2, paralleling_gear 2, sts 2 (but different amp bands), panelboard 1, ups_rotary 1.

### 7.2 Holdout rule (logged in docs/AGENT_LOG.md before any fetch)

- New documents are numbered D1, D2, … in the order their quote was verified. **Even D-number → all its rows are `holdout`; odd → `train`.** New rows from a document already in the table (Terrapin) → train. The six original HO-* rows stay holdout.
- Scoring: query = the row's type + its size band (midpoint, or the one stated bound); query_date = the row's `as_of`. point → P10 ≤ v ≤ P90; range → midpoint inside; "more than X" → P90 ≥ X; "up to X" → P10 ≤ X. MAE on point/range rows only. Wilson 95% interval.
- Run: `npx tsx eval/leadtime.ts` → `eval/results/leadtime/{summary.json,REPORT.md}`.

### 7.3 Method changes (v2, v3) — fitted on train only

- **v2 (size bands matter):** if the size falls inside at least one published band, unbanded rows count 0.25 (was 0.5). A size **below** every published band of its type → NOT_SURE ("the smallest published size band starts at …"): a 200 kW genset is a different product line from the 2 MW+ units the bands describe. A size **above** every band falls back to the unsized rows with a driver saying so. Negative ages (a row dated after the query) are clamped to 0.
- **v3 (calibration):** every interval is widened in log space, [a, b] → [a / k_low, b · k_high], with **k_low = 2, k_high = 1.4**. Fitted by leave-one-publisher-out on the 119 train rows (each row predicted from other publishers only): among the grid pairs where **both** tails miss at most 10% of rows (the P10/P90 promise), take the narrowest. A first attempt with one symmetric k (k = 1.8, smallest with LOPO coverage ≥ 80%) is reported too: it fixed the top tail but over-widened it while still missing low.
- New drivers: "size N unit: k row(s) published for this size band, m unsized row(s) at reduced weight"; "includes N real vendor quote(s) from public bid tabulations".

### 7.4 Results on the 50 holdout rows (before → after, labelled)

| config | answered | coverage | Wilson 95% | below P10 / above P90 | MAE wk | mean P90−P10 wk |
|---|---|---|---|---|---|---|
| v1 data + v1 method (2026-12-04 table) | 45 | 23/45 = 51% | 37–65% | 18 / 4 | 23.0 | 45.4 |
| v2 data + v1 method | 50 | 27/50 = 54% | 40–67% | 17 / 6 | 23.6 | 51.6 |
| v2 data + v2 method (size rules) | 47 | 28/47 = 60% | 45–72% | 13 / 6 | 21.0 | 48.9 |
| v2 data + v3 symmetric k = 1.8 (first attempt) | 47 | 34/47 = 72% | 58–83% | 12 / 1 | 19.8 | 84.9 |
| **v2 data + v3 per-tail (shipped)** | 47 | **38/47 = 81%** | **68–90%** | 7 / 2 | 18.6 | 65.6 |

The old method was badly over-confident (51% inside a band that promised 80%). By type (shipped): ATS 6/6, diesel gensets 10/10, MV switchgear 5/5, pad-mount 12/20, paralleling gear 0/1; UPS, LV switchboard, LV switchgear, substation transformer and gas genset have one or two rows each and all hit. Excluding the 16 correlated Fayetteville bid quotes: 29/31 = 94%. Three holdout rows get NOT_SURE (212.5 kW genset, 285 kW gas genset, 325 A ATS: all below every published band).

### 7.5 Vendor-stated lead time (from the submittal)

`findStatedLeadTime` scans each page of the submittal with a regex for "N weeks / N–M weeks / N days / N months" near a lead-time word (lead time, ship, deliver, ARO, after receipt, after approval, availability, production, manufactur) and not near an exclusion word (warranty, guarantee, runtime, battery life, storage, payment, valid, expire, …). It keeps the sentence as the quote, so the quote is on the cited page by construction. `compareStated` adds `lead_time.vendor_stated`: "vendor states X; market P50 Y", flagged `BELOW_MARKET_P10` (optimistic: get the production slot in writing), `WITHIN_MARKET`, `ABOVE_MARKET_P90`, `NO_MARKET`, or `CONFLICT` when the submittal states two different values. No LLM is used.

### 7.6 What is still weak

- **Pad-mounts are two markets.** Utility-standard units (the Fayetteville bid quotes: 10–24 wk) and data-center/custom units (40–120 wk) share one type. 7 of the 9 misses are utility bid quotes below P10. The fix is a `segment` column, not more widening.
- **Holdout rows are correlated.** 16 rows are one bid event; 11 are one dealer page. The Wilson interval assumes independence and is too narrow.
- **Thin types.** UPS has one holdout row; paralleling gear one (a miss).
- **Widening costs sharpness.** Mean P10–P90 width went from 49 to 66 weeks. Honest, but wide.
- **Derived rows.** "Second half of 2028" → weeks is our conversion, flagged `derived`.
- **Forking paths.** The per-tail rule was adopted after the symmetric fit had been scored on the holdout, and while exploring the grid the holdout result of each pair was visible. The fits use train only, but treat 81% as somewhat optimistic; 72% is the number from before that look.
- **Future leakage.** query_date = the row's own date, but later-dated train rows are still used (aged 0).
- UPS bands are in kW in some sources and kVA in queries; those rows fall back to unsized weight.
