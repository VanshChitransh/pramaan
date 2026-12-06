# The eval: how we measure Pramaan, and how to defend the numbers

## The big idea (one breath)
We give every system (ours and several "baselines") the **same** spec + submittal PDFs, collect one verdict per requirement, and score all of them with the **same** code against the **same** answer key. Numbers come with error bars, the count of cases they rest on, and a list of every row we got wrong.

```
16 cases (5 dev · 8 test · 3 hidden)        AEC-Bench (36 tasks, someone else's key)
        │                                            │
  every system ──► rows {article, attribute, verdict, quotes, pages}
        │                                            │
  eval/lib.ts: match rows to key rows ──► metrics + CIs   data/aecbench/load.ts: THEIR grader
        │                                            │
  eval/results/summary.json ──► web/public/eval/results.json (Accuracy section)
```

Run it: `npx tsx eval/run.ts run ours test` · `npx tsx eval/run.ts score` · `npx tsx eval/aecbench.ts`.

## The results (frozen config, test + hidden run once each)

**Our own 16 cases** (held-out = 8 test + 3 hidden = 11 cases, 193 key rows, 53 deviations; [95% CI by case]):

| system | deviation precision | recall | F1 | accuracy | coverage | yes/no answers on evidence not on the cited page | $/case |
|---|---|---|---|---|---|---|---|
| **Pramaan** | 0.98 | 0.75 | 0.85 [0.62, 0.97] | 0.79 | 0.65 | **0%** | 0.23 |
| B1 Gemini Flash, one prompt | 0.95 | 0.98 | 0.96 [0.92, 1.0] | 0.82 | 0.80 | 10% | 0.06 |
| B2 Gemini Pro, one prompt (8 test cases) | 1.00 | 0.76 | 0.87 [0.57, 1.0] | 0.72 | 0.70 | 17% | 0.86 |
| B0 regex | 0.40 | 0.04 | 0.07 [0, 0.14] | 0.14 | 0.31 | 0% | 0 |

