# MCP + Discovery: how Amber calls us, and how we suggest real products only

## The big idea (one line)

> **Amber speaks MCP → our 5 tools run the SAME code as the website → when something fails, discovery searches the web for real datasheets and runs each one through the SAME compliance engine. No verified datasheet → no suggestion.**

```
Amber (or Claude / Cursor)
  │  MCP = JSON-RPC 2.0 over HTTP (remote) or stdin/stdout (npx)
  ▼
core/tools.ts  registerTools(server)   ← ONE function, used by both transports
  ├── check_submittal       → core/engine.ts     (spec vs datasheet, row by row)
  ├── predict_lead_time     → core/leadtime.ts   (P10/P50/P90 weeks, sourced)
  ├── assess_delivery_risk  → core/risk.ts       (CPM on the schedule)
  ├── find_alternatives     → core/discovery.ts  (Exa → PDFs → same engine)
  └── run_pipeline          → core/pipeline.ts   (all of the above, in order)
        │
        ├── api/mcp.ts   remote:  https://usepramaan.vercel.app/api/mcp   (Vercel function)
        └── mcp/cli.ts   local:   npx pramaan-mcp                         (stdio, accepts file paths)
```

---

## 1. What MCP is

### Intuition (0 → 20)
**MCP is USB-C for AI tools.** Before USB-C every phone had its own charger. Before MCP, every AI app (Claude, Cursor, Amber) needed custom glue code for every tool. MCP is one standard plug: build the tool once, and any MCP-speaking agent can use it.

Kaya's agent Amber already speaks MCP. So "Amber uses Pramaan" means: Amber is given our URL, asks "what tools do you have?", and calls them. No custom integration, no fake "Amber API".

### The real protocol (20 → 70)
MCP is **JSON-RPC 2.0** messages. Three calls matter:

```
1. initialize    client: "I speak protocol version X, I'm Amber"   server: "I'm pramaan 0.1.0, I have tools"
2. tools/list    client: "what can you do?"                         server: 5 tools, each with a name, a description, and a JSON Schema for its inputs (+ output)
3. tools/call    client: {"name":"check_submittal","arguments":{"spec_url":"https://…","submittal_url":"https://…"}}
                 server: {"content":[{"type":"text","text":"summary…"}], "structuredContent": { …ComplianceResult… }}
```

- **`content`** is for the model to read (we put a short human summary there).
- **`structuredContent`** is typed JSON that matches the tool's `outputSchema`. Amber's code can parse it without guessing.
- **Input schemas come from zod.** The same `z.object({...})` validates the call at run time AND is turned into the JSON Schema that `tools/list` publishes. One source, no drift.
- **Descriptions are prompts.** The reader is another AI. So each description says *when* to use the tool, what the inputs must be (https PDF URLs), what comes back, how long it takes, and what "NOT_SURE" means.

