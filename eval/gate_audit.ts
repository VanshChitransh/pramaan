// Diagnosis only ($0, no API calls, frozen engine untouched): when our checks turn a model's COMPLIES/DEVIATES into
// NOT_SURE, was the model right, and WHY did the check fire? Second text extractor = poppler `pdftotext -layout`.
// Usage: npx tsx eval/gate_audit.ts   → eval/results/gate_audit.json + printed tables
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadPdf, type LoadedPdf } from "../core/pdf.js";
import { findQuote, normalize, numbersIn } from "../core/quote.js";
import { loadCases, loadKey, matchCase, RESULTS, ROOT, splitOf, type KeyRow, type SysOutput, type SysRow } from "./lib.js";

const squash = (s: string) => normalize(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const parts = (q: string) => q.split(/\.{3,}|…/).map(squash).filter((x) => x.length >= 4);
const onText = (q: string, t: string) => { const ps = parts(q); const T = squash(t); return ps.length > 0 && ps.every((p) => T.includes(p)); };
const layoutPages = (f: string) => execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8", maxBuffer: 64 << 20 }).split("\f");
const raw = (sys: string, id: string): SysOutput => JSON.parse(readFileSync(join(RESULTS, "raw", sys, `${id}.json`), "utf8"));
const key = (r: { article_ref: string; attribute: string }) => `${normalize(r.article_ref)}|${normalize(r.attribute)}`;

function classify(r: SysRow, fin: SysRow | undefined, sub: LoadedPdf, lay: string[], specPdf: LoadedPdf, specLay: string[]): string {
  const note = fin?.note ?? "";
  const sq = r.spec_quote ?? "";
  if (sq && !findQuote(sq, specPdf.pages, r.spec_page).verified) return onText(sq, specLay.join(" ")) ? "spec_quote:extractor_differs" : "spec_quote:absent";
  const q = r.submittal_quote ?? "", p = r.submittal_page;
  if (!q.trim()) return "no_submittal_quote";
  const c = findQuote(q, sub.pages, p);
  if (p && sub.isLikelyScanned[p - 1]) return "scanned_page";
  if (!c.verified) {
    if (lay.some((t) => onText(q, t))) return "extractor_differs (pdftotext finds it)";
    return "quote_absent_both_extractors";
  }
  if (p && c.page && Math.abs(c.page - p) > 1) return "quote_on_other_page";
  const want = numbersIn(r.submitted_value ?? ""), have = numbersIn(q);
  if (want.length && !want.some((n) => have.includes(n) || have.includes(n / 1000) || have.includes(n * 1000))) return "value_not_in_quote";
  if (/below the .* threshold|confidence/i.test(note)) return c.score < 1 ? "low_confidence:fuzzy_or_neighbour_page" : "low_confidence:other";
  if (/code|disagree|computed|re-check/i.test(note)) return "code_recheck_veto";
  return "other";
}

async function main() {
  const keyRows = loadKey();
  const cases = loadCases().filter((c) => splitOf(c) !== "dev");
  const out: any[] = [];
  for (const c of cases) {
    const [spec, sub] = await Promise.all([loadPdf(join(ROOT, c.spec_pdf)), loadPdf(join(ROOT, c.submittal_pdf))]);
    const lay = layoutPages(join(ROOT, c.submittal_pdf)), specLay = layoutPages(join(ROOT, c.spec_pdf));
    const kr = keyRows.filter((k) => k.case_id === c.case_id);
    // source readings: B1's raw rows (final = ours_on_b1) and ours' own primary reading (final = ours)
    const ourPrimary = JSON.parse(readFileSync(join(RESULTS, "readings", "ours", `${c.case_id}.json`), "utf8")).readings.primary.requirements
      .map((x: any) => ({ ...x, note: x.reason, submitted_value: x.submitted_value || undefined })) as SysRow[];
    for (const [label, src, finSys] of [["b1", raw("b1", c.case_id).rows, "ours_on_b1"], ["ours", ourPrimary, "ours"]] as const) {
      const fin = new Map(raw(finSys, c.case_id).rows.filter((r) => r.verdict !== "NOT_CHECKABLE").map((r) => [key(r), r]));
      const { pairs } = matchCase(kr, src as SysRow[]);
      const kOf = new Map<SysRow, KeyRow>(); for (const pr of pairs) if (pr.r) kOf.set(pr.r, pr.k);
      for (const r of src as SysRow[]) {
        if (r.verdict !== "COMPLIES" && r.verdict !== "DEVIATES") continue;
        const f = fin.get(key(r));
        const k = kOf.get(r);
        const row = { reader: label, case_id: c.case_id, article_ref: r.article_ref, attribute: r.attribute, model_verdict: r.verdict, final: f?.verdict ?? "?",
          key_req: k?.req_id ?? null, model_correct: k ? k.acceptable_verdicts.includes(r.verdict as any) : null,
          final_correct: k && f ? k.acceptable_verdicts.includes((f.verdict === "NOT_CHECKABLE" ? "NOT_SURE" : f.verdict) as any) : null,
          submittal_quote: r.submittal_quote, submittal_page: r.submittal_page, final_note: f?.note?.slice(0, 240) };
        const vetoed = f?.verdict === "NOT_SURE";
        // B1 "unverifiable" (our report metric) is independent of the veto: evaluate the citation for every B1 C/D row
        const cq = r.submittal_quote ? findQuote(r.submittal_quote, sub.pages, r.submittal_page) : undefined;
        const unverifiable = !cq?.verified || !r.submittal_page || !cq.page || Math.abs(cq.page - r.submittal_page) > 1;
        out.push({ ...row, vetoed, cls: vetoed || unverifiable ? classify(r, f, sub, lay, spec, specLay) : null, unverifiable_citation: unverifiable });
      }
    }
  }
  const tab = (rows: any[], by: (r: any) => string) => {
    const m: Record<string, { n: number; model_right: number; model_wrong: number; not_in_key: number }> = {};
    for (const r of rows) { const k = by(r); m[k] ??= { n: 0, model_right: 0, model_wrong: 0, not_in_key: 0 }; m[k].n++; r.model_correct === null ? m[k].not_in_key++ : r.model_correct ? m[k].model_right++ : m[k].model_wrong++; }
    return m;
  };
  const summary = {
    note: "Diagnosis only. Frozen engine and frozen scores unchanged. Rows = model COMPLIES/DEVIATES on test+hidden; 'vetoed' = our checks turned it into NOT_SURE. model_right/wrong = per key v2 acceptable verdicts (rows matched to the key by the eval matcher).",
    vetoed_b1_reading: tab(out.filter((r) => r.reader === "b1" && r.vetoed), (r) => r.cls),
    vetoed_ours_reading: tab(out.filter((r) => r.reader === "ours" && r.vetoed), (r) => r.cls),
    b1_unverifiable_citations: tab(out.filter((r) => r.reader === "b1" && r.unverifiable_citation), (r) => r.cls),
    b1_unverifiable_by_case: tab(out.filter((r) => r.reader === "b1" && r.unverifiable_citation), (r) => r.case_id),
  };
  writeFileSync(join(RESULTS, "gate_audit.json"), JSON.stringify({ summary, rows: out }, null, 1));
  for (const [k, v] of Object.entries(summary)) if (typeof v === "object") { console.log(`\n${k}`); console.table(v); }
}
main().catch((e) => { console.error(e); process.exit(1); });
