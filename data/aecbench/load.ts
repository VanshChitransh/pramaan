// AEC-Bench submittal-review loader + faithful TS port of its two verifiers (tests/test.sh).
// We port instead of running test.sh because downloaded code is never executed (BUILD_CONTEXT §8).
// Source: github.com/nomic-ai/aec-bench @ 3f50ae80516422138ea643236cf145f978245cbb (Apache-2.0, Nomic AI).
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));          // pramaan/data/aecbench
const ROOT = join(HERE, "..", "..");                            // pramaan/

export type Decision = "USE" | "MAYBE" | "DISCARD";
export type TheirStatus = "NOT_MET" | "CANNOT_VERIFY" | "MET" | "MET_WITH_NOTE";

export interface GtFinding {
  requirement: string; spec_clause: string; eval_keywords: string[]; status: TheirStatus; note?: string;
}
export interface Instance {
  id: string; decision: Decision; reason: string; project_key: "rees" | "uccs" | "wpl";
  spec_section: string; trade: string; product: string; expected_determination: string; difficulty: string;
  verifier: "approved_zero_fp" | "recall_clause_status_kw"; n_findings: number;
  paths: { task_dir: string; instruction: string; gt: string; verifier: string; submittal_pdf: string;
           spec_pdf: string; spec_pages: [number, number]; drawings_pdf: string; notes: string };
  source_urls: string[];
}

/** All 36 instances (or only some decisions), with absolute paths resolved against the repo root. */
export function listInstances(only?: Decision[]): Instance[] {
  const sel = JSON.parse(readFileSync(join(HERE, "selected.json"), "utf8")) as { instances: Instance[] };
  return sel.instances
    .filter((i) => !only || only.includes(i.decision))
    .map((i) => ({
      ...i,
      paths: Object.fromEntries(
        Object.entries(i.paths).map(([k, v]) => [k, typeof v === "string" ? join(ROOT, v) : v]),
      ) as Instance["paths"],
    }));
}

export function loadGt(inst: Instance): GtFinding[] {
  return JSON.parse(readFileSync(inst.paths.gt, "utf8")).expected_findings;
}

/** True when the PDFs were prefetched (data/aecbench/files is gitignored; see ADAPTER.md §1). */
export const filesPresent = (inst: Instance) =>
  existsSync(inst.paths.submittal_pdf) && existsSync(inst.paths.spec_pdf);

// ---------- verifier port (mirrors the Python in tests/test.sh line by line) ----------

export type OutLine = Record<string, unknown>;

/** Parse output.jsonl text the way test.sh does: skip blank and undecodable lines. */
export function parseJsonl(text: string): OutLine[] {
  const out: OutLine[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    try { const v = JSON.parse(line); if (v && typeof v === "object" && !Array.isArray(v)) out.push(v); } catch { /* skipped, as in test.sh */ }
  }
  return out;
}

const normStatus = (s: unknown) => String(s ?? "").toUpperCase().replaceAll(" ", "_").replaceAll("-", "_");
const lineText = (f: OutLine) => Object.values(f).map(String).join(" ").toLowerCase();

/** Their reward for one instance, in [0,1]. `lines` = parsed output.jsonl (null = file missing → 0). */
export function scoreTheirs(gt: GtFinding[], lines: OutLine[] | null): { reward: number; found: boolean[] } {
  if (lines === null) return { reward: 0, found: gt.map(() => false) };
  if (gt.length === 0) {
    // approved verifier: any NOT_MET / CANNOT_VERIFY line is a false positive → 0
    const fp = lines.some((f) => ["NOT_MET", "CANNOT_VERIFY"].includes(normStatus(f.status)));
    return { reward: fp ? 0 : 1, found: [] };
  }
  const found = gt.map((g) =>
    lines.some((f) => {
      const text = lineText(f);
      const clause = String(f.spec_clause ?? "").toLowerCase().trim();
      const hits = g.eval_keywords.filter((k) => text.includes(k.toLowerCase())).length;
      return clause === g.spec_clause.toLowerCase() && normStatus(f.status) === g.status.toUpperCase() && hits >= 2;
    }),
  );
  return { reward: Math.round((found.filter(Boolean).length / gt.length) * 1e4) / 1e4, found };
}

// CLI: `npx tsx data/aecbench/load.ts [USE|MAYBE|DISCARD]` lists instances + whether files are present.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const only = process.argv[2] ? [process.argv[2] as Decision] : undefined;
  for (const i of listInstances(only))
    console.log(`${i.decision.padEnd(7)} ${i.id.padEnd(28)} ${i.spec_section.padEnd(11)} gt=${i.n_findings} files=${filesPresent(i) ? "ok" : "MISSING"}`);
}
