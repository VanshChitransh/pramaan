# Lead time + Risk: how Pramaan says "this item will cost you $X"

Files: `core/cpm.ts`, `core/leadtime.ts`, `core/risk.ts`, `scripts/risk.ts`. Tests: `core/__tests__/{cpm,leadtime,risk}.test.ts`.
Run it: `npx tsx scripts/risk.ts` (add `--deviates=MVS` to simulate a failed submittal, `--json` for raw output).

## The one vision (root of the tree)

```
When will it ARRIVE?            When is it NEEDED?            What BREAKS if late?          What does it COST?
leadtime.ts                     cpm.ts                         risk.ts                       risk.ts
P10/P50/P90 weeks from     →    ROS = planned start of the →   re-run CPM with the real  →   milestone slip days
cited sources (no source →      install activity; breaking     arrival; float absorbs it      × $/MW/day × MW
NOT_SURE)                       point = its late start         or the milestone moves         (sourced figure)
```

"Late" is never a vibe. It is always **a date compared with a date**, and "does it matter" is always **a CPM re-run**.

---

## Branch 1: CPM (Critical Path Method) in simple words

**Intuition.** A project is a set of jobs with "this must finish before that starts" arrows. The longest chain of arrows decides when the project ends. That chain is the **critical path**. Every job not on it has some slack: it can start a bit late without moving the end. That slack is called **float**.

**The two passes.**
- **Forward pass** (earliest dates): walk the jobs in arrow order. A job's Early Start `ES` is the latest of its predecessors' Early Finishes. `EF = ES + duration`.
- **Backward pass** (latest dates): walk backwards from the project end. A job's Late Finish `LF` is the earliest of its successors' Late Starts. `LS = LF − duration`.
- **Total float** `TF = LS − ES`: how late this job can start before **the project end** moves.
- **Free float** `FF`: how late it can start before **the next job** moves. FF ≤ TF, always.

**Tiny worked example** (this is a unit test):
```
X (10 days) ──► Z (5) ──► W (1)        Y (4) also feeds W, and can start 3 days after X starts (SS+3)
Forward : X 0–10 · Y 3–7 · Z 7–12 (must finish ≥ 2 days after X: FF+2) · W 12–13   → project = 13 days
Backward: W LS 12 · Z LS 7 · Y LS 8 · X LS 0
Float   : X 0, Z 0, W 0 (critical: X→Z→W) · Y has 5 days of float (LS 8 − ES 3)
```
The big textbook check is **Hillier & Lieberman, *Introduction to Operations Research*, "Reliable Construction Co."** (14 activities, 44 weeks, critical path A-B-C-E-F-J-L-N). Our code reproduces every ES, LS, total float and free float. Triora is an operations-research team, so they probably know this example by heart.

**Engineer's details (why each choice was made).**
- **Calendar days** everywhere. Day N = start date + N. An activity with ES=s and duration d occupies days s … s+d−1, and an FS successor can start on day s+d. This is the same convention `data/schedule.json` states. A working-day calendar (stated weekend + holidays) is supported since 2026-12-05: see Branch 5.
- **Relations:** FS, SS, FF and SF, each with a lag (a negative lag is a lead). SF was added 2026-12-05 because published examples and MS Project files use it.
- **Cycle detection:** Kahn's topological sort. If any job is left over, there is a loop, and we throw an error naming the jobs. An unknown predecessor or a fractional duration also throws. Bad input never gets silently "fixed".
- **"Start no earlier than"** (`earliest_start`) is how a material delivery gates a job when the schedule has no explicit fabrication activity.

## Branch 2: Lead time as a range (`leadtime.ts`)

**Why a range, not a number.** Published sources disagree by up to 5× (3 MW gensets: 22 wk at DatacenterIQ, more than 100 wk at Skanska). A single number would hide that. P10/P50/P90 means: in roughly 1 case in 10 it arrives faster than P10, half the time it beats P50, and 1 in 10 it is slower than P90.

