# medium-approved-watercloset

## 1. Header
- Instance: medium-approved-watercloset | Project: WPL
- Spec: 22 42 13.13 Commercial Water Closets, manual pp 423-426
- Product: Kohler Highcliff Ultra K-96057 top spud flushometer bowl
- expected_determination: approved | difficulty: medium | GT findings: none

## 2. Submittal
- Kohler specification sheet, 2 PDF pages (+ empty p3 in text). Text clean; Technical Information list readable; roughing-in drawing dimensions in text (scrambled but not needed).

## 3. Spec requirements relevant (pp 423-425)
| Clause | Requirement | Value |
|---|---|---|
| 2.1.A | Water closets | Floor mounted, bottom outlet, top spud |
| 2.1.A.1.a | BOD | Kohler Co., "product indicated on Drawings" |
| 2.1.A.2.a | Standards | ASME A112.19.2/CSA B45.1 and ASME A112.19.5 |
| 2.1.A.2.b | Material | Vitreous china |
| 2.1.A.2.c | Type | Siphon jet |
| 2.1.A.2.d | Style | Flushometer valve |
| 2.1.A.2.e | Height | Standard/Child/Handicapped per ICC A117.1 as scheduled |
| 2.1.A.2.f | Rim | Elongated |
| 2.1.A.2.g | Consumption | 1.28 or 1.6 gpf as scheduled |
| 2.1.A.2.h | Spud | NPS 1-1/2, top |
| 2.1.A.2.i | Color | White |
| 2.2 / 2.3 | Flush valve, seat | separate products (not in this submittal) |

**Drawings conflict (important):** WPL drawings p33 (sheet P001) PLUMBING FIXTURE SCHEDULE: "WC-1 WATER CLOSET, FLOOR MOUNT, FLUSH TANK (ACCESSIBLE) KOHLER HIGHLINE K-3519-0 (1.0 GPF)" with "ELONGATED OPEN FRONT SEAT, SUPPLY, STOP". This is the only WC in the schedule. So "product indicated on Drawings" is a tank-type 1.0 gpf toilet, contradicting the spec's flushometer/1.28-1.6 gpf text.

## 4. GT findings
None.

## 5. Approved: anything to flag?
Against the spec text, the bowl complies: p2 "Toilet type: Flushometer, Floor-mount", "Waste Outlet: Floor", "Bowl shape: Elongated", "Flush type: Flushometer valve siphon", "Spud size: Inlet, Top"; p1 "1-1/2" (38 mm) top spud", "Vitreous china", "ASME A112.19.2/CSA B45.1", "1.28 (4.8 lpf) or 1.6 gpf", color "0 White".
Items a careful reviewer could flag:
- **2.1.A.2.a ASME A112.19.5** not listed (only A112.19.2). CANNOT_VERIFY candidate. (A112.19.5 covers flush valves/spuds; many reviewers would let it pass.)
- **2.1.A.2.e height:** WC-1 is scheduled ACCESSIBLE; sheet gives overall "16-5/8" H" and "ADA ... compliant when installed to the specific requirements", but no rim height. Mildly unverifiable.
- **Drawings mismatch:** a reviewer who reads the fixture schedule (the prompt tells agents to use "relevant drawing sheets") would flag that the scheduled WC-1 is Kohler Highline K-3519-0 flush tank, 1.0 gpf, not a flushometer bowl. That is a NOT_MET/CANNOT_VERIFY against drawings and would zero the score.
Verdict: zero findings is defensible against the spec text alone, **not** if drawings are consulted.

## 6. Missed issues
Spec/drawing conflict (should go to an RFI); A112.19.5; rim height for accessible.

## 7. Mapping to our schema
Expect COMPLIES on 2.1.A, 2.1.A.2.b/c/d/f/g/h/i, BOD; NOT_SURE on 2.1.A.2.a (A112.19.5) and 2.1.A.2.e (height). Our engine is spec-only, so the drawings conflict would not surface unless we parse schedules.

## 8. Recommendation
**MAYBE.** Good spec-text match, but the dataset's own drawings schedule a different (tank) fixture, so the "approved" label depends on ignoring the drawings; ASME A112.19.5 absence may also produce a CANNOT_VERIFY from a careful engine.
