<img src="web/public/brand-p.svg" alt="Pramaan logo: a P with a four-point spark cut into it" height="72">

# Pramaan

**Checks a construction submittal against the spec, then tells you what a miss costs in days and dollars. Every answer comes with a quote and a page you can check.**

Pramaan means "proof" in Sanskrit.

- Live site: https://usepramaan.vercel.app
- MCP server (for Amber or any MCP client): `https://usepramaan.vercel.app/api/mcp`
- Demo video (under 5 min): {{VIDEO_URL}}
- Deck (PDF): [deck/pramaan-deck.pdf](deck/pramaan-deck.pdf)
- Kaya AI Grand Challenge, Track 03 (Vertical Agents), Students division. Team Helios.

### Try it in 30 seconds

1. Open https://usepramaan.vercel.app and click **Try a sample**. It loads a saved real run, so it is instant and free.
2. Read the review decision at the top (Approved / Approved as noted / Revise and resubmit / Rejected, with numbered comments), then click any quote in the table. The PDF opens at the cited page, and the panel says whether our quote check found that text there.
3. Open the **Accuracy** page (`/accuracy`) for the eval and the full list of rows we got wrong.
4. Or upload your own spec section and data sheet (PDF, up to 20 MB and 60 pages each). A run takes 1 to 3 minutes.

---

## What it does

Four specialists, run in a chain. Each one is also its own MCP tool.

```
spec PDF + submittal PDF
  1. COMPLIANCE   check_submittal       every requirement: COMPLIES / DEVIATES / MISSING / NOT_SURE,
                                        with the spec quote + page and the submittal quote + page
  2. LEAD TIME    predict_lead_time     P10 / P50 / P90 weeks for that equipment, every figure sourced.
                                        No source, no number (NOT_SURE)
  3. RISK         assess_delivery_risk  CPM on the project schedule: need-on-site date, float,
                                        arrival vs need date, days the milestone slips, cost of that slip
  4. ALTERNATIVES find_alternatives     when something fails or is too slow: search for real datasheets,
                                        run each one through the SAME compliance check. Not verified, not shown
  all four        run_pipeline         + a review decision (Approved / Approved as noted /
                                        Revise and resubmit / Rejected, numbered comments; code only)
```

