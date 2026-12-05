import { describe, expect, it } from "vitest";
import { decide, severityOf } from "../disposition.js";
import type { Finding } from "../schema.js";

// Invented rows (not from any eval document): attribute, spec quote, verdict.
const row = (attribute: string, verdict: Finding["verdict"], quote = "", extra: Partial<Finding> = {}): Finding => ({
  req: { id: "R01", article_ref: "2.1.A", attribute, operator: "present", value: "", quote, page: 3 },
  verdict, comparison_text: `${attribute}: ${verdict}`, confidence: 0.9,
  spec_source: { doc: "spec", quote: quote || `${attribute} shall be X.`, page: 3, verified: true },
  ...(verdict === "MISSING" ? {} : { submitted: { value: "Y", source: { doc: "sub", quote: `${attribute} Y`, page: 1, verified: true } } }),
  ...extra,
});

describe("severity table", () => {
  it.each([
    ["short-circuit current rating", "critical"], ["system voltage", "critical"], ["NEMA enclosure type", "critical"],
    ["seismic qualification", "critical"], ["UL listing", "critical"], ["temperature rise", "critical"],
    ["cooling capacity", "major"], ["sound pressure level", "major"], ["overall height", "major"],
    ["finish colour", "minor"], ["warranty period", "minor"], ["insect screens", "minor"],
    ["mystery attribute", "major"],                                     // unknown → major (conservative)
  ])("%s → %s", (attr, sev) => expect(severityOf(row(attr, "MISSING")).severity).toBe(sev));

  it("a generic attribute is raised to critical by its spec quote, never lowered", () => {
    expect(severityOf(row("test standard", "NOT_SURE", "Systems with fire ratings determined per ASTM E814.")).severity).toBe("critical");
    expect(severityOf(row("test standard", "NOT_SURE", "Standards: ASME A112.19.2.")).severity).toBe("major");
    expect(severityOf(row("colour", "NOT_SURE", "Colour: white; UL listed.")).severity).toBe("minor"); // specific attribute wins
  });

  it("manufacturer: critical unless the spec allows equals and the engine said NOT_SURE", () => {
    expect(severityOf(row("manufacturer", "DEVIATES", "Manufacturer: Acme only.")).severity).toBe("critical");
    expect(severityOf(row("manufacturer", "MISSING", "Manufacturers: Acme or approved equal.")).severity).toBe("critical");
    expect(severityOf(row("manufacturer", "NOT_SURE", "Manufacturers: Acme or approved equal.")).severity).toBe("major");
  });
});

describe("decision", () => {
  it("all complies → Approved, no comments", () => {
    const d = decide({ findings: [row("system voltage", "COMPLIES"), row("finish colour", "COMPLIES")] });
    expect(d.decision).toBe("Approved");
    expect(d.comments).toHaveLength(0);
  });
  it("only minor / major silence → Approved as noted", () => {
    const d = decide({ findings: [row("system voltage", "COMPLIES"), row("finish colour", "MISSING"), row("sound pressure level", "NOT_SURE")] });
    expect(d.decision).toBe("Approved as noted");
    expect(d.comments.every((c) => !c.blocking)).toBe(true);
  });
  it("critical silence → Revise and resubmit (provide data)", () => {
    const d = decide({ findings: [row("short-circuit current rating", "MISSING"), row("finish colour", "MISSING")] });
    expect(d.decision).toBe("Revise and resubmit");
    expect(d.comments[0]).toMatchObject({ n: 1, blocking: true, severity: "critical" });
    expect(d.comments[0].action).toMatch(/^Provide data/);
  });
  it("major DEVIATES blocks; minor DEVIATES does not", () => {
    expect(decide({ findings: [row("cooling capacity", "DEVIATES")] }).decision).toBe("Revise and resubmit");
    expect(decide({ findings: [row("finish colour", "DEVIATES")] }).decision).toBe("Approved as noted");
  });
  it("maker not allowed or wrong product type → Rejected", () => {
    expect(decide({ findings: [row("manufacturer", "DEVIATES", "Manufacturer: Acme only.")] }).decision).toBe("Rejected");
    expect(decide({ findings: [row("type", "DEVIATES", "Type: siphon jet.")] }).decision).toBe("Rejected");
  });
  it("possible (unconfirmed) maker deviation → Revise and resubmit, not Rejected", () => {
    expect(decide({ findings: [{ ...row("manufacturer", "DEVIATES", "Manufacturer: Acme only."), verified: false }] }).decision).toBe("Revise and resubmit");
  });
  it("letter quotes the spec and submittal with pages and never invents text", () => {
    const d = decide({ spec_section: "26 24 13", manufacturer: "Acme", findings: [row("system voltage", "DEVIATES", "Voltage: 480Y/277 V.")] });
    expect(d.letter).toContain("Decision: REVISE AND RESUBMIT");
    expect(d.letter).toContain(`Spec: "Voltage: 480Y/277 V." (p.3)`);
    expect(d.letter).toContain(`Submittal: "system voltage Y" (p.1)`);
  });
});
