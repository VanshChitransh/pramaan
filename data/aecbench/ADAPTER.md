# AEC-Bench adapter spec (for the Eval agent)

Goal: run the Pramaan compliance engine on AEC-Bench submittal-review instances and report **two** numbers:
- **A. Their score**: their verifier, all 36 instances. This is the only number that can sit next to 23.1.
- **B. Our score**: per-finding precision and recall on the USE subset, with a corrected answer key.

Already built: `data/aecbench/load.ts`, which provides `listInstances()`, `loadGt()`, `parseJsonl()` and `scoreTheirs()` (a line-by-line TS port of both `tests/test.sh` variants), plus `load.test.ts`. Triage and per-instance evidence are in `TRIAGE.md`, `selected.json` and `notes/<id>.md`.

## 0. Rules (from BUILD_CONTEXT, applied here)
- **Never run their `test.sh`, Dockerfiles or Python.** Use `scoreTheirs()`. If you doubt the port, read `raw/.../tests/test.sh` and add a case to `load.test.ts`.
- **AEC-Bench is a held-out test set.** Do not tune prompts, rules or unit tables while looking at these instances' outputs. Develop on our own cases (`data/cases/`). Run AEC-Bench once per engine version, and log every run (engine git SHA, model id, date, cost) in `eval/results/aecbench-<date>.json`. If you change the engine after looking at failures, say so in the results file and the README. This is exactly what Triora-style judges will ask about.
- **No per-instance code paths.** No hardcoded clause numbers, keyword lists or product names. The adapter must not read `gt.json` before producing output.
- **Contamination caveat:** the tasks have been public since Apr 2026, so Gemini may have seen them. Mention this next to the number.

## 1. Inputs per instance
1. `npx tsx data/aecbench/load.ts` shows `files=MISSING` on a fresh clone. To prefetch, download each URL in `selected.json → instances[].source_urls` to `data/aecbench/files/<path after /submittal-review/>` (205 MB total, gitignored). Plain `fetch` plus `writeFile` is enough; these are PDFs, never executed.
2. **Spec:** do not send the 651–1036-page manual. Slice `paths.spec_pages` (inclusive, 1-based, pre-located and checked) into a section PDF with `pdf-lib` (already a devDependency). Keep a page offset so cited pages map back to manual pages: `manual_page = slice_page + spec_pages[0] - 1`.
   - ponytail: the ranges are pre-located by hand (running header "SECTION xx xx xx" through END OF SECTION). Judges' own inputs will be section PDFs anyway. A section finder is not needed for the demo.
3. **Submittal:** `paths.submittal_pdf` as-is. Sizes run from 1 to 154 pages. Seven are over 25 pages (114, 154, 76, 49, 46, 36, 28). If the engine has a page cap, apply it the same way to every instance and report how many were truncated.
4. **Drawings:** ignored, because our product is spec plus datasheet. Known consequences: `hard-rejected-panelboard` (three-phase is only in E8.1/E8.2) and the water-closet set (drawing P001 schedules a tank toilet). Report this as a scope limit; do not hide it.
5. The item name for the engine: `product` and `spec_section` from `selected.json`. These are the same facts their prompt gives the agent, so this is fair.

## 2. Engine output → their JSONL (one line per Finding, one status per requirement)
| Our verdict | Their `status` |
|---|---|
| DEVIATES | `NOT_MET` |
| MISSING (spec requires it, submittal silent) | `CANNOT_VERIFY` |
| NOT_SURE (conflicting / unreadable / "or equal" unknown) | `CANNOT_VERIFY` |
| COMPLIES and no substitution flag | `MET` |
| COMPLIES and the submitted manufacturer ≠ the spec's Basis-of-Design manufacturer (but is listed or "or equal") | `MET_WITH_NOTE` |

