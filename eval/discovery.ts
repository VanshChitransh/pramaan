// Discovery eval: does the search + code screen find real manufacturer datasheets of the right equipment type?
// Stage 1 ($0 Gemini, Exa only): for every case whose answer key has DEVIATES rows, build the failing submittal's
// requirements FROM THE KEY (DEVIATES rows = what an alternative must fix) + the spec's cached reading (equipment
// type, named makers, or-equal), run discovery WITHOUT a compliance check, and score the ≤3 candidates it would
// send to the engine. Same for the old single-query/no-screen method ("before").
// Judging is INDEPENDENT of the screen: a human-read label per URL in eval/results/discovery/labels.json
// (datasheet? right type? from the OEM?), written from the fetched text dumped by `dump`.
// Stage 2 (--check, needs PRAMAAN_ALLOW_GEMINI=1): the engine replays the original submittal ($0) to get the
// real failing rows, then runs the SAME compliance check on each candidate. Off by default.
//
//   npx tsx eval/discovery.ts run [--cases SB01,GN01]   search + screen (Exa cached in eval/results/discovery/cache)
//   npx tsx eval/discovery.ts dump                      first-page text of every scored URL → texts.json (for labelling)
//   npx tsx eval/discovery.ts score                     REPORT.md + summary.json from runs + labels
//   PRAMAAN_ALLOW_GEMINI=1 npx tsx eval/discovery.ts run --check
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cached, hash } from "../core/cache.js";
import { discoverAlternatives, matchFinding, searchCached, type ExaHit } from "../core/discovery.js";
import { loadPdf } from "../core/pdf.js";
import { readLedger } from "../core/spend.js";
import { loadCases, loadKey, RESULTS, type KeyRow } from "./lib.js";
import type { ComplianceResult, Finding, Requirement } from "../core/schema.js";
import type { SpecReading } from "../core/engine.js";

const OUT = join(RESULTS, "discovery");
process.env.PRAMAAN_CACHE_DIR ??= join(OUT, "cache"); // read lazily by core/cache.ts
const RUNS = join(OUT, "runs");
const RUNS2 = join(OUT, "runs_check"); // stage 2 (engine on each candidate), kept apart so stage-1 runs stay intact
mkdirSync(RUNS, { recursive: true }); mkdirSync(RUNS2, { recursive: true });
// Stage-2 hard stop (orchestrator, 2026-12-05): never start a candidate check that could take the Gemini ledger past this.
const GEMINI_STOP = 23.40;
const CHECK_EST = 0.30; // conservative ceiling for one candidate check (largest seen: $0.24 on the 132-row UH spec)
const geminiTotal = () => readLedger().filter((e) => e.provider === "gemini").reduce((s, e) => s + e.usd, 0);
const readJson = <T>(f: string, d: T): T => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : d);
// Every Exa /search in the ledger cost $0.007 (74/74 discovery_search rows on 2026-12-05); a cached re-run costs 0,
// so per-case cost is reported as queries × this price, not from a partly cached run.
const EXA_PER_CALL = 0.007;
const EXA_BUDGET = 1.0; // this agent's Exa allowance (the global $3 cap is enforced by core/spend.ts)

