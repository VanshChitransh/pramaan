# v3 (asymmetric veto) replay: NOT held-out

All rows come from saved model readings ($0, no new Gemini calls). test2 was seen when v2 was scored and the old set was used to build v2, so none of these numbers is held-out. The held-out result is eval/results/test2/REPORT.md (v2).

## test2 (7 cases)

| System | Caught | False alarms | F1 [95% CI] | Accuracy | Coverage | Deviations flagged: checked proof / possible |
|---|---|---|---|---|---|---|
| ours_v1 | 26 of 32 | 1 | 0.881 [0.8, 0.923] | 0.854 | 0.757 |  |
| ours_v2 | 26 of 32 | 1 | 0.881 [0.8, 0.923] | 0.854 | 0.799 |  |
| b1 | 29 of 32 | 2 | 0.921 [0.85, 0.964] | 0.854 | 0.84 |  |
| ours_v3 | 30 of 32 | 2 | 0.938 [0.85, 0.983] | 0.861 | 0.84 | 35 / 2 (of 37 DEVIATES rows output) |

## old_test_plus_hidden (11 cases)

| System | Caught | False alarms | F1 [95% CI] | Accuracy | Coverage | Deviations flagged: checked proof / possible |
|---|---|---|---|---|---|---|
| ours_v1 | 40 of 53 | 1 | 0.851 [0.615, 0.973] | 0.788 | 0.653 |  |
| ours_v2 | 50 of 53 | 2 | 0.952 [0.921, 0.98] | 0.798 | 0.756 |  |
| b1 | 52 of 53 | 3 | 0.963 [0.924, 1] | 0.824 | 0.803 |  |
| ours_v3 | 52 of 53 | 3 | 0.963 [0.939, 0.989] | 0.803 | 0.772 | 54 / 3 (of 57 DEVIATES rows output) |

## old_dev (5 cases)

| System | Caught | False alarms | F1 [95% CI] | Accuracy | Coverage | Deviations flagged: checked proof / possible |
|---|---|---|---|---|---|---|
| ours_v1 | 18 of 21 | 0 | 0.923 [0.846, 1] | 0.881 | 0.821 |  |
| ours_v2 | 19 of 21 | 0 | 0.95 [0.846, 1] | 0.893 | 0.833 |  |
| b1 | 20 of 21 | 0 | 0.976 [0.929, 1] | 0.881 | 0.845 |  |
| ours_v3 | 19 of 21 | 0 | 0.95 [0.846, 1] | 0.893 | 0.833 | 25 / 0 (of 25 DEVIATES rows output) |

## What v3 changes (flag `asymmetricVeto`, now the default)
1. A check may still turn a model COMPLIES into NOT SURE, but never a model DEVIATES. A DEVIATES that fails the quote gate, the number rule, the code re-check or the maker rule is kept as DEVIATES with `verified: false` and `unverified_reason: "Possible deviation, check this: <failed check>"`, confidence ≤ 0.3.
2. Number rule relaxed: if not every number the model wrote is in its quote, it is enough that the claimed figure (first quantity, with its unit) is. Derived text like "6 spaces (14.3%)" no longer voids the answer.

## Where the gains come from (test2)
- The number rule recovers 3 deviations with checked proof (AT01 R12, PB01 R14, AT02 R06).
- The asymmetric guard adds 1 true deviation shown as "possible" (GT02 R01, maker vs our or-equal reading) and 1 false alarm shown as "possible" (AT02 R07, scanned page; Flash makes the same false alarm).
- Of the 30 true deviations caught on test2, 29 come with checked proof and 1 is "possible". Of the 2 false alarms, 1 is "possible" (AT02 R07) and 1 is checked (PB02 R01: "preferred vendors" read as a closed list; Flash makes it too).
- Old test+hidden: of 52 true deviations, 50 have checked proof and 2 are possible (SB05 R11, GN04 R02). Of 3 false alarms, 1 is possible: TX04 R05, the one case where code's veto was right (80 °C rise ≤ 115 °C). v3 now shows it as a possible deviation instead of NOT SURE. That is the price of the policy, and it is visible.

## How to say it
"On the 7-case set, 37 deviation flags: 35 come with checked proof (quote on the page, number in the quote), 2 are marked 'possible deviation, check this'." Not held-out: test2 had been scored before v3 existed, and the rule changes were chosen after reading v2's misses on it.

`asymmetricVeto` defaults to on: the replays never caught fewer deviations than v2, and accuracy and coverage were equal or better on all three sets. The v1 and v2 code paths are pinned to `asymmetricVeto: false` in eval/test2.ts (v1check still 858/858). The held-out number remains v2's (eval/results/test2/REPORT.md).
