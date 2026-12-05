## Method

**What runs.** `npx tsx eval/discovery.ts run` → for each case: the failing submittal as discovery sees it is built from
the answer key (every key row, with its expected verdict; DEVIATES rows = what the alternative must fix) plus every
checkable numeric row of the spec's real cached reading (eval/results/readings/spec/, e.g. "Standby kW Rating 500 kW"),
because the engine's real result carries all spec rows and the query uses them after the failing ones. Equipment type,
named makers and "or equal" come from that same cached reading. Then `discoverAlternatives()` runs with **no `check`**:
two Exa searches → rank → download the top 8 → code screen → ≤ 3 candidates marked `unverified`.
"Before" = the old code path, reproduced in the eval file: one open query (old term builder), old ranking, top 3, no screen.

**Judge (independent of the screen).** `dump` saves page count + first ~700 characters of pages 1–2 of every URL
either method would send to the engine (texts.json). Each URL was then labelled by reading that text (labels.json):
- `datasheet` — product literature whose job is to give the ratings of ONE product line (data sheet, spec sheet,
  technical data, one-line selection/application guide, product brochure with a ratings table). NOT: a specification
  section, a manual, a multi-line catalogue / product guide, a marketing overview with no ratings, a URL that would not download.
- `type_ok` — the equipment family the spec asks for (a switchgear document for a switchboard spec is NOT ok).
- `oem` — the manufacturer's own literature (any host). A distributor's re-typed sheet is not.
- `good` = all three. hit@3 = at least one `good` among the ≤3 candidates; precision = good / candidates.
- `fit_note` — whether the size/frequency obviously suits the case (e.g. a 200 kW or 50 Hz set for a 500 kW 60 Hz spec);
  NOT used in the headline numbers because the engine is what decides fit, but listed under "what's weak".
**Not blind.** The labeller (this agent) also wrote the screen and had seen the run output. The rules above were
fixed before labelling and each label was written from the dumped text, one URL at a time, but this is a single,
non-blind reader. labels.json is one line per URL with a note; a second reader should re-check it.

**Gemini estimate for stage 2.** Per candidate: that case's measured pass-2 cost on its own submittal
(eval/results/readings/ours/<case>.json `pass2_usd`), scaled by (spec pages + candidate pages) / (spec pages + submittal pages).
Spec readings are already cached, so they cost $0. Rough: the engine's cost is mostly spec-row × page tokens.