**How the range is built** (the spec is `data/leadtimes_SOURCES.md` §3; it was ported, not copied):
1. Take the table rows for this equipment type that fit the item's size band (for example 3,000 kW inside 2,500–3,500 kW).
2. Weight each row: source type (OEM 1.0 … news 0.4) × recency (half-life 6 months; older than 24 months is dropped) × specificity (0.5 if the row has no size band).
3. **One vote per publisher.** Six Schneider rows together count as one source.
4. Each row becomes an interval. A range is used as-is. A point becomes ±10%. "Exceeds X" becomes X to 1.3X.
5. Mix the intervals. P10 is rounded **down** and P90 is rounded **up**, so rounding can only widen the band.
6. **Fewer than 2 publishers → NOT_SURE.** No numbers are given, except "indicative" numbers in the reason text.

The output also tells you **which sources disagree** ("terrapin says 62–82 wk, skanska says 100–130 wk") and whether the sources' **clocks** differ. Schneider counts from release to manufacturing; Terrapin counts from order. When clocks are mixed we say so and use the later anchor. All 10 golden values in SOURCES.md §4 match exactly. They come from an independent Python implementation. (That is the **v1** method on the original 70 rows; the test pins exactly that.)

### Branch 2b (2026-12-05): is the range honest? We tested it.

```
Is a "P10–P90" range honest?
├── Test: hide 50 published figures and real vendor quotes (holdout), predict each from the rest
│   └── rule fixed before looking: every 2nd new document goes to the holdout
├── Result of the old method: only 51% landed inside a range that promises 80%  → over-confident
├── Fix 1 (size bands matter): a 200 kW genset is not a 3 MW genset
│   ├── unsized rows count less when sized rows exist
│   └── smaller than every published band → NOT_SURE (don't guess)
├── Fix 2 (calibration): stretch every source's interval, fitted on TRAIN rows only
│   └── each tail separately: low side ÷2, high side ×1.4  → 81% inside (95% CI 68–90%)
└── What still misses: utility pad-mount bid quotes (10–24 wk) vs data-center pad-mounts (40–120 wk)
```

- **Why stretch at all?** Each source reports its own number with false precision ("44 weeks"). Real lead times scatter more than any one source admits. Stretching is how much more, measured.
- **How "fitted on train" works (leave-one-publisher-out):** hide one publisher, predict its rows from all the others, count how often it lands below P10 or above P90. Choose the smallest stretch where each side misses at most 10%. The holdout is never used for this.
- **Before → after, same 50 holdout rows:** 51% → 60% (size rules) → 72% (one symmetric stretch, first try) → **81%** (per-tail stretch, shipped). Mean range width grew from 49 to 66 weeks. That is the price of honesty.
- **Honest caveat:** we chose "fit each tail separately" after seeing the first try's holdout score, so 81% is somewhat optimistic. 72% is the number from before that look. Rows are also correlated (16 are one utility's bid), so the CI is too narrow.

### Branch 2c: what the vendor's own submittal says

A submittal often says "ships 16–18 weeks ARO". We read that with a plain regex (no LLM): a number + weeks/days/months, near a lead-time word (ship, deliver, ARO, lead time), not near warranty/runtime/validity words. Then we compare it with the market:

`vendor states 16–18 wk (ARO); market P10/P50/P90 21/49/97` → **BELOW_MARKET_P10**: the vendor is promising faster than 90% of the market. Not wrong, but get the production slot confirmed in writing. Two different numbers in one submittal → **CONFLICT**, no number picked. The quote is the sentence itself, from the page it was found on.

## Branch 3: Risk (`risk.ts`): need date, arrival, breaking point

```
          planned need (ROS)          breaking point (latest safe arrival)
 ─────────────┼──────────────────────────────────┼──────────────────►  time
   ON_TIME    │        LATE_BUT_SAFE              │   SLIPS_MILESTONE
              └──── this gap is the float ────────┘
```
- **ROS (required on site)** = the date the plan needs it: the early start of the install activity, minus any install buffer.
- **Breaking point** = the last arrival date that does **not** move the milestone. FOREMAN's idea. We find it by **binary search over real CPM re-runs**: try a lead time, re-run CPM, and check whether the milestone moved. For the project finish it equals the install activity's late start, and a test checks that.
- **Arrival.** The schedule has a `*-FAB` (manufacture & ship) activity for each item. We set its duration to the lead time in days (weeks × 7, rounded **up**) and re-run CPM. The arrival is FAB's finish, and the install activity waits for it (FS). This is the fix for Triora's gap: their material delay never touched the schedule.
- **Milestone slip** = new milestone date − baseline milestone date, from the re-run. It is **not** hand math like "slip − float", which breaks when two paths merge. We also re-run with *all* items at once: the combined slip is not the sum.

