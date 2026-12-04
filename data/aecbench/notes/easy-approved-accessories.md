# easy-approved-accessories

## 1. Header
- Instance: easy-approved-accessories
- Project: REES (OMD Raymond F. Rees Training Center, Enlisted Barracks EB6)
- Spec: 10 28 00 Toilet, Bath, and Laundry Accessories, manual pp 365-366
- Product: Bobrick B-165 Series Channel-Frame Mirror (the BOD product named in 2.04.F.4)
- expected_determination: approved; difficulty: easy; GT findings: none

## 2. Submittal
Bobrick manufacturer Technical Data Sheet, 2 pages (PDF), "Revised 1/22/26". Clean text layer. Size table is plain text. Materials and the guide-spec paragraph sit on page 2.

## 3. Spec requirements for this product
| Clause | Requirement | Value |
|---|---|---|
| 2.01.A | BOD manufacturer | Bobrick |
| 2.02.C | Stainless steel sheet | ASTM A666, Type 304 |
| 2.02.E | Mirror glass | Annealed float, ASTM C1036 Type I Class 1 Q2; silvering per ASTM C1503 |
| 2.03.A | SS finish | Satin, unless otherwise noted |
| 2.04.F | Framed mirror | SS framed, 1/4 in annealed float glass, ASTM C1036 |
| 2.04.F.1 | Sizes | 36x48 (SLQ), 18x30 (restrooms) |
| 2.04.F.2 | Frame | "0.05 inchangle shapes, with mitered and welded and ground corners, and tamperproof hanging system; satin finish" |
| 2.04.F.3 | Backing | Full-size, min 0.03 in galvanized steel sheet + nonabsorptive filler |
| 2.04.F.4 | Product | Bobrick B-165 |
| 1.02.B | Product data | size, finish, function, attachment |

## 4. Per GT finding
None. See section 5.

## 5. Approved instance: what a careful reviewer would flag (each one scores 0 under the verifier)
- **2.02.C / 2.03.A: Type 304, satin finish → submittal says Type 430, bright polished.** Sub p2: "Frame — Type-430 stainless steel, 1/2" x 1/2" x 3/8" ... channel ... with bright polished finish." and "all exposed surfaces shall have bright polished finish." Spec p365: "C. Stainless Steel Sheet: ASTM A666, Type 304." / "A. Stainless Steel: Satin finish, unless otherwise noted." Spec p366 2.04.F.2: "...tamperproof hanging system; satin finish." This is a clear literal NOT_MET on two clauses.
- **2.04.F.2 frame geometry:** the spec wants 0.05 in angle shapes with welded and ground corners. B-165 is a "One piece frame with 90 degree mitered corners" channel. The frame thickness is not stated anywhere.
- **2.04.F.2 tamperproof hanging:** sub p2 says the mirror "may be unlocked by inserting two flat blade screwdrivers". That is arguably not tamperproof.
- **2.04.F.3 backing:** the sheet says "Galvanized steel back" with no thickness. The 0.03 in minimum is unverifiable.
- **2.02.E glass standard:** the sheet says "No. 1 quality, 1/4" (6mm) select float glass" and cites no ASTM C1036 or C1503. Unverifiable as written. Annealed is implied, not stated.
- **2.04.F.1 sizes:** 18x30 is listed (B-165 1830). 36x48 is not a standard size, but special sizes are allowed (Designer's Note 1/4). Minor.

**Is "zero findings" defensible?** Only under the rule "the BOD model named in 2.04.F.4 is accepted as-is". The spec contradicts its own BOD: the B-165 data sheet says Type 430 bright polished, while the spec says Type 304 satin. A literal spec-vs-datasheet checker, or a careful human, flags at least the finish and the alloy.

**Inconsistency with the sibling GT:** easy-rejected-accessories marks Frost's "bright annealed finish" NOT_MET against 2.03.A. Bobrick's "bright polished finish" has the same defect and is approved here.

## 6. Missed issues
All the items in section 5. The strongest are 2.02.C (Type 430 vs 304) and 2.03.A / 2.04.F.2 (bright polished vs satin).

## 7. Mapping to our schema
An approved verdict expects all COMPLIES. Our engine would correctly output DEVIATES on 2.02.C and 2.03.A, plus NOT_SURE or MISSING on 2.04.F.3 and 2.02.E. A "BOD product named" flag might downgrade these to notes, but the alloy and finish values are hard contradictions.

## 8. Recommendation
**DISCARD**, or keep only as a documented "BOD-contradiction" case with relabelled GT. The zero-finding label is not defensible against the literal spec. A correct engine scores 0 here.