**Run the engine stage** (needs the owner's Gemini approval):
`PRAMAAN_ALLOW_GEMINI=1 npx tsx eval/discovery.ts run --check` — replays each original submittal through the engine
at $0 to get its real DEVIATES rows, then runs the same compliance check on each candidate; `alternatives` in
runs/<case>.json then holds the verified ones.

## Secondary check: does the size / fuel / frequency obviously suit the case? (judgement, not in the headline)
Counting only good candidates whose label has no `fit:` problem (e.g. a 200 kW, 50 Hz, gaseous or mobile set for a
500 kW 60 Hz diesel spec; a liquid-filled or VPI transformer for a cast-coil spec):
- before: 16/45 candidates (36%), at least one in 10/15 cases
- after: **29/42 (69%)**, at least one in **14/15** cases (the miss: TX03, cast-coil 1500/2250 kVA — only HPS VPI / 5 kV-class
  literature came back because the spec's named makers are HPS, ABB and makers we don't map).
This is what stage 2 (the engine) would test properly.

## What's weak (read before quoting the numbers)
1. **Not held-out.** The screen rules, query terms and OEM list were tuned while looking at these same 15 cases
   (e.g. the line-card rule was added after TX03 surfaced an ABB line card). Treat 100% / 93% as dev numbers.
2. **Found ≠ fixes.** Stage 1 only says "a real datasheet of the right type was sent to the engine". Whether it
   COMPLIES with the failing rows is stage 2 (Gemini) and not run yet. Expect many "no verified alternative" answers:
   e.g. GN01/GN02/GN05 need 8+ cylinders, and most 500 kW sets in the results are 6-cylinder.
3. **Single non-blind labeller** (see Method).
4. **Slow / blocking hosts.** Hammond's document server timed out on several PDFs (TX03 took ~30 s and lost 3 candidates);
   Larson Electronics answers 403; two Schneider catalogues exceed the 20 MB download cap.
5. **The 40-page cap costs recall.** ABB's ReliaGear SB technical guide (76 pp, a real one-line guide) is screened out.
6. **Makers we don't map** (LS/LG, Jinpan, Rex Power, Stewart & Stevenson, Waukesha-Pearce) never get a makers'-sites
   query; only the open query can find them.
7. **Cost of stage 2 is an estimate**: $1.67 (each case's own pass-2 cost × candidates) to $2.49 (scaled by pages).

## Run log
Exa used by this eval: 71 searches × $0.007 = **$0.497** (incl. the "before" baseline queries and 3 query revisions).
Gemini: $0.

## Stage 2 in plain words (run 2026-12-05, approved by the orchestrator)
- **Ran 11 of 15 cases** (SB01–SB05, GN01–GN06). TX02–TX05 were NOT run: the hard stop (no check may start if the
  Gemini ledger + $0.30 could pass $23.40) tripped at $23.13. Checks ran one at a time so each saw the updated ledger.
- **1 of 11 cases got a verified alternative:** GN04 (VA spec, PRIME 500 kW / 625 kVA; the submitted Cummins DFEK is
  500 kW STANDBY = 455 kW prime). Suggested: Caterpillar C18 technical spec sheet TSS-DM9831-02, page 1 says
  "Rating Type: PRIME … 500 ekW/ 625 kVA". Both failing rows COMPLIES with verified quotes. Caveat the engine itself
  wrote: "offered figure does not state the continuous basis" — a human should confirm prime vs continuous.
  Its `model` is the datasheet's own first line ("500 ekW/ 625 kVA"), because the engine names no model — weak as a label.
- **33 candidates checked:** 1 fixes every failing row; 18 DEVIATE on at least one failing row (e.g. 6-cylinder sets
  where the spec wants 8+, front-access or NEMA 3R switchboards); 14 are NOT_SURE / MISSING on a failing row
  (the datasheet is silent: future spaces, mimic bus, finish paint, day tank, cranking cycle are order options,
  not catalogue facts).
- Across all 186 (candidate × failing row) lookups: COMPLIES 39, DEVIATES 28, MISSING 42, NOT_SURE 37,
  **no matching row in the candidate's review 40 (22%)** — the engine lists rows per review, so some failing
  requirements never come up for a new datasheet, or the article+attribute matcher misses them.
- **Two discovery bugs found by this run and fixed before the counted rerun** (see AGENT_LOG [bug]): failing rows
  were matched by per-review row number, and the engine never returns a model so nothing could ever be kept.
  The first, pre-fix attempt ($0.68, SB01–SB04) is discarded.

## What's weak in stage 2
1. 4 of 15 cases (all transformers) not run — budget.
2. 22% of failing-row lookups had no counterpart row; a candidate check that is told "answer exactly these
   requirements" (an engine option) would fix that and would be cheaper. Needs an engine change (not my file).
3. A real datasheet rarely proves project options (spaces, mimic bus, paint, tanks), so "fixes every failing row"
   will stay rare for switchboards; a softer output ("fixes the hard ratings, options to confirm with the vendor")
   would be more useful — not built.
4. Identity from "OEM domain + first line" is honest but crude.
5. Stage 2 searched with the engine's replayed result (its own DEVIATES rows and row wording), so its queries — and
   some candidates — differ from the stage-1 run that was labelled. Stage-1 precision does not describe stage-2's set exactly.

## Spend, stage 2
Gemini ledger $20.65 → $23.13 = **$2.48** by this agent: $1.80 counted rerun (33 checks, some served from the
check cache at $0) + $0.68 discarded pre-fix attempt. Exa for stage 2: 32 more searches; this agent's Exa total $0.721.
