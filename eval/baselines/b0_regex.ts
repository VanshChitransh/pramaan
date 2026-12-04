// B0: keyword/regex checker, $0, no LLM. The floor: shows the task is not "grep the number".
// Spec: every "number + unit" (and "UL nnn" / "NEMA x") in PARTs 1-2 becomes a requirement, labelled by the words before it.
// Submittal: find the same unit on a line sharing a label word; compare numbers. Not found → MISSING.
import { loadPdf } from "../../core/pdf.js";
import type { SysOutput, SysRow } from "../lib.js";

const UNIT: Record<string, [string, number]> = {
  ka: ["A", 1000], kaic: ["A", 1000], a: ["A", 1], amp: ["A", 1], amps: ["A", 1], amperes: ["A", 1], ampere: ["A", 1],
  v: ["V", 1], volts: ["V", 1], volt: ["V", 1], kv: ["V", 1000], kw: ["kW", 1], kva: ["kVA", 1], hz: ["Hz", 1],
  "%": ["%", 1], percent: ["%", 1], "°c": ["C", 1], c: ["C", 1], rpm: ["rpm", 1], psi: ["psi", 1], db: ["dB", 1], dba: ["dB", 1],
  "g/l": ["g/L", 1], gpf: ["gpf", 1], lb: ["lb", 1], lbs: ["lb", 1], kv_bil: ["V", 1000],
};
const QTY = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(kAIC|kA|kVA|kW|kV|amperes|ampere|amps|amp|A|volts|volt|V|Hz|%|percent|°\s?C|rpm|psi|dBA|dB|g\/L|gpf|lbs|lb)\b/gi;
const STD = /\b(UL\s?\d{2,4}|NEMA\s+(?:Type\s+)?(?:\d{1,2}X?|3R|3RX|4X))\b/gi;
const STOP = new Set("the and for with shall be of to in a an at by on or as rated rating minimum maximum not less than more least".split(" "));
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !STOP.has(w));
const lines = (pages: string[]) => pages.flatMap((t, i) => t.split(/\n|(?<=\.)\s{2,}/).map((l) => ({ l: l.trim(), p: i + 1 }))).filter((x) => x.l);

function quantities(l: string) {
  return [...l.matchAll(QTY)].map((m) => {
    const u = UNIT[m[2].toLowerCase().replace(/\s/g, "")] ?? UNIT[m[2].toLowerCase().replace("°", "°")];
    return u ? { raw: m[0], value: Number(m[1].replace(/,/g, "")) * u[1], unit: u[0], at: m.index! } : undefined;
  }).filter((x): x is NonNullable<typeof x> => !!x);
}
const stdKey = (s: string) => s.toUpperCase().replace(/\s+/g, " ").replace(/NEMA TYPE /, "NEMA ").replace(/UL ?/, "UL ");

export async function regexBaseline(case_id: string, specPath: string, subPath: string): Promise<SysOutput> {
  const t0 = performance.now();
  const [spec, sub] = await Promise.all([loadPdf(specPath), loadPdf(subPath)]);
  const subLines = lines(sub.pages);
  const rows: SysRow[] = [];
  let art = "", labels: string[] = [], part = 0;
  for (const { l, p } of lines(spec.pages)) {
    const pm = l.match(/^PART\s+(\d)/i); if (pm) part = Number(pm[1]);
    if (part >= 3) continue;
    const am = l.match(/^(\d+\.\d+)\s/); if (am) { art = am[1]; labels = []; }
    const lm = l.match(/^([A-Z]|\d{1,2}|[a-z])[.)]\s/);
    if (lm && !am) { const lv = /[A-Z]/.test(lm[1]) ? 0 : /\d/.test(lm[1]) ? 1 : 2; labels = [...labels.slice(0, lv), lm[1]]; }
    const ref = [art, ...labels].filter(Boolean).join(".");
    for (const q of quantities(l)) {
      const attr = words(l.slice(Math.max(0, q.at - 60), q.at)).slice(-4);
      const op = /minimum|at least|not less/i.test(l) ? ">=" : /maximum|not (?:to )?exceed|not more/i.test(l) ? "<=" : "=";
      let best: { l: string; p: number; v: number; raw: string; s: number } | undefined;
      for (const s of subLines) for (const sq of quantities(s.l)) {
        if (sq.unit !== q.unit) continue;
        const share = words(s.l).filter((w) => attr.includes(w)).length;
        if (share > 0 && (!best || share > best.s)) best = { l: s.l, p: s.p, v: sq.value, raw: sq.raw, s: share };
      }
      const ok = best && (op === ">=" ? best.v >= q.value : op === "<=" ? best.v <= q.value : best.v === q.value);
      rows.push({ article_ref: ref, attribute: attr.join(" ") || q.unit, required_value: q.raw, spec_quote: l.slice(0, 300), spec_page: p,
        verdict: !best ? "MISSING" : ok ? "COMPLIES" : "DEVIATES",
        submitted_value: best?.raw, submittal_quote: best?.l.slice(0, 250), submittal_page: best?.p });
    }
    for (const m of l.matchAll(STD)) {
      const want = stdKey(m[1]);
      const hit = subLines.find((s) => [...s.l.matchAll(STD)].some((x) => stdKey(x[1]) === want));
      const nema = want.startsWith("NEMA") ? subLines.find((s) => [...s.l.matchAll(STD)].some((x) => stdKey(x[1]).startsWith("NEMA"))) : undefined;
      const other = !hit && nema ? [...nema.l.matchAll(STD)].find((x) => stdKey(x[1]).startsWith("NEMA")) : undefined;
      rows.push({ article_ref: ref, attribute: want.startsWith("UL") ? "listing standard" : "enclosure type", required_value: m[1], spec_quote: l.slice(0, 300), spec_page: p,
        verdict: hit ? "COMPLIES" : other ? "DEVIATES" : "MISSING",
        submitted_value: hit ? m[1] : other?.[1], submittal_quote: (hit ?? (other ? nema : undefined))?.l.slice(0, 250), submittal_page: (hit ?? (other ? nema : undefined))?.p });
    }
  }
  return { system: "b0", case_id, model: "regex", rows, cost_usd: 0, latency_ms: Math.round(performance.now() - t0) };
}
