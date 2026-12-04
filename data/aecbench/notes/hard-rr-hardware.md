# hard-rr-hardware

## 1. Header
- Instance: hard-rr-hardware
- Project: REES (OMD Raymond F. Rees Training Center - Enlisted Barracks EB6)
- Spec section: 08 71 00 Door Hardware, manual pp 293-304
- Product: Ives 5BB1HW Heavy Weight Ball Bearing Hinge
- expected_determination: revise_and_resubmit; difficulty: hard; 3 GT findings

## 2. Submittal
- One catalog page (Ives "Architectural hardware products", page 22) for 5BB1HW. 1 pp. Clean text; small tables (dimensions, options, finishes) parse fine. Side tabs bleed into text (harmless).

## 3. Spec requirements relevant to hinges
| Clause | Requirement | Value |
|---|---|---|
| 2.01.B.1 | Hinges mfr | Ives (IVE); subs Bommer, McKinney, Stanley (p295) |
| 3.05 | Models | 5BB1HW 4.5 X 4.5 (652) groups 01,02,03; NRP groups 02; 630 NRP groups 06,07,08,09; **5BB1 4.5 X 4.5 652 (standard weight) groups 04,05** (pp300-304) |
| 2.07.A | Template-produced units (p297) |
| 2.07.D | Fully mortised (p297) |
| 2.07.E.1/2/3/4 | Steel hinges steel pins; non-ferrous stainless pins; exterior NRP; interior non-rising (p297) |
| 2.07.B | Phillips flat-head / machine screws (p297) |
| 1.06.C.1 | UL listed for fire-rated openings (p295) |

Submittal: "5 Knuckle, ball bearing, heavy weight full mortise hinge"; "Certified ANSI/BHMA A156.1"; "Meets ANSI/BHMA 156.7 for template hinge dimensions"; "UL 10C Listed for steel only (3 hour)"; "4.5 x 4.5  114 x 114  0.180"; "NRP Non-removable pin"; finishes "630 Satin Stainless" and "652 Satin Chrome Steel"; fasteners "12-24 x 1/2 UFPHMS, 12 x 1 1/4 FPHWS" (p1). All hinge rows comply.

## 4. GT findings
### F1 1.03.E CANNOT_VERIFY "complete hardware submittal"
- Spec p293-294: "E. Hardware Schedule: 1. Submit five copies of the final hardware schedule ... 3. ... organize hardware schedule into "hardware sets" indicating complete designations of every item required for each door or opening."
- Submittal: absent (hinge cut sheet only; searched "schedule", "set", "lock", "closer").
- Clause number is correct for "hardware schedule". Verdict: DEBATABLE. It is a document-level completeness finding. True for this instance, but **equally true for hard-approved-hardware (locks only) and hard-equal-hardware (closers only)**, which carry no 1.03.E finding. Label consistency across the family is broken; the only difference is GT author intent.
### F2 2.01.B.3 CANNOT_VERIFY "lockset data"
- Spec p295: "3. Latches & Locksets: Schlage (SCH) None- Owner Standard".
- Submittal: absent (no lockset content).
- Clause correct. Verdict: DEBATABLE. Requirement is about who makes locksets; a hinge submittal is not where lockset data lives. Same logic would demand hinge data from the Schlage submittal. CANNOT_VERIFY is a plausible status only under the "this was meant to be the full hardware package" reading.
### F3 2.01.B.6 CANNOT_VERIFY "closer data"
- Spec p295: "6. Surface Door Closers: LCN (LCN) None- Owner Standard".
- Submittal: absent.
- Clause correct (B.6). Verdict: DEBATABLE, same reason as F2.

Also: instruction.md (shared by all four hardware instances) contains F1 almost verbatim as an example line, and an example for 2.01.B.3 - label leakage.

## 5. n/a (not approved)

## 6. Missed issues (actual product-level)
- Groups 04 and 05 call for **5BB1** (standard weight), not 5BB1HW; the submittal covers only 5BB1HW. Either an unsubmitted model or an unflagged substitution of heavier hinge (upgrade; harmless but should be noted).
- 2.07.E.2 stainless pins for non-ferrous (630 stainless) hinges and E.1 steel pins for 652 steel hinges: pin material not stated (CANNOT_VERIFY, minor).
- 2.07.E.4 non-rising pins for interior doors: not stated.
- UL 10C "for steel only" - 630 stainless option has no fire listing statement; groups 06-09 use 630 (check whether those are rated openings).
None of these is in GT.

## 7. Mapping to our schema
- F1 -> document-level; our engine would say MISSING for "hardware schedule" (1.03.E). Not a per-requirement product check.
- F2 -> MISSING (2.01.B.3 lockset data) - only if we treat the submittal as the whole hardware package. Out of scope for a hinge-only check.
- F3 -> MISSING (2.01.B.6), same caveat.
- Hinge rows (2.01.B.1, 2.07.*, 3.05 hinge lines) -> COMPLIES, which GT does not score.

## 8. Recommendation
MAYBE (leaning DISCARD for engine scoring). All three GT findings are "the package is incomplete" findings, not spec-vs-datasheet checks; the hinge itself complies. Scoring rewards emitting out-of-scope MISSING rows, which conflicts with the approved sibling. Useful only if we add a "package completeness" check; otherwise use it only for hinge COMPLIES rows plus the real 5BB1 vs 5BB1HW gap.
