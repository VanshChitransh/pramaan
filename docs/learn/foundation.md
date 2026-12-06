# Foundation: the floor everything else stands on

## The big idea (one line)

> **Bytes in → text per page (truth) + LLM reading (claims) → code checks claims against truth → every paid call is metered and capped.**

```
core/
├── schema.ts   the shared "shape of an answer" (what a Finding, LeadTime, RiskItem look like)
├── pdf.ts      PDF → { bytes, pages[], isLikelyScanned[] }       ← ground truth for quotes
├── llm.ts      Gemini: PDF/text in → JSON out (validated)         ← the "reader", never the judge
└── spend.ts    ledger + hard stop at $5 Gemini / $3 Exa           ← the money guard
api/mcp.ts      the remote MCP endpoint (Amber calls this URL)
vercel.json     how Vercel builds the site + functions
```

Every later module (compliance engine, lead time, risk, discovery, MCP tools, website) imports from these four files.

---

## 1. schema.ts: one vocabulary for all agents

**What:** zod schemas (runtime validators) plus TypeScript types inferred from them.

**Why zod and not only TS types?** TS types vanish when the code runs. The LLM's JSON, an API request, or a file on disk can be anything. `Schema.parse(x)` checks the real data at run time. Write once and you get both the validator and the type.

**Changes from BUILD_CONTEXT §6, and why:**
- `LeadTime.weeks`, `RiskItem.expected_arrival/slip_days/risk_level` can be **null**, and `RiskItem` gained a `status`. A NOT_SURE answer must not invent numbers, so "no number" has to be representable. Otherwise someone writes `weeks: {p10:0,...}`, which is a default and a lie.
- `Source.match` (`exact | normalized | fuzzy | none`) records how the quote gate matched the quote. Confidence is built from it.
- `Value` is formally `number | string | string[] | {min,max}`, which covers `=`, `in`, and `range`.
- `PipelineResult.compliance` can be null, with an optional `error` (for a crash before compliance runs).

**Judge attack:** "Where does confidence come from?" Answer: from fields in the schema (quote match, scanned page, run agreement), never from the model's own rating.

---

## 2. pdf.ts: the ground truth

**What:** `loadPdf(urlOrPath)` returns
- `bytes`: the untouched file, sent to Gemini (which sees tables and layout)
- `pages`: text per page from `unpdf`. **Page i is `pages[i-1]`.** The quote gate searches here.
- `isLikelyScanned[i]`: under 50 non-space characters means the page is probably an image, so a quote from it cannot be verified.