The point of the chain: a "deviates" on its own is just a red cell. Pramaan follows it through. One failed submittal means a resubmittal (we use 21 days, the median review time in one integrator's logs [5]). That pushes the arrival date. CPM says whether float absorbs it or the energization milestone moves. Only days the milestone actually moves are priced.

Example on our sample 60 MW schedule (a fictional project, `data/schedule.json`, run with `npx tsx scripts/risk.ts --deviates=MVS`):

- The planner ordered on today's market P50 lead times, so MV switchgear (critical path, 0 days of float) lands exactly on its need date at P50. A failed submittal adds 21 days, so energization slips 21 days, and its chance of slipping at all is 54% (CRITICAL).
- Those 21 days cost **up to $9.8M** at $466,849 a day. That rate is the upper end: STL Partners says delay costs a typical 60 MW US data center "as much as" $14.2M a month [1].
- The same 21 days on the low-voltage switchgear cost **$0**, because it has 169 days of float. Telling those two apart is the job of the risk step.
- The ATS is "late but safe": ordered on a vendor's 16-week quote (market P50 is 21), at P50 it lands 35 days after its need date, but float absorbs it and the milestone holds.
- Taken together (seeded Monte Carlo over all items), the milestone slips in about 73% of runs if lead times are independent, 50% if they move together. Generators are the other big risk (HIGH, 37%).

## Why you can trust it: the model proposes, code verifies and can veto

One Gemini Flash call reads both PDFs and proposes a verdict for each requirement, with a quote and a page for each side. Then code checks the work:

| Check (code, not the model) | What happens when it fails |
|---|---|
| **Quote gate.** Is the quote really on the cited page? Is the number inside its own quote, with its unit? Text is normalized first (whitespace, ligatures, broken hyphens, and degree sign variants, because another team's tool read 115 °C as 1150 °C) | A COMPLIES or DEVIATES becomes NOT_SURE: "evidence not found on the cited page" |
| **Number re-check.** When both values parse as the same kind of quantity (A vs kA, kW vs kVA kept apart, NEMA enclosure types as feature sets), code computes the verdict itself | Code and model disagree: NOT_SURE, both readings shown |
| **Silence re-check.** Before we say MISSING, code searches the submittal text for the property | Found a line: NOT_SURE, with that line |
| **Standards and makers.** A standard counts only in a listing or compliance sentence. "Or approved equal" with an unlisted maker is never COMPLIES | NOT_SURE |
| **Arithmetic.** Dates, CPM, money: all code, with the anchors written out (when does the lead-time clock start, which date is "late") | n/a |

Plus:
- **Nothing from model memory.** No product, lead time, price or source comes from what the model remembers. Alternatives must be real PDFs that pass the same check, with the maker and model printed in them.
- **NOT_SURE is a real answer.** The Kaya brief says "not sure, check with a human" beats a confident wrong answer. We agree. But we also report **coverage** (how many rows got a real answer), so "not sure" can't hide a useless tool.
- **Confidence comes from evidence** (quote match quality, code agreement), never from the model rating itself.
- **Clauses a data sheet can never prove** (installation, field tests, warranty) are listed separately as "not checkable from a data sheet", not counted as MISSING.

## Accuracy

Everything here is reproducible from `eval/`. Raw outputs of every system are in `eval/results/raw/`. How to read the numbers: [docs/learn/eval.md](docs/learn/eval.md).

**Our test set.** 16 cases, 277 graded rows, built from real public owner specs (UFGS, VA, University of Houston, Texas State, SMU, UBC, Northwestern) and real manufacturer data sheets (Siemens, IEM, Cummins, Cat, Generac, Prolec GE, Hammond, ABB). Some data sheets have values changed on purpose; those PDFs are marked `SYNTHETIC-ALTERED`. Split: 5 dev cases (we tuned on these), 8 test, 3 hidden. The config was frozen before any test or hidden case ran (`eval/results/FREEZE.json`).

**New test set: 7 cases, 32 real problems, nothing had seen it (the headline).** One run after the v2 code was frozen (`eval/results/FREEZE_v2.json`), new makers and spec sections, key re-labelled blind. Report: `eval/results/test2/REPORT.md`.

| System | Caught (of 32) | False alarms | F1 [95% CI] | Coverage | Yes/no answers checkable on the cited page | $ per case | Mean time |
|---|---|---|---|---|---|---|---|
| **Pramaan v2** (frozen; Tesseract OCR + gentler re-check) | **26** | 1 | 0.88 [0.80, 0.92] | 80% | 99% | $0.165 | 79.5 s |
| Pramaan v1 (first engine, same reading) | 26 | 1 | 0.88 [0.80, 0.92] | 76% | 100% | $0.162 | 73.1 s |
| Gemini Flash, both PDFs, one prompt | 29 | 2 | 0.92 [0.85, 0.96] | 84% | 97% | $0.054 | 72.8 s |

On this set v2 did not beat the plain model at catching problems. What v2 added is answers (76% to 80% of rows) while keeping 99% of yes/no answers checkable. On scanned pages, 5 of 169 decisions rested on Tesseract's OCR and 2 on the model's own reading.

**After the fix (scored on documents we'd already seen; not a fair test).** Pramaan v3, now the default, never lets a check hide a deviation the model found: an unproven one is shown as "possible deviation, check this". Replayed on the same set: 30 of 32 caught, 2 false alarms, 37 rows flagged (35 checked + 2 possible), coverage 84%, 98% checkable. The rule was chosen after reading v2's misses, so this is not held-out (`eval/results/test2_v3_replay/REPORT.md`).

**First test set, v1 (8 test + 3 hidden cases, 193 rows, 53 real deviations).** Kept as published. 95% intervals are bootstrap by case.

| System | Deviations F1 [95% CI] | Precision | Recall | 4-class accuracy | Coverage | Yes/no answers whose quote we couldn't find on the cited page | $ per case | Median time |
|---|---|---|---|---|---|---|---|---|
| **Pramaan** | **0.85** [0.61, 0.97] | 0.98 | 0.76 | 0.79 | 65% | 0.0% | $0.229 | 68.2 s |
| Gemini Flash, both PDFs, one prompt | 0.96 [0.92, 1.00] | 0.94 | 0.98 | 0.82 | 80% | 10.2% | $0.057 | 86.1 s |
| Gemini Pro, same prompt (8 cases) | 0.87 [0.57, 1.00] | 1.00 | 0.76 | 0.72 | 70% | 16.7% | $0.857 | 425.3 s |
| Claude, same prompt (manual run) | not run | not run | not run | not run | not run | not run | not run | not run |
| Keyword checker (regex, no LLM) | 0.07 [0.00, 0.14] | 0.40 | 0.04 | 0.14 | 31% | 0.0% (it answers only 31% of rows, so this is not a win) | $0.000 | 0.2 s |

All LLM baselines get the same PDFs, the same prompt (`eval/baselines/PROMPT.md`), the same output fields, and are scored by the same code against the same key. We run our quote check on their quotes too, so the "couldn't find" column is measured the same way for everyone. It counts COMPLIES and DEVIATES answers only (a NOT_SURE is not a claim).

**What that column means, and what it doesn't.** It measures whether a person can check the answer by clicking through to the page. It does **not** measure whether the answer is right. We audited it (`eval/results/gate_audit.json`): of the plain model's 22 yes/no answers we couldn't check, 20 were on one scanned data sheet (SB03, an image with no text layer, which we can't read yet) and 2 were paraphrased quotes. Most of them were correct.

**Read the results together:**
- The plain model catches more deviations on the pooled held-out set. On the 3 hidden cases alone, ours is 0.97 vs its 0.94.
- Most of our gap is the scanned case. Leave out SB03 and we catch 40 of 44 deviations with 1 false alarm; the plain model catches 43 of 44 with 3.
- Where our checks overruled the plain model's reading, it was right 23 times and wrong 4 times. Causes: no OCR on the scanned page (15), our code re-check assuming the requirement was "=" when it was a max or min (5), paraphrased quotes (2), our maker and standard rules (1). Those are the v2 fixes.

**Where we're wrong.** Every one of our 41 wrong rows is listed on the site (Accuracy page, grouped by cause) and in `web/public/eval/results.json`, with what we said and why.

**AEC-Bench (someone else's exam).** AEC-Bench (Nomic AI, Apache-2.0) has 36 real submittal reviews with its own answer key and grader. With their grader (our TypeScript port of their script), on all 36 tasks, comparable to the paper, single run:

| System | Score (0 to 100) | "Approved" tasks passed |
|---|---|---|
| Pramaan | **21.1** | 0/8 |
| Gemini Flash, same prompt, no checks (our run) | 23.8 | 1/8 |
| Best agent in the paper (Sonnet 4.6 + tools) | 23.1 | |
| Best plain agent in the paper (Opus 4.6) | 17.1 | |
| Pramaan + review-decision layer (not held-out) | **30.1** | 2/8 |
| Gemini Flash + the same layer (not held-out) | 31.5 | |

The decision layer (Approved / Approved as noted / Revise and resubmit / Rejected, with numbered comments) moved us from 21.1 to 30.1. Plain Flash with the same layer gets 31.5, so the gain is the layer, not our reading, and the severity table was designed after seeing these tasks (`eval/results/aecbench-disposition/REPORT.md`). Our cost for all 36 (first run): $3.23. On the 28 tasks that have findings, ours and plain Flash both score 27.1. The difference is the 8 "approved" tasks, where one CANNOT_VERIFY line zeroes the whole task.

Caveats, said plainly:
- Our input is easier in one way: we give the engine the spec section's pages. Their agents had to find the section in a 650 to 1,000 page project manual, and they also got drawings and a sandbox.
- It is harder in another: we don't read drawings, so a few findings are out of reach.
- Their grader gives 0 on an "approved" task if you raise even one "can't verify". We keep NOT_SURE anyway, and lose those points on purpose: that's our 0/8.
- The tasks have been public since April 2026, so a model may have seen them.
- We found real problems in their key (for example a mirror whose own sheet says Type-430 steel, "approved" against a Type-304 spec). We still score against their key as published. Our notes: `data/aecbench/TRIAGE.md`.

**Did we grade our own homework?** Partly, so we checked it. A second labeller labelled all 277 rows blind, without seeing our key. Agreement: **Cohen's κ = 0.93** on the four verdicts, 0.98 on "is this a deviation?". All 13 disagreements were about when to say NOT_SURE; none was pass vs fail. We accepted 5 fixes before any test scoring (`data/review/AGREEMENT.md`). The second labeller was also an AI agent, not a human engineer.

## Evidence per specialist

| Specialist | Question | Result | How fair | Report |
|---|---|---|---|---|
| Compliance | Does it catch the real problems? | 26 of 32 caught, 1 false alarm (Flash alone: 29, 2 false alarms) | Held-out, one run after freeze | `eval/results/test2/REPORT.md` |
| Review decision | Does it make the reviewer's call? | AEC-Bench 21.1 to 30.1 (Flash + same layer 31.5) | Not held-out | `eval/results/aecbench-disposition/REPORT.md` |
| Lead time | Are its P10 to P90 ranges honest? | 72% of held-out quotes inside (34 of 47); 81% after tuning (38 of 47); 174 sourced rows, 31 publishers | 72% is held-out; tuning saw the holdout | `eval/results/leadtime/REPORT.md` |
| Schedule math | Is the CPM exact? | 11 of 11 textbook examples (213 of 226 numbers as printed, 13 documented source errors); 20 of 20 MS Project dates and slack | Exact | `eval/results/risk/REPORT.md` |
| Alternatives | Can it find a fix? | Right-type datasheet found in 15 of 15; 1 verified alternative in 11 cases, "no verified alternative" with reasons in the rest | Search tuned on these cases; 4 transformer cases not run | `eval/results/discovery/REPORT.md` |

## The honest redesign story

Our first engine was "the LLM only reads, code decides every verdict". On the 5 dev cases it caught **2 of 21** real deviations. A plain Gemini Flash call, given both PDFs and one fair prompt, caught **20 of 21**. Our rules were too clever: synonyms turned into NOT_SURE, a two-column table was read as unmarked options, a real 50 kA vs 65 kA failure got blocked by a "rating kind" rule.

But a plain model's answer is hard to audit. It gives a verdict and a quote, and you have to trust that the quote is on that page and that the numbers compare the way it says.

So we kept the model's reading and made every answer checkable. The model reads; code checks every quote is in the text of its page, re-computes every number it can parse, and turns anything it can't check into NOT_SURE. On dev (same saved readings, replayed through the new checks) that gives 20 of 21 deviations, 0 false alarms, and 0 COMPLIES or DEVIATES rows resting on a quote that isn't on its page. The decision is logged in `docs/AGENT_LOG.md` ("[redesign]"). We made it on dev only; the test and hidden cases were not touched until the freeze.

**What it costs today, on the held-out set.** It is a trade, and the numbers show it. The plain model's F1 is 0.96; ours is 0.85. Our precision is 0.98, our recall 0.76 against its 0.98, our coverage 65% against 80%. Running our checks on the plain model's exact saved readings gives F1 0.86, so the drop comes from the checks, not from a worse reading. The audit above says why: mostly a scanned page we can't read yet, and a code re-check that is too strict when it doesn't know the requirement's direction. In return, every yes/no answer we give can be checked by clicking: the quote, the page, and the math. v2 added OCR and a gentler re-check, developed on dev and measured once on a fresh held-out set (`data/cases2/`, results above): same catches as v1, more answers, still not ahead of the plain model on catching.

## Customer value

Only numbers we re-opened at the primary source (`data/value_numbers.md`, rows marked VERIFIED):

- Delay can cost a typical 60 MW US data center **up to $14.2M a month**, about **$467K a day** (STL Partners, 2025; "as much as", so upper end) [1].
- **More than half** of data center projects in 2025 slipped three months or more. Average equipment lead time globally is **33 weeks**, up 50% on pre-2020 (JLL 2026 outlook) [2].
- In one published case study, **only about 1 in 5** submittals were approved as first submitted, and over a third had to be revised entirely (Alves et al., ASCE, 2016) [3].
- In one integrator's 13 submittal logs, **1 in 4** reviews came back for resubmittal and the **median review took 21 days** (SubmittalKit, 2026; the author calls it a convenience sample) [5].
- Lead-time sources disagree a lot. Large generators: DPR says about 56 weeks [6], Skanska says over 100 weeks [7]. That is why we show a P10 to P90 range with every source, not one number.

What that means for a procurement manager: the check that takes a person close to an hour (45 to 60+ minutes per first-pass review, vendor-reported by Trunk Tools [8]) comes back in 1 to 3 minutes with a quote and page for every yes/no answer, and the same run tells them whether the miss actually moves energization.

Who else does this: Trunk Tools, Procore, Autodesk, Primepoint and Helonic check submittals and cite sources. We could not find any of them publishing measured accuracy, or linking a deviation to lead time and schedule cost. The table with a source for every cell is on the site (home page, "Who does what").

## Connect to Amber (MCP)

Amber, Claude, Cursor or any MCP client can call each specialist on its own or the whole chain. Inputs are HTTPS links to PDFs. Outputs are typed JSON (`core/schema.ts`), plus a short text summary.

Claude Code:
```bash
claude mcp add --transport http pramaan https://usepramaan.vercel.app/api/mcp
```

Cursor (`~/.cursor/mcp.json`) and other clients that take a URL:
```json
{ "mcpServers": { "pramaan": { "url": "https://usepramaan.vercel.app/api/mcp" } } }
```

Claude Desktop (Settings, Connectors, add a custom connector with the URL above), or through the `mcp-remote` bridge in `claude_desktop_config.json`. The website shows the same snippets in tabs, each with a copy button:
```json
{ "mcpServers": { "pramaan": { "command": "npx", "args": ["-y", "mcp-remote", "https://usepramaan.vercel.app/api/mcp"] } } }
```

Local stdio package (also takes local file paths; needs your own Gemini key). **npm publish pending**, so `npx pramaan-mcp` won't resolve yet. Until then build it from this repo: `npm --prefix mcp install && npm --prefix mcp run build`, then point your client at `node mcp/dist/cli.js`.
```json
{ "mcpServers": { "pramaan": { "command": "npx", "args": ["-y", "pramaan-mcp"], "env": { "GEMINI_API_KEY": "<your key>", "EXA_API_KEY": "<optional, for alternatives>" } } } }
```

Quick check from a terminal:
```bash
npx @modelcontextprotocol/inspector --cli https://usepramaan.vercel.app/api/mcp --transport http --method tools/list
```

Your own schedule: `assess_delivery_risk` takes `schedule_file` (CSV or Microsoft Project XML, inline or an https URL) with calendar or working days (`core/schedule_import.ts`, `core/calendar.ts`). Missing dates, loops or dangling predecessors come back as issues, never silent defaults. With no schedule it uses the fictional sample and says so.

Notes: a cold `check_submittal` takes about a minute, and some MCP clients time out at 60 s. We send progress notifications when the client asks for them, and results are cached, so a retry comes back in seconds. The sample pair is cached on the server and free.

## Run it locally

Needs Node 24 and a Gemini API key.

```bash
npm ci && GEMINI_API_KEY=<your key> npx tsx scripts/check.ts data/cases/specs/UFGS_262413_A__SYNTHETIC-ALTERED.pdf data/cases/submittals/SB01_Siemens_FCII__SYNTHETIC-ALTERED.pdf
```

That prints the requirement table for the demo pair. Other entry points:

| Command | What |
|---|---|
| `npx tsx scripts/risk.ts [--deviates=MVS]` | lead time + CPM risk on the sample schedule (no API key, no cost) |
| `npx tsx scripts/sample.ts` | the full chain on the sample, writes `web/public/sample/result.json` |
| `npx tsx mcp/serve-http.ts` | the MCP endpoint at `http://localhost:3333/api/mcp` |
| `npm --prefix web ci && npm --prefix web run dev` | the website (use `vercel dev` at the root for `/api`) |
| `npx tsx eval/run.ts score` | re-score every system from saved outputs ($0) |

Keys come only from the environment, or for local dev from a gitignored `.env` at the repo root (`GEMINI_API_KEY=...`, optional `EXA_API_KEY=...`), read by `core/keys.ts`. Every paid call is written to `.spend/ledger.jsonl` and hard-stops at a cap (`core/spend.ts`).

## Cost and speed per run

| Step | Cost | Time |
|---|---|---|
| Compliance, per case on the new test set (v2) | $0.165 | 79.5 s mean |
| Full chain on the website sample (compliance + 1 alternative checked), uncached | about $0.14 for compliance, $0.11 to $0.18 per run | about 80 s for compliance |
| Full chain on a scanned data sheet (SB03, Tesseract OCR, 1 candidate checked), uncached | $0.26 | 179 s |
| Anything already run (content-hash cache) | $0 | under 1 s |
| Lead time + CPM risk | $0 (code only) | under 1 s |
| Alternatives, per candidate data sheet checked | about $0.24 on a 132-row spec (measured once) | about 1 minute |

Model: `gemini-3.8-flash` ($0.75 / $3.75 per 1M tokens in / out). For comparison, the Gemini Pro baseline cost $0.857 per case. The live site has its own budget and per-IP limits (`api/_guard.ts`), so nobody can drain the key.

## Architecture

```
        browser (usepramaan.vercel.app)                     Amber / Claude / Cursor
              │  PDFs go straight to Vercel Blob                   │  MCP (JSON-RPC over HTTP, or stdio via mcp/)
              ▼                                                    ▼
   api/upload.ts  signed upload (PDF only, ≤20 MB)          api/mcp.ts  mcp-handler
   api/run.ts     POST starts a run (202 + id), GET polls   core/tools.ts  registerTools(): the 5 tools
              │                                                    │
              │        api/_guard.ts: live budget, per-IP limit, page caps (both paths)
              └────────────────────────────┬───────────────────────┘
                                           ▼
                                 core/pipeline.ts  run_pipeline
     ┌───────────────────────┬─────────────────────┬─────────────────────┬──────────────────────┐
     ▼                       ▼                     ▼                     ▼
 core/engine.ts          core/leadtime.ts      core/risk.ts          core/discovery.ts
 Gemini reads both PDFs  P10/P50/P90 from      core/cpm.ts:          Exa search → real PDFs
   → quote gate          data/leadtimes.csv    ES/EF/LS/LF, float,   → SAME engine, same
   (core/quote.ts)       (174 rows from        re-run with real      spec reading
   → number re-check     31 publishers)        arrival → slip → $    → keep only verified
   (core/units.ts,       < 2 publishers →      (data/schedule.json)
    core/compare.ts)     NOT_SURE
   → silence re-check
 core/pdf.ts    unpdf, text per page = ground truth for the quote gate · core/ocr.ts Tesseract for scanned pages
 core/disposition.ts review decision (code only) · core/montecarlo.ts seeded Monte Carlo over the whole network
 core/schedule_import.ts CSV / MS Project XML → schedule · core/calendar.ts calendar or working days
 core/llm.ts    Gemini calls, retries, cost per call · core/spend.ts hard caps · core/cache.ts content-hash cache
```

## Repo map

```
core/         the engine, lead time, CPM, risk, discovery, pipeline, MCP tools, schema (source of truth: core/schema.ts)
api/          Vercel functions: upload, run, mcp, guard
mcp/          the stdio npx package (pramaan-mcp)
web/          the website (Vite + React)
eval/         eval harness, baselines (eval/baselines/), results (eval/results/)
data/
  cases/      16 test cases: specs, submittals, answer key (key.jsonl, v2)
  cases2/     7 fresh held-out cases (the 32-problem test set), key re-labelled blind
  review/     blind re-label of the key, agreement (κ = 0.93)
  aecbench/   AEC-Bench adapter, triage notes, vendored tasks (Apache-2.0)
  leadtimes.csv, leadtimes_SOURCES.md, schedule.json, value_numbers.md, SOURCES.md
scripts/      CLIs: check, risk, sample, smoke, fill-numbers
deck/         the deck source (HTML) and PDF
docs/         BUILD_CONTEXT.md, AGENT_LOG.md (every decision, in order), learn/ (plain-English explainers per module)
```

## Tests

```bash
npm test                              # core, eval, data and script checks (vitest)
npm --prefix web test                 # website: copy rules, schema of the sample, accessibility (axe)
npx tsc --noEmit                      # types
python3 data/review/agreement.py      # recomputes the κ from the two label files
```

What they cover: CPM against the Hillier and Lieberman "Reliable Construction" textbook example (every ES, LS and float), the lead-time estimator against hand-computed golden values, the quote gate (including the degree-sign trap), units and NEMA types, the engine on saved readings ($0), the spend caps, the live guard, discovery with the network stubbed, every quote in the answer key sitting on its cited page, and the eval matcher.

## Limits and known weaknesses

- **Small test set.** 16 cases on 3 equipment types (switchboards, generators, transformers). The intervals are wide on purpose. Trust the interval, not the point.
- **We wrote the key.** Blind re-label helps (κ = 0.93), but that labeller was an AI, not a licensed engineer. Next step is a human PE checking the disputed rows.
- **Typed data sheets are easier.** 40 of the 73 deviations are planted on clean typed sheets.
- **Scanned pages (fixed).** v1 had no OCR, so scanned rows came back NOT_SURE. v2 checks quotes against Tesseract OCR of the page; the website labels those rows "Read from a scanned page". On a fresh scanned case all 19 quotes verified through OCR.
- **Code re-check too strict when the direction is unknown (fixed).** v1 assumed "=" in 5 held-out rows. v2 only re-checks when the direction is known.
- **Checks could hide a real deviation (fixed in v3, not held-out).** v3 keeps a model's DEVIATES that a check can't prove, shown as "possible deviation, check this". The review decision currently counts those as real deviations.
- **Pad-mount transformer lead times.** Our range held 12 of 20 held-out quotes. Utilities and data centers buy in two markets (one utility bid tab quoted 10 to 33 weeks; our range starts at 18), and we don't ask which.
- **Alternatives are rarely provable from a datasheet.** 1 verified in 11 cases. Project options (future spaces, paint, day tanks) are order choices, not catalogue facts, so we say "no verified alternative" with each candidate's failing requirement.
- **Word properties** (materials, features) keep the model's verdict when the quotes verify, at lower confidence. Code can only fully re-check numbers.
- **Lead-time data is thin.** Some types have one publisher or none (panelboards, busway, static transfer switches), so they come back NOT_SURE. Ranges held 72% of held-out quotes before tuning (the goal is 80%).
- **The schedule is a sample on the website.** Through MCP you can send your own schedule (CSV or MS Project XML; Primavera XER not supported). The website upload still runs risk against our fictional 60 MW schedule, and an uploaded item may not match any activity in it (a switchboard data sheet does not match the schedule's LV switchgear line). Then the risk step says NOT_SURE and why.
- **Resubmittal = review time only.** A failed submittal adds 21 days of review; the vendor's rework time is not added, which under-states it. Working-day calendars are supported for imported schedules; the sample uses calendar days.
- **$ per day is an upper end** ("as much as $14.2M a month").
- **Slow cold runs.** About a minute for a check, longer with alternatives. Each alternative costs about $0.24 to verify, so the live site checks 1 candidate.
- **One model vendor.** Gemini only, for now.
- **Privacy.** Uploads go to Vercel Blob at an unguessable but public link, set to expire after 2 days. PDFs are sent to Google's Gemini API to be read. Don't upload confidential documents to the demo.

## Sources

1. STL Partners, "Delays in data centre construction can cost developers as much as USD14.2 million per month", 27 Mar 2025. https://stlpartners.com/press/delays-in-data-centre-construction/
2. JLL, 2026 Global Data Center Outlook (newsroom), 5 Jan 2026. https://www.jll.com/en-ca/newsroom/global-data-center-sector-to-nearly-double-to-200gw-amid-ai-infrastructure-boom
3. Alves, Pestana, Gilbert, Hamzeh (2016), "Lean Principles for the Management of Construction Submittals and RFIs", ASCE, DOI 10.1061/(ASCE)EI.1943-5541.0000285. https://scholarworks.aub.edu.lb/server/api/core/bitstreams/f7ff8f2e-5517-4542-a22e-df42dc56aabb/content
4. AEC-Bench, Nomic AI, arXiv 2603.29199. https://github.com/nomic-ai/aec-bench
5. SubmittalKit, "Submittal resubmittal rates", updated 28 Oct 2026. https://submittalkit.com/learn/submittal-resubmittal-rates
6. DPR Construction, Q4 2026 Market Conditions Report, 3 Nov 2026. https://www.dpr.com/view/q4-2026-market-conditions-report
7. Skanska, Fall 2026 Construction Market Trends, supply chain. https://interactive.usa.skanska.com/fall-2026-construction-market-trends/supply-chain
8. Trunk Tools, TrunkSubmittal product page (vendor claim). https://trunktools.com/tools/trunksubmittal/

Every lead-time row has its own source in `data/leadtimes_SOURCES.md`. Every spec and data sheet has its URL and SHA-256 in `data/SOURCES.md`.

## Team

Team Helios: Vansh Chitransh, plus one teammate (to be confirmed).

## License

Code: MIT (see `LICENSE`). Documents in `data/` are not ours and keep their owners' terms: US federal specs (UFGS, VA) are public domain; university specs and manufacturer data sheets stay with their owners and are used here only as evaluation fixtures; AEC-Bench files are Apache-2.0 (Nomic AI). Details in `data/SOURCES.md`.
