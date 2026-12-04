// Builds the website's saved sample: ONE real pipeline run on the demo pair (data/cases/DEMO.md, SB01) against the
// sample schedule item LVS, then points every Source.url at the copies served from web/public/sample/.
// Paid (Gemini + Exa). Run: npx tsx scripts/sample.ts   (results are cached by file bytes, so a re-run is free)
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { runPipeline, stampUrls } from "../core/pipeline.js";

const spec = "data/cases/specs/UFGS_262413_A__SYNTHETIC-ALTERED.pdf";
const sub = "data/cases/submittals/SB01_Siemens_FCII__SYNTHETIC-ALTERED.pdf";
const schedule = JSON.parse(readFileSync("data/schedule.json", "utf8"));

const r = await runPipeline({ spec_url: spec, submittal_url: sub, schedule, schedule_item_id: "LVS", maxCandidates: 2, progress: console.error });
copyFileSync(spec, "web/public/sample/spec.pdf");
copyFileSync(sub, "web/public/sample/submittal.pdf");
writeFileSync("web/public/sample/result.json", JSON.stringify(stampUrls(r, "/sample/spec.pdf", "/sample/submittal.pdf"), null, 2) + "\n");
console.error(`status ${r.status}, $${r.total_cost_usd}, ${(r.total_latency_ms / 1000).toFixed(1)} s`);
