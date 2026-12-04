# Answer-key agreement, held-out set test2 (independent blind review)

**Reviewer:** key-reviewer-2 agent (independent of the test-data / key author)
**Date:** 2026-12-04
**Scope:** all 144 requirement rows, 7 cases (2 generators GT01-02, 3 transfer switches AT01-03, 2 panelboards PB01-02)
**Reproduce:** `python3 data/review/agreement2.py` (copy of `agreement.py` pointed at `cases2/key.jsonl` and `review/reviewer_labels2.jsonl`)

## Headline numbers

| Metric | Value |
|---|---|
| Rows | 144 |
| Raw agreement (exact verdict, 4 classes) | **137 / 144 = 95.1%** |
| Chance agreement p_e | 41.5% |
| **Cohen's kappa, 4 classes** | **0.917** |
| Agreement on "DEVIATES vs not" | 140 / 144 = 97.2% |
| **Binary kappa, DEVIATES vs not** | **0.921** |
| Agreement counting the key's `acceptable_verdicts` | **141 / 144 = 97.9%** |
| 4-class kappa, acceptable verdicts counted as a match | 0.965 |

### Label distributions

| | COMPLIES | DEVIATES | MISSING | NOT_SURE |
|---|---|---|---|---|
| Key | 84 | 32 | 9 | 19 |
| Reviewer | 85 | 34 | 9 | 16 |

### Confusion matrix (rows = key, columns = reviewer)

| key \ reviewer | COMPLIES | DEVIATES | MISSING | NOT_SURE |
|---|---|---|---|---|
| COMPLIES | 84 | 0 | 0 | 0 |
| DEVIATES | 0 | 31 | 0 | 1 |
| MISSING | 0 | 0 | 8 | 1 |
| NOT_SURE | 1 | 3 | 1 | 14 |

Same pattern as the first set: **every disagreement involves NOT_SURE**. No COMPLIES-vs-DEVIATES and no COMPLIES-vs-MISSING disagreement. All 31 of the key's DEVIATES rows found blind except GT02 R20, which the reviewer marked NOT_SURE.

Binary kappa (0.92) is lower than in set 1 (0.98) because 3 of the 7 disagreements here are NOT_SURE (key) vs DEVIATES (reviewer): the reviewer was more willing to call a deviation when the evidence was "option not ordered" or "submitter took exception".

## Method

Same as `AGREEMENT.md`. Phase 1 used only `blind_cases2.json`, `blind_requirements2.jsonl` and the case PDFs; "phase 1 complete" was logged in `docs/AGENT_LOG.md` before `data/cases2/key.jsonl` was opened. `cases.json`, `data/scripts/**`, the test2 section of `SOURCES.md` and the test-data agent's test2 log entries were never opened. Each PDF was extracted with `pdftotext -layout`; every submittal was read in full and the spec context (project schedule, manufacturer lists, protection type) checked. Two submittal pages have no text layer (GT02 p3, AT02 p3); they were rendered at 110 dpi and read visually. 134 of 144 quotes were machine-checked as whitespace-normalised substrings of the cited page; the other 10 cite those two scanned pages.

Blind conventions: catalogue option listed but not ordered → NOT_SURE; value absent → MISSING; contractor-claimed "Comply" checked against the attached literature; WCR read from the specific-breaker column when the schedule says breaker protection with no fuses.

## Disagreements (7) and adjudication

