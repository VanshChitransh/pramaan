// Turns eval/results.json into what the Accuracy page says. Every number and every takeaway sentence is
// computed here from the file, so a new run (or a new "ours_v2" system) updates the page with no copy edits.
import { accuracy as t } from "./content";
import { pct } from "./format";
import type { EvalResults, EvalSystem } from "./types";

export type Mark = "ours" | "gemini" | "gemini-pro" | "code" | "paper";

export type Sys = EvalSystem & {
  ours: boolean;
  name: string; // "Gemini Flash"
  sub: string; // "both PDFs, one prompt"
  mark: Mark;
  tone: string; // CSS modifier: same colour for a system everywhere
  caught?: { n: number; of: number; falseAlarms: number };
  checkable: number;
};

export const isOurs = (s: Pick<EvalSystem, "kind">) => s.kind.startsWith("ours");

/** Ours first (current, then newer versions), then baselines in file order. Position and colour never move. */
export function systems(data: EvalResults): Sys[] {
  const list = [...data.systems.filter(isOurs), ...data.systems.filter((s) => !isOurs(s))];
  return list.map((s) => {
    const comma = s.label.indexOf(",");
    const d = s.deviates;
    return {
      ...s,
      ours: isOurs(s),
      name: comma < 0 ? s.label : s.label.slice(0, comma),
      sub: comma < 0 ? "" : s.label.slice(comma + 1).trim(),
      mark: isOurs(s) ? "ours" : /gemini/i.test(s.label + s.model) ? (/pro/i.test(s.label) ? "gemini-pro" : "gemini") : "code",
      tone: isOurs(s) ? s.kind.replace(/[^\w-]/g, "") : "baseline",
      caught: d.tp !== undefined && d.fn !== undefined && d.fp !== undefined ? { n: d.tp, of: d.tp + d.fn, falseAlarms: d.fp } : undefined,
      checkable: 1 - s.invented_value_rate,
    };
  });
}

