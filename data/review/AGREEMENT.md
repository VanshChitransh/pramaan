# Answer-key inter-annotator agreement (independent blind review)

**Reviewer:** key-reviewer agent (independent of the test-data / key author)
**Date:** 2026-12-04
**Scope:** all 277 requirement rows, 16 cases (5 switchboards, 6 generators, 5 transformers)

## Headline numbers

| Metric | Value |
|---|---|
| Rows | 277 |
| Raw agreement (exact verdict, 4 classes) | **264 / 277 = 95.3%** |
| Chance agreement p_e (from the two label distributions) | 32.7% |
| **Cohen's kappa, 4 classes** (COMPLIES / DEVIATES / MISSING / NOT_SURE) | **0.930** |
| Agreement on "DEVIATES vs not" (binary) | 275 / 277 = 99.3% |
| **Binary kappa, DEVIATES vs not** | **0.982** |
| Agreement counting the key's `acceptable_verdicts` as a match | **275 / 277 = 99.3%** |
| 4-class kappa when the key's acceptable verdicts count as a match | 0.989 |

Kappa above 0.80 is usually read as "almost perfect" agreement (Landis & Koch scale).

### Label distributions

| | COMPLIES | DEVIATES | MISSING | NOT_SURE |
|---|---|---|---|---|
| Key | 130 | 73 | 51 | 23 |
| Reviewer | 126 | 75 | 52 | 24 |

### Confusion matrix (rows = key, columns = reviewer)

| key \ reviewer | COMPLIES | DEVIATES | MISSING | NOT_SURE |
|---|---|---|---|---|
| COMPLIES | 126 | 0 | 0 | 4 |
| DEVIATES | 0 | 73 | 0 | 0 |
| MISSING | 0 | 0 | 48 | 3 |
| NOT_SURE | 0 | 2 | 4 | 17 |

The two labellers never disagree between COMPLIES and DEVIATES, or between COMPLIES and MISSING. Every one of the 13 disagreements involves NOT_SURE: one side said "can't decide" and the other gave a firm answer.

## Method

1. **Blinding.** Phase 1 used only `data/review/blind_cases.json` and `data/review/blind_requirements.jsonl`, which hold the requirement rows and spec quotes but no verdicts. The reviewer did not open `key.jsonl`, `cases.json`, `DEMO.md`, `data/scripts/**`, `docs/learn/test-data.md`, the test-data agent's log entries, or the case notes in `SOURCES.md`. "Phase 1 complete" was logged in `docs/AGENT_LOG.md` before `key.jsonl` was opened.
2. **Reading.** Every spec and submittal PDF was extracted with `pdftotext -layout`, one string per page. Each submittal was read in full. Spec context around each cited article was checked by grep where wording mattered, for example closed manufacturer lists, "or equal" clauses, and the enclosure requirement. SB03 page 1 is an image-only scan, so it was rendered at 110 dpi and read visually. It was labelled on its content and noted as "Scanned".
3. **Labels.** `data/review/reviewer_labels.jsonl` has one row per requirement: verdict, submitted value, page, verbatim quote, confidence and a note. Every non-null quote was machine-checked as a whitespace-normalised substring of the cited page's text. The one exception is the SB03 scanned page, which has no text layer.
4. **Conventions the reviewer chose blind.** A catalogue option that is listed but not selected was labelled NOT_SURE. A value that is not stated at all was labelled MISSING. Lower temperature rise was treated as better. Impedance tolerance follows the spec's ±7.5% (IEEE C57.12.00). Rounding-level differences were labelled COMPLIES, for example 751.8 A vs 752 A, where both are 625 kVA at 480 V.
5. **Statistics.** Cohen's kappa = (p_o − p_e) / (1 − p_e), where p_e = Σ_c (n_key,c · n_rev,c) / N². Reproduce everything above with `python3 data/review/agreement.py`, which uses the stdlib only, reads both JSONL files and also prints the disagreement list.

## Disagreements (13) and adjudication

"Acc?" means the reviewer's verdict is already in the key's `acceptable_verdicts`.

