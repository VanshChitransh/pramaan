// Applies data/review/proposed_key_fixes.jsonl (blind reviewer, accepted by the orchestrator) to key.v1 → key.v2 → key.jsonl.
// Checks each row's current labels match `current` before changing it, so a fix can never land on the wrong row.
import { readFileSync, writeFileSync } from "node:fs";
const v1 = readFileSync("data/cases/key.v1.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const fixes = readFileSync("data/review/proposed_key_fixes.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
for (const f of fixes) {
  const r = v1.find((x) => x.case_id === f.case_id && x.req_id === f.req_id);
  if (!r) throw new Error(`no row ${f.case_id} ${f.req_id}`);
  if (r.expected_verdict !== f.current.expected_verdict || JSON.stringify(r.acceptable_verdicts) !== JSON.stringify(f.current.acceptable_verdicts)) throw new Error(`row ${f.case_id} ${f.req_id} differs from 'current'`);
  Object.assign(r, f.proposed, { key_fix: `v2: ${f.reason.slice(0, 200)}` });
}
const out = v1.map((r) => JSON.stringify(r)).join("\n") + "\n";
writeFileSync("data/cases/key.v2.jsonl", out); writeFileSync("data/cases/key.jsonl", out);
console.log(`applied ${fixes.length} fixes → key.v2.jsonl = key.jsonl`);
