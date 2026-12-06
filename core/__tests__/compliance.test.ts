import { describe, expect, it } from "vitest";
import { findQuote, normalize, valueNumbersInQuote, numbersIn } from "../quote.js";
import { parseAll, parseQuantity, parseNema, nemaSatisfies, parseStandards } from "../units.js";
import { compare, sameMaker, type ReqIn } from "../compare.js";

describe("quote gate", () => {
  it("degree-sign trap: superscript zero never becomes a digit", () => {
    expect(normalize("115⁰C rise")).toBe("115°c rise");
    expect(normalize("115 ºC")).toBe("115°c");
    expect(normalize("90oC rated wireway")).toBe("90°c rated wireway");
    expect(normalize("80 deg. C")).toBe("80°c");
    expect(numbersIn("115⁰C")).toEqual([115]);
    expect(numbersIn("115⁰C")).not.toContain(1150);
  });
  it("matches across line breaks, ligatures, hyphenation, curly quotes", () => {
    const pages = ["Section 26 05 73 “Short Circuit Analysis” shall be com-\nplete; the ﬁnal cross-\nsectional area"];
    expect(findQuote('Section 26 05 \n73 "Short Circuit Analysis"', pages, 1)).toMatchObject({ verified: true, method: "normalized", page: 1 });
    expect(findQuote("shall be complete; the final cross-sectional area", pages, 1).verified).toBe(true);
  });
  it("exact, adjacent page, and failure", () => {
    const pages = ["alpha page", "Bus Bracing 50 KA\n65 KA (optional)", "gamma"];
    expect(findQuote("Bus Bracing 50 KA", pages, 2)).toMatchObject({ verified: true, method: "exact", score: 1 });
    const adj = findQuote("Bus Bracing 50 KA", pages, 3);
    expect(adj).toMatchObject({ verified: true, page: 2, pageCorrected: true });
    expect(adj.score).toBeLessThan(1);
    expect(findQuote("Bus Bracing 100 KA", pages, 2).verified).toBe(false);
  });
  it("a number is never found inside a bigger number", () => {
    expect(findQuote("5 kA", ["rated 65 kA"], 1).verified).toBe(false);
    expect(findQuote("5 kA", ["rated 0.5 kA"], 1).verified).toBe(false);
  });
  it("fuzzy forgives a word but never a number", () => {
    const page = "The switchboard shall be rated 65,000 amperes symmetrical interrupting at 480 volts";
    expect(findQuote("switchboard shall be rated 65,000 amperes symetrical interrupting at 480 volts", [page], 1).method).toBe("fuzzy");
    expect(findQuote("switchboard shall be rated 42,000 amperes symmetrical interrupting at 480 volts", [page], 1).verified).toBe(false);
  });
  it("elided quotes match piecewise and are flagged", () => {
    const r = findQuote("Motor starting ... 1110", ["Motor starting kVA 9957   CCA 1110"], 1);
    expect(r.elided).toBe(true);
  });
  it("value numbers must be inside the quote", () => {
    expect(valueNumbersInQuote("65,000 A", "65,000A IR Maximum")).toBe(true);
    expect(valueNumbersInQuote("65 kA", "Interrupting Capacity 50 KA")).toBe(false);
  });
});

