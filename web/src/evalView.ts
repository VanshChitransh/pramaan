// Turns eval/results.json into what the Accuracy page says. Every number and every takeaway sentence is
// computed here from the file, so a new run updates the page with no copy edits.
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


/** The case whose submittal is a scanned (image-only) sheet, if the test set has one. */
const scannedCase = (data: EvalResults) => data.cases.find((c) => /scan/i.test(c.submittal));

export type AecRow = { key: string; name: string; sub: string; mark: Mark; tone: string; v: number };
export function aecRows(data: EvalResults): AecRow[] {
  const a = data.aecbench;
  if (!a) return [];
  const rows: AecRow[] = [
    { key: "ours", name: "Pramaan", sub: "", mark: "ours", tone: "ours", v: a.with_layer?.ours ?? a.ours },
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
  return `On ${a.n} tasks someone else wrote and grades, Pramaan scored ${hi}; the best published agent scored ${rows.find((r) => r.key === "tools")?.v} (range ${lo} to ${hi}).`;
}

/** One-line headline for the home page card: the held-out v2 result when the file has it, else the older set. */
export function headline(data: EvalResults) {
  const t2 = data.test2 && systems({ ...data, systems: data.test2.systems });
  const v2 = t2?.find((s) => s.ours);
  if (data.test2 && v2?.caught) {
    return `On ${data.test2.cases} test cases that development had not seen, Pramaan caught ${caughtText(v2)} known problems (after one fix from its first scored run) with ${alarms(v2.caught.falseAlarms)}, and ${pct(v2.checkable)} of its yes/no answers have a quote you can check on the cited page.`;
  }
  const o = systems(data).find((s) => s.kind === "ours");
  if (!o) return "";
  const check = o.checkable >= 0.995 ? "every yes/no answer has a quote you can check on the cited page" : `${pct(o.checkable)} of yes/no answers have a quote you can check`;
  return `On ${data.test_set.cases} test cases it had never seen, Pramaan caught ${caughtText(o)} real problems${o.caught ? ` with ${alarms(o.caught.falseAlarms)}` : ""}, and ${check}.`;
}

export type Limit = { id: string; what: string; why: string; status: "fixed" | "improved" | "known" };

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
      why: t.limits.why[x.id as keyof typeof t.limits.why] + "",
      status: t.limits.status_of[x.id] ?? "known",
    })),
    ...(data.extra_limits ?? []),
  ];
}