/** The failing submittal as discovery sees it, built from the answer key (no LLM). */
function fromKey(rows: KeyRow[], sr: SpecReading): { compliance: ComplianceResult; failing: Finding[] } {
  const findings: Finding[] = rows.map((k) => {
    const req: Requirement = {
      id: k.req_id, article_ref: k.article_ref, attribute: k.attribute, operator: k.operator as Requirement["operator"],
      value: k.req_value as Requirement["value"], ...((k as any).req_unit ? { unit: (k as any).req_unit } : {}), quote: k.spec_quote, page: k.spec_page,
    };
    return { req, verdict: k.expected_verdict, spec_source: { doc: "spec", page: k.spec_page, quote: k.spec_quote, verified: true }, comparison_text: "", confidence: 1 };
  });
  // The key covers ~20 rows; the engine's real result has every checkable spec row (e.g. "500 kW" standby rating),
  // which the query uses after the failing rows. Add those from the spec reading, as unanswered context rows.
  (sr.requirements as any[]).forEach((q, i) => {
    const m = String(q.value_text ?? "").match(/^\s*([\d,]+(?:\.\d+)?)\s*([A-Za-z]+)\b/);
    if (!q.checkable || !m) return;
    const req: Requirement = { id: `S${i}`, article_ref: q.article_ref, attribute: q.attribute, operator: ">=", value: Number(m[1].replace(/,/g, "")), unit: q.unit ?? m[2], quote: q.quote, page: q.page };
    findings.push({ req, verdict: "NOT_SURE", spec_source: { doc: "spec", page: q.page, quote: q.quote, verified: true }, comparison_text: "", confidence: 0 });
  });
  const n = (v: string) => findings.filter((f) => f.verdict === v).length;
  return {
    compliance: {
      item_id: rows[0].case_id, spec_section: sr.section_number, equipment_type: sr.equipment_type, findings,
      summary: { complies: n("COMPLIES"), deviates: n("DEVIATES"), missing: n("MISSING"), not_sure: n("NOT_SURE"), coverage: 1 },
      cost_usd: 0, latency_ms: 0,
    },
    failing: findings.filter((f) => f.verdict === "DEVIATES"),
  };
}

/** The query before this change (copy of the old core/discovery.ts buildQuery). */
function oldBuildQuery(c: ComplianceResult, failing: Finding[]): string {
  const failingIds = new Set(failing.map((f) => f.req.id));
  const ordered = [...failing, ...c.findings.filter((f) => !failingIds.has(f.req.id))];
  const nums: string[] = [], words: string[] = [];
  for (const { req: { value, unit } } of ordered) {
    if (typeof value === "number") nums.push(`${value} ${unit ?? ""}`.trim());
    else if (typeof value === "object" && !Array.isArray(value)) nums.push(`${value.min}-${value.max} ${unit ?? ""}`.trim());
    else if (typeof value === "string" && value.length <= 24) words.push(value);
  }
  return [c.equipment_type, ...[...new Set(nums)].slice(0, 4).concat([...new Set(words)].slice(0, 2)), "datasheet"].join(" ");
}