**P(miss): how likely is it to break the milestone?** We only know three points of the lead-time distribution (P10, P50, P90). So we draw the simplest curve through them:
- a straight-line CDF through (P10, 10%), (P50, 50%), (P90, 90%);
- the tails continue the neighbouring slope until they reach 0% and 100%. They are short: the bottom tail is (P50−P10)/4 wide and the top tail is (P90−P50)/4 wide.

`P(miss)` = the chance the lead time is longer than the breaking point allows = 1 − F(safe weeks).
`E[slip]` = the average milestone slip under that same curve. Past the breaking point the milestone moves day for day, and a test checks this against full CPM re-runs.
Honest limit: straight-line tails are thin. A real distribution probably has a fatter right tail, so P(miss) near 0% (LVS, ATS) means "beyond everything our sources say", not "impossible". The upgrade is a fitted lognormal.

Worked example (UPS): P10/P50/P90 = 18/37/46 wk. The breaking point allows 44 wk. 44 sits between P50 and P90, so F(44) = 0.5 + 0.4 × (44−37)/(46−37) = 0.811, and **P(miss) = 19%**.

**Risk levels** come from a written table. The thresholds are judgment calls, the same for every item, in the spirit of the likelihood bands on common 5-level risk matrices:

| level | rule | why this line |
|---|---|---|
| CRITICAL | P(miss) ≥ 50% | the median forecast already moves the milestone |
| HIGH | P(miss) ≥ 25%, **or** P90 milestone slip ≥ 60 days | 1-in-4 odds, or a bad case of 2+ months (≈ $28M at the upper-end $/day) |
| MEDIUM | P(miss) ≥ 5%, **or** the P90 arrival is beyond the install activity's free float | a real tail risk, or follow-on crews get pushed even though the milestone holds |
| LOW | otherwise | this includes late-but-safe inside free float |
| null (NOT_SURE) | no sourced lead time, or no date to start the clock | |

Every result carries `risk_rule`, the row that fired with its numbers (for example "P(miss) 19% ≥ 5%"). The explanation text says it too: "19% chance of that, expected slip 2.9 d, P90 slip 14 d. Risk MEDIUM: P(miss) 19% ≥ 5%."

**Cost of delay** = milestone slip days × ($14.2M/month × 12/365 ÷ 60 MW) × project MW = slip × $7,781/MW/day × MW.
Source: STL Partners 2025, VERIFIED in `data/value_numbers.md` A1. That figure says "as much as", so we present it as an upper end. An item with float costs **$0** until its float runs out. That is the whole point.

**Explanations** are assembled from the computed fields: dates, days, dollars. There is no template that can say "zero float" while the number says 53. A test checks that the text contains the computed slip and the computed dollar amount.

### Kestrel re-base (2026-12-05, integration): why the planner's dates changed
**Problem.** Kestrel's planner fields were bid-time guesses (MVS 44 wk, PMT 62 wk, UPS 30 wk...). Once the lead-time table grew to 174 rows and the ranges were calibrated, almost every item was late: Monte Carlo said the milestone slips 97% of the time, and the late-but-safe decoy (UPS) had become HIGH risk. A demo where everything is red teaches nothing.

**What changed (planner-assumption fields only).** A planner ordering **today** would plan on today's market. So:
- every item's baseline lead time (the `*-FAB` duration and `baseline_lead_time_weeks`) = today's market P50 from `data/leadtimes.csv` (v3 method, query 2026-12-05);
- long-lead items are ordered at project authorization (day 0, the `*-SUB` lag);
- MV switchgear (MVS) still can't be ordered before day 240: it waits for the utility's fault study and the frozen one-line (design-gated). So it sits on the critical path with zero buffer;
- the ATS is ordered just in time on the vendor's quoted 16 weeks, below the market's 21-week median. That makes it the late-but-safe item;
- STS is unchanged (no multi-publisher source, so NOT_SURE).