describe("units", () => {
  it("current with rating kinds", () => {
    expect(parseQuantity("65 kAIC")).toMatchObject({ dim: "current", value: 65000, ratingKind: "interrupting" });
    expect(parseQuantity("65 kA SCCR")).toMatchObject({ value: 65000 });
    expect(parseQuantity("100kA", "short circuit current rating")).toMatchObject({ ratingKind: "sccr" });
    expect(parseQuantity("50 KA", "Bus Bracing")).toMatchObject({ ratingKind: "bracing" });
    expect(parseQuantity("65,000A IR Maximum")).toMatchObject({ value: 65000, ratingKind: "interrupting" });
  });
  it("voltages: wye, thousands separator, kV, max rating", () => {
    expect(parseQuantity("480Y/277V")).toMatchObject({ dim: "voltage", value: 480, ln: 277 });
    expect(parseQuantity("480/277 V")).toMatchObject({ dim: "voltage", value: 480, ln: 277 });
    expect(parseQuantity("120/240 V")?.ln).toBeUndefined(); // split phase, not wye
    expect(parseQuantity("-40°C to 50°C")).toMatchObject({ dim: "temperature", min: -40, max: 50 });
    expect(parseQuantity("20-40°C")).toMatchObject({ min: 20, max: 40 });
    expect(parseQuantity("4,160 V")).toMatchObject({ value: 4160 });
    expect(parseQuantity("12.47 kV")).toMatchObject({ value: 12470 });
    expect(parseQuantity("Up to 600VAC")).toMatchObject({ value: 600, isMaxRating: true });
    expect(parseQuantity("600V Max")).toMatchObject({ value: 600, isMaxRating: true });
  });
  it("kW vs kVA stay different dimensions; standby vs prime", () => {
    expect(parseQuantity("500 ekW standby")).toMatchObject({ dim: "power_real", value: 500000, basis: "standby" });
    expect(parseQuantity("625 kVA")).toMatchObject({ dim: "power_apparent", value: 625000 });
    expect(parseQuantity("450 kW", "prime rating")).toMatchObject({ basis: "prime" });
  });
  it("Hz, phase, wire, rise, percent, ranges, fractions", () => {
    expect(parseQuantity("60 Hz")).toMatchObject({ dim: "frequency", value: 60 });
    const q = parseAll("480Y/277V, 3Ø, 4W");
    expect(q.find((x) => x.dim === "phase")?.value).toBe(3);
    expect(q.find((x) => x.dim === "wires")?.value).toBe(4);
    expect(parseQuantity("three-phase")).toMatchObject({ dim: "phase", value: 3 });
    expect(parseQuantity("115⁰C rise")).toMatchObject({ dim: "temperature_rise", value: 115 });
    expect(parseQuantity("65°C", "maximum temperature rise")).toMatchObject({ dim: "temperature_rise", value: 65 });
    expect(parseQuantity("5.75%")).toMatchObject({ dim: "percent", value: 5.75 });
    expect(parseQuantity("400A to 12,000A")).toMatchObject({ min: 400, max: 12000 });
    expect(parseQuantity("3-1/2 in")).toMatchObject({ dim: "length", value: 3.5 });
    expect(parseQuantity("1/4 inch")).toMatchObject({ value: 0.25 });
    expect(parseQuantity("450 g/L")).toMatchObject({ dim: "concentration", value: 450 });
    expect(parseQuantity("100 lb")).toMatchObject({ dim: "mass", value: 100 });
  });
  it("unknown unit is kept verbatim, not guessed", () => {
    expect(parseQuantity("64 steps")).toMatchObject({ dim: "other", unit: "steps" });
    expect(parseQuantity("rated 600")).toBeNull();
  });
  it("NEMA parsing and NEMA 250 subset logic", () => {
    expect(parseNema("Type 1 or 3R enclosures")).toEqual({ types: ["1", "3R"], mode: "options" });
    expect(parseNema("NEMA 4/4X")).toEqual({ types: ["4", "4X"], mode: "all" });
    expect(parseNema("NEMA 12")).toEqual({ types: ["12"], mode: "all" });
    expect(nemaSatisfies("4X", "4").ok).toBe(true);
    expect(nemaSatisfies("4", "4X").ok).toBe(false);   // no corrosion protection
    expect(nemaSatisfies("3R", "4").ok).toBe(false);   // no hosedown, no windblown dust
    expect(nemaSatisfies("3R", "3").ok).toBe(false);   // no windblown dust
    expect(nemaSatisfies("12", "1").ok).toBe(true);    // superset per NEMA 250 Table 1, but not the same type
    expect(nemaSatisfies("12", "1").same).toBe(false);
    expect(nemaSatisfies("1", "12").ok).toBe(false);
    expect(nemaSatisfies("12", "3R").ok).toBe(false);  // indoor only
  });
  it("UL standard numbers", () => {
    expect(parseStandards("UL891, CSA").ids).toContain("UL 891");
    expect(parseStandards("CSA Certified To: CAN/CSA-22.2 No. 31-18").ids).toContain("CSA C22.2 No. 31");
    expect(parseStandards("UL Listed").genericUL).toBe(true);
    expect(parseStandards("cULus listed to UL 1558").ids).toContain("UL 1558");
  });
});

