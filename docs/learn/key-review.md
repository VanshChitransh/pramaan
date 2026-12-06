# Key review: was our answer key independently checked?

## The big idea (one line)
We wrote an answer key for our test cases. A second labeller then labelled every row **without seeing the key**, and we measured how often the two agreed after removing the agreement that would happen by luck. That measure is **Cohen's kappa**. Ours is **0.93**.

```
Answer key (author A) ─┐
                       ├─► compare row by row ─► raw agreement ─► subtract luck ─► kappa
Blind labels (author B)┘                                                          └─► list every disagreement ─► decide who was right
```

---

## 1. Intuition: two teachers grading the same exam

- Two teachers grade the same 277 answers. They do not talk to each other.
- If they give the same grade 95% of the time, the grading is probably fair. It does not depend on one teacher's quirks.
- **The catch:** if nearly every answer were "correct", two teachers who never even read the paper and always wrote "correct" would still "agree" a lot. Agreeing by luck is not evidence.
- **Kappa removes the luck part.** It asks: of the agreement that was *not* guaranteed by luck, how much did they actually achieve?
  - kappa = 1 → perfect agreement
  - kappa = 0 → no better than guessing
  - Common reading: above 0.8 is "almost perfect", 0.6 to 0.8 is "substantial"

## 2. The engineer's view: how we computed it

- **p_o (observed agreement)** = rows where both said the same verdict / all rows = 264 / 277 = 0.953
- **p_e (chance agreement)** = for each verdict, (share the key used it) × (share the reviewer used it), summed. Ours is 0.327. This is how often two labellers with these habits would match by luck.
- **kappa = (p_o − p_e) / (1 − p_e)** = (0.953 − 0.327) / (1 − 0.327) = **0.930**

| What we measured | Result |
|---|---|
| Exact same verdict (4 classes) | 95.3%, kappa **0.93** |
| Same answer on "is this a deviation?" (yes/no) | 99.3%, kappa **0.98** |
| Reviewer's verdict is one the key already accepts | 99.3% (275/277) |

Run it yourself: `python3 data/review/agreement.py`.

## 3. Deeper: what the disagreements tell us

- There were **13 disagreements**, and **every one of them involves NOT_SURE.** One labeller said "can't tell from this document" and the other gave a firm answer.
- There were **zero** COMPLIES-vs-DEVIATES fights. Nobody said "pass" where the other said "fail".
- All 73 planted or real deviations in the key were found by the blind reviewer.
- For each disagreement we decided who was right:
  - **1 key right:** SB04 has 2000 A on the cover and 1600 A in the table. The key correctly says "flag the conflict". The reviewer missed it.
  - **1 reviewer right:** SB02's meter clause says "or equal *by GE or Westinghouse*", so a Siemens meter is a deviation, not a "maybe". Proposed fix filed.
  - **11 genuinely ambiguous:** for example, a catalogue lists "radial & loop feed" without saying which one is supplied. Reasonable engineers can label these either way. That is exactly why the key has `acceptable_verdicts`.
- Proposed fixes are in `data/review/proposed_key_fixes.jsonl`. The orchestrator decides. The key file was not touched.

**Why NOT_SURE is where people disagree:** the line between "the document doesn't say" (MISSING) and "the document says something, but not enough" (NOT_SURE) is fuzzy by nature. That is why the scoring accepts both on those rows.

## 4. Gotchas this exercise caught
- **Rounding:** 751.8 A vs a required 752 A. Both labellers said COMPLIES because it is the same 625 kVA. A naive `>=` would fail it, so the code must handle this on purpose.
- **Scanned page (SB03):** the key expects us to read the scan. If the pipeline can't OCR it, all 17 rows will score badly.
- **Inconsistency inside the key:** "1500 kVA among standard ratings" is NOT_SURE in one case (TX01), but a range that covers 1500 kVA is MISSING-only in another (TX05). A fix has been proposed.

## 5. When a judge says "you wrote your own answer key"

> "Yes, and so we had it checked blind. A second labeller saw only the specs, the submittals and the requirement rows, never the key, and labelled all 277 rows. Cohen's kappa was 0.93 on the four verdicts and 0.98 on the question that matters most, 'is this a deviation?'. Every disagreement is listed with the PDF quote and a ruling in `data/review/AGREEMENT.md`. None of them is a pass-vs-fail disagreement. They are all about when to say 'not sure'."

If they push further:
- **"The second labeller was also an AI."** True. It was blinded and independent of the key author, but it is the same kind of labeller. The honest next step is a human electrical engineer spot-checking the 13 disputed rows, and we say so in the report.
- **"Did you change the key to match?"** No. Fixes are only proposals in a separate file, and the numbers above come from the key as it was.
- **"What wasn't checked?"** Which requirement rows exist. The reviewer got the same rows. Only the verdicts were checked blind.

## Self-check
1. Two labellers agree 90% of the time, but 90% of rows are COMPLIES. Is that impressive? *(No. Luck alone gives about 82% agreement here, so kappa is only about 0.45.)*
2. Why is binary kappa (0.98) higher than 4-class kappa (0.93)? *(All disagreements are NOT_SURE vs something else, and most of those rows are "not DEVIATES" on both sides.)*

---

## Second check: the held-out set "test2" (144 rows, 7 cases)

We ran the same blind review on the second held-out set (generators, transfer switches, panelboards). Full details: `data/review/AGREEMENT2.md`. Reproduce: `python3 data/review/agreement2.py`.

| What we measured | Set 1 (277 rows) | Test2 (144 rows) |
|---|---|---|
| Exact same verdict, kappa | 0.93 | **0.92** (95.1% raw) |
| "Is this a deviation?", kappa | 0.98 | **0.92** (97.2% raw) |
| Reviewer verdict accepted by the key | 99.3% | **97.9%** (141/144) |

- **Same shape as before:** all 7 disagreements involve NOT_SURE. Zero pass-vs-fail fights.
- **Why binary kappa dropped:** in 3 rows the key said "not sure" and the reviewer said "deviates". The evidence was an option that was not ordered, or a contractor who wrote "Exception" while the brochure said the feature is standard.
- **Rulings:** 2 key right, 0 reviewer right, 5 genuinely ambiguous.
- **What the review found wrong in the key:** in two rows (AT01 R18, AT03 R14) the key accepts COMPLIES but not DEVIATES, though the text supports "not provided" at least as well. In one row (AT02 R07) it accepts COMPLIES with no supporting text. Three fixes proposed, key not edited.

**Self-check:** AT03's contractor matrix says "Exception. Cooldown delay not provided." The brochure behind it lists the cooldown delay as standard. What should Pramaan answer, and why? *(NOT_SURE, citing both: one document, two conflicting statements. A human must ask the contractor which is true.)*