### Under the hood (70 → 100)
- **Transport 1, Streamable HTTP (remote):** each JSON-RPC message is an HTTP POST to `/api/mcp`. We run **stateless**: no session, no Redis, each request stands alone. The reply can be plain JSON or a short SSE stream (that's how progress notifications travel before the final result).
- **Transport 2, stdio (npx):** the client launches `npx pramaan-mcp` as a child process and writes JSON-RPC lines to its stdin, reads replies from stdout. That's why **we never `console.log` in stdio mode**: stdout IS the wire; one stray log line corrupts the protocol. Logs go to stderr.
- **Same tools both ways:** `registerTools(server)` is called by `api/mcp.ts` (via `mcp-handler`) and by `mcp/cli.ts` (via `serveStdio`). One codebase.
- **Time limits:** Vercel lets our function run 300 s (Hobby max). Many MCP clients give up near 60 s. So tools send **progress notifications** (`notifications/progress`) when the client gives a `progressToken`; some clients reset their timeout on each one. `run_pipeline` is the slow one (several LLM calls); `check_submittal` is usually one or two.

---

## 2. How Amber (or a judge) connects

**Remote (nothing to install):**
- Claude Code: `claude mcp add --transport http pramaan https://usepramaan.vercel.app/api/mcp`
- Cursor (`~/.cursor/mcp.json`) or any client that takes a URL:
  ```json
  { "mcpServers": { "pramaan": { "url": "https://usepramaan.vercel.app/api/mcp" } } }
  ```
- Claude Desktop (`claude_desktop_config.json`; Desktop launches stdio servers, so `mcp-remote` bridges to the URL). Or Settings → Connectors → Add custom connector → paste the URL.
  ```json
  { "mcpServers": { "pramaan": { "command": "npx", "args": ["-y", "mcp-remote", "https://usepramaan.vercel.app/api/mcp"] } } }
  ```
- Amber in code: `new Client(...)` + `StreamableHTTPClientTransport(new URL("https://usepramaan.vercel.app/api/mcp"))`.

**Local (runs on your machine, accepts file paths, uses your own keys):**
```json
{ "mcpServers": { "pramaan": {
    "command": "npx", "args": ["-y", "pramaan-mcp"],
    "env": { "GEMINI_API_KEY": "<your key>", "EXA_API_KEY": "<your key>" } } } }
```
Claude Code equivalent: `claude mcp add pramaan -e GEMINI_API_KEY=... -e EXA_API_KEY=... -- npx -y pramaan-mcp`

### Why PDFs go in as URLs, not bytes
1. **MCP has no file type.** Tool arguments are plain JSON. A file would have to be base64 text.
2. **Base64 PDFs burn the caller's context.** A 5 MB spec is ~6.7 MB of base64 that Amber's LLM would have to emit token by token. Expensive and slow.
3. **Vercel caps request bodies at 4.5 MB.** Specs are often bigger.
4. **Amber already has URLs.** Procurement systems store documents and hand out links. The website uploads to Vercel Blob and passes the blob URL the same way.
5. **Safety:** we fetch the URL ourselves with guards (https only for the remote server, private/localhost hosts refused, `%PDF-` magic bytes, 50 MB cap, timeout). The local npx server also accepts file paths because it's your machine.

---

## 3. Discovery: how it avoids inventing products

### Intuition
When a submittal fails, a procurement manager's next question is "OK, what CAN I buy?". An LLM asked that will happily name a product that sounds right — and may not exist, or may not meet the spec. We never let the model name a product. We let **the web** name candidates and **our compliance engine** prove them.

### The flow (core/discovery.ts), as a tree
```
DISCOVERY = "find a real product that fixes the failing rows, and prove it"
├── 1. SEARCH (Exa, 2 queries, ~$0.014)                         ← code builds the queries, never the LLM
│     ├── open web:   "<type> <ratings> datasheet"   e.g. "Switchboards 65 kA 2000 A UL 891 480Y/277 datasheet"
│     └── maker sites: same + "product data sheet pdf", Exa includeDomains = OEM domains
│            ├── spec names makers ("Cutler-Hammer, GE, Square D, Siemens") → ONLY those makers' domains
│            └── spec names none → every OEM we list for this family (OEMS table: Eaton, Square D, Siemens, ABB,
│                GE Vernova, Cat, Cummins, Kohler/Rehlko, Generac, MTU, Vertiv, ASCO, Mitsubishi, Hammond …)
├── 2. RANK (code): PDF +2, OEM domain +1, spec's named maker +2, "data sheet" words +1, .edu/.gov −3, "section 26…/guide/manual/catalog" −1
├── 3. SCREEN (code, free — download the top 8 and read their text; NO LLM yet). Reject:
│     ├── > 40 pages (catalogue / design guide)          ├── a spec section (SECTION 26 xx xx + PART 1, or many "shall")
│     ├── an installation / O&M manual                   ├── wrong equipment type (a switchboard search returning a genset sheet)
│     ├── no text layer (scanned)                        └── maker not on the spec's CLOSED list (no "or equal")
│     then pick ≤ 3 survivors: listed makers first, more key ratings found in the text, ONE PER MAKER first
├── 4. VERIFY (the SAME compliance engine, SAME spec reading)  ← the only step that spends Gemini
│     keep ONLY IF maker+model appear verbatim in the PDF AND every failing row now COMPLIES with a verified quote
│       ├── "the same failing row" = same spec article + same attribute words (matchFinding). NOT the row number:
│       │   the engine numbers rows R01, R02… per review, so R06 in one review can be a different requirement in another
│       └── maker/model: the engine names no model, so identify() uses the OEM whose site served the PDF (its name must
│           be IN the PDF text) + the datasheet's first line, verbatim → `identity: "datasheet text"`
└── 5. RANK what survived: FIT first (fewest DEVIATES, most COMPLIES, coverage), THEN earlier arrival
      arrival = order date (explicit: today) + the alternative's own lead time (core/leadtime.ts), compared with the
      schedule's need-on-site date when the pipeline has one → `arrival.days_late_p50 / p90`
```
- **No datasheet retrieved and verified → no suggestion.** An empty list is a valid, honest answer.
- **Unverified is labelled, never suggested.** If the engine isn't run (no LLM budget, or in the $0 eval), candidates that passed the screen come back in `considered[]` with status `"unverified"` and the reason "compliance NOT checked — not a suggestion". `alternatives[]` stays empty.
- **"Or approved equal".** Spec lists makers and allows no equal → other OEMs are screened out before any spend. Spec allows an equal → other makers can be checked but the result says "Maker not among the spec's listed makers: an 'approved equal' needs the engineer's acceptance".
- **Audit trail:** every URL we looked at is returned in `considered[]` with its status, maker (if an OEM domain), page count and reason ("screened out before any LLM: 82 pages: a catalogue…", "could not retrieve a PDF: HTTP 403", "does not verifiably meet 2.3.B short-circuit current rating (DEVIATES)"). A judge can click every link.
- **Cost (measured):** 2 Exa searches = $0.014 per discovery; downloading + screening 8 PDFs is free and took a median of a few seconds (see eval/results/discovery/REPORT.md). Each candidate the engine checks is a full compliance pass (≈ $0.02–0.09 on our cases, ~$0.24 on the 132-row UH spec), so the screen is what keeps the bill down: it throws away catalogues and specs that used to reach the engine.

### How we measured it (eval/discovery.ts)
- **Cases:** the 15 cases in data/cases whose answer key has DEVIATES rows (the key's DEVIATES rows are what an alternative must fix). The spec's equipment type and named makers come from its real cached spec reading. $0 Gemini.
- **Judge:** every URL the old or new method would send to the engine was downloaded and its first-page text dumped (eval/results/discovery/texts.json); a human label per URL in labels.json says: is it a product datasheet? the right equipment type? published by the manufacturer? The judge is NOT the screen's code, so the screen can't grade itself.
- **Metrics:** hit@3 = share of cases where at least one of the ≤3 candidates is a real OEM datasheet of the right type; precision = share of all candidates that are. Before = the old single query + old ranking, top 3, no screen.
- **Result (2026-12-05, dev numbers — rules were tuned on these same cases):**

  | | before (1 query, no screen) | after (2 queries + screen) |
  |---|---|---|
  | hit@3: ≥1 real OEM datasheet of the right type among the ≤3 sent to the engine | 13/15 cases (87%) | **15/15 (100%)** |
  | precision: candidates that are real OEM datasheets of the right type | 25/45 (56%) | **39/42 (93%)** |
  | same, and size/fuel/frequency also look right (judgement) | 16/45 (36%) | 29/42 (69%) |
  | Exa per discovery | $0.007 | $0.014; median ~5 s incl. downloads |
- **Stage 2, the engine on each candidate (run 2026-12-05, 11 of 15 cases before the budget stop):**
  only **1 of 11** failing cases got a verified alternative — GN04, where the submitted Cummins is 500 kW *standby*
  (455 kW prime) and the spec wants 500 kW *prime*: we suggest a Caterpillar C18 spec sheet whose page 1 says
  "Rating Type: PRIME … 500 ekW/ 625 kVA". Of 33 candidates checked, 18 deviate on a failing row and 14 are silent
  (NOT_SURE / MISSING) on one. That is the honest picture: real datasheets rarely prove project options (future spaces,
  mimic bus, paint, tank construction), so "no verified alternative — here's what each candidate failed" is the
  usual answer, and it is the right one. Gemini: $1.80 for 33 checks.
- **Two bugs this run found (fixed):** (1) we matched the failing rows by row number, but the engine numbers rows per
  review, so "R06" meant different requirements in two reviews → now matched by spec article + attribute words;
  (2) the engine never names a model, so discovery could never keep anything → identity now comes from the OEM
  domain (name confirmed in the PDF text) + the datasheet's first line, both verbatim.

### When the pipeline runs discovery (core/pipeline.ts)
- Compliance has a **DEVIATES** row (every "shall" in a spec is a hard requirement; a DEVIATES means the submittal gets returned), **or**
- Risk is **HIGH or CRITICAL** (the item will slip a milestone) → then the goal is a compliant product that might arrive sooner; each alternative carries its own lead time so the human can compare.

---

## 4. Real runs (2026-12-04, local endpoint, MCP Inspector CLI as the client)

| Call | Result |
|---|---|
| `tools/list` (HTTP and stdio) | 5 tools, each with input + output JSON Schema |
| `check_submittal` UH 26 24 13 spec × IEM UL 891 brochure, first run | **$0.208**, ~80 s wall. 132 rows: 5 complies, 0 deviates, 109 missing, 18 not sure. (A 2-page brochure can't answer most of a full spec section; that's the honest answer.) |
| same call through MCP Inspector, first attempt | **timed out at 60 s** (Inspector's client timeout) while the server finished fine → we added a content-hash cache; the retry returned in ~3 s |
| same call over stdio (`pramaan-mcp` installed from the packed tarball, run from another folder) | identical result from cache in ~3 s |
| `find_alternatives` with 1 candidate | Exa found ABB's MaxSB switchboard PDF on abb.com; the engine could not verify the required interrupting rating there (NOT_SURE) → **rejected, zero suggestions**. $0.244, 78 s. |

Lesson: **many MCP clients give up at ~60 s.** Our defences: progress notifications (sent when the client gives a progressToken), the result cache (a retry is instant), and `check_submittal` as the fast path.

## 5. What a judge might ask (and the answers)

| Question | Answer |
|---|---|
| "Is this a real MCP server or a wrapper around a chat prompt?" | Real: `tools/list` returns 5 tools with JSON Schemas generated from our zod types; `tools/call` returns `structuredContent` matching an `outputSchema`. Transcripts in docs/AGENT_LOG.md. |
| "Did you hard-code anything for Amber?" | No. We don't call any Amber API. Amber connects to us like any MCP client. |
| "Your alternatives — did the LLM make them up?" | No product name comes from model memory. Candidates come from a web search, are downloaded as real PDFs, and are kept only if the maker/model appear verbatim in the datasheet and the failing rows pass our quote-verified compliance check. Every rejection is listed with its reason. |
| "What if Exa finds nothing good?" | We return zero alternatives and say so. Better than a confident wrong product. |
| "Why URLs instead of uploading the PDF?" | MCP has no file type; base64 burns the caller's tokens; Vercel caps bodies at 4.5 MB; procurement systems already have URLs. Locally, `npx pramaan-mcp` accepts file paths. |
| "What stops someone using your server to fetch internal URLs (SSRF)?" | Private and localhost hosts are refused, only `%PDF-` files are accepted, local paths are refused on Vercel. Known limit: we check the hostname, not its DNS answer (noted in core/pdf.ts). |
| "How long does a call take / what does it cost?" | Every result carries `cost_usd` and `latency_ms` (pipeline: `total_cost_usd`, `total_latency_ms`). See the transcripts for real numbers. |
| "What if the client times out?" | Tools send progress notifications when the client asks for them; the server's own limit is 300 s. Discovery results are cached, so a retry is instant. |
| "Your OEM list is hard-coded. Isn't that cheating / biased?" | It's a list of manufacturers and the domains their own datasheets live on, per equipment family (core/discovery.ts `OEMS`), not answers for our test documents. It only restricts ONE of the two searches; the open-web search still finds makers we don't list, and the spec's own named makers override the list. Missing a maker costs recall, never correctness — the engine still has to verify every row. |
| "How do you know your search finds real datasheets?" | Measured: eval/results/discovery/REPORT.md, hit@3 and precision on the 15 failing cases, judged by a human reading each fetched PDF, against the old method. The judge is separate from the screen code. |
| "Your eval only shows you found datasheets, not that they fix the spec." | Stage 2 answers that: 1 verified alternative in 11 cases, and we publish that number. Finding datasheets is easy (15/15); proving a different product meets every failed "shall" from its public datasheet is rare, and we refuse to pretend otherwise. |
| "Only 1 in 11? Then discovery is useless." | It still hands the buyer, per case, up to 3 real datasheets with exactly which failed rows each one meets, misses, or doesn't state — that's the vendor RFI list. What it never does is call one "compliant" without proof. |
| "Why reject a 60-page catalogue? It has the data." | Cost and precision: the engine reads every page against every spec row, and a catalogue covers dozens of models, so a COMPLIES could mix two products' values. A product datasheet is one product. The rejection is listed with its page count so a human can open it. |
| "The spec lists Square D only and you suggest Eaton?" | We don't: with a closed list and no "or equal", other OEMs are screened out before any spend. With "or equal", they can be checked and the result says an approved-equal acceptance is needed. |
| "Can it run without your servers?" | Yes: `npx pramaan-mcp` with your own Gemini and Exa keys. |

---

## Self-check
<details><summary>1. Why does stdio mode forbid console.log?</summary>stdout is the JSON-RPC channel; any extra line breaks the protocol for the client. Use stderr.</details>
<details><summary>2. Name the three JSON-RPC calls of an MCP session.</summary>initialize, tools/list, tools/call.</details>
<details><summary>3. Discovery found a PDF where the engine read "Eaton Pow-R-Line Xpert", but that text isn't in the PDF. What happens?</summary>Rejected: maker/model must appear verbatim in the datasheet text. It's listed in considered[] with that reason.</details>
<details><summary>4. Why do the website and Amber get identical answers?</summary>Both call the same core functions; the MCP tools are thin wrappers registered by one registerTools().</details>
<details><summary>5. Why cache discovery results on disk?</summary>Repeatable demos (same input → same answer) and no repeated Exa/Gemini spend.</details>
<details><summary>6. Discovery ran without the engine. What does the caller see?</summary>alternatives = [] and every screened candidate in considered[] with status "unverified" ("compliance NOT checked — not a suggestion").</details>
<details><summary>7. Two verified alternatives: A has 0 deviations and arrives 30 days late, B has 1 deviation and arrives on time. Which is first?</summary>A. Fit first, then arrival. B fails a "shall", so it would be returned anyway; lateness is shown on A so the human can decide.</details>
