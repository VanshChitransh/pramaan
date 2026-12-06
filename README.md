<img src="web/public/brand-mark.svg" alt="Pramaan logo: a P with a four-point spark cut into it" height="64">

# Pramaan

Pramaan checks a construction submittal against the project spec. You give it the spec section and the product data sheet as PDFs. It checks every requirement, shows the quote and page behind each answer, and then works out whether a failed item will delay the project and what that delay costs. *Pramaan* means "proof" in Sanskrit.

<table>
  <tr>
    <td><img src="docs/images/home.png" width="270" alt="Pramaan home page"></td>
    <td><img src="docs/images/sample.png" width="270" alt="A saved run: review decision Revise and resubmit, with counts of complies, deviates, missing and not sure"></td>
    <td><img src="docs/images/accuracy.png" width="270" alt="Accuracy page: 30 of 32 known problems caught, 2 false alarms"></td>
  </tr>
  <tr>
    <td>The home page</td>
    <td>A saved real run, with the review decision on top</td>
    <td>The accuracy page</td>
  </tr>
</table>

Live site: [usepramaan.vercel.app](https://usepramaan.vercel.app) · MCP server: `https://usepramaan.vercel.app/api/mcp` · Deck: [deck/pramaan-deck.pdf](deck/pramaan-deck.pdf)

Built for the **Kaya AI Grand Challenge**, Track 03 (Vertical Agents), Students division, by **Team Helios**.

## What it does

- **Checks every requirement.** Each one comes back as Complies, Deviates, Missing or Not sure, with the spec quote and page and the data sheet quote and page. Click a quote and the PDF opens at that page.
- **Writes the review decision.** Approved, Approved as noted, Revise and resubmit, or Rejected, with numbered comments you can copy or download.
- **Predicts the lead time.** A P10 / P50 / P90 range in weeks for that equipment, with a source for every figure.
- **Prices the delay.** It runs the critical path on the project schedule and tells you whether a late item moves the energization date, by how many days, and what those days cost.
- **Looks for a fix.** When an item fails, it searches for real data sheets of other products and runs each one through the same check. It only shows one that passes.
- **Says "not sure" when it can't prove an answer**, instead of guessing.

All of it runs on the website and as an MCP server, so Amber or any MCP client can call each step on its own or the whole chain.

## Why this matters

- Delays can cost a typical 60 MW US data center **as much as $14.2M a month**, about $467K a day. [STL Partners, 2025](https://stlpartners.com/press/delays-in-data-centre-construction/)
- More than half of data center projects in 2025 slipped three months or more, and average equipment lead time is **33 weeks**, up 50% on pre-2020. [JLL 2026 outlook](https://www.jll.com/en-ca/newsroom/global-data-center-sector-to-nearly-double-to-200gw-amid-ai-infrastructure-boom)
- In one published case study, only about **1 in 5** submittals were approved as first submitted. [Alves et al., ASCE, 2016](https://doi.org/10.1061/(ASCE)EI.1943-5541.0000285)
- In one integrator's logs, the median submittal review took **21 days**. [SubmittalKit, 2026](https://submittalkit.com/learn/submittal-resubmittal-rates)
- A first-pass review takes a person 45 to 60+ minutes (vendor-reported). [Trunk Tools](https://trunktools.com/tools/trunksubmittal/)

A wrong submittal is not just a red cell in a table. It means a resubmittal, a later delivery, and sometimes a later opening date. Pramaan follows it all the way through.

## Try it in a minute

Open [usepramaan.vercel.app](https://usepramaan.vercel.app) and click **Try a sample**. It loads a saved real run, so it is instant and free. Click any quote to open the PDF at the cited page.

To check your own documents, upload a spec section and a data sheet (PDF, up to 20 MB and 60 pages each). A run takes 1 to 3 minutes.

To see the schedule math with no API key and no cost:

```bash
npm ci
npx tsx scripts/risk.ts --deviates=MVS
```

On the sample 60 MW schedule, one failed submittal on the medium-voltage switchgear (0 days of float) slips energization by 21 days, up to $9.8M. The same failure on the low-voltage switchgear costs $0, because it has 169 days of float.

## Architecture

```mermaid
flowchart LR
    W["Website"] -->|"PDFs"| B["Vercel Blob"]
    W -->|"start run, poll"| R["api/run.ts"]
    A["Amber / any MCP client"] --> M["api/mcp.ts: 5 tools"]
    R --> G["api/_guard.ts: budget, rate limit"]
    M --> G
    G --> P["core/pipeline.ts"]
    P --> C["Compliance check"]
    P --> L["Lead time"]
    P --> K["Schedule risk"]
    P --> X["Alternatives"]
    C --> LLM["Gemini Flash"]
    X -->|"Exa search, then the same check"| C
```

### One check, end to end

```mermaid
sequenceDiagram
    actor User
    participant Site as Website or MCP client
    participant Run as api/run.ts
    participant Eng as core/engine.ts
    participant Gem as Gemini
    User->>Site: spec PDF + data sheet PDF
    Site->>Run: start a run
    Run-->>Site: run id (poll for the result)
    Run->>Eng: check_submittal
    Eng->>Gem: read both PDFs, propose a verdict per requirement
    Gem-->>Eng: verdicts with quotes and pages
    Eng->>Eng: quote on the cited page? numbers re-computed? missing really missing?
    Eng->>Eng: review decision, lead time, critical path, cost of delay
    Run-->>Site: full result
    Site->>User: decision, table, quotes, days and dollars
```

1. The PDFs go straight to Vercel Blob, and the website starts a run and polls for it.
2. One Gemini Flash call reads both PDFs and proposes a verdict for each requirement, with a quote and a page for each side.
3. Code checks that work: the quote must be in the text of the cited page (Tesseract OCR for scanned pages), numbers are re-computed with their units, and a "missing" is re-searched in the submittal. Anything it can't prove becomes Not sure.
4. Code turns the verified rows into a review decision with numbered comments.
5. The lead-time model gives a P10 / P50 / P90 range from sourced data, and the critical path method checks it against the schedule: need date, float, days of slip and cost.
6. If an item fails, the alternatives step searches for real data sheets and runs each through the same check.

### How it fits together

- **The model reads, code decides what counts.** Every date, every piece of schedule math and every dollar figure is computed in code, never by the model.
- **One engine, two front doors.** The website and the MCP server call the same `core/` functions, so the results match.
- **Typed everywhere.** Inputs and outputs are Zod schemas in [`core/schema.ts`](core/schema.ts). MCP clients get the same shapes.
- **Cached and capped.** Results are cached by file content, so a repeat run costs $0. Every paid call is logged and hard-capped, and the live site has a budget and per-IP limits.

| Layer | Choice |
|---|---|
| Engine | TypeScript, Node 24 |
| Model | Gemini 3.8 Flash |
| PDF text and OCR | unpdf, Tesseract (tesseract.js) |
| Search for alternatives | Exa |
| Hosting | Vercel Functions and Vercel Blob |
| MCP | `mcp-handler` over HTTP, plus a local stdio package in [`mcp/`](mcp/) |
| Website | Vite, React and TypeScript |
| Tests | Vitest, axe-core for accessibility |

## How it avoids wrong answers

These rules are in code, outside the model, so no prompt can get past them.

- **Proof or Not sure.** A Complies or Deviates answer must quote text that is really on the cited page. If the quote isn't there, the answer becomes Not sure.
- **Numbers are re-checked.** When both values parse as the same kind of quantity (A vs kA, kW vs kVA kept apart), code computes the verdict itself. If code and model disagree, both readings are shown.
- **Missing means missing.** Before saying Missing, code searches the data sheet for the property.
- **Nothing from memory.** No product, lead time, price or source comes from what the model remembers. Alternatives must be real PDFs that pass the same check.
- **A possible problem is never hidden.** If the model finds a deviation that code can't prove, it is shown as "possible deviation, check this".
- **Confidence comes from evidence**, such as how well the quote matched, not from the model rating itself.

## How accurate it is

We tested it on 7 cases that development had not seen: real public specs and manufacturer data sheets, some with values changed on purpose, holding 32 known problems. A second reviewer re-labelled the answer key blind.

| | Caught (of 32) | False alarms |
|---|---|---|
| Pramaan | 30 | 2 |
| Gemini Flash, both PDFs, one prompt | 29 | 2 |

98% of Pramaan's yes/no answers come with a quote you can find on the cited page. The first run on these cases, with frozen code, caught 26 with 1 false alarm. After reading its misses we changed two rules (a possible problem is never hidden, and the number check looks only at the figure the verdict rests on) and replayed the same saved readings, which gave 30. On [AEC-Bench](https://github.com/nomic-ai/aec-bench), a public set of 36 real submittal reviews, Pramaan with its review-decision layer scores 30.1 with the benchmark's own grader, against 23.1 for the best agent in the paper.

Every report is in [`eval/results/`](eval/results/), and every row we got wrong is listed on the site's Accuracy page with the reason.

## Connect over MCP

Claude Code:

```bash
claude mcp add --transport http pramaan https://usepramaan.vercel.app/api/mcp
```

Cursor (`~/.cursor/mcp.json`) and other clients that take a URL:

```json
{ "mcpServers": { "pramaan": { "url": "https://usepramaan.vercel.app/api/mcp" } } }
```

Claude Desktop (`claude_desktop_config.json`), through the `mcp-remote` bridge:

```json
{ "mcpServers": { "pramaan": { "command": "npx", "args": ["-y", "mcp-remote", "https://usepramaan.vercel.app/api/mcp"] } } }
```

| Tool | What it does |
|---|---|
| `check_submittal` | Spec PDF + data sheet PDF in, one row per requirement out, with verdict, quotes, pages and confidence |
| `predict_lead_time` | Equipment type and size in, P10 / P50 / P90 weeks out, each with its sources |
| `assess_delivery_risk` | A schedule in (yours as CSV or MS Project XML, or the sample), arrival vs need date, float, slip and cost per item out |
| `find_alternatives` | Searches for real data sheets of other products and runs each through `check_submittal` |
| `run_pipeline` | All four in order, the same chain the website runs |

Inputs are HTTPS links to PDFs. A cold `check_submittal` takes about 80 seconds; results are cached, so a retry comes back in seconds.

## Run it

| For | You need |
|---|---|
| Engine, scripts, tests | Node.js 24 |
| A real check | A Gemini API key |
| Alternatives | An Exa API key (optional) |

Put the keys in a gitignored `.env` at the repo root, or in the environment:

```bash
GEMINI_API_KEY=...
EXA_API_KEY=...      # optional
```

Then:

```bash
npm ci
npx tsx scripts/check.ts <spec.pdf> <submittal.pdf>   # prints the requirement table
npx tsx scripts/sample.ts                             # the full chain on the sample
npx tsx mcp/serve-http.ts                             # MCP server at http://localhost:3333/api/mcp
npm --prefix web ci && npm --prefix web run dev       # the website (live runs need `vercel dev` for /api)
```

| Step | Cost | Time |
|---|---|---|
| Compliance check | about $0.165 | about 80 s |
| Lead time and schedule risk | $0 | under 1 s |
| Anything already run | $0 | under 1 s |

### Tests

```bash
npm test                 # engine, checks, schedule math, eval and scripts
npm --prefix web test    # website, including accessibility (axe)
npx tsc --noEmit         # types
```

The schedule math is tested against 11 published critical-path examples and against Microsoft Project's own dates and slack.

## Repository map

| Path | What it holds |
|---|---|
| [`core/`](core/) | The engine, the checks, lead time, critical path, risk, alternatives, the pipeline and the MCP tools |
| [`api/`](api/) | Vercel functions: upload, run, MCP and the guard |
| [`web/`](web/) | The website (Vite, React) |
| [`mcp/`](mcp/) | The local stdio MCP package |
| [`eval/`](eval/) | The eval harness, baselines and every report |
| [`data/`](data/) | Test cases, answer keys, lead-time data and the sample schedule, each with its sources |
| [`scripts/`](scripts/) | Command-line entry points |
| [`deck/`](deck/) | The deck, as HTML and PDF |
| [`docs/images/`](docs/images/) | Screenshots used in this README |

## Team

Team Helios:

- Vansh Chitransh
- Piyush Goenka
- Nishant Bhaleem

## Credits

- Pramaan uses Gemini for reading, Tesseract for OCR, Exa for search, and Vercel for hosting.
- The specs and data sheets in `data/` belong to their owners and are used only as test documents. US federal specs (UFGS, VA) are public domain. AEC-Bench is Apache-2.0 (Nomic AI). Every file's source is in [`data/SOURCES.md`](data/SOURCES.md).
- The website uses Anek, Mukta and Tiro Devanagari Hindi, all under the SIL Open Font License.
- Built with [Claude Code](https://claude.com/claude-code).

Code is MIT licensed (see [`LICENSE`](LICENSE)).