/** The method before this change: one open query, PDF/OEM-domain ranking, top 3, no screen. */
const OLD_OEM = /(^|\.)(eaton|se|schneider-electric|siemens|abb|gevernova|ge|cat|caterpillar|cummins|generac|kohler|kohlerenergy|rehlko|mtu-solutions|rolls-royce|mitsubishielectric|hitachienergy|hammondpowersolutions|ermco-eci|howardindustries|powellind|vertiv|legrand|hubbell|lgelectric|lsis|ls-electric|weg|toshiba|fujielectric|pioneerpowersolutions|virginiatransformer|sunbeltsolomon|meidensha)\.(com|net|us|ca|de|co\.uk)$/i;
function oldRank(hits: ExaHit[]): ExaHit[] {
  const score = (h: ExaHit) => { const u = new URL(h.url); return (/\.pdf($|\?)/i.test(u.pathname + u.search) ? 2 : 0) + (OLD_OEM.test(u.hostname) ? 1 : 0) - (/\.(edu|gov)$/i.test(u.hostname) ? 3 : 0); };
  const seen = new Set<string>();
  return hits.filter((h) => /^https:\/\//i.test(h.url) && !seen.has(h.url) && (seen.add(h.url), true))
    .map((h, i) => ({ h, s: score(h), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.h);
}

function cases() {
  const key = loadKey();
  const only = process.argv.includes("--cases") ? process.argv[process.argv.indexOf("--cases") + 1].split(",") : undefined;
  return loadCases().filter((c) => (!only || only.includes(c.case_id)))
    .map((c) => ({ c, rows: key.filter((k) => k.case_id === c.case_id) }))
    .filter(({ rows }) => rows.some((k) => k.expected_verdict === "DEVIATES"));
}

async function run() {
  const check = process.argv.includes("--check");
  if (check && process.env.PRAMAAN_ALLOW_GEMINI !== "1") throw new Error("--check spends Gemini: set PRAMAAN_ALLOW_GEMINI=1 once the owner has approved the budget.");
  const exaSpent = () => readLedger().filter((e) => e.provider === "exa" && e.op === "discovery_search" && e.ts >= "2026-12-05T15").reduce((s, e) => s + e.usd, 0);
  let queue: Promise<any> = Promise.resolve(), stopped = false;
  for (const { c, rows } of cases()) {
    if (check && (stopped || geminiTotal() + CHECK_EST > GEMINI_STOP)) { console.error(`STOP before ${c.case_id}: Gemini ledger $${geminiTotal().toFixed(2)}`); break; }
    const checks: Record<string, any> = {};
    if (exaSpent() > EXA_BUDGET - 0.03) { console.error(`STOP: Exa spend for this eval near $${EXA_BUDGET}`); break; }
    const spec = await loadPdf(join(RESULTS, "..", "..", c.spec_pdf));
    const srFile = join(RESULTS, "readings", "spec", `${hash(spec.bytes)}.json`);
    if (!existsSync(srFile)) { console.error(`${c.case_id}: no cached spec reading, skipped (would cost Gemini)`); continue; }
    const sr: SpecReading = JSON.parse(readFileSync(srFile, "utf8"));
    let { compliance, failing } = fromKey(rows, sr);
    let checkFn: Parameters<typeof discoverAlternatives>[0]["check"];
    if (check) {
      const { runOurs } = await import("./ours.js");
      const { checkCompliance } = await import("../core/engine.js");
      compliance = (await runOurs(c.case_id, spec, join(RESULTS, "..", "..", c.submittal_pdf), {}, true)).res; // $0 replay
      failing = compliance.findings.filter((f) => f.verdict === "DEVIATES");
      // Checks run ONE AT A TIME so each budget check sees the ledger after the previous check.
      checkFn = (pdf, url) => (queue = queue.catch(() => {}).then(async () => {
        const before = geminiTotal();
        if (before + CHECK_EST > GEMINI_STOP) { stopped = true; throw new Error(`budget stop: Gemini ledger $${before.toFixed(2)} + est $${CHECK_EST} > $${GEMINI_STOP}`); }
        try {
          // cached by (spec bytes, candidate bytes): a re-score after a discovery-code fix costs $0
          const fit = (await cached("dcheck", hash({ spec: hash(spec.bytes), pdf: hash(pdf.bytes) }), () => checkCompliance({ spec, submittal: pdf, options: { specReading: sr } }))).value;
          checks[url] = { manufacturer: fit.manufacturer, model: fit.model, summary: fit.summary, usd: geminiTotal() - before,
            failing: Object.fromEntries(failing.map((f) => { const g = matchFinding(f, fit); return [`${f.req.id} ${f.req.attribute}`, g ? `${g.verdict}${g.verdict === "COMPLIES" && !g.submitted?.source.verified ? " (quote unverified)" : ""}` : "not checked"]; })) };
          return fit;
        } catch (e) { checks[url] ??= { error: (e as Error).message.slice(0, 200), usd: geminiTotal() - before }; throw e; }
      }));
    }

    // before
    const oldQ = oldBuildQuery(compliance, failing);
    const oldHits = (await searchCached({ query: oldQ, why: "open web" })).hits;
    const before = oldRank(oldHits).slice(0, 3).map((h) => h.url);

    // after
    const prev = readJson<any>(join(check ? RUNS2 : RUNS, `${c.case_id}.json`), {});
    const t0 = performance.now();
    const r = await discoverAlternatives({ compliance, failing, spec_key: c.case_id, makers: sr.manufacturers, orEqual: sr.or_equal, check: checkFn, noCache: false });
    const secs = (performance.now() - t0) / 1000;
    const out = {
      case_id: c.case_id, split: c.hidden ? "hidden" : c.split, equipment_type: sr.equipment_type, makers: sr.manufacturers, or_equal: sr.or_equal,
      failing: failing.map((f) => `${f.req.id} ${f.req.attribute}`), before_query: oldQ, before,
      queries: r.queries, considered: r.considered, alternatives: r.alternatives.map((a) => ({ manufacturer: a.manufacturer, model: a.model, url: a.datasheet_url, summary: a.spec_fit.summary })),
      // first-run Exa $ (a re-run served from cache costs 0, so keep the first figure)
      exa_usd: r.cost_usd > 0 ? r.cost_usd : prev.exa_usd ?? 0, gemini_usd: check ? r.cost_usd : 0, seconds: r.cost_usd > 0 || prev.seconds === undefined ? Math.round(secs * 10) / 10 : prev.seconds, // live-search timing
      sub_pages: (await loadPdf(join(RESULTS, "..", "..", c.submittal_pdf))).pageCount, spec_pages: spec.pageCount,
      ...(check ? { checks, submittal: { manufacturer: compliance.manufacturer, model: compliance.model }, gemini_ledger_after: geminiTotal() } : {}),
    };
    writeFileSync(join(check ? RUNS2 : RUNS, `${c.case_id}.json`), JSON.stringify(out, null, 2));
    const st = (s: string) => r.considered.filter((x) => x.status === s).length;
    if (check) console.log(`${c.case_id}: ${r.alternatives.length} verified, ${Object.keys(checks).length} checked, Gemini $${out.gemini_usd.toFixed(3)}, ledger $${geminiTotal().toFixed(2)}`);
    else console.log(`${c.case_id}: ${st("unverified") + st("kept")} to check, ${st("rejected")} rejected, ${secs.toFixed(1)} s, Exa $${out.exa_usd.toFixed(3)}`);
  }
  console.log(`Exa spent by discovery searches since start of this eval: $${exaSpent().toFixed(3)}`);
}

const picked = (run: any): string[] => run.considered.filter((x: any) => x.status === "unverified" || x.status === "kept").map((x: any) => x.url);
const allRuns = () => cases().map(({ c }) => readJson<any>(join(RUNS, `${c.case_id}.json`), null)).filter(Boolean);

/** First-page text of every URL we score, so a human can label it (stored, not executed). */
async function dump() {
  const f = join(OUT, "texts.json");
  const texts = readJson<Record<string, any>>(f, {});
  for (const run of allRuns()) {
    for (const url of new Set([...run.before, ...picked(run)])) {
      if (texts[url]) continue;
      try {
        const p = await loadPdf(url, { timeoutMs: 30_000, maxBytes: 20 * 1024 * 1024 });
        texts[url] = { pages: p.pageCount, p1: p.pages[0]?.replace(/\s+/g, " ").slice(0, 700), p2: p.pages[1]?.replace(/\s+/g, " ").slice(0, 300) };
      } catch (e) { texts[url] = { error: (e as Error).message.slice(0, 150) }; }
      writeFileSync(f, JSON.stringify(texts, null, 2));
    }
  }
  const labels = readJson<Record<string, any>>(join(OUT, "labels.json"), {});
  console.log(`unlabelled: ${Object.keys(texts).filter((u) => !labels[u]).length} of ${Object.keys(texts).length}`);
}

interface Label { datasheet: boolean; type_ok: boolean; oem: boolean; note: string }
function score() {
  const labels = readJson<Record<string, Label>>(join(OUT, "labels.json"), {});
  const good = (u: string) => { const l = labels[u]; return l ? l.datasheet && l.type_ok && l.oem : undefined; };
  const anyDs = (u: string) => { const l = labels[u]; return l ? l.datasheet && l.type_ok : undefined; };
  const runs = allRuns();
  const rows = runs.map((r) => {
    const after = picked(r);
    const g = (us: string[], f: (u: string) => boolean | undefined) => us.filter((u) => f(u)).length;
    const unl = [...after, ...r.before].filter((u) => labels[u] === undefined).length;
    // Gemini $ estimate for stage 2: this case's measured pass-2 cost on its own submittal, scaled by pages sent.
    const pass2 = readJson<any>(join(RESULTS, "readings", "ours", `${r.case_id}.json`), {}).pass2_usd ?? 0.05;
    const est = r.considered.filter((x: any) => after.includes(x.url))
      .reduce((s: number, x: any) => s + pass2 * (r.spec_pages + (x.pages ?? r.sub_pages)) / (r.spec_pages + r.sub_pages), 0);
    return {
      case_id: r.case_id, split: r.split, type: r.equipment_type, makers: (r.makers ?? []).length,
      before_n: r.before.length, before_good: g(r.before, good), before_ds: g(r.before, anyDs),
      after_n: after.length, after_good: g(after, good), after_ds: g(after, anyDs),
      rejected: r.considered.filter((x: any) => x.status === "rejected").length,
      exa_usd: (r.queries?.length ?? 2) * EXA_PER_CALL, seconds: r.seconds, unlabelled: unl, gemini_est_usd: Math.round(est * 1e4) / 1e4,
      after_urls: after, before_urls: r.before,
    };
  });
  const tot = (k: keyof (typeof rows)[number]) => rows.reduce((s, r) => s + Number(r[k]), 0);
  const n = rows.length;
  const summary = {
    generated: new Date().toISOString(), cases: n, method: "stage 1: Exa search + code screen, $0 Gemini; labels = human read of fetched text",
    before: { hit_at_3: rows.filter((r) => r.before_good > 0).length / n, precision: tot("before_good") / Math.max(1, tot("before_n")), datasheet_any_maker_precision: tot("before_ds") / Math.max(1, tot("before_n")), candidates: tot("before_n"), exa_queries_per_case: 1 },
    after: { hit_at_3: rows.filter((r) => r.after_good > 0).length / n, precision: tot("after_good") / Math.max(1, tot("after_n")), datasheet_any_maker_precision: tot("after_ds") / Math.max(1, tot("after_n")), candidates: tot("after_n"), exa_queries_per_case: 2 },
    exa_usd_total: Math.round(tot("exa_usd") * 1e4) / 1e4, exa_usd_per_case: Math.round(tot("exa_usd") / n * 1e4) / 1e4,
    seconds_per_case_median: rows.map((r) => r.seconds).sort((a, b) => a - b)[Math.floor(n / 2)],
    gemini_usd_estimate_stage2: Math.round(tot("gemini_est_usd") * 100) / 100,
    unlabelled: tot("unlabelled"), per_case: rows,
  };
  // ---- stage 2: the engine on each candidate (runs_check/) ----
  const r2 = cases().map(({ c }) => readJson<any>(join(RUNS2, `${c.case_id}.json`), null)).filter(Boolean);
  const cls = (k: any) => k.error ? (/budget stop/.test(k.error) ? "not run (budget stop)" : "check error")
    : Object.values(k.failing).every((v: any) => v === "COMPLIES") ? "fixes every failing row"
    : Object.values(k.failing).some((v: any) => /^DEVIATES/.test(v)) ? "deviates on a failing row" : "not sure / missing on a failing row";
  const stage2 = r2.length ? {
    cases_run: r2.length,
    cases_with_verified_alternative: r2.filter((r) => r.alternatives.length).length,
    candidates_checked: r2.reduce((n, r) => n + Object.keys(r.checks).length, 0),
    candidate_outcomes: r2.flatMap((r) => Object.values(r.checks).map(cls)).reduce((m: Record<string, number>, k) => ((m[k] = (m[k] ?? 0) + 1), m), {}),
    gemini_usd: Math.round(r2.reduce((n, r) => n + Object.values(r.checks).reduce((a: number, k: any) => a + (k.usd ?? 0), 0), 0) * 1e4) / 1e4,
    per_case: r2.map((r) => ({ case_id: r.case_id, failing_rows: r.failing.length, verified: r.alternatives,
      candidates: Object.entries(r.checks).map(([url, k]: [string, any]) => ({ url, outcome: cls(k), maker_model: [k.manufacturer, k.model].filter(Boolean).join(" "), summary: k.summary, failing: k.failing, error: k.error, usd: Math.round((k.usd ?? 0) * 1e4) / 1e4 })),
      rejected_before_engine: r.considered.filter((x: any) => !(x.url in r.checks)).length })),
  } : undefined;
  Object.assign(summary, { stage2 });
  writeFileSync(join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const notes = existsSync(join(OUT, "NOTES.md")) ? readFileSync(join(OUT, "NOTES.md"), "utf8") : "";
  const table = rows.map((r) => `| ${r.case_id} | ${r.split} | ${r.type} | ${r.makers || "–"} | ${r.before_good}/${r.before_n} | ${r.after_good}/${r.after_n} | ${r.rejected} | $${r.exa_usd.toFixed(3)} | ${r.seconds} | $${r.gemini_est_usd.toFixed(3)} |`).join("\n");
  writeFileSync(join(OUT, "REPORT.md"), `# Discovery eval — does the search find real manufacturer datasheets?

Generated ${summary.generated} by \`npx tsx eval/discovery.ts score\` (stage 1: Exa search + code screen, **$0 Gemini**).
${n} cases = every case in data/cases whose answer key has DEVIATES rows (dev + test + hidden).

| | before (1 query, top 3, no screen) | after (2 queries + code screen) |
|---|---|---|
| **hit@3** (≥1 real OEM datasheet of the right type among the ≤3 sent to the engine) | **${pct(summary.before.hit_at_3)}** | **${pct(summary.after.hit_at_3)}** |
| **precision** (share of those candidates that are real OEM datasheets of the right type) | **${pct(summary.before.precision)}** (${tot("before_good")}/${tot("before_n")}) | **${pct(summary.after.precision)}** (${tot("after_good")}/${tot("after_n")}) |
| precision, any publisher (datasheet of the right type, OEM or reseller copy) | ${pct(summary.before.datasheet_any_maker_precision)} | ${pct(summary.after.datasheet_any_maker_precision)} |
| Exa searches per case | 1 ($0.007) | 2 ($${summary.exa_usd_per_case}) |

Exa total for the "after" searches: $${summary.exa_usd_total}. Median seconds per case (search + download + screen of up to 8 PDFs): ${summary.seconds_per_case_median} s.
Estimated Gemini to run the engine on every "after" candidate (stage 2): **$${summary.gemini_usd_estimate_stage2}** (method below).
Unlabelled URLs: ${summary.unlabelled}.

## Per case
good/sent = real OEM datasheets of the right type / candidates that would be sent to the engine.

| case | split | equipment type (from the spec reading) | spec names makers | before good/sent | after good/sent | rejected (screen, download, rank) | Exa $ | s | Gemini est. |
|---|---|---|---|---|---|---|---|---|---|
${table}

${stage2 ? `## Stage 2 — the compliance engine on each candidate (Gemini)

Each candidate was checked by the SAME engine against the SAME spec reading; the failing rows are the engine's own
DEVIATES rows for the original submittal (replayed at $0). "Verified alternative" = maker+model verbatim in the PDF and
every failing row COMPLIES with a quote verified on its page.

- cases run: ${stage2.cases_run}; **cases with ≥1 verified alternative: ${stage2.cases_with_verified_alternative}**
- candidates checked: ${stage2.candidates_checked}; outcomes: ${Object.entries(stage2.candidate_outcomes).map(([k, v]) => `${k} ${v}`).join(", ")}
- Gemini spent: $${stage2.gemini_usd}

| case | failing rows | verified alternative | candidate outcomes |
|---|---|---|---|
${stage2.per_case.map((c: any) => `| ${c.case_id} | ${c.failing_rows} | ${c.verified.map((a: any) => `${a.manufacturer} ${a.model}`).join("; ") || "none"} | ${c.candidates.map((k: any) => `${k.maker_model || k.url.split("/").pop()?.slice(0, 40)}: ${k.outcome}`).join("<br>")} |`).join("\n")}

` : ""}${notes}`);
  console.log(`hit@3 ${pct(summary.before.hit_at_3)} → ${pct(summary.after.hit_at_3)}; precision ${pct(summary.before.precision)} → ${pct(summary.after.precision)}; Exa $${summary.exa_usd_total}; unlabelled ${summary.unlabelled}`);
}

const cmd = process.argv[2];
if (cmd === "run") await run();
else if (cmd === "dump") await dump();
else if (cmd === "score") score();
else console.log("usage: npx tsx eval/discovery.ts run|dump|score [--cases A,B] [--check]");