**Gotchas it prevents:**
| Gotcha | Defence |
|---|---|
| The URL returns an HTML error page | Content-type check, plus a **`%PDF-` magic-byte check** (headers can lie, bytes can't) |
| A huge file kills the function | 50 MB cap, enforced *while streaming* (content-length can lie) |
| A PDF that never finishes parsing | 60 s timeout race; `maxImageSize` cap |
| PDF.js "steals" the buffer (detaches it) | We hand unpdf a **copy** and keep `bytes` intact for Gemini |
| A caller asks us to fetch `http://localhost/...` (SSRF) | Private and localhost hosts refused. Local file paths are refused on Vercel. |

**Known limit (said honestly):** the SSRF guard checks the hostname as written, not its DNS answer. That is fine for a demo, and the upgrade is noted in the code.

**Real finding from the smoke run:** Gemini quoted `"...Section 26 05 \n73 “Short Circuit..."` with a line break where the PDF text has a space. A raw `includes()` **failed**. After whitespace normalization it **matched on the correct page**. So the quote gate *must* normalize. That is exactly why principle #2 exists.

---

## 3. llm.ts: the reader

**What:** `extractJSON({ model, system, parts, schema, op })`
- `parts` can mix text and `{ pdf: bytes }`. The PDF goes to Gemini natively (about 520 tokens per page, measured).
- `schema` (zod) is converted to a JSON Schema and sent as `responseJsonSchema`, so Gemini must answer in that shape. We **validate again** with zod anyway.
- Returns `{ data, usd, tokens_in, tokens_out, latency_ms, attempts }`.

**Design choices:**
- **temperature 0** by default: extraction should be repeatable.
- **We turned off the SDK's hidden retries** (it retries 5 times by default!) and retry ourselves (3 attempts, about 1 s, 2 s, 4 s plus jitter). Why: every billed attempt must reach the ledger. Hidden retries mean hidden spend.
- Cost is recorded **before** the JSON is parsed. Google bills you even if the answer is junk.
- Retry on 429, 5xx, timeouts, bad JSON, or schema failure. **Never retry** on 400 (our bug) or a budget stop.
- Thinking tokens count as **output** tokens (Google bills them that way).
- Key: `GEMINI_API_KEY` env var (Vercel) or read from a local `.env` at run time. Never printed.

**Models (chosen from the live `models.list` call plus the official pricing page, 2026-12-04):**
| Role | Id | Price per 1M tokens (in/out) | Why |
|---|---|---|---|
| flash (pipeline) | `gemini-3.8-flash` | $0.75 / $3.75 (until 31 Dec; doubles 1 Jan 2027) | Google: "our most intelligent Flash model"; stable id (not preview) |
| pro (baseline) | `gemini-4-carbon` | $4 / $20 | Google: "our most capable reasoning model". The baseline should be the *strongest* model, so "our pipeline beats it" means something. |

We avoided `gemini-flash-latest` / `gemini-pro-latest`: aliases can change under you, which breaks reproducibility and pricing.

**Judge attack:** "Isn't the LLM just deciding pass/fail?" No. The LLM returns `{value, unit, quote, page}`. Code verifies the quote on that page, converts units, and compares.

---

## 4. spend.ts: the money guard

```
before every call:  assertBudget("gemini")   → throws if spent ≥ $5.00   (Exa: $3.00)
after every call:   record({provider, model, op, usd, tokens_in, tokens_out})
ledger:             .spend/ledger.jsonl  (one JSON line per call, append-only, gitignored)
```

**Why append-only JSONL?** Appending one line never corrupts earlier lines, and several agents can append in parallel (O_APPEND). The total is just a sum. You can audit it with `cat`.

**Why throw and not warn?** A warning scrolls past. An exception stops the run. Only you can raise `CAPS`.

**Honest limits:**
- Check-then-call isn't atomic. Parallel processes can each overshoot by one call (cents).
- On Vercel, the file lives in `/tmp`, which is per-instance and wiped. **So the cap protects dev and eval runs, not the public site.** For the live site, set a budget alert on the Google Cloud billing account.
- Unknown model means there is no price, so the call **throws**. We never guess a price.

---

## 5. The deploy architecture (decided with evidence)

```
usepramaan.vercel.app            (ONE Vercel project, no Next.js)
├── /            → web/dist      (Vite + React static site, SPA fallback)
├── /api/run     → api/run.ts    (Vercel Node function)
├── /api/upload  → api/upload.ts (Blob client-upload token)
└── /api/mcp     → api/mcp.ts    (mcp-handler → MCP over Streamable HTTP)
```

**The question:** does `mcp-handler` need Next.js? Its README is Next-first, and `next` is in its peerDependencies.

**Evidence that it doesn't:**
1. `package.json` marks `next` as `peerDependenciesMeta: { optional: true }`. The package description says "Framework-agnostic HTTP adapter". `createMcpHandler` returns a plain `(Request) => Promise<Response>`.
2. Vercel's Node runtime docs: files in `api/` may `export function GET(request: Request)` (Web signature), and TypeScript is supported.
3. **Tested:** `vercel build` (CLI 55) on a scratch copy produced `api/mcp.func` with `runtime: nodejs24.x, maxDuration: 300`. Calling the **built** output with `initialize` → `tools/list` → `tools/call` returned correct JSON-RPC answers. A second built function importing `core/pdf.ts` downloaded and split a real PDF (8 pages) on Node 24. So unpdf works in the Vercel bundle.

So we chose **Vite site + plain `api/` functions** in one project. It is simpler than moving the website to Next.js.

**Two traps we hit and fixed:**
- **TypeScript 7** (npm `latest`) is the new native compiler and has **no JS API**. Vercel's builder crashed (`Cannot read properties of undefined (reading 'readFile')`). We pinned **TypeScript 6.0.3**.
- Imports between our TS files use **`.js` extensions** (`import { loadPdf } from "../core/pdf.js"`). That is the Node ESM rule. It works in tsx, vitest, and the Vercel build.

### How MCP-on-Vercel works (simple version)

```
Amber (MCP client)
   │  POST https://usepramaan.vercel.app/api/mcp
   │  body: {"jsonrpc":"2.0","method":"tools/call","params":{"name":"check_compliance","arguments":{"spec_url":"https://...pdf", ...}}}
   ▼
Vercel function api/mcp.ts  ──► mcp-handler finds the tool ──► our code (loadPdf, extractJSON, compare, ...)
   ▼
Response: {"jsonrpc":"2.0","result":{"content":[...], "structuredContent": {...ComplianceResult...}}}
```
- It is just HTTP POST with JSON-RPC. **Stateless:** each call is independent, with no session and no Redis.
- First the client calls `tools/list` to learn the tool names and input schemas (generated from our zod schemas). Then it calls `tools/call`.
- PDFs travel as **URLs**, not bytes. Vercel caps request bodies at 4.5 MB.
- The function can run for up to 300 s, but many MCP clients give up around 60 s. So keep each tool to one or two LLM calls.

---

## Self-check (can you defend these?)
1. Why do we keep `bytes` *and* `pages`? (Hint: who reads each one?)
2. A judge uploads a scanned PDF. What does `isLikelyScanned` change downstream?
3. Why record cost *before* validating the JSON?
4. Why is `weeks` nullable instead of defaulting to 0?
5. What would break if we'd left TypeScript at 7?