| # | Row | Key | Reviewer | Acc? | Key's reasoning | Reviewer's reasoning | Adjudication |
|---|---|---|---|---|---|---|---|
| 1 | SB02 R16 metering device | NOT_SURE | DEVIATES | yes | Treated as or-equal with an unlisted maker | Spec p4: "Square D Class 3020 PowerLogic Circuit monitor … **or equal by General Electric or Westinghouse**". The equal is restricted to two named makers. Submittal p1: "Siemens SENTRON PAC4200 power meter" | **REVIEWER_RIGHT.** This is a restricted-equal clause, not an open "or approved equal". |
| 2 | SB04 R01 main bus | NOT_SURE | DEVIATES | yes | Cover line "MDS-1 - 2000 A main distribution switchboard" conflicts with the table "1600 A", so flag it instead of resolving it silently | Read the cover line as the project tag and took the rating table "Main bus continuous rating 1600 A" | **KEY_RIGHT** under Pramaan's own rule ("conflicting values in one document → NOT_SURE citing both"). The reviewer missed the conflict. DEVIATES is a reasonable engineering reading because the table governs, and the key already accepts it. |
| 3 | GN02 R12 cooling ambient 122 °F | NOT_SURE | MISSING | yes | p2 "For ambient and altitude capabilities consult your Cat dealer." | No cooling ambient stated. The 120 °F figure is the combustion-air inlet limit, a different quantity | GENUINELY_AMBIGUOUS. Both are defensible and the key accepts both. |
| 4 | GN03 R12 block heater 2500 W/208 V | NOT_SURE | MISSING | yes | Option listed with no rating | Same evidence ("Engine Coolant Heater", p3, no wattage) | GENUINELY_AMBIGUOUS. |
| 5 | GN03 R16 main breaker 800 A T-M | NOT_SURE | MISSING | yes | Option with no rating | Same evidence ("Main Line Circuit Breaker", p3) | GENUINELY_AMBIGUOUS. |
| 6 | GN05 R17 critical silencer | COMPLIES | NOT_SURE | yes | p2 standard feature "Critical Silencer (Enclosed Units Only)" | The enclosure on p2 is "(If Selected)" and the submittal never selects one. The spec requires an enclosure (2.1.A "weatherproof enclosure"), but the submittal does not confirm one | GENUINELY_AMBIGUOUS, leaning NOT_SURE. No change needed because both verdicts are accepted. |
| 7 | TX01 R04 secondary 480Y/277 | NOT_SURE | MISSING | yes | p1 "LV BIL 30 – 60 kV." only | No secondary voltage listed | GENUINELY_AMBIGUOUS. |
| 8 | TX01 R12 loop feed | COMPLIES | NOT_SURE | yes | Standard feature "Radial & loop feed arrangements." | Both arrangements are listed and neither is selected | GENUINELY_AMBIGUOUS. The key's own TX01 R02/R03 call "listed among standard ratings" NOT_SURE, so the key is mildly inconsistent here. |
| 9 | TX01 R13 dead front | COMPLIES | NOT_SURE | yes | "Dead and live front type of HV terminals." | Both are listed and neither is selected | GENUINELY_AMBIGUOUS. Same point as #8. |
| 10 | TX02 R01 manufacturer | COMPLIES | NOT_SURE | yes | Prolec GE counts as "General Electric Company" | Prolec GE is a GE joint venture, not GE itself, so whether it qualifies is a human call | GENUINELY_AMBIGUOUS. |
| 11 | TX04 R18 sound ≤ NEMA TR 1 | MISSING | NOT_SURE | yes | No dBA value | Brochure p2 "Sound Level: Meets IEEE C57.12.01" cites a different standard with no value | GENUINELY_AMBIGUOUS. |
| 12 | TX05 R02 kVA 1500 | MISSING | NOT_SURE | **no** | Line card, no product | p4 "range from 316 up to 2499 kVA" covers 1500 kVA but selects no unit | GENUINELY_AMBIGUOUS. The key should also accept NOT_SURE, to match its own TX01 R02. |
| 13 | TX05 R03 primary 12.5 kV Δ | MISSING | NOT_SURE | **no** | Line card, no product | p4 "Primary voltage Up to 36 kV" | GENUINELY_AMBIGUOUS. Same as #12. |

**Tally:** KEY_RIGHT 1 · REVIEWER_RIGHT 1 · GENUINELY_AMBIGUOUS 11.

No disagreement involves a planted DEVIATES that one side missed. All 73 of the key's DEVIATES rows were found blind by the reviewer. The two extra reviewer DEVIATES (#1 and #2) are rows the key marks NOT_SURE.

## Other observations

- **Page citations:** on 4 agreed rows the key and the reviewer cite different pages, because each picked a different valid quote: GN03 R02, GN03 R14, GN05 R12 and SB05 R01. Both citations are valid, so no fix is needed.
- **SB03 (scanned):** the key and the reviewer agreed on all 17 rows using the scanned content. The key therefore expects the system to read (OCR) the scan, not to answer NOT_SURE for the whole page. Confirm this is intended. A text-only pipeline that cannot OCR would score MISSING or NOT_SURE on every SB03 row.
- **GN02 R04 (751.8 A vs ≥ 752 A):** both labellers said COMPLIES. A naive numeric comparator would say DEVIATES. This row is a good test of rounding tolerance, so make sure `core/compare.ts` handles it deliberately.

## Recommended key fixes

These are in `data/review/proposed_key_fixes.jsonl`. `key.jsonl` was **not** edited.

1. **SB02 R16:** make DEVIATES the expected verdict and keep NOT_SURE acceptable, because of the restricted-equal clause. Priority: medium.
2. **TX05 R02 and R03:** add NOT_SURE to `acceptable_verdicts`, to be consistent with TX01 R02/R03. Priority: low. This changes the acceptable-match figure from 275/277 to 277/277.
3. **TX01 R12 and R13 (optional):** make NOT_SURE the expected verdict and keep COMPLIES acceptable. This is for internal consistency only and does not change any score.

## Caveat (honest limits)

- The reviewer is an AI agent, not a licensed electrical engineer. It is independent of the key author because it was blinded, but it is not independent in kind, since both are LLM agents. A human PE spot-check of the 13 rows above would make the claim stronger.
- The reviewer saw the same `blind_requirements.jsonl` rows, so requirement *extraction* (which rows exist and what values they hold) was not independently checked. Only the verdicts were.