| # | Row | Key | Reviewer | Acc? | Evidence | Adjudication |
|---|---|---|---|---|---|---|
| 1 | AT01 R18 SBT time delay | NOT_SURE | DEVIATES | **no** | p1 "Optional accessories None (group code G0)"; p5 "Pre and post signal time delay for selective load disconnect ... (specify ASCO Optional accessory 31Z)". Against: p5 standard feature "Selective load disconnect control contacts (two provided) which operate with time delay prior to and/or after load transfer" | GENUINELY_AMBIGUOUS. NOT_SURE is fine, but the key accepts COMPLIES and not DEVIATES, which is backwards: the explicit "31Z, not ordered" evidence supports DEVIATES more than COMPLIES. Fix proposed. |
| 2 | AT02 R07 UL 1008 3-cycle listing | NOT_SURE | MISSING | **no** | Scanned p3: fuse and specific-breaker WCRs only; "All Withstand and Closing Rating values are tested in accordance with UL 1008." No time-based / 3-cycle column | GENUINELY_AMBIGUOUS (MISSING vs NOT_SURE boundary). The key's acceptance of COMPLIES is not supported by any text. Fix proposed. |
| 3 | AT02 R20 in-phase monitor (5°, 2 Hz) | NOT_SURE | COMPLIES | yes | p5 "Inphase monitor to transfer motor loads, without any intentional off time"; 5° / 2 Hz window not stated | **KEY_RIGHT.** The row's attribute names the acceptance window and the submittal never states it. The reviewer's own note flagged this. |
| 4 | AT03 R14 engine cooldown delay | NOT_SURE | DEVIATES | **no** | Matrix p1 "Exception. Cooldown delay not provided." vs brochure p3 "Unloaded running time delay for engine cooldown – adjustable 0 to 60 minutes (Feature 2E)" | **KEY_RIGHT** under Pramaan's rule ("conflicting values in one document → NOT_SURE citing both"). The reviewer saw the conflict but let the submitter's exception govern. The key should still accept DEVIATES, since it already accepts COMPLIES, which is the weaker reading. Fix proposed. |
| 5 | GT01 R04 rating basis 3300 ft / 104 °F | MISSING | NOT_SURE | yes | p1 "Ratings are in accordance with ISO-8528-1 and ISO-3046-1 ... Obtain technical information bulletin (TIB-101) for ... site condition derates" | GENUINELY_AMBIGUOUS. The sheet gives a different basis plus a pointer; both labels defensible and accepted. |
| 6 | GT01 R19 skewed stator | NOT_SURE | DEVIATES | yes | p2 "Superior voltage waveform from a two-thirds pitch stator and skewed rotor." | GENUINELY_AMBIGUOUS. Literally a different feature (rotor vs stator skew), functionally the same purpose. Both accepted. |
| 7 | GT02 R20 controller built by engine manufacturer | DEVIATES | NOT_SURE | yes | p3 (scan) "Engine manufacturer Volvo"; p2 "Kohler designed controllers"; cover "APM402" | GENUINELY_AMBIGUOUS, leaning key. Literal text ("engine manufacturer") is not met; the spec's intent (written around Caterpillar, which makes both) may be the genset maker. Both accepted. |

**Tally:** KEY_RIGHT 2 · REVIEWER_RIGHT 0 · GENUINELY_AMBIGUOUS 5.

## Other observations

- **Rows where the key and reviewer cite different (both valid) pages:** AT02 R05, R15, R23; AT03 R05, R11; GT01 R08; GT02 R05. The reviewer often cited the submittal cover sheet, the key the manufacturer page. No fix needed, but a page-strict scorer would penalise one of the two.
- **Contractor "Comply" claims that are false** (AT03 R03 solid neutral, R08 Type 3R, R15 weekly non-programmable exerciser): both labellers caught all three. Good adversarial rows.
- **Scanned pages carry decisive values:** AT02 R06 (50 kA vs 65 kA required) and 9 GT02 rows are only on image pages. A text-only pipeline will miss them; the key expects OCR.
- **GT01 R16 (Class F rise):** both said DEVIATES. Note for a human reviewer: NEMA MG1 allows 130 °C rise at *standby* duty for Class F, so a generator engineer may argue the 130 °C standby figure complies. The key's acceptance of NOT_SURE covers this.
- **PB02 R01 ("preferred vendors" GE/Siemens, Square D offered):** both said NOT_SURE. "Preferred" is not an exclusive list.

## Recommended key fixes

In `data/review/proposed_key_fixes2.jsonl`. `key.jsonl` was **not** edited.

1. **AT01 R18** (medium): accept DEVIATES; COMPLIES should not outrank it.
2. **AT03 R14** (medium): accept DEVIATES alongside NOT_SURE and COMPLIES.
3. **AT02 R07** (low): accept MISSING; drop COMPLIES.

With fixes 1-3 the acceptable-match figure goes from 141/144 to 144/144.

## Caveat

Same as set 1: the reviewer is an AI agent, blinded and independent of the key author but not independent in kind. Requirement extraction (which rows exist) was not independently checked. A human PE spot-check of the 7 rows above, plus GT01 R16, would strengthen the claim.