export const alarms = (n: number) => (n === 0 ? "no false alarms" : n === 1 ? "1 false alarm" : `${n} false alarms`);
export const caughtText = (s: Sys) => (s.caught ? `${s.caught.n} of ${s.caught.of}` : pct(s.deviates.recall.v));
export const money = (n: number) => (n === 0 ? "$0" : n < 0.01 ? "under 1 cent" : `$${n.toFixed(2)}`);
export const duration = (s: number) => (s < 1 ? "under 1 s" : s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

const top = (list: Sys[], by: (s: Sys) => number) => list.reduce((a, b) => (by(b) > by(a) ? b : a));
const join = (parts: string[]) => parts.join(" ");

/** The case whose submittal is a scanned (image-only) sheet, if the test set has one. */
const scannedCase = (data: EvalResults) => data.cases.find((c) => /scan/i.test(c.submittal));

export function caughtTakeaway(data: EvalResults, list: Sys[]) {
  const best = top(list, (s) => s.deviates.recall.v);
  const ours = list.filter((s) => s.ours);
  const out = [best.ours ? `${best.name} caught the most: ${caughtText(best)}.` : `${best.name} caught the most (${caughtText(best)}).`];
  for (const o of ours) if (o !== best) out.push(`${o.name} caught ${caughtText(o)}${o.caught ? `, with ${alarms(o.caught.falseAlarms)}` : ""}.`);
  const sc = scannedCase(data);
  const misses = data.cases.reduce((n, c) => n + c.deviates_total - c.deviates_found, 0);
  if (sc && sc.deviates_total > sc.deviates_found && ours.some((o) => o.kind === "ours" && o !== best))
    out.push(`${sc.deviates_total - sc.deviates_found} of the first engine's ${misses} misses are on one scanned data sheet it couldn't read (fixed since with OCR; see Known limits).`);
  return join(out);
}

export function checkTakeaway(list: Sys[]) {
  const ours = list.filter((s) => s.ours);
  const others = list.filter((s) => !s.ours && s.checkable < 1);
  const out = ours.map((o) => (o.checkable >= 0.995 ? `Every yes/no answer from ${o.name} has its quote on the page it cites.` : `${pct(o.checkable)} of ${o.name}'s yes/no answers have their quote on the page they cite.`));
  if (others.length) out.push(`For the others: ${others.map((s) => `${s.name} ${pct(s.checkable)}`).join(", ")}.`);
  return join(out);
}

export function answeredTakeaway(list: Sys[]) {
  const best = top(list, (s) => s.coverage);
  const out = list.filter((s) => s.ours).map((o) => `${o.name} answered ${pct(o.coverage)} of requirements and said "not sure" or left the rest.`);
  if (!best.ours) out.push(`${best.name} answered the most: ${pct(best.coverage)}.`);
  return join(out);
}

export type AecRow = { key: string; name: string; sub: string; mark: Mark; tone: string; v: number };
export function aecRows(data: EvalResults): AecRow[] {
  const a = data.aecbench;
  if (!a) return [];
  const rows: AecRow[] = [
    { key: "ours", name: "Pramaan", sub: "", mark: "ours", tone: "ours", v: a.ours },
    ...(a.b1_flash_one_prompt !== undefined ? [{ key: "b1", name: t.aec.flash, sub: "", mark: "gemini" as const, tone: "baseline", v: a.b1_flash_one_prompt }] : []),
    { key: "tools", name: t.aec.withTools, sub: t.aec.published, mark: "paper", tone: "published", v: a.paper_best_with_tools },
    { key: "plain", name: t.aec.plain, sub: t.aec.published, mark: "paper", tone: "published", v: a.paper_best_plain_agent },
  ];
  return rows;
}

export function aecTakeaway(data: EvalResults) {
  const a = data.aecbench;
  if (!a) return "";
  const rows = aecRows(data);
  const lo = Math.min(...rows.map((r) => r.v)), hi = Math.max(...rows.map((r) => r.v));
  const flash = a.b1_flash_one_prompt;
  return `On ${a.n} tasks someone else wrote and grades, scores are close: from ${lo} to ${hi}. Pramaan scored ${a.ours}${flash !== undefined ? `; raw Gemini Flash with the same prompt scored ${flash}` : ""}.`;
}

/** One-line headline for the home page card: the held-out v2 result when the file has it, else the older set. */
export function headline(data: EvalResults) {
  const t2 = data.test2 && systems({ ...data, systems: data.test2.systems });
  const v2 = t2?.find((s) => s.kind === "ours_v2"), flash = t2?.find((s) => !s.ours);
  if (data.test2 && v2?.caught) {
    return `On ${data.test2.cases} new test cases nothing had seen, Pramaan caught ${caughtText(v2)} real problems with ${alarms(v2.caught.falseAlarms)}${flash?.caught ? ` (Gemini Flash alone: ${caughtText(flash)}, ${alarms(flash.caught.falseAlarms)})` : ""}, and ${pct(v2.checkable)} of its yes/no answers have a quote you can check on the cited page.`;
  }
  const o = systems(data).find((s) => s.kind === "ours");
  if (!o) return "";
  const check = o.checkable >= 0.995 ? "every yes/no answer has a quote you can check on the cited page" : `${pct(o.checkable)} of yes/no answers have a quote you can check`;
  return `On ${data.test_set.cases} test cases it had never seen, Pramaan caught ${caughtText(o)} real problems${o.caught ? ` with ${alarms(o.caught.falseAlarms)}` : ""}, and ${check}.`;
}

export type Limit = { id: string; what: string; why: string; status: "fixed" | "improved" | "known" };

/** The honest effect of the OCR fix on the held-out set, from test2 (v1 vs v2 on the same reading). */
function scanEffect(data: EvalResults) {
  const t2 = data.test2;
  if (!t2) return "";
  const [v1, v2] = ["ours", "ours_v2"].map((k) => t2.systems.find((s) => s.kind === k));
  if (!v1 || !v2) return "";
  return ` On the new held-out set: ${t2.ocr.tesseract} answers checked against Tesseract's text, ${t2.ocr.model_read} read by the model only (labelled weaker proof). It caught the same ${v2.deviates.tp ?? ""} problems as before; what it added is answers (${pct(v1.coverage)} to ${pct(v2.coverage)} of rows).`;
}

/** "Known limits": each cause counted from the wrong-rows list (plus AEC-Bench approved tasks). Zero-count causes drop out. */
export function limits(data: EvalResults): Limit[] {
  const w = data.wrong;
  const count = (f: (x: (typeof w)[number]) => boolean) => w.filter(f).length;
  const sc = scannedCase(data);
  const recheck = count((x) => /code says/.test(x.why));
  const noRow = count((x) => x.got === "no matching row");
  const confident = count((x) => /^(COMPLIES|DEVIATES)/.test(x.got));
  const items: (Omit<Limit, "why" | "status"> | false)[] = [
    !!sc && sc.deviates_total > sc.deviates_found && {
      id: "scan",
      what: `Scanned data sheet (${sc.id}): caught ${sc.deviates_found} of ${sc.deviates_total} problems, "not sure" on ${sc.not_sure} of ${sc.rows} rows.`,
    },
    recheck > 0 && { id: "recheck", what: `Our own number re-check overruled ${recheck} answers and turned them into "not sure".` },
    noRow > 0 && { id: "noRow", what: `${noRow} requirements in the answer key got no row from us at all.` },
    confident > 0 && { id: "confident", what: `${confident} rows got a firm yes or no that the key says is wrong.` },
    !!data.aecbench?.approved_passed_ours && { id: "approved", what: `"Approved product" tasks on AEC-Bench: ${data.aecbench.approved_passed_ours} passed${data.aecbench.with_layer ? `; ${data.aecbench.with_layer.approved_passed_ours} with the review-decision layer (designed after seeing these tasks)` : ""}.` },
  ];
  return [
    ...items.filter((x): x is Omit<Limit, "why" | "status"> => !!x).map((x) => ({
      ...x,
      why: t.limits.why[x.id as keyof typeof t.limits.why] + (x.id === "scan" ? scanEffect(data) : ""),
      status: t.limits.status_of[x.id] ?? "known",
    })),
    ...(data.extra_limits ?? []),
  ];
}
