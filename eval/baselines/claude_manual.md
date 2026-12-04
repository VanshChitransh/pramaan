# B3 "raw Claude" baseline: how to run it (manual, by a separate Claude Code agent)

The eval agent is itself Claude, so it must NOT produce this baseline (it has read the answer key). Run it in a **fresh**
Claude Code agent that has never seen `data/cases/key*.jsonl`, `data/review/`, `eval/results/`, `docs/learn/test-data.md`,
`data/cases/DEMO.md` or `data/scripts/case-defs.ts`.

## Brief to give the fresh agent (copy verbatim, fill in the case list)

> You are a baseline for an evaluation. Do NOT open any file other than the two PDFs named per case below and
> `eval/baselines/PROMPT.md`. Do not open data/cases/key*.jsonl, cases.json descriptions, data/review/, eval/results/,
> docs/, or data/scripts/. For each case: read the two PDFs fully (use the Read tool on the PDF; if a page is an image,
> read it as an image), then follow the instructions between `<!-- PROMPT START -->` and `<!-- PROMPT END -->` in
> eval/baselines/PROMPT.md exactly. Page numbers are 1-based PDF page indexes. Quotes must be copied verbatim.
> Write one file per case: `eval/results/claude_manual/<CASE_ID>.json` containing
> `{"model": "<your model id>", "latency_ms": <wall ms for this case, approximate>, "requirements": [ ... ]}`
> where each requirement has exactly the fields: article_ref, attribute, required_value, spec_quote, spec_page,
> verdict (COMPLIES|DEVIATES|MISSING|NOT_SURE), submitted_value, submittal_quote, submittal_page, reason.
> Use "" and 0 for empty fields. One pass per case, no revisions after you finish a case.

Cases (test split; hidden ones only after the orchestrator says the config is frozen):

| case | spec PDF | submittal PDF |
|---|---|---|
| SB02 | data/cases/specs/UH_262413_A__SYNTHETIC-ALTERED.pdf | data/cases/submittals/SB02_IEM_UL891__SYNTHETIC-ALTERED.pdf |
| SB03 | data/cases/specs/VA_262413_B__SYNTHETIC-ALTERED.pdf | data/cases/submittals/SB03_Siemens_SMP_scanned__SYNTHETIC-ALTERED.pdf |
| GN01 | data/cases/specs/UH_263213_A__SYNTHETIC-ALTERED.pdf | data/datasheets/Cummins_DFEK_500kW.pdf |
| GN03 | data/cases/specs/TXST_263213_A__SYNTHETIC-ALTERED.pdf | data/datasheets/Generac_SD500_0197160SBY.pdf |
| GN04 | data/cases/specs/VA_263213_PRIME__SYNTHETIC-ALTERED.pdf | data/datasheets/Cummins_DFEK_500kW.pdf |
| GN06 | data/cases/specs/VA_263213_STANDBY__SYNTHETIC-ALTERED.pdf | data/cases/submittals/GN06_Cat_D500GC__SYNTHETIC-ALTERED.pdf |
| TX01 | data/cases/specs/SMU_26C_A__SYNTHETIC-ALTERED.pdf | data/datasheets/GEV_padmount_3ph.pdf |
| TX02 | data/cases/specs/UH_261219_A__SYNTHETIC-ALTERED.pdf | data/cases/submittals/TX02_ProlecGE_padmount__SYNTHETIC-ALTERED.pdf |
| SB05 (hidden) | data/cases/specs/UFGS_262413_B__SYNTHETIC-ALTERED.pdf | data/cases/submittals/SB05_IEM_4000A__SYNTHETIC-ALTERED.pdf |
| GN05 (hidden) | data/cases/specs/UH_263213_A__SYNTHETIC-ALTERED.pdf | data/cases/submittals/GN05_Generac_SD500_no_p5__SYNTHETIC-ALTERED.pdf |
| TX04 (hidden) | data/cases/specs/NU_261200_DRY__SYNTHETIC-ALTERED.pdf | data/cases/submittals/TX04_HPS_castresin_T3__SYNTHETIC-ALTERED.pdf |

## Scoring (eval agent / anyone, $0)

```
npx tsx eval/run.ts import-claude eval/results/claude_manual test      # (or test+hidden after the freeze)
npx tsx eval/run.ts score
```
The importer validates each file against the same zod schema as B1/B2 (`eval/baselines/raw_llm.ts → OutSchema`);
a file that fails the schema is scored as an error (0 rows), not repaired. Scoring uses the same matcher, key and quote
gate as every other system. Cost is not metered for B3 (a Claude Code session has no per-call price we can log); it is
shown as $0 with that caveat.

## Fairness notes
- Same prompt text as B1/B2 (eval/baselines/PROMPT.md), same output schema, same answer key, same quote gate.
- Differences we cannot remove: Claude Code reads PDFs through its own tool (text + page images), not a native-PDF API
  call; it is an agent and may take several reads. Say so next to the number.
