// Guards for the copy in content.ts and the two JSON files the page reads.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { PipelineResult } from "../../core/schema.ts";
import { allContent, refs, sources, who } from "./content";
import { headline, limits, systems } from "./evalView";
import type { EvalResults } from "./types";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "../public");
const read = (p: string) => readFileSync(join(PUBLIC, p), "utf8");

/** Every string anywhere in `value`, with its path and the key it sits under. */
function strings(value: unknown, path = "allContent", key = ""): { path: string; key: string; value: string }[] {
  if (typeof value === "string") return [{ path, key, value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`, key));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`, k));
  return [];
}

// sample/result.json is excluded: it is real pipeline output shown verbatim (PDF quotes must stay exactly as printed).
const texts = [JSON.stringify(allContent), read("eval/results.json")];

describe("copy rules", () => {
  test("no em dash or en dash anywhere, including the JSON the page shows", () =>
    texts.forEach((s) => expect(s).not.toMatch(/[–—]/)));

  test("every URL and link uses https", () => {
    for (const { path, key, value } of strings(allContent)) {
      if (/^url$|Url$/.test(key)) expect(value, path).toMatch(/^https:\/\//);
      if (/^href$|Href$/.test(key)) expect(value, path).toMatch(/^(#[a-z][\w-]*$|\/[a-z]*(#[a-z][\w-]*)?$|https:\/\/)/);
      for (const m of value.matchAll(/([a-z][a-z0-9+.-]*):\/\//gi)) expect(m[1].toLowerCase(), path).toBe("https");
    }
  });

  test("every listed source has its own https URL and a checked year", () => {
    for (const s of sources) {
      expect(s.url, s.title).toMatch(/^https:\/\//);
      expect(s.checked, s.title).toBeGreaterThan(2015);
    }
    expect(new Set(sources.map((s) => s.url)).size).toBe(sources.length);
  });

  test("public copy contains no email addresses", () => {
    for (const { path, value } of strings(allContent)) expect(value, path).not.toMatch(/[^\s@]+@[^\s@]+\.[a-z]/i);
  });

  test("every claim about a competitor cites a source", () => {
    for (const row of who.rows.filter((r) => !r.ours)) {
      expect(row.cells).toHaveLength(who.columns.length - 1);
      for (const c of row.cells) expect(refs[c.ref!], `${row.name}: ${c.mark}`).toBeDefined();
    }
  });
});

describe("sample result", () => {
  const raw = JSON.parse(read("sample/result.json"));

  test("matches the pipeline schema", () => expect(() => PipelineResult.parse(raw)).not.toThrow());

  test("summary counts match the rows", () => {
    for (const c of [raw.compliance, ...(raw.alternatives ?? []).map((a: { spec_fit: unknown }) => a.spec_fit)]) {
      const n = (v: string) => c.findings.filter((f: { verdict: string }) => f.verdict === v).length;
      expect(c.summary).toMatchObject({ complies: n("COMPLIES"), deviates: n("DEVIATES"), missing: n("MISSING"), not_sure: n("NOT_SURE") });
      expect(c.summary.coverage).toBeCloseTo((c.findings.length - n("NOT_SURE")) / c.findings.length, 2);
    }
  });

  test("not-sure rows say why, and no row cites a missing quote", () => {
    for (const f of raw.compliance.findings) {
      if (f.verdict === "NOT_SURE") expect(f.reason_if_not_sure, f.req.id).toBeTruthy();
      if (f.verdict === "MISSING") expect(f.submitted, f.req.id).toBeUndefined();
      expect(f.spec_source.quote.trim(), f.req.id).not.toBe("");
    }
  });

  test("risk numbers agree with each other", () => {
    const r = raw.risk;
    const late = (Date.parse(r.expected_arrival.p50) - Date.parse(r.required_on_site)) / 864e5;
    // slip_days = days late against the need date; milestone_slip_days = days the milestone moves (after float).
    expect(r.slip_days.p50).toBe(Math.max(0, late));
    expect(r.milestone_slip_days.p50).toBe(Math.max(0, (Date.parse(r.expected_arrival.p50) - Date.parse(r.latest_safe_arrival)) / 864e5));
  });
});

test("eval results have one 'ours' system and every chart field", () => {
  const e: EvalResults = JSON.parse(read("eval/results.json"));
  expect(e.systems.filter((s) => s.kind === "ours")).toHaveLength(1);
  for (const s of e.systems) expect(s.kind, s.id).toMatch(/^(ours|ours_\w+|baseline)$/);
  for (const s of e.systems) {
    for (const m of ["precision", "recall", "f1"] as const) expect(s.deviates[m].lo).toBeLessThanOrEqual(s.deviates[m].hi);
    for (const t of e.trap_types) expect(t.id in s.by_trap, `${s.id} ${t.id}`).toBe(true);
  }
});

test("the accuracy page reads any number of our versions from the file, ours first", () => {
  const e: EvalResults = JSON.parse(read("eval/results.json"));
  const ours = e.systems.find((s) => s.kind === "ours")!;
  const withV2 = { ...e, systems: [...e.systems, { ...ours, id: "ours_v2", kind: "ours_v2" as const, label: "Pramaan v2" }] };
  const list = systems(withV2);
  expect(list.slice(0, 2).map((s) => s.id)).toEqual(["ours", "ours_v2"]);
  expect(list[1].tone).toBe("ours_v2");
  expect(list.filter((s) => !s.ours).map((s) => s.id)).toEqual(e.systems.filter((s) => s.kind === "baseline").map((s) => s.id));
  expect(headline(e)).toMatch(/caught (\d+ of \d+|\d+%) (real|known) problems/);
  for (const l of limits(e)) expect(l.why, l.id).toBeTruthy();
});
