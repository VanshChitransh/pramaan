# Integration and deploy: how the live site works

**One vision:** browser → Vercel Blob (the PDFs) → `/api/run` (guard → pipeline → Gemini/Exa) → result saved as a blob → browser polls and shows it. Every paid step passes one guard that knows the site-wide budget.

```
Pramaan on Vercel (one project: usepramaan)
├── Static site (web/dist)            the page, the saved sample, the sample PDFs
├── /api/upload                       signs a one-time upload token (PDF only, ≤ 20 MB)
├── /api/run                          POST starts a run → 202 {id};  GET ?id= → 202 pending | 200 result
├── /api/mcp                          the same 5 tools for Amber / any MCP client
└── api/_guard.ts                     budget + rate limit + page caps, shared by run and mcp
```

## 1. The request flow (one upload, start to finish)

1. **Upload.** The browser asks `/api/upload` for a token, then sends each PDF **straight to Vercel Blob**. Why: a Vercel function can only receive 4.5 MB in its body; a spec can be bigger. The token only allows `application/pdf`, ≤ 20 MB, under `uploads/`, with a random suffix (unguessable URL) and a 2-day time-to-live.
2. **Start.** The browser POSTs the two blob URLs to `/api/run`. The server checks the input (https URLs only), runs the **guard**, then starts the pipeline in the background with `waitUntil` and answers **202 `{id}`** at once.
3. **Work.** `runPipeline` (core/pipeline.ts) downloads both PDFs, reads the spec (Gemini), checks the submittal (Gemini, two readings + quote gate), computes lead time and CPM risk in code against the bundled sample schedule, and, if a row DEVIATES or risk is HIGH, searches Exa for **one** alternative datasheet (live cap) and runs it through the same check.
4. **Save.** The result (with `Source.url` set on every quote so the PDF panel can open `url#page=N`) is written to Blob as `runs/<uuid>.json`.
5. **Poll.** The browser asks `GET /api/run?id=` every 3 s. 202 = not yet; 200 = the result. A dropped poll is simply retried.

**Why polling and not one long request?** We first tried one request that stays open for 1-3 minutes (even sending a keep-alive byte every 5 s). In the live test from a browser, the connection was cut after 35-75 s every time, while a Node client was fine. Short requests don't care about that. Trade-off: about 40 tiny GETs per run instead of one request, and the result sits in Blob at an unlisted URL (same privacy as the uploads).

## 2. The spend guards (why the local ledger isn't enough)

Locally, `core/spend.ts` writes every paid call to `.spend/ledger.jsonl` and stops at a cap. On Vercel, the disk is `/tmp`: **per instance and wiped on cold start**, so it can't hold a site-wide total. So the live site adds `api/_guard.ts`:

| Guard | Value | Where |
|---|---|---|
| Site-wide budget | `LIVE_BUDGET_USD` (default $3.00). A run starts only if $0.50 (one worst-case run) is still left. After that: HTTP 402 "demo budget used up, use the sample or run locally". | Blob log |
| Per-IP limit | 6 **paid** runs per hour (`LIVE_RUNS_PER_IP_PER_HOUR`; currently set to 10 on Vercel) + 1 run at a time | Blob log + memory |
| Pages | 60 per PDF, 90 per run (spec + submittal) | env read by core/pdf.ts and core/pipeline.ts |
| Discovery | 1 candidate datasheet on live (3 locally) | api/run.ts |
| Spec + result cache | by content hash; demo cache files are bundled, so the sample pair is free on MCP too | core/cache.ts, vercel.json includeFiles |

**How the durable budget works.** After every paid request, the server writes one tiny blob whose **name** is the record: `spend/<time>_<hashed IP>_<dollars>-<random>.txt`. The total is the sum of the names from `list()`. It is append-only, so two requests can never overwrite each other's update (a read-modify-write counter could lose one).

**How much a run cost** is measured as the change in this instance's ledger before vs after the run. If two runs share an instance, each sees the other's spend too: that **over**-counts, the safe direction.

**Known race (accepted):** N requests that arrive at the same moment all see the same total, so the budget can be overshot by up to N runs (~$0.10-0.50 each). The one-at-a-time and hourly limits keep N small. Raw IPs are never stored (SHA-256, 12 hex chars).

