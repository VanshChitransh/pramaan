// The live-site budget is summed from blob names; a parse slip would silently disable the budget.
import { expect, test } from "vitest";
import { parseRecord } from "../../api/_guard.js";

test("spend record names parse back to time, caller and dollars", () => {
  expect(parseRecord("spend/1764842400000_a1b2c3d4e5f6_0.083100-Xy9AbC.txt")).toEqual({ ms: 1764842400000, ip: "a1b2c3d4e5f6", usd: 0.0831 });
  expect(parseRecord("spend/1764842400000_a1b2c3d4e5f6_0.000000.txt").usd).toBe(0);
  expect(parseRecord("spend/1764842400000_a1b2c3d4e5f6_-0.416900-Xy9AbC.txt").usd).toBe(-0.4169); // settle record after a reservation
});
