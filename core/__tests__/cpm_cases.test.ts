// Published worked CPM examples (data/cpm_cases/*.json): our engine must reproduce EVERY published number.
// Where a source is wrong, the case lists it in published_errors with the correct value and why; the test then
// checks (a) the engine gives the correct value and (b) the published value really differs (so an error entry
// can never hide a mismatch). Run `npx tsx eval/risk_report.ts` for the reproduction table.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkCase, type CpmCase } from "../../eval/cpm_cases.js";

const dir = join(import.meta.dirname, "../../data/cpm_cases");
const cases: CpmCase[] = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));

describe("published CPM examples", () => {
  it("has the cases", () => expect(cases.length).toBeGreaterThanOrEqual(10));
  for (const c of cases) {
    it(`${c.id}: every published number reproduced (errors in the source documented)`, () => {
      const r = checkCase(c);
      expect(r.mismatches).toEqual([]);
      expect(r.checked).toBeGreaterThan(0);
    });
  }
});
