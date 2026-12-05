// Checks one published CPM example (data/cpm_cases/*.json) against core/cpm.ts. Used by the test and the risk report.
// Conventions: "zero_based" = ours (ES/EF offsets, EF exclusive). "one_based_start_of_day" (Mosaic / scheduling software):
// EST = ES + 1, EFT = EF, LST = LS + 1, LFT = LF; floats are the same in both.
import { cpm, type Activity } from "../core/cpm.js";

type Field = "ES" | "EF" | "LS" | "LF" | "TF" | "FF";
export interface CpmCase {
  id: string; title: string;
  source: { citation: string; url: string; page: string; retrieved: string };
  convention: "zero_based" | "one_based_start_of_day";
  activities: Activity[];
  published: {
    finish?: number;
    acts?: Record<string, Partial<Record<Field, number>>>;
    text_values?: Partial<Record<Field, Record<string, number>>>;
    critical?: string[];
    critical_paths?: string[][];
  };
  published_errors: { field: string; published: unknown; correct: unknown; why: string }[];
}

export function checkCase(c: CpmCase) {
  const r = cpm(c.activities);
  const one = c.convention === "one_based_start_of_day";
  const val = (id: string, f: Field): number => {
    const a = r.acts[id];
    if (!a) throw new Error(`${c.id}: no activity ${id}`);
    const v = { ES: a.ES, EF: a.EF, LS: a.LS, LF: a.LF, TF: a.total_float, FF: a.free_float }[f];
    return one && (f === "ES" || f === "LS") ? v + 1 : v;
  };
  const got: [string, unknown, unknown][] = []; // [field path, published, engine]
  if (c.published.finish !== undefined) got.push(["finish", c.published.finish, r.finish]);
  for (const [id, fs] of Object.entries(c.published.acts ?? {}))
    for (const [f, v] of Object.entries(fs)) got.push([`acts.${id}.${f}`, v, val(id, f as Field)]);
  for (const [f, m] of Object.entries(c.published.text_values ?? {}))
    for (const [id, v] of Object.entries(m!)) got.push([`text_values.${f}.${id}`, v, val(id, f as Field)]);
  if (c.published.critical) got.push(["critical", c.published.critical, Object.values(r.acts).filter((a) => a.critical).map((a) => a.id)]);
  if (c.published.critical_paths) got.push(["critical_paths", c.published.critical_paths, r.critical_paths]);

  const errs = new Map(c.published_errors.map((e) => [e.field, e]));
  // "critical" is a set: compare sorted. Everything else (numbers, ordered critical paths) compares as-is.
  const norm = (x: unknown) => (Array.isArray(x) && x.every((v) => typeof v === "string") ? [...x].sort() : x);
  const same = (a: unknown, b: unknown) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  const mismatches: string[] = [], errors: { field: string; published: unknown; correct: unknown; engine: unknown; why: string }[] = [];
  let matched = 0;
  for (const [field, pub, eng] of got) {
    const e = errs.get(field);
    if (e) {
      if (!same(e.published, pub)) mismatches.push(`${field}: error entry says published ${JSON.stringify(e.published)} but case has ${JSON.stringify(pub)}`);
      if (same(e.correct, pub)) mismatches.push(`${field}: error entry's "correct" equals the published value`);
      errors.push({ field, published: pub, correct: e.correct, engine: eng, why: e.why });
      if (!same(eng, e.correct)) mismatches.push(`${field}: engine ${JSON.stringify(eng)} ≠ corrected ${JSON.stringify(e.correct)}`);
    } else if (same(pub, eng)) matched++;
    else mismatches.push(`${field}: published ${JSON.stringify(pub)} ≠ engine ${JSON.stringify(eng)}`);
  }
  for (const f of errs.keys()) if (!got.some(([g]) => g === f)) mismatches.push(`error entry ${f} matches no published field`);
  return { id: c.id, title: c.title, source: c.source, checked: got.length, matched, errors, mismatches };
}
