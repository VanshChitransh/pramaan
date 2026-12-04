// Parity checks for the verifier port: these cases follow directly from reading tests/test.sh.
import { test, expect } from "vitest";
import { listInstances, loadGt, scoreTheirs, parseJsonl } from "./load";

const all = listInstances();
const byId = (id: string) => all.find((i) => i.id === id)!;

test("36 instances, 69 GT findings, decisions 17/16/3", () => {
  expect(all.length).toBe(36);
  expect(all.reduce((n, i) => n + loadGt(i).length, 0)).toBe(69);
  expect(["USE", "MAYBE", "DISCARD"].map((d) => all.filter((i) => i.decision === d).length)).toEqual([17, 16, 3]);
});

test("echoing the GT itself scores 1.0 on every non-approved instance", () => {
  for (const i of all) {
    const gt = loadGt(i);
    if (gt.length) expect(scoreTheirs(gt, gt.map((g) => ({ ...g }))).reward).toBe(1);
  }
});

test("clause must match exactly; status hyphens/spaces normalise; 2 keywords needed", () => {
  const gt = loadGt(byId("hard-equal-panelboard")); // 2.1.H.1 MET_WITH_NOTE, 2.1.A CANNOT_VERIFY
  const ok = { status: "cannot verify", spec_clause: " 2.1.A ", requirement: "seismic", title: "No IEEE 344 data" };
  expect(scoreTheirs(gt, [ok]).found).toEqual([false, true]);
  expect(scoreTheirs(gt, [{ ...ok, spec_clause: "2.1 A" }]).found[1]).toBe(false);
  // keywords are matched over ALL values incl. status: "cannot verify" (space) is itself a GT keyword,
  // so use the canonical underscore status to test the 1-keyword case.
  expect(scoreTheirs(gt, [{ ...ok, status: "CANNOT_VERIFY", title: "" }]).found[1]).toBe(false);
  expect(scoreTheirs(gt, [{ ...ok, title: "" }]).found[1]).toBe(true); // quirk: status text supplies keyword #2
});

test("approved verifier: any NOT_MET/CANNOT_VERIFY → 0; MET lines are free; missing file → 0", () => {
  const gt = loadGt(byId("hard-approved-panelboard"));
  expect(scoreTheirs(gt, [{ status: "MET", spec_clause: "2.1.A" }]).reward).toBe(1);
  expect(scoreTheirs(gt, [{ status: "Cannot-Verify", spec_clause: "2.1.H.1" }]).reward).toBe(0);
  expect(scoreTheirs(gt, null).reward).toBe(0);
  expect(parseJsonl('{"status":"MET"}\nnot json\n\n').length).toBe(1);
});