**What did NOT change:** site-work durations, links, the lead-time data, the CPM and risk code. The `baseline` and `design_check` blocks in the file were recomputed by CPM, not typed. The milestone moved from day 785 to day 820 (2029-05-01) because MVS's baseline is now the market's 49 weeks, not 44.

### Results on `data/schedule.json` (after the re-base; query date 2026-12-05, shipped v3 method, 174-row table)

| item | lead wk P10/50/90 | ROS | breaking point | P(miss) | E[slip] | milestone slip P50/P90 | risk |
|---|---|---|---|---|---|---|---|
| MVS (MV switchgear) | 21/49/97 | 2028-11-01 | 2028-11-01 (zero float) | 50% | 105 d | 0 / 336 d | CRITICAL (≥50%): a coin flip, even planned to the market median |
| GEN (3 MW gensets) | 30/70/140 | 2028-07-31 | 2029-01-05 | 37% | 84.5 d | 0 / 332 d | HIGH (≥25%): ordered on day 0, but the sources span 30 to 140 weeks |
| PMT (pad-mount xfmr) | 23/49/84 | 2028-03-06 | 2028-10-27 | 12% | 4.2 d | 0 / 10 d | MEDIUM (≥5%) |
| ATS | 10/21/44 | 2028-06-15 | 2029-01-30 | 2% | 0.1 d | 0 / 0 d | MEDIUM: **LATE_BUT_SAFE at P50** (arrives 2028-07-20, 35 days after its need date, inside 229 days of float) |
| LVS (LV switchgear) | 25/46/75 | 2028-05-06 | 2028-10-22 | 1% | 0 | 0 / 0 d | MEDIUM (P90 beyond its 0 days of free float: follow-on work moves) |
| UPS | 17/37/66 | 2028-05-06 | 2028-12-31 | 0% | 0 | 0 / 0 d | MEDIUM (same free-float rule) |
| STS | NOT_SURE (one publisher at 800 A: ABB) | 2028-06-15 | 2029-02-09 | — | — | — | NOT_SURE; deadline for a vendor quote still given |

Monte Carlo on the whole network (independent lead times, 20,000 draws): **P(milestone slips) 72.8%**, median slip 143 days. Fully correlated: 49.7%. Most of it is MVS (a zero-float coin flip) and GEN (a very wide market). That is a realistic picture for 2026 data-center electrical gear, not a sea of red.

The worked UPS example above uses the v1 numbers (18/37/46). The hand-computed tests are pinned to v1 data on this re-based file (MVS 59.7%, GEN 33.5%, PMT 0.9%, ATS late-but-safe at 0%).

The $ figures use STL Partners' "as much as $14.2M/month", so **every $ is an upper end**. The CLI column header says so.

Every ROS, breaking point and single-item slip above also equals what the data agent computed independently in `schedule.json`. That is a test.

## Branch 4: How the compliance result changes the risk

If the Compliance specialist says **DEVIATES**, the submittal goes back for another round. We add **one review cycle = 21 days**: the median review in SubmittalKit's 13 logs (`value_numbers.md` C3, the vendor's own data, "not an industry benchmark"). Those days are added to every arrival.
- On MVS (critical), DEVIATES moves the milestone slip from 84 → **105 days**, about **+$9.8M**.
- On an item with plenty of float, the same 21 days cost **$0**.

The same compliance finding is worth $9.8M or nothing. Only the CPM can tell you which.
Honest limit: 21 days is the review time alone. The vendor's time to revise the submittal is extra, so we *under*-state this delay.

## How Triora / FOREMAN might attack, and our answers

