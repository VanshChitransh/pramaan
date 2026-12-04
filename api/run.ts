// /api/run: start a run, then poll for its result (web/API_CONTRACT.md §2).
//   POST {spec_url, submittal_url, schedule_item_id?} → 202 {id}   (the run continues in the background via waitUntil)
//   GET  ?id=<id>                                     → 202 {pending: true} | 200 PipelineResult
// Why not one long request: in our live test, browser connections to a 1-3 min response were cut after 35-75 s
// even with keep-alive bytes flowing (Node clients were fine). Short requests + polling don't depend on that.
// The finished result is stored as a blob at runs/<random uuid>.json (unlisted, like the uploads).
// The risk step uses the bundled sample schedule (data/schedule.json, fictional 60 MW "Project Kestrel");
// the item is matched by equipment type unless schedule_item_id is given.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { head, put } from "@vercel/blob";
import { waitUntil } from "@vercel/functions";
import { z } from "zod";
import { BUDGET_MESSAGE, clientIp, gate, guarded } from "./_guard.js";
import { runPipeline, stampUrls } from "../core/pipeline.js";

const schedule = JSON.parse(readFileSync(new URL("../data/schedule.json", import.meta.url), "utf8"));
const https = z.string().url().refine((u) => u.startsWith("https://"), "must be an https URL");
const Body = z.object({ spec_url: https, submittal_url: https, schedule_item_id: z.string().max(40).optional() });
const noStore = { "cache-control": "no-store" };

export async function POST(req: Request): Promise<Response> {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send JSON {spec_url, submittal_url} with two https links to PDFs." }, { status: 400 });
  const ip = clientIp(req);
  let blocked;
  try { blocked = await gate(ip); }
  catch (e) { console.error("gate failed", e); return Response.json({ error: "Couldn't check the demo budget, so the run was not started. Try the sample." }, { status: 503 }); }
  if (blocked) return Response.json({ error: blocked.error, budget_used_up: blocked.error === BUDGET_MESSAGE }, { status: blocked.status });

  const { spec_url, submittal_url, schedule_item_id } = parsed.data;
  const id = randomUUID();
  const job = guarded(ip, () => runPipeline({ spec_url, submittal_url, schedule, schedule_item_id, maxCandidates: 1 }))
    .then((r) => stampUrls(r, spec_url, submittal_url))
    .catch((e) => {
      console.error("run failed", e);
      return { compliance: null, lead_time: null, risk: null, status: "ERROR", error: `The run crashed: ${(e as Error).message}`, total_cost_usd: 0, total_latency_ms: 0 };
    })
    .then((out) => put(`runs/${id}.json`, JSON.stringify(out), { access: "public", addRandomSuffix: false, contentType: "application/json" }));
  waitUntil(job); // keeps the function alive (up to maxDuration) after the 202 is sent
  return Response.json({ id }, { status: 202, headers: noStore });
}

export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Unknown run id." }, { status: 400 });
  let url: string;
  try { url = (await head(`runs/${id}.json`)).url; }
  catch { return Response.json({ pending: true }, { status: 202, headers: noStore }); } // not written yet
  const res = await fetch(url, { cache: "no-store" });
  return new Response(await res.text(), { headers: { "content-type": "application/json", ...noStore } });
}
