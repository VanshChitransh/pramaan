# Held-out set test2: v1 vs v2 vs Gemini Flash

7 cases, 144 key rows, 32 DEVIATES. One run each, after FREEZE_v2.json. CIs: 95% bootstrap by case (n = 7, so they are wide).

| System | Deviations caught | False alarms | Precision | Recall | F1 [95% CI] | Accuracy | Coverage | Checkable yes/no answers (PDF text layer / + Tesseract OCR) | $/case | s/case |
|---|---|---|---|---|---|---|---|---|---|---|
| Pramaan v1 (frozen code path) | 26 of 32 | 1 | 0.963 | 0.813 | 0.881 [0.8, 0.923] | 0.854 | 0.757 | 1 / 1 | $0.162 | 73.1 |
| Pramaan v2 | 26 of 32 | 1 | 0.963 | 0.813 | 0.881 [0.8, 0.923] | 0.854 | 0.799 | 0.959 / 0.988 | $0.165 | 79.5 |
| Gemini Flash alone (B1) | 29 of 32 | 2 | 0.935 | 0.906 | 0.921 [0.85, 0.964] | 0.854 | 0.84 | 0.929 / 0.967 | $0.054 | 72.8 |

**Plain reading.** v2 does **not** beat plain Gemini Flash on this held-out set. It catches the same 26 of 32 deviations as v1 (1 false alarm); Flash alone catches 29 (2 false alarms). Accuracy is a three-way tie (0.854). What v2 bought over v1 is coverage (0.757 → 0.799 of key rows answered, 23 → 17 NOT SURE), not extra deviations. The CIs overlap heavily (n = 7 cases); F1 0.88 vs 0.92 is not a significant difference either way, but the point estimate favours Flash, and we report it as such.

**Where v2's 6 misses come from** (diagnosis after scoring; nothing was changed afterwards):
- 3 rows where the model said DEVIATES with the right value but its `submitted_value` held text not written in its own quote ("85kA at 480V Max", "6 spaces (14.3%)": 14.3% is the model's own arithmetic; one on the scanned AT02 page, where neither Tesseract's nor Gemini's transcription contained the value as written). The "value must be inside its quote" rule turns these into NOT SURE. This is the next thing to fix: check only the number the verdict rests on, not every number the model wrote.
- 1 manufacturer row (GT02 R01): our pass-1 spec reading says the spec allows an equal, the key says a single named maker with no substitutions; code's or-equal rule overruled a correct model DEVIATES.
- 2 rows Flash misses as well (GT01 R16 temperature-rise basis, AT03 R15 option vs standard exerciser).
So Flash catches 4 rows we miss (the 3 quote-rule rows + the maker row); we catch 1 Flash misses (GT02 R20, controller vs engine maker on the scanned page; Flash gave no row for it). Its 2 false alarms: PB02 R01 ("preferred vendors" read as a closed list, ours too) and AT02 R07 (scanned page).

**What is true and checkable:** every v2 yes/no answer rests on a quote found on its cited page: 162 of 169 in the PDF text layer, 5 in Tesseract's independent OCR of a scanned page, 2 only in Gemini's own transcription (labelled "model-read, weaker proof"). Flash's answers: 92.9% have their quote in the text layer, 96.7% counting Tesseract OCR; the rest can't be checked by anyone.

**Protocol notes.**
- v1 = the same saved model reading as v2, decided by the v1 code path (`noOcr` + `legacyRecheck`); those flags reproduce the frozen v1 outputs exactly on the old set (858 of 858 rows). Cost per case is the same reading, so v1 and v2 differ only by OCR (≈ $0.003 per scanned page; Tesseract is free).
- Freeze history: the run started under a first freeze with Gemini-only OCR. Before any output was opened, the orchestrator required independent OCR, so OCR became Tesseract-first; the first freeze is kept as `FREEZE_v2_superseded_gemini_ocr.json`, the new one is `FREEZE_v2.json`, and ours_v2 was re-decided from the first run's saved readings (`eval/test2.ts replay2`, $0). B1 and the primary readings come from that single run. The new freeze hashes only the compliance path; `core/pipeline.ts` and `core/tools.ts` (a `disposition` field added later by another agent) are not imported by the eval and cannot change a verdict.
- $/case includes the spec pass-1 reading split across cases sharing a spec; s/case is the mean wall time of the recorded run (+ Tesseract time for v2).