**What a judge might ask.** "Can someone drain your key?" At most the budget plus a few concurrent runs, then every paid path (website and MCP) refuses. The sample and the free MCP tools keep working.

## 3. How to redeploy

```bash
cd ~/Coding/Learning/Kaya/pramaan
npm test && (cd web && npm test && npm run build)   # must pass first
vercel deploy --prod                                 # project is linked (.vercel/project.json → usepramaan)
```
Vercel runs `npm ci && npm --prefix web ci`, builds web/, and bundles each `api/*.ts` function with `data/leadtimes.csv`, `data/schedule.json` and `data/cache/**`. `.vercelignore` keeps big folders (aecbench, cases, datasheets, docs, mcp) out of the upload. A new deploy only goes live once it is "Ready"; the old one keeps serving until then.

**Reset or raise the live budget:** `vercel env rm LIVE_BUDGET_USD production`, then `printf "5.00" | vercel env add LIVE_BUDGET_USD production`, then redeploy. (The total counts every `spend/` record ever written; raising the cap is simpler than deleting records.)

## 4. How to rotate a key

1. Make a new key in Google AI Studio (or Exa's dashboard). Revoke the old one there.
2. Put it in the local file a local, git-ignored `.env`.
3. Replace it on Vercel **without printing it**:
   ```bash
   vercel env rm GEMINI_API_KEY production
   grep '^GEMINI_API_KEY=' .env | cut -d= -f2- | tr -d '"\r\n' | vercel env add GEMINI_API_KEY production
   vercel deploy --prod
   ```
   Same for `EXA_API_KEY`. Env vars are read when a function starts, so the redeploy is what makes the new key live.
4. The Blob token (`BLOB_READ_WRITE_TOKEN`) was created by `vercel blob create-store`; rotate it in the Vercel dashboard → Storage → the store.

## 5. The 5 Dec integration: what changed and why

Five specialists built their parts separately. Integration means making them agree. Three ideas did most of the work:

- **Keys come from the environment only.** `core/keys.ts` `apiKey()`: `process.env`, else a gitignored `.env` at the repo root for local dev. No code reads another project's files, so the npx bundle carries no machine paths (checked: `grep -c "hitrate\|.env.local" mcp/dist/cli.js` is 0). Vercel keeps using its env vars.
- **A cache key must name everything that changes the answer.** The compliance cache had no engine version, so a "cached" run could serve a v1 result as v3; the key now includes `engine: "v3-tesseract"`. The discovery cache had the reverse bug: it included today's date (via need-by), so it never hit. It now keys on the search and spec only, and recomputes arrival dates on a hit.
- **The result carries the whole story.** The pipeline runs risk on the full schedule, so the result includes the Monte Carlo slip chance for the project, not just one item. The website shows: the review decision with numbered comments (copy or download as a letter), "possible deviation" rows, "read from a scanned page" rows, vendor-stated vs market lead time, slip chance, cost of delay as "up to" at your own $/day, and "no verified alternative" with each candidate's reason.

The MCP stdio package (`mcp/`) bundles with esbuild, ships `data/schedule.json` and `data/leadtimes.csv`, and keeps `tesseract.js` external (its worker and language data can't be bundled into one file).

Measured once, uncached, on a scanned data sheet (SB03): 179 s, $0.26, all 19 quotes verified through Tesseract. Its risk step said NOT_SURE because a switchboard doesn't match any line on the sample schedule: the honest answer, but a gap worth fixing (let the upload pick the schedule line).

## Self-check
<details><summary>1. Why can't the live site use .spend/ledger.jsonl as its budget?</summary>On Vercel it lives in /tmp: each instance has its own, and it is wiped on cold start. The total would reset to $0 constantly.</details>
<details><summary>2. Why is the spend record stored in the blob's name, not its content?</summary>Then one list() call gives every amount with no extra reads, and nobody ever edits a shared file, so no update can be lost.</details>
<details><summary>3. Why does POST /api/run return before the run is done?</summary>Browser connections to a 1-3 minute response were cut in the live test. waitUntil keeps the function working after the reply; the browser polls a short GET.</details>
<details><summary>4. Why did adding the engine version to the compliance cache key fix a correctness bug, not just a speed bug?</summary>The key is a promise: same key, same answer. Without the version, a v1 answer and a v3 answer shared a key, so the cache served an old engine's verdicts as if they were current.</details>