const R = (p: Partial<ReqIn>): ReqIn => ({ kind: "numeric", operator: ">=", attribute: "", valueText: "", quote: "", ...p });

describe("compare", () => {
  it(">= and the kA trap", () => {
    expect(compare(R({ valueText: "65,000 amperes", attribute: "interrupting rating" }), { valueText: "65 kAIC", quote: "" })).toMatchObject({ verdict: "COMPLIES" });
    const d = compare(R({ valueText: "65,000 amperes", attribute: "interrupting rating" }), { valueText: "42 kAIC", quote: "" });
    expect(d.verdict).toBe("DEVIATES");
    expect(d.text).toBe("42,000 A < 65,000 A required");
  });
  it("AIC vs SCCR vs bracing → NOT_SURE", () => {
    const r = compare(R({ valueText: "65 kA", attribute: "interrupting rating" }), { valueText: "65 KA", quote: "Bus Bracing 65 KA" });
    expect(r.verdict).toBe("NOT_SURE");
  });
  it("kW vs kVA never converted", () => {
    expect(compare(R({ valueText: "500 kW", attribute: "standby rating" }), { valueText: "625 kVA", quote: "" }).verdict).toBe("NOT_SURE");
  });
  it("standby vs prime → NOT_SURE", () => {
    expect(compare(R({ valueText: "500 kW standby" }), { valueText: "500 kW", quote: "500 kW prime" }).verdict).toBe("NOT_SURE");
  });
  it("<= for temperature rise (lower is better)", () => {
    const req = R({ operator: "<=", valueText: "115°C", attribute: "temperature rise" });
    expect(compare(req, { valueText: "80°C rise", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "150°C rise", quote: "" }).verdict).toBe("DEVIATES");
  });
  it("impedance tolerance: 5.5% vs 5.75% ±7.5% complies", () => {
    const req = R({ operator: "=", valueText: "5.75%", tolerance: "±7.5%", attribute: "impedance" });
    expect(compare(req, { valueText: "5.5%", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "5.0%", quote: "" }).verdict).toBe("DEVIATES");
  });
  it("voltage: 600 V max serves 480Y/277; never 4,160 V", () => {
    expect(compare(R({ operator: "=", valueText: "480Y/277V" }), { valueText: "600V Max", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(R({ operator: "=", valueText: "4,160 V" }), { valueText: "Up to 600VAC", quote: "" }).verdict).toBe("DEVIATES");
    expect(compare(R({ operator: "=", valueText: "480Y/277V" }), { valueText: "208Y/120V", quote: "" }).verdict).toBe("DEVIATES");
  });
  it("family options: all/none/some", () => {
    const req = R({ valueText: "65 kA", attribute: "bus bracing" });
    expect(compare(req, { valueText: "", quote: "", options: ["50 kA", "65 kA"] }).verdict).toBe("NOT_SURE");
    expect(compare(req, { valueText: "", quote: "", options: ["65 kA", "100 kA"] }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "", quote: "", options: ["35 kA", "42 kA"] }).verdict).toBe("DEVIATES");
    expect(compare(R({ valueText: "2000 A", attribute: "main bus ampacity" }), { valueText: "400A to 4000A", quote: "" }).verdict).toBe("NOT_SURE");
    expect(compare(req, { valueText: "400A to 4000A", quote: "" }).verdict).toBe("DEVIATES");
  });
  it("NEMA compare", () => {
    const req = R({ kind: "enclosure", operator: "=", valueText: "NEMA 1" });
    // both options give every Type 1 protection (3R is rated for indoor or outdoor use)
    expect(compare(req, { valueText: "Type 1 or 3R enclosures", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(R({ kind: "enclosure", operator: "=", valueText: "NEMA 3R" }), { valueText: "Type 1 or 3R enclosures", quote: "" }).verdict).toBe("NOT_SURE");
    expect(compare(req, { valueText: "NEMA 1", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(R({ kind: "enclosure", operator: "=", valueText: "NEMA 4" }), { valueText: "NEMA 3R", quote: "" }).verdict).toBe("DEVIATES");
  });
  it("UL standards compare", () => {
    const req = R({ kind: "standard", operator: "present", valueText: "UL 891" });
    expect(compare(req, { valueText: "UL891", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "UL Listed", quote: "" }).verdict).toBe("NOT_SURE");
    expect(compare(req, { valueText: "CSA C22.2 No. 31", quote: "" }).verdict).toBe("DEVIATES");
    const pb2 = R({ kind: "feature", operator: "present", valueText: "NEMA Standard PB2" });
    expect(compare(pb2, { valueText: "NEMA standards PB-2", quote: "including UL891, CSA, NEMA standards PB-2, NEMA 1" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "UL 1558", quote: "" }).verdict).toBe("DEVIATES"); // switchgear standard is not the switchboard one
  });
  it("features: all terms → complies; option wording → not sure", () => {
    const req = R({ kind: "feature", operator: "present", valueText: "silver-plated copper bus", keyTerms: ["silver", "copper"] });
    expect(compare(req, { valueText: "silver plated copper bus", quote: "silver plated copper bus" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "Copper (silver finished) optional", quote: "Copper (silver finished) optional" }).verdict).toBe("NOT_SURE");
    expect(compare(req, { valueText: "tin plated aluminum", quote: "Aluminum (tin plated)", statesDifferent: true }).verdict).toBe("DEVIATES");
    expect(compare(req, { valueText: "tin plated aluminum", quote: "Aluminum (tin plated)" }).verdict).toBe("NOT_SURE");
  });
  it("manufacturers and or-equal", () => {
    const req = R({ kind: "manufacturer", operator: "in", manufacturers: ["Cutler-Hammer, Inc.", "Square D Company", "Siemens"], orEqual: true });
    expect(compare(req, { valueText: "Eaton", quote: "" }).verdict).toBe("COMPLIES");
    expect(compare(req, { valueText: "IEM", quote: "" }).verdict).toBe("NOT_SURE");
    expect(compare({ ...req, orEqual: false }, { valueText: "IEM", quote: "" }).verdict).toBe("DEVIATES");
    expect(sameMaker("Schneider Electric", "Square D")).toBe(true);
    expect(sameMaker("GE", "Generac")).toBe(false);
    // eval dev findings (logged): GE ≠ ABB, Cat = Caterpillar, same leading company word
    expect(sameMaker("General Electric Company", "ABB")).toBe(false);
    expect(sameMaker("GE Industrial Solutions", "ABB")).toBe(true);
    expect(sameMaker("Caterpillar Tractor Company", "Cat")).toBe(true);
    expect(sameMaker("Hammond EnduraCoil", "Hammond Power Solutions")).toBe(true);
    expect(sameMaker("General Electric", "General Dynamics")).toBe(false);
  });
});

describe("eval dev unit findings", () => {
  it("gal/hr and gph are the same flow; gallon singular; watts", () => {
    expect(parseAll("35.7 gal/hr")[0]).toMatchObject({ dim: "flow" });
    expect(parseAll("35 gph")[0].value).toBeCloseTo(parseAll("35 gal/hr")[0].value);
    expect(parseAll("969.7 Gallon")[0]).toMatchObject({ dim: "volume", value: 969.7 });
    expect(parseAll("250 watts")[0]).toMatchObject({ dim: "power_real", value: 250 });
  });
});
describe("eval dev unit findings 2", () => {
  it("qualifiers before the unit; min. inside a range", () => {
    expect(parseAll("65,000 rms symmetrical amperes")[0]).toMatchObject({ dim: "current", value: 65000 });
    expect(parseAll("Impedance 5% min. to 7% max.")[0]).toMatchObject({ dim: "percent", min: 5, max: 7 });
  });
});
