import { describe, expect, it } from "vitest";
import { cpm } from "../cpm.js";

// Textbook check: Hillier & Lieberman, "Introduction to Operations Research" — the Reliable Construction Co.
// project-scheduling example (14 activities, durations in weeks). Published answer: project length 44,
// critical path A→B→C→E→F→J→L→N, slacks D=4 G=4 H=4 I=2 K=1 M=4, all others 0.
// Values below were also worked by hand (forward + backward pass) before the code was run.
const reliable = [
  { id: "A", duration: 2 },
  { id: "B", duration: 4, preds: ["A"] },
  { id: "C", duration: 10, preds: ["B"] },
  { id: "D", duration: 6, preds: ["C"] },
  { id: "E", duration: 4, preds: ["C"] },
  { id: "F", duration: 5, preds: ["E"] },
  { id: "G", duration: 7, preds: ["D"] },
  { id: "H", duration: 9, preds: ["E", "G"] },
  { id: "I", duration: 7, preds: ["C"] },
  { id: "J", duration: 8, preds: ["F", "I"] },
  { id: "K", duration: 4, preds: ["J"] },
  { id: "L", duration: 5, preds: ["J"] },
  { id: "M", duration: 2, preds: ["H"] },
  { id: "N", duration: 6, preds: ["K", "L"] },
];

describe("cpm — Hillier & Lieberman Reliable Construction example", () => {
  const r = cpm(reliable);
  it("project length 44", () => expect(r.finish).toBe(44));
  it("ES/LS match the hand-worked table", () => {
    const want: Record<string, [number, number]> = {
      A: [0, 0], B: [2, 2], C: [6, 6], D: [16, 20], E: [16, 16], F: [20, 20], G: [22, 26],
      H: [29, 33], I: [16, 18], J: [25, 25], K: [33, 34], L: [33, 33], M: [38, 42], N: [38, 38],
    };
    for (const [id, [es, ls]] of Object.entries(want)) expect([id, r.acts[id].ES, r.acts[id].LS]).toEqual([id, es, ls]);
  });
  it("total float vs free float (D, G have TF 4 but FF 0; K has FF 1; M has FF 4)", () => {
    const tf = Object.fromEntries(Object.values(r.acts).map((a) => [a.id, a.total_float]));
    expect(tf).toEqual({ A: 0, B: 0, C: 0, D: 4, E: 0, F: 0, G: 4, H: 4, I: 2, J: 0, K: 1, L: 0, M: 4, N: 0 });
    expect([r.acts.D.free_float, r.acts.G.free_float, r.acts.H.free_float, r.acts.I.free_float, r.acts.K.free_float, r.acts.M.free_float]).toEqual([0, 0, 0, 2, 1, 4]);
  });
  it("single critical path A-B-C-E-F-J-L-N", () => expect(r.critical_paths).toEqual([["A", "B", "C", "E", "F", "J", "L", "N"]]));
  it("start-no-earlier-than on a float activity is absorbed; on the critical path it moves the finish", () => {
    const gatedI = cpm(reliable.map((a) => (a.id === "I" ? { ...a, earliest_start: 18 } : a)));   // I has TF 2
    expect(gatedI.finish).toBe(44);
    const gatedI3 = cpm(reliable.map((a) => (a.id === "I" ? { ...a, earliest_start: 21 } : a)));  // 5 days late, 2 float
    expect(gatedI3.finish).toBe(47);
  });
});

describe("cpm — SS/FF with lags (hand-worked)", () => {
  // X(10). Y starts 3 after X starts (SS+3), dur 4. Z must finish ≥2 after X finishes (FF+2), dur 5. W after Y,Z (FS).
  // Forward: X 0–10; Y ES=3 EF=7; Z ES=max(0, 10+2−5)=7 EF=12; W ES=12 EF=13 (dur 1). Finish 13.
  // Backward: W LF13 LS12; Y LF12 LS8; Z LF12 LS7; X LF=min(13, SS: Y.LS 8−3+10=15, FF: Z.LF 12−2=10)=10 LS0.
  const r = cpm([
    { id: "X", duration: 10 },
    { id: "Y", duration: 4, preds: [{ id: "X", type: "SS", lag: 3 }] },
    { id: "Z", duration: 5, preds: [{ id: "X", type: "FF", lag: 2 }] },
    { id: "W", duration: 1, preds: ["Y", "Z"] },
  ]);
  it("dates and floats", () => {
    expect(r.finish).toBe(13);
    expect(Object.values(r.acts).map((a) => [a.id, a.ES, a.EF, a.LS, a.LF, a.total_float])).toEqual([
      ["X", 0, 10, 0, 10, 0], ["Y", 3, 7, 8, 12, 5], ["Z", 7, 12, 7, 12, 0], ["W", 12, 13, 12, 13, 0],
    ]);
    expect(r.critical_paths).toEqual([["X", "Z", "W"]]);
  });
});

describe("cpm — validation", () => {
  it("detects a cycle", () => expect(() => cpm([{ id: "a", duration: 1, preds: ["b"] }, { id: "b", duration: 1, preds: ["a"] }])).toThrow(/cycle/));
  it("rejects unknown predecessor", () => expect(() => cpm([{ id: "a", duration: 1, preds: ["zz"] }])).toThrow(/unknown predecessor/));
  it("rejects fractional durations", () => expect(() => cpm([{ id: "a", duration: 1.5 }])).toThrow(/integer/));
});