- Hidden cases only (3): ours F1 0.97 (precision 1.0) vs B1 0.94 (precision 0.88).
- **Where the recall goes:** almost all of it is SB03, a data sheet delivered as a scanned image. We can't check a quote against an image, so we say NOT_SURE on all 9 deviations there (the key accepts NOT_SURE on 16 of 17 SB03 rows). The raw model reads the image and is right, but nobody can check its quotes. Without SB03: ours 40/44 deviations caught with 1 false alarm; B1 43/44 with 3.
- **Gate audit** (eval/results/gate_audit.json): when our checks overrule the model, the model was usually right on this key (23 right vs 4 wrong for B1's reading). Causes: no OCR for image pages (15), code re-check guessing "=" when the reading gave no direction (5), paraphrased quotes (2). Our PDF text extraction was never the cause (a second extractor, pdftotext, found nothing unpdf missed). B1's "unverifiable" answers were mostly correct verdicts: the honest pitch is "can't be checked", not "wrong".
- **The guarantee we can state:** every COMPLIES/DEVIATES we output rests on a quote that is on the cited page and contains the value. That is true by construction (0% measured). It costs recall on scanned documents and on rows where code mis-reads the direction.

**AEC-Bench (36 tasks, their grader, single run):** **ours 21.1; raw Gemini Flash with the same one prompt 23.8** (paper: 23.1 Sonnet 4.6 + Nomic tools, 17.1 best plain agent Opus 4.6). Non-approved 28 tasks: 27.1. Approved 8 tasks: 0/8 passed, because their grader gives 0 for any "cannot verify" line; 3 of those 8 fail only on our honest CANNOT_VERIFY lines, and 2 others are flagged NOT_MET for real defects (Bobrick Type-430 vs Type-304; paint VOC <50 g/L vs 5 g/L, see TRIAGE.md). If those 3 had passed: 29.4 (our counterfactual, not their score). Inputs differ: we get the spec section pre-sliced and no drawings. Tasks have been public since Apr 2026. Cost $3.23 (ours) and $2.65 (Flash) for all 36. Same lesson as on our cases: the raw model scores a bit higher under a recall-only grader; we trade some of that for answers whose evidence can be checked.

## v2 and the fresh held-out set test2 (5 Dec)

```
old set (16 cases) ── gate audit found 2 tooling gaps ──► v2 fixes (OCR, gentler re-check)
   │  now SEEN: v2 numbers on it are "not held-out" (old test+hidden: v1 F1 0.85 → v2 0.95; Flash 0.96)
   ▼
FREEZE_v2.json (file hashes) ──► ONE run on test2 (7 new cases, 144 rows, 32 deviations, key reviewed blind κ 0.92)
   │  v1 = same saved model reading, v1 code path (flags noOcr + legacyRecheck reproduce frozen v1: 858/858 rows)
   ▼
eval/results/test2/REPORT.md
```

| test2 (held-out) | caught | false alarms | F1 [95% CI] | accuracy | coverage | $/case |
|---|---|---|---|---|---|---|
| Pramaan v1 | 26/32 | 1 | 0.88 [0.80, 0.92] | 0.854 | 0.76 | 0.16 |
| Pramaan v2 | 26/32 | 1 | 0.88 [0.80, 0.92] | 0.854 | 0.80 | 0.17 |
| Gemini Flash alone | 29/32 | 2 | 0.92 [0.85, 0.96] | 0.854 | 0.84 | 0.05 |

**What it means, plainly:** the v2 fixes recovered the old-set losses they were built for, but on new documents they only raised coverage; they did not catch more deviations. Flash alone catches 3 more. 3 of the 4 rows it gets and we don't are one rule: "every number the model wrote must be inside its quote". The model wrote derived text ("6 spaces (14.3%)") and the rule voided a right answer. That is the next fix, and it would have to be measured on yet another fresh set.

**Freeze history (say it before a judge finds it):** the run started under a first freeze with Gemini-only OCR. Before any result was opened, OCR was switched to Tesseract (independent proof text). The old freeze file is kept, the new one names it, and ours_v2 was re-decided from the same saved model readings ($0). B1 and the readings come from the single run.

**Judge attack: "you changed the system after running the test set."** Answer: the change was decided on old-set evidence and an independence argument, before any test2 output was opened; both freeze files and the log entries with timestamps show the order; the model readings were not re-generated, so no second draw of the model was taken.

## How the engine changed, and why the test numbers are still honest
1. The first engine (rules decide, the model only extracts) caught **2 of 21** deviations on the 5 DEV cases. Raw Flash caught 20/21. We measured that on dev only, before any test case had touched our engine.
2. The design flipped to "the model proposes, code verifies and can veto". On dev the new engine caught 18/21 with 0 false alarms.
3. Then we froze the config (eval/results/FREEZE.json: thresholds, model id, prompt hash, per-file hashes of core/*.ts) and ran test and hidden once each. Baselines B0/B1/B2 had already run on test; their outputs were never used to tune anything.

---

## Branch 1: The systems we compare
| id | What | Why it's there |
|---|---|---|
| ours | Pramaan engine: LLM reads, code decides | the thing being tested |
| B0 | regex: "number + unit" near the same words | the floor: shows the job isn't grep |
| B1 | Gemini Flash, both PDFs, one prompt | **same model as ours, no pipeline**: isolates what the pipeline adds |
| B2 | Gemini Pro (gemini-4-carbon), same prompt | "is a bigger model enough?" |
| B3 | Claude, same prompt, run by a separate fresh agent | "is it just Gemini?" (eval/baselines/claude_manual.md) |
| B4 | ours with one guard switched off (ablations) | which step buys what |

**Why the baselines are fair (say this):**
- Same input PDFs, same output fields, same verdict definitions and policies (options, "or equal", conflicts), word for word in `eval/baselines/PROMPT.md`.
- Temperature 0, one run, model's default thinking, prompt logged, raw output kept in `eval/results/raw/`.
- Scored by the same matcher and the same quote gate.
- B3 is not run by the eval agent (it has seen the key); a fresh agent runs it with a "don't open these files" brief.

## Branch 2: The metrics in plain words
- **DEVIATES precision**: of the rows a system called "deviates", how many really deviate. Low = false alarms (you reject a good vendor).
- **DEVIATES recall**: of the real deviations, how many it caught. Low = misses (a wrong switchboard ships). This is the costly miss.
- **F1**: one number that is high only if both are high.
- **4-class accuracy**: share of key rows where the verdict is one the key accepts (`acceptable_verdicts`). Some rows accept two answers, e.g. "DEVIATES or NOT_SURE" on a scanned page.
- **Coverage**: share of key rows answered with a real verdict (not NOT_SURE, not missing). A tool that says "not sure" to everything is safe and useless; coverage exposes that.
- **NOT_SURE justified**: of the NOT_SUREs, how many the key marks as genuinely ambiguous or accepts NOT_SURE on.
- **Invented-value rate**: of the values a system says the submittal states, how many have a quote that is **not** on the cited page (±1) or doesn't contain the value's number. We run **our** quote gate on **every** system's quotes, so baselines are measured the same way.
- **Citation validity**: share of all quotes (spec and submittal) found on their cited page.
- **Per trap type**: accuracy on clean rows vs natural mismatches vs planted changes vs adversarial traps (unit format, wrong rating kind/column, unselected options, maker names, conflicts, scanned page, missing values). A good overall score that only comes from easy rows would show up here.
- **Cost / latency**: $ per case (spec reading split across the cases that share a spec) and median seconds.

### Error bars (95% CI, bootstrap by case)
We have few cases, so a number like "F1 0.80" is shaky. We resample **cases** (not rows: rows of one case share a spec and a datasheet, so they're not independent) 2,000 times, recompute the metric, and show the middle 95%. Wide bars = "we can't tell these two apart". The chart's whisker is that interval; `n` is printed above the charts.

## Branch 3: How a system's rows are matched to the key
Systems split the spec differently, so we match each key row to the best system row (eval/lib.ts):
- article number equal (2 pts) or one a dotted prefix of the other (1 pt),
- + overlap of the spec quote words, + 2 × overlap of the attribute words, + 0.5 if the required number appears,
- must pass a floor; else the key row counts as **"no answer"** (a miss).
- One system row may answer several key rows (a coarse baseline row isn't punished twice).
- Extra system rows (not in the key) are reported but not scored, because the key isn't exhaustive.
The matcher is unit-tested (`eval/lib.test.ts`) and was tuned once on DEV (attribute weight raised after it paired a key row with the wrong sibling row).

## Branch 4: The process (why the test numbers are honest)
1. **Dev (5 cases)**: run, look at failures, fix general bugs, choose τ / flags. Everything logged in docs/AGENT_LOG.md.
2. **Freeze**: `eval/run.ts freeze` writes `eval/results/FREEZE.json` (config + a hash of the decision code + date; there is no git commit to point at).
3. **Test (8 cases)** once, then **hidden (3 cases)** once. Hidden key rows can't even be loaded before the freeze (eval/lib.ts).
4. **Ablations** replay the saved model readings with one flag changed ($0, no new calls).
5. The answer key itself was re-labelled **blind** by a separate agent: Cohen's κ = 0.93 (4-class); 5 accepted fixes → key v2, applied before any test scoring.

## Branch 5: AEC-Bench (the outside exam)
- We run all 36 tasks and score with **their** grader (TS port). Only that all-36 number sits next to the paper's 23.1 / 17.1.
- Differences, said out loud: we get the pre-sliced spec section and no drawings; they got the 1,000-page manual, drawings and a sandbox. Public since Apr 2026 → possible contamination.
- We also print a "lenient clause" number (a finding at 2.04.F.1 counts for GT 2.04.F). That one is **ours**, not theirs.

## How to read each chart
- **Catching deviations (3 bar panels)**: precision, recall, F1 per system; bar = value, thin band = 95% CI. Overlapping bands = no clear winner.
- **Trust panels**: invented-value rate (lower is better), valid citations, coverage.
- **Trap heatmap**: rows = systems, columns = trap types, darker = more accurate; the number is printed.
- **Ablation waterfall**: F1 as each guard is switched on.
- **Cost vs accuracy**: up-left is better.
- **Where we're wrong**: every wrong row of ours with what we said and why.

## Likely judge questions, honest answers
- **"You wrote the key."** Yes, so it's the weaker evidence. Mitigations: dev/test/hidden split with a logged freeze; blind re-label by another agent (κ 0.93); per-trap slices; and AEC-Bench, where somebody else wrote the key and the grader.
- **"Why should I trust 16 cases?"** Don't trust the point; trust the interval. The CIs are by case and they are wide. The claims we make are the ones that survive the intervals.
- **"Is the Pro baseline fair?"** Same prompt and schema, default thinking, temperature 0, both PDFs native. It is the most capable Gemini model available to us; we didn't cripple it. It runs on the test split only because it costs ~10× Flash.
- **"Why is your recall lower than the raw model?"** Because we refuse to say COMPLIES/DEVIATES on evidence we can't find on the page. On this key that costs recall: mostly one scanned data sheet (no OCR yet), plus a few rows where our code re-check guessed the direction wrongly. In exchange, 0% of our yes/no answers rest on unverifiable evidence, vs 10% for raw Flash and 17% for Pro. The audit shows those raw-model answers were mostly right, so the honest claim is "you can check every one of ours", not "theirs are wrong". Next fixes (dev first): OCR for image pages; no code veto without a known direction.
- **"Did you tune on the test set?"** No: FREEZE.json is written before any test case runs; the code refuses to run hidden cases before it; every change and its reason is in the log.
- **"Your matcher could favour you."** It's the same code for every system, unit-tested, and the raw outputs are published so anyone can re-match them.

## Self-check
<details><summary>1. Why resample cases, not rows, for the CI?</summary>Rows in one case share documents, so their errors move together. Resampling rows would pretend we have 225 independent tests and make the bars too narrow.</details>
<details><summary>2. A system says NOT_SURE on every row. Precision, recall, coverage?</summary>Precision undefined (0 here), recall 0, coverage 0. Accuracy only on rows whose key accepts NOT_SURE.</details>
<details><summary>3. Why apply OUR quote gate to the baselines?</summary>To measure invention the same way for everyone: a value whose quote isn't on the page is unsupported no matter who wrote it.</details>
<details><summary>4. Which AEC-Bench number may go next to 23.1?</summary>Only their grader on all 36 tasks, labelled with the input differences. Never a subset, never the lenient-clause variant.</details>
