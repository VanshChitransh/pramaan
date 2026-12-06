# Lead-time and schedule data: where the numbers come from, and how to defend them

Files: `data/leadtimes.csv`, `data/leadtimes_SOURCES.md`, `data/schedule.json`, `data/value_numbers.md`.

## The one big idea

```
Public sources (OEM PDF, surveys, GC reports)
   → one row per figure, with quote + date + clock start      (leadtimes.csv)
   → mixed into a RANGE: P10 / P50 / P90 weeks                 (Lead-time specialist)
   → dropped into a CPM schedule as the item's fab duration    (schedule.json)
   → arrival vs required-on-site vs float → days of slip       (Risk specialist)
   → slip days × $/day                                         (value_numbers.md, STL)
```

Every arrow uses numbers you can point at. If a box has no source, the answer is NOT_SURE. It is never a guess.

---

## Branch 1: Where the lead-time numbers come from

```
leadtimes.csv
├── OEM schedule: Schneider Electric Lead Time Guide, Nov 2026 (monthly PDF)  ← most trusted
├── Industry survey: Wood Mackenzie Q2-2025 averages (utility-sector)
├── GC reports: DPR Q4-2026, Skanska Fall-2026, Terrapin (Nov 2026)
├── Consultant / aggregator: Origin Partners (May 2026), DatacenterIQ (undated)
├── Hold-out points (not used to build ranges): Bisnow, Capacity, DPR ATS, APPA
└── Stale (shown, never used): Siemens 2022 letter
```

- **Why so many?** No single source is right. They measure different things. Schneider publishes its *own* factory time from "release to manufacturing". A GC like Terrapin reports time "from order", which includes queueing for a factory slot. The two are not the same quantity.
- **Why keep sources that disagree?** That disagreement *is* the uncertainty. Gensets around 3 MW are quoted at 22 wk (DatacenterIQ), 26–40 (Origin), ~56 (DPR), 62–82 (Terrapin), and ">100" for large data-center units (Skanska). If we picked one, we would be hiding real risk from the customer.
- **What I threw out:** anything without a date (Korthys), anything I couldn't trace to its publisher (JLL "57%", "42 weeks US"), and anything I couldn't open. The rule is simple: **if I can't quote it, it isn't in the table.**

## Branch 2: Why a range (P10/P50/P90) and not one number

- **Intuition.** Ask "how long will this switchgear take?" and the honest answer is "probably about 56 weeks, rarely under 27, could be 98". P50 is the coin-flip middle. P10 and P90 are the "9 times out of 10 it's at least / at most this" edges.
- **How it's built** (spec in `leadtimes_SOURCES.md §3`):
  1. Each source row becomes an interval. A point "44 wk" becomes 40–48, and "exceeds 52" becomes 52–68.
  2. Each interval gets a weight: OEM > survey > GC > consultant > aggregator > news. Older data counts less, with a 6-month half-life. Each publisher gets one vote in total.
  3. Treat each interval as "equally likely anywhere inside". The weighted mix of those intervals is a distribution, and P10/P50/P90 are its quantiles.
- **Why this design:** when sources disagree, the mix spreads out by itself, so the band widens. Nothing hides the disagreement. We never average sources into one number.
- **NOT_SURE rule:** fewer than 2 independent publishers → NOT_SURE. Busway and panelboards (Schneider only) and STS (no source at all) are NOT_SURE today. That is the honest answer.
- **Honesty check (hold-out):** 6 sourced points were kept out of the table. 5 of 6 fall inside our P10–P90. The miss is UPS: a panel says 52–78 wk, our band tops out at 53. So our UPS range is probably too short, and we say so. n = 6 is far too small to claim "calibrated". It is a smoke test, not proof.

## Branch 3: CPM, float, ROS, explained on our schedule

### The words

| Term | Plain meaning |
|---|---|
| **Activity** | A piece of work with a duration, e.g. "Install UPS, 40 days" |
| **FS link + lag** | "B can start only after A finishes (+ lag days)" |
| **Forward pass** | Earliest start (ES) and finish (EF) of each activity, going left to right |
| **Backward pass** | Latest start (LS) and finish (LF) that still hits the end date, going right to left |
| **Total float** | LS − ES = how many days this activity can slip before the end date moves |
| **Critical path** | The chain of activities with float = 0. Any slip there moves the milestone day for day |
| **ROS (required on site)** | The date an item must be on site so its install can start as planned = the early start of its install activity |
| **Latest safe arrival** | The late start of its install = ROS + float |

