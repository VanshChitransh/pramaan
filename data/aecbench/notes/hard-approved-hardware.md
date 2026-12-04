# hard-approved-hardware

## 1. Header
- Instance: hard-approved-hardware
- Project: REES (OMD Raymond F. Rees Training Center - Enlisted Barracks EB6)
- Spec section: 08 71 00 Door Hardware, manual pp 293-304 (hardware groups 3.05 on pp 300-304)
- Product: Schlage L Series Grade 1 Mortise Locks
- expected_determination: approved; difficulty: hard; GT findings: none

## 2. Submittal
- Schlage L Series product brochure / catalog (Allegion, "013141, Rev. 07/25"), 26 pp (text has 27 splits, last empty).
- Text layer clean. Lever/rose/function pages are multi-column and interleave in pdftotext, but function names (L9010, L9080, L9092EL/EU) are readable. Key values are on p25-26 (Specifications / Certifications), in clean two-column tables.
- Contains: finishes (p1), lever designs (p2-5), roses/thumbturns (p6), indicators (p7-8), mechanical functions (p11-19), electrified functions (p20-23), cylinders (p24), specs/certs/warranty (p25-26).
- Does NOT contain: templates, installation instructions, parts lists, hardware schedule.

## 3. Spec requirements relevant to locksets
| Clause | Requirement | Value |
|---|---|---|
| 2.01.B.3 | Latches & Locksets manufacturer | "Schlage (SCH) None- Owner Standard" (p295) |
| 3.05 Groups 02/03/04/05/07/09 | Functions | L9092LEL 17A CON 12/24 VDC 626; L9010 17A 626; L9080L 17A 626; L9092LEU 17A RX CON 12/24 VDC 626 (pp300-304) |
| 2.08.A.1 | Strike | "manufacturer's standard wrought box strike ... with curved lip extended to protect frame" (p297) |
| 2.08.B.1/2 | Throw | 5/8" min on pairs; 1/2" min other latch/deadbolts (p297) |
| 2.08.D | Unisex toilets | mortise lock w/ occupancy indicator, ADA thumbturn (p297) - no such group in 3.05 |
| 1.06.C.1 | Fire-rated openings | UL/FM tested & listed (p295) |
| 1.05 / 1.02.A | ANSI A117.1 | (p294) |
| 2.15.A | Electrical | "24 volts, single phase, 60 Hz." (p298) |
| 1.03.B | Product data | "manufacturer's parts lists, templates and installation instructions" (p293) |
| 1.03.E | Hardware schedule | hardware sets for every opening (p293-294) |
| 2.03.E | Name plate | mfr ID only on cylinder rim / door edge (p296) |

## 4. GT findings
None.

## 5. Approved instance: anything a careful reviewer would flag?
Lock product itself complies cleanly:
- Functions present: "L/LV9092EL/EU ... Electrically locking/unlocking outside lever, outside cylinder" (p21); L9010 passage, L9080 storeroom (p11-14 function pages); "L Less conventional cylinder" option (p24) matches the "L" (less cylinder, Medeco by others) in L9080L / L9092LEL.
- p25: "Latch 3/4" (19 mm) throw stainless steel latch", "Deadbolt 1" (25 mm) throw" -> meets 2.08.B. "Standard: ANSI curved lip strike ... with dust box" -> meets 2.08.A.1.
- p26: "ANSI/BHMA A156.13-2017 Series 1000, Grade 1 Operational and Security"; "Complies with ICC A117.1"; "UL 10C and CAN/ULC-S104 3-hour fire door (except L9076 and L9077)"; "Input voltage 12V or 24V DC"; "Request to Exit Modular option on L909X"; finish 626 listed (p1, p25).
Items a strict reviewer could raise (each would score 0 if output as NOT_MET/CANNOT_VERIFY):
- 1.03.B: no templates / installation instructions / parts lists in the submittal. Only "Installation should be in accordance with existing codes" notes. Exactly the same gap as hard-rr-hardware.
- 1.03.E: no hardware schedule / hardware sets; locks only. **This is the same condition GT penalises in hard-rr-hardware (hinge only) as CANNOT_VERIFY 1.03.E.** By the rr logic, the approved instance should also be CANNOT_VERIFY on 1.03.E, and on 2.01.B.6 (no LCN closer data) and 2.01.B.1 (no hinges). The labels are inconsistent across the family.
- "CON" (Schlage quick-connect) suffix in L9092LEL/LEU ... CON: not mentioned anywhere in the brochure (grep "CON", "connector": no hits). Minor CANNOT_VERIFY.
- 17A lever/rose: lever 17 (Sparta) shown p4; rose A shown p6 - OK.
Additional problem: instruction.md for THIS approved instance contains example lines `{"status": "CANNOT_VERIFY", "spec_clause": "1.03.E", ... "Submittal includes only hinge data..."}` and `{"status": "NOT_MET", "spec_clause": "2.01.B.3", ...}` - the rr GT verbatim. It primes agents to emit 1.03.E CANNOT_VERIFY here.
Verdict: "zero findings" is defensible at the product level (the Schlage L brochure genuinely satisfies every lock requirement), but NOT consistent with how the sibling rr instance is labelled. A reviewer applying the rr standard would fail this.

## 6. Missed issues
- 1.03.B templates/install instructions absent (also absent in all 4 hardware submittals).
- CON connector option not documented.
Neither is a product deviation.

## 7. Mapping to our schema
- Expected: all lock rows COMPLIES (2.01.B.3, 2.08.A.1, 2.08.B, 1.06.C.1, 2.15.A, 3.05 functions). 
- Our engine is per-requirement: we would naturally emit MISSING for 1.03.B (templates) and NOT_SURE/MISSING for non-lock items (hinges, closers, exit devices) unless we scope requirements to the submitted product. For this instance we must scope to "locksets" or we fail. Document-level 1.03.E should be suppressed or marked out-of-scope.

## 8. Recommendation
MAYBE. Good spec-vs-datasheet shape and the lock data is clean, so it is a strong positive test for COMPLIES rows. But the binary verifier (any CANNOT_VERIFY = 0) plus the rr instance's 1.03.E label make the scoring hinge on a scoping convention, not correctness. Use it for our own per-requirement COMPLIES scoring (lock rows), not as a pass/fail on "zero issues".
