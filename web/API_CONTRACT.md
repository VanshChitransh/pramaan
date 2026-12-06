# API contract the website expects (for the integration step)

Types are `core/schema.ts`. The site imports them type-only, so if the schema changes, `npm run build` in web/ fails until the UI is updated.

## 1. `POST /api/upload` (Vercel Blob client-upload token route)

The browser calls `upload()` from `@vercel/blob/client` with `handleUploadUrl: "/api/upload"`, `access: "public"`, `contentType: "application/pdf"`, and `multipart: true` for files over 8 MB. Pathname sent: `uploads/<sanitised file name>`.

Server side, implement with `handleUpload` from `@vercel/blob/client`:

```ts
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  const json = await handleUpload({
    body, request,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: ["application/pdf"],
      maximumSizeInBytes: 20 * 1024 * 1024, // live cap (api/upload.ts); browser checks the same
      addRandomSuffix: true,                // unlisted URL, no name collisions
    }),
    onUploadCompleted: async () => {},      // nothing to do; must exist
  });
  return Response.json(json);
}
```
Needs env `BLOB_READ_WRITE_TOKEN` (create a Blob store in the Vercel project). Errors: return `{ "error": "<plain sentence>" }` with a 4xx/5xx status.

## 2. `POST /api/run` then `GET /api/run?id=` (as built by integration)

**Implemented as start + poll** (api/run.ts): `POST` validates, applies the spend guards (api/_guard.ts), starts the run in the background (`waitUntil`) and returns **202 `{id}`**. The browser polls `GET /api/run?id=<id>` every 3 s: **202 `{pending:true}`** until done, then **200 PipelineResult**. Reason: in the live test, browser connections to a single 1-3 min response were cut after 35-75 s. Guard refusals: **402** (demo budget used up, `budget_used_up: true`) or **429** (a run already going / per-IP hourly limit), each `{error}`.


Request (JSON, tiny, well under the 4.5 MB body limit):
```json
{ "spec_url": "https://<store>.public.blob.vercel-storage.com/uploads/spec-abc.pdf",
  "submittal_url": "https://<store>.public.blob.vercel-storage.com/uploads/sub-def.pdf" }
```
Optional: `schedule_item_id` (max 40 chars). The risk step uses the bundled sample schedule (`data/schedule.json`).

Response 200: a `PipelineResult` (core/schema.ts), exactly as `run_pipeline` returns it.
- `status: "OK" | "NOT_SURE" | "ERROR"`. Send ERROR results with **200** and `error` set when the pipeline itself decided it can't answer (the UI shows the partial result). Use 4xx/5xx with `{ "error": "..." }` only for bad input or crashes.
- **Set `Source.url`** on every `spec_source` / `submitted.source` to the URL of the PDF it came from (the blob URL). The PDF side panel opens `url#page=N`. If it is missing, the UI falls back to the run's spec/submittal URL, but alternatives need `datasheet_url`.
- `Source.page` is 1-based, the same numbering as `loadPdf().pages`.
- `total_cost_usd`, `total_latency_ms` are shown as chips.
- Optional extra key `_placeholder: string` shows a yellow banner (only the saved sample uses it).

Timing: the UI polls for up to 330 s (vercel.json `maxDuration` 300 s + slack) and shows a guide list of stages. A dropped poll is retried.

Errors the UI handles: non-JSON body, 4xx/5xx with `{error}`, network failure, user cancel.

## 3. Static files the site reads

| File | Written by | Shape |
|---|---|---|
| `web/public/sample/result.json` | integration (a real run on the sample pair) | `PipelineResult` (+ optional `_placeholder`). Remove `_placeholder` when real. PDFs it cites live in `web/public/sample/` (spec.pdf = UFGS 26 24 13 option A, submittal.pdf = SB01 Siemens FCII, both altered test copies; rebuilt by `scripts/sample.ts`). |
| `web/public/eval/results.json` | eval harness | `EvalResults` in `web/src/types.ts`. Set `"placeholder": false` (or drop it) to remove the big banner. |

`EvalResults` in short: `test_set {cases, rows, deviates_rows}`, `trap_types [{id,label}]`, `systems [{id, label, kind: "ours"|"baseline", model, deviates {precision,recall,f1: {v,lo,hi}}, invented_value_rate, citation_validity, coverage, cost_usd_per_case, latency_s_p50, by_trap {<trap id>: number|null}}]`, `ablation [{id,label,f1}]`, `cases [{id,title,spec,submittal,rows,correct,deviates_found,deviates_total,not_sure}]`, `wrong [{case_id, requirement, expected, got, why}]`. All rates are 0..1. `npm test` in web/ checks exactly one `ours` system and that every trap id is present.

## 4. Other values to update at integration
- `web/src/content.ts` → `links.mcpUrl`, `links.githubUrl`, `links.demoVideoUrl`, `connect.npx` (package name), `connect.tools` (must match `tools/list`).
- `value.perMwDay` / `value.verified`: switch to the verified number from `data/value_numbers.md` and set `verified: true` to remove the placeholder flag.