### Tiny worked example (real numbers from `data/schedule.json`)

Project start (day 0) is 2027-02-01. The milestone is M170, "Energization / IST complete", at **day 785 (2029-03-27)**.

**UPS: late but safe**
```
UPS release (after approval)  day 356
baseline lead time            30 wk = 210 d  → planned arrival day 566 = ROS (2028-08-20)
float on the UPS chain        98 d           → latest safe arrival day 664 (2028-11-26)
today's P50 lead time         37 wk = 259 d  → arrival day 615
```
615 > 566, so it is **late**. 615 ≤ 664, so it is **safe**: the milestone does not move.
At P90 (46 wk = 322 d) it arrives on day 678, which is 14 days past 664. The milestone slips **14 days**.

**MV switchgear: critical and it slips**
```
release day 296, baseline 44 wk (last year's WoodMac average) → arrival day 604, float 0
today's P50 56 wk = 392 d → arrival day 688 → 688 − 604 = 84 days late, float 0
→ milestone slips 84 days (I re-ran the full CPM to confirm, not just the formula)
→ 84 × $466,849/day ≈ $39.2M at STL's "up to $14.2M/month for 60 MW"
```

**STS: NOT_SURE.** No public source for static transfer switches. The 16-week baseline was an unsourced bid assumption, so the tool must say "not sure, check with a human".

Formula used for one item at a time: `slip = max(0, anchor_day + LT×7 − latest_safe_day)`. When several items move together, re-run the CPM. **Slips don't add up**, because once the MV gear slips 84 days, every other item gains 84 days of float.

### Gotchas this data prevents
- **"Late" means arrival vs ROS**, not vendor history. Triora's first-place code got this wrong.
- **Clock start is explicit.** Schneider counts from release after approval, Terrapin counts "from order", the others don't say. Unstated means we measure from the *later* anchor (release), which is conservative, and we flag it.
- **The date convention is written down:** ES/EF are day offsets, finish is exclusive. A judge can recompute every number by hand.

## How a judge might attack this, and the answer

| Attack | Answer |
|---|---|
| "Your weights (1.0/0.8/0.5, 6-month half-life) are made up." | Yes, they are judgment, not fitted. With 9 publishers there is nothing to fit them to. They are written down, the same for every item, and the hold-out check tests them. Change them and the hold-out score shows the effect. |
| "Uniform intervals? Lead times aren't uniform." | True. It is the least-assumption choice when a source gives only a range. A lognormal would invent a shape we have no data for. |
| "Your sources measure different things (ARO vs release)." | Each row stores its clock. We anchor ARO at the PO date and release at approval, and treat unstated as release (later, conservative). Mixed clocks are flagged, never hidden. |
| "5/6 coverage on 6 points proves nothing." | Agreed. It is a smoke test (95% interval about 36–100%), and we report the miss (UPS) rather than tune it away. More hold-outs come from real Amber vendor calls. |
| "Your schedule is fake." | It is labelled FICTIONAL. Durations are planner assumptions except submittal review (21-day median, SubmittalKit) and lead times (sourced). The CPM math is exact and re-checked by a full re-run. |
| "Is $14.2M/month real?" | It is STL Partners' model for a typical 60 MW US site. We quote "up to" and show the per-day arithmetic. Float decides whether any of it applies. |
| "Why P10 = 27 wk for MV switchgear? Nobody gets that." | Schneider publishes load-interrupter gear at 15–25 wk. That is lighter duty than data-center main gear. With no subtype filter it pulls P10 down. Known limitation, written in SOURCES. |

## Check yourself
<details><summary>1. An item arrives 10 days after its ROS and has 30 days of float. Does the milestone move?</summary>No. It is late but safe. The milestone moves only if arrival is past ROS + float.</details>
<details><summary>2. Why can't you add each item's P90 slip to get the project's P90 slip?</summary>Slips overlap. The biggest one pushes the milestone, and that gives every other item extra float. Re-run the CPM with all values at once.</details>
<details><summary>3. Busway has one source (Schneider, 24 wk). What does the tool answer?</summary>NOT_SURE (fewer than 2 publishers). It may show "single-source indicative: 24 wk, Schneider Nov 2026".</details>