- `spec_clause`: `Requirement.article_ref`, written **in the spec's own numbering style**: the article number exactly as printed (`2.01` in rees, `2.1` in uccs/wpl), then paragraph labels joined by dots and stripped of trailing periods and parentheses, giving `2.4.A.2.a.1`, `1.10.A.2.b`, `2.01.B.3`. Cite the **deepest** paragraph that contains the requirement's quote. This is a requirement on the extractor (tell the Compliance agent); it is also just correct citation.
- `requirement`: `Requirement.attribute`.
- `title`: `comparison_text` + ` | spec: "<spec quote>" (p.<manual page>)` + ` | submittal: "<quote>" (p.<n>)`, or ` | submittal: not stated` for MISSING. **No keyword stuffing**: the title is only our real evidence.
- `MET_WITH_NOTE` is decided **in code**: there is a manufacturer requirement whose BOD name differs from the submittal's manufacturer, and that manufacturer appears in the listed alternates or the spec allows "or equal". It is never an LLM judgement. Copper-instead-of-aluminum-style differences stay DEVIATES. We will lose `hard-equal-panelboard` 2.1.H.1 (GT = MET_WITH_NOTE) because of this; that is an accepted, honest loss.
- **Anti-gaming (important).** Their verifier is recall-only, and keywords are matched over **all** fields, including the status text: writing status "cannot verify" with a space itself hits a GT keyword. So an adapter that emitted every requirement under all four statuses, or padded titles with synonyms, would inflate the score. The adapter therefore emits exactly one line per Finding with the canonical underscore status, and never duplicates a requirement under parent clauses. State this in the README.
- **Document-level findings** (about 15 of 69 GT: "brochure not product data", "SDS", "installation manual", "incomplete package"): our engine scores them only if the extractor turns Part 1 "Product Data: …" submittal requirements into a `present` row. That is optional and a Compliance-agent decision. If it is not done, these GT rows are expected misses; report how many.

## 3. Score A: comparable to the paper
- For each of the **36** instances: `scoreTheirs(loadGt(inst), parseJsonl(ourJsonl)).reward`, then take the mean × 100.
- Single trial, same as the paper (§3: "we run a single trial… without averaging"). If budget allows, run 3 seeds and report the mean ± range, with the single first run as the headline.
- Also report the split: the mean on the 28 non-approved instances (verifier A) and the pass rate on the 8 approved ones (verifier B).
- **What it can be compared to:** 23.1 (Sonnet 4.6 + Nomic parse tools, the best published), 17.1 (best plain harness, Opus 4.6), and the full Table 2 row (15.0 / 19.0 / 11.8 / 19.0 / 17.1 / 16.7 / 6.5 / 23.1). Inputs differ: they gave agents the whole manual, the drawings and a sandbox, while we give a pre-sliced section with no drawings. Say this in one line next to the number. Slicing makes retrieval easier; dropping the drawings makes 2–3 findings unreachable.
- **Not comparable:** any number on the USE or MAYBE subsets. Never put a subset number next to 23.1.

## 4. Diagnostics to print per instance
found/total; for each missed GT row, the nearest line: clause ok?, status ok?, keyword hits (the same near-miss logic as `test.sh`); for approved instances, which of our lines caused the 0. Most expected losses are clause-depth mismatches (e.g. we say `2.04.F.1`, GT says `2.04.F`). Count them separately as "right finding, wrong clause string", so the results page can show "would score X with lenient clause matching". Label that variant as ours, not theirs.

## 5. Score B: ours (USE subset, 17 instances, 35 GT findings)
- **Corrected key:** create `data/aecbench/key_use.jsonl` with one row per expected issue on USE instances, as `{id, clause, attribute, expected: "DEVIATES"|"MISSING_OR_NOT_SURE"|"COMPLIES_NOTE", source: "gt"|"triage", evidence}`. Start from GT; add the "missed issues" in `notes/<id>.md` §6 **only where the note gives verbatim quotes on both sides**; remove nothing silently. Every added row needs a quote. Have Vansh spot-check 5 rows before the key is frozen, and log that he did.
- **Matching:** same instance, plus clause equal or one a dotted prefix of the other, **or** the attribute shares at least 1 content word with the key row. Verdict classes: DEVIATES ↔ DEVIATES; MISSING/NOT_SURE ↔ MISSING_OR_NOT_SURE; COMPLIES_NOTE ↔ COMPLIES.
- **Report:** recall (key rows found with the right class), precision (our DEVIATES/MISSING/NOT_SURE flags that match a key row ÷ all such flags), coverage (share of rows not NOT_SURE), and on the 2 approved USE instances a false-alarm count. Also report a strict variant that counts NOT_SURE as wrong whenever the key says DEVIATES. Precision on the raw GT is meaningless (GT is not exhaustive); do not report it.
- MAYBE instances: run them and report separately as "contested labels". DISCARD instances: run them only as part of Score A.

## 6. Cost and time estimate
The 9 spec sections total 64 pages (each is reused by 4 instances, so cache extraction per section: 9 extractions, not 36). The 36 submittals total 629 pages; 503 of them (80%) sit in the 7 long documents. With Gemini Flash and 2 extraction runs each, this should be well under $1. Check `core/spend.ts` before running and write the actual cost into the results file.

## 7. Output files
- `eval/results/aecbench-<date>.json`: `{engine_sha, model, date, scoreA: {all36, nonApproved28, approvedPass8}, scoreB: {...}, per_instance: [...], cost_usd}`
- `eval/results/aecbench-<date>/<id>.jsonl`: our raw output in their format, so anyone can re-score it with their own `test.sh` in Harbor.