| attack | answer |
|---|---|
| "Is your CPM real?" | 11 published worked examples (Hendrickson, Hillier & Lieberman, Mosaic/Weaver, Hegazy) and a real MS Project file are reproduced number for number; see Branch 5. Cycles and unknown predecessors are reported, never silently fixed. |
| "You call it late, but late versus what?" (Triora's own gap) | Arrival date versus ROS date, in calendar days. "Matters" means a CPM re-run moved the milestone. |
| "Slip = delay − float is wrong when paths merge." | We don't use that formula. We re-run the whole network. We also do the combined re-run, where float is shared. |
| "HIGH by what rule?" | The table above. P(miss) comes from a stated CDF built through our three quantiles, and every result prints the rule that fired with its numbers. With the shipped ranges, MVS (57%, zero float) is CRITICAL, the generator (40%, 367 d tail) and UPS (40%) are HIGH, pad-mount and LV switchgear (≈20%) are MEDIUM, ATS is LOW. |
| "Why a piecewise-linear CDF and not lognormal?" | We have 3 quantiles from a mixture of sources, not a fitted family. Straight lines add no shape assumption. The cost is thin tails, which we state. |
| "Your weights are made up." | The source-type weights are judgment calls, written down, the same for every item. The part that matters most (how wide the range is) is **fitted** on train rows by leave-one-publisher-out, and tested on 50 held-out published figures and vendor quotes: 81% inside P10–P90 (95% CI 68–90%), up from 51% for the old method. |
| "Your holdout is cherry-picked." | The rule was logged before any fetch: every even-numbered new document goes to the holdout, all its rows. We also report the weak spots: pad-mounts 12/20, paralleling gear 0/1, rows correlated, and the 81% is after one look (72% before). |
| "The vendor says 18 weeks, you say 49." | We show both, with the vendor's own sentence. Below the market P10 is flagged as optimistic, not as wrong: ask for the production slot in writing. |
| "Why P90 rounded up?" | Rounding may only widen the band, never narrow it. Weeks → days also rounds up (46.4 wk = 325 d), so the arrival is never optimistic. |
| "What if the lead-time clock is unclear?" | When the source doesn't say, or sources mix ARO and after-approval, we anchor at approval, the later and conservative date, and print that we did. |
| "What if you have no data?" | STS → NOT_SURE. No number is invented, but we still give the deadline (breaking point) by which a human must get a vendor quote. |
| "$/day is an STL marketing figure." | It is labelled "as much as", the formula is shown, and the $ is 0 whenever float absorbs the delay. |
| "Calendar days? Real schedules use working days." | Supported now: state `working_days` + weekend (+ holidays), or let an MS Project file say it. If the calendar is not stated, we answer NOT_SURE rather than guess. |

## Self-check questions

<details><summary>1. An item's P90 arrival is 30 days after its ROS. Its install activity has 40 days of total float but 0 free float, and P(miss) is 2%. What happens, and what level is it?</summary>
The milestone holds, because 30 is less than 40. Follow-on work moves, because 30 is more than 0 free float. P(miss) is under 5%, but the free-float rule fires, so the risk is MEDIUM.</details>

<details><summary>1b. P10/P50/P90 = 20/30/50 weeks, and the breaking point allows 40 weeks. What is P(miss)?</summary>
40 lies between P50 and P90: F = 0.5 + 0.4 × (40−30)/(50−30) = 0.7. P(miss) = 30%, so the risk is HIGH.</details>

<details><summary>1c. Our old ranges held 51% of hidden figures while promising 80%. Is the fix to add more sources, or to stretch the ranges?</summary>
Both help, but they fix different things. More sources move the centre; only measured stretching fixes over-confidence, because each source states one number with false precision. We fitted the stretch on train rows (leave-one-publisher-out) and only then re-scored the holdout.</details>

<details><summary>2. Why is the breaking point found by binary search instead of just reading LS?</summary>
For the project finish they are equal. For any other milestone, or with SS/FF links, "the latest date that doesn't move *this* milestone" is defined by the network. Searching over real CPM re-runs gives that answer for any milestone. It is also an independent check on the LS math.</details>

<details><summary>3. Two critical-path items each slip 10 days. Is the combined milestone slip 20 days?</summary>
Not necessarily. If they are on parallel paths, the combined slip is 10. That is why we run the combined scenario instead of adding the numbers.</details>

---

## Branch 5 (added 2026-12-05, risk agent): proof, your own schedule, Monte Carlo, honest $

Files: `data/cpm_cases/*.json`, `eval/cpm_cases.ts`, `core/calendar.ts`, `core/schedule_import.ts`, `core/montecarlo.ts`, `eval/risk_report.ts` → `eval/results/risk/REPORT.md`. Tests: `core/__tests__/{cpm_cases,schedule_import,montecarlo}.test.ts`.

```
Is the math right?            Can it read MY schedule?        How likely is the milestone to slip?     What is a day worth?
published examples      →     CSV / MS Project XML      →     every item drawn together          →     your $/day, or an
reproduced number by          + stated calendar; gaps =        (Monte Carlo, fixed seed)                 upper end labelled "up to"
number (errors in the         NOT_SURE, loops reported
source written down)
```

### 5.1 Proof: published examples (the "is your CPM exact?" answer)
**Intuition.** A calculator you built yourself is only trusted after it gives the same answers as the textbook. So we typed in other people's worked examples, with their printed answers, and made a test fail if any number differs.

**What is in `data/cpm_cases/`.** 11 examples from 4 sources: Hendrickson's free CMU book *Project Management for Construction* (Examples 10-2, 10-3, 10-4 a/b/c, 10-5), Hillier & Lieberman's Reliable Construction (and its all-pessimistic variant, where the critical path moves to A-B-C-D-G-H-M = 70 weeks), Mosaic/Weaver's *Basic CPM Calculations* (a network with SS, FF and SF links and "lag drag", plus a free-float figure), and Hegazy's Waterloo notes. 226 printed numbers. Each file has the URL, the page/table, the network, and the printed answers.

**When the book is wrong.** We do not bend the code. The file lists the error, the correct value, and why. 13 printed numbers are wrong, all explained:
- Hendrickson Ex 10-5: in its backward pass, on two SS links, it adds the *successor's* duration instead of the activity's own (its own Table 10-9 formula says the activity's own). It also prints ES(3) = 0 in the table while its forward pass on the same page says 2. Everything downstream of those slips (floats of activities 0, 1, 3, 4) is off by 1.
- Mosaic free float: the paper gives activity V 2 days of free float, but V also starts W through an SS+5 link, so delaying V delays W. By the paper's own definition, free float is 0.

Engineer's detail: Mosaic uses the "start of day 1, end of day N" convention that MS Project and P6 show (a 3-day job is days 1–3). Ours is zero-based (0–3, finish exclusive). The checker converts: EST = ES+1, EFT = EF. Same floats.

**Plus a real MS Project file.** `data/schedule_samples/mpxj_mspdirelations.xml` comes from the open-source MPXJ test suite. It contains MS Project's *own* computed early start, late start, total slack and free slack. We import it and compare: 20 of 20 match (FS, SS+1 day, FF and SF links on a Mon–Fri calendar).

### 5.2 Your own schedule
- **CSV:** one row per activity: `id, name, duration, predecessors`. Predecessors are written like MS Project's column: `A10; A20 SS+5; B1 FF+3 days`. Mark the procured items on the row of the activity that installs them: `item_id, equipment_type, item_description, order_date` and/or `approval_date`.
- **MS Project XML (MSPDI):** tasks, durations (MS Project stores hours; hours ÷ MinutesPerDay = days), all 4 link types with lags, the project calendar (which weekdays are off, plus holiday exceptions), and start-no-earlier-than constraints.
- **Primavera XER:** not supported (said so).

**Never guessed.** If the start date, the calendar, or (when several activities end the network) the milestone is missing, the answer is NOT_SURE with the reason. A duration of "5" means 5 calendar days in one calendar and 7 calendar days in a Mon–Fri calendar, so guessing could shift every date. Also reported: logic loops (the actual loop, e.g. `A → B → C → A`), predecessors that don't exist, open starts and ends, rounded fractional durations, constraints we ignore, and progress we ignore.

**Working days, the gotcha.** CPM runs in working days. Lead times are calendar weeks (the factory works on Saturdays). So arrival = order date + lead (calendar), and gear landing on a Saturday is usable on Monday. Slips are reported in calendar days, as dates subtracted. Floats are in working days and labelled so.

**No schedule at all?** The tool uses the fictional Kestrel sample and the first line of its answer says FICTIONAL.

### 5.3 Monte Carlo: why the per-item P(miss) is not enough
**Intuition.** Two friends must both arrive before dinner starts. Each is late half the time. Dinner starts late **three times out of four**, not half the time, because it waits for the later one. That is **merge bias**, and it is what an OR team will poke at first.

**What we do.** Draw every item's lead time at once (2,000 draws, fixed seed, so the same input always gives the same answer). Re-run the whole CPM for each draw. Count how often the milestone moves, and record the slip. Same distribution as P(miss), so the per-item numbers match (a test checks this). Only the "all together" numbers are new.

**Two settings, because we can't measure correlation.** *Independent*: each item has its own luck. *Fully correlated*: one market shock hits every item equally. The truth is in between, and we return both. A neat check: "every item at its P90 at once" (the old combined number) **is** the fully-correlated case, so the two must agree. They do.

**On Kestrel** (after the 2026-12-05 re-base; numbers move as the lead-time table grows; see REPORT.md): with independent lead times, P(milestone slips) is about 73%, against a largest single-item P(miss) of 50%. The median combined slip is about 143 days, against 0 days for "every item at P50 at once". The old method was optimistic about the middle. (Before the re-base, on bid-time planner dates, it was 97%.)

**The textbook check.** Hillier & Lieberman say P(finish within 47 weeks) ≈ 0.84. They get that by looking only at the mean critical path (they call this assumption rough). Our MC on that path alone gives 0.84, which checks the sampler. On the whole network it gives 0.82: other paths sometimes become the longest.

**Limits.** The tails come from three quantiles. A lognormal fitted through P10 and P90 gives a much fatter far tail (P95 about 760 vs 410 days on re-based Kestrel), and we report it as a sensitivity check. Activity durations can carry a PERT range (o, m, p) in schedule JSON, but nothing in the sample uses it yet.

### 5.4 Cost of delay, honestly
- If you give `usd_per_day` (one figure or a low–high range, with its source, e.g. your LD clause), the cost uses it and says "your $…/day".
- If you don't, and the project states its MW, we use the only VERIFIED number: STL Partners' "**as much as** $14.2M/month for a 60 MW data centre" = $7,781/MW/day. It is worded "up to $X … an upper end, not a typical cost", and the range's low end is $0 because no verified lower figure exists.
- Flagged for the site owner: one website sentence calls this figure "typical". The source says "as much as".

### Attack table additions
| attack | answer |
|---|---|
| "Show me a textbook it disagrees with." | Hendrickson Ex 10-5 and the Mosaic free-float figure. Each disagreement is traced to an arithmetic slip *in the source*, against the source's own formula or definition. |
| "Your P(miss) ignores merge bias." | The per-item P(miss) answers one question ("does THIS item break the milestone?"). The Monte Carlo answers the milestone question, with all items drawn together, independent and fully-correlated. |
| "Monte Carlo is random; your numbers change." | Fixed seed and n are reported, so the same input gives the same output. The standard error is returned (about ±0.3 points at n = 2,000). |
| "Your $ is a marketing number." | It is only the default when you give none. It is labelled an upper end, and `usd_per_day` replaces it. |

### Self-check (Branch 5)
<details><summary>A. Three independent items each have P(miss) = 20%, and all feed the milestone. Roughly what is P(milestone slips)?</summary>
1 − 0.8³ ≈ 49%, more than double any single item. If the three were fully correlated, it would be 20%.</details>

<details><summary>B. A Mon–Fri schedule; the switchboard arrives on Saturday. On which schedule day can installation start?</summary>
Monday, the first working day on or after arrival (`toOffsetCeil`). The slip is still measured in calendar days between dates.</details>

<details><summary>C. Why does "every item at its P90 together" equal the fully-correlated Monte Carlo P90?</summary>
If one shared random number drives every item, the milestone slip only grows as that number grows. So the 90th-percentile draw puts every item at its own P90 at the same time.</details>
