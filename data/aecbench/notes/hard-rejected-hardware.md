# hard-rejected-hardware

## 1. Header
- Instance: hard-rejected-hardware
- Project: REES (OMD Raymond F. Rees Training Center - Enlisted Barracks EB6)
- Spec section: 08 71 00 Door Hardware, manual pp 293-304
- Product: Kwikset Residential Door Hardware
- expected_determination: rejected; difficulty: hard; 4 GT findings (all NOT_MET)

## 2. Submittal
- Kwikset 2022 consumer "Product Catalog" brochure (marketing), 13 pp (spreads numbered 2-24). Text clean but mostly product names; product images carry most content. Finish availability matrix (p12) garbled multi-column. No technical data at all: no ANSI/BHMA grade, no UL listing, no backset/throw, no function codes.

## 3. Spec requirements relevant to locksets
| Clause | Requirement | Value |
|---|---|---|
| 2.01.B.3 | Locksets mfr | "Latches & Locksets: Schlage (SCH) None- Owner Standard" (p295) |
| 2.01.A | Substitutions | "equivalent quality, size, type, finish, and function ... except for those items which are a required standard" (p295) |
| 3.05 | Lock models | Schlage L9010 / L9080L / L9092LEL / L9092LEU (mortise), 626 (pp300-304) |
| 2.08.B | Throw 5/8"/1/2" (p297) |
| 2.08.D | Mortise locks w/ indicator at unisex toilets (p297) |
| 1.06.C.1 | UL listed for fire-rated openings (p295) |
| 1.05 | QA: "Perform work in accordance with ... ANSI A117.1 ... NFPA 101 ... NFPA 80 ... NFPA 252 ... UBC7-2 and UL10C." (p294) |

Note: the word "Grade" does not appear anywhere in section 08 71 00; "mortise" appears only in 2.08.D; "commercial", "institutional", "military" do not appear.

## 4. GT findings
### F1 1.05 NOT_MET "lock grade" (keywords grade 1, grade 3, residential, commercial, not met, ansi)
- Spec 1.05 p294 (verbatim above): standards list only; no lock grade.
- Submittal: no grade stated (searched "grade", "ANSI", "BHMA": no hits). Residential stated: p11 "A full line of residential door lock products"; p8 "add a level of sophistication and elegance to nearly any residential setting".
- Verdict: DISAGREE on clause, AGREE on substance. Grade 1 is inferred from the Schlage L BOD (3.05 / 2.01.B.3), not stated in 1.05. GT note "Kwikset products are residential Grade 3" is not supported by the submittal text. A correct reviewer would cite 2.01.B.3 or 3.05, and would score 0 on this finding.
### F2 2.01.B.3 NOT_MET "lock type" (mortise vs cylindrical)
- Spec p295 "3. Latches & Locksets: Schlage (SCH) None- Owner Standard"; mortise type comes from 3.05 L9xxx models (and 2.08.D).
- Submittal p8-11: "KNOBS", "LEVERS", "HANDLESETS", "DEADBOLTS", smart locks; no mortise lock anywhere.
- Verdict: AGREE on status, DEBATABLE on clause (2.01.B.3 names a manufacturer, not a lock type; 3.05 is the better clause). Acceptable because 2.01.B.3 is the lockset row.
### F3 2.01.B.3 NOT_MET "specified manufacturer"
- Spec p295 "Schlage (SCH) None- Owner Standard"; submittal p13 "Kwikset ... Spectrum Brands HHI".
- Verdict: AGREE. This is exactly the 2.01.B.3 owner-standard line. Clean, verifiable.
### F4 1.05 NOT_MET "commercial application suitability"
- Spec 1.05 p294: standards list (A117.1, NFPA 101/80/252, UL10C). No "commercial/institutional" requirement.
- Submittal: residential/consumer features (p4 "in your home", p6 "Wi-Fi", p10 "Bluetooth").
- Verdict: DEBATABLE/DISAGREE on clause. 1.05 does list A117.1 and NFPA 80, so NOT_MET (better: CANNOT_VERIFY, since no A117.1/UL data shown) has a hook in 1.05, but the "commercial/military/institutional" requirement is not in the spec text. Duplicates F1 in spirit.

Scoring note: F2 and F3 share clause 2.01.B.3, F1 and F4 share 1.05. One output line can satisfy both members of a pair if it contains >=2 keywords of each, so the duplicates are not unfair, but an agent citing correct clauses (3.05, 2.01.A) loses F1, F4 and possibly F2.

## 6. Missed issues
- 2.01.A: substitution not allowed for owner-standard items -> rejection basis; not cited.
- 1.06.C.1: no UL fire listing shown (CANNOT_VERIFY) - for fire-rated openings.
- 2.15 / 3.05 electrified functions (L9092EL/EU, 12/24 VDC, RX): no equivalent; Wi-Fi/Bluetooth smart locks are not access-control-integrated electrified mortise locks.
- 2.08.B throw, 2.08.A strikes: no data (CANNOT_VERIFY).
- Finish 626: Kwikset "26D" satin chrome appears available - effectively the only thing that could match.

## 7. Mapping to our schema
- F1 -> DEVIATES (row really belongs to 3.05 / BOD "Schlage L Series Grade 1 mortise"); our quote would come from 3.05 not 1.05.
- F2 -> DEVIATES (lock type, from 3.05 models).
- F3 -> DEVIATES (2.01.B.3 manufacturer). Strongest row.
- F4 -> DEVIATES or NOT_SURE (A117.1/NFPA compliance not shown) - document/judgement level.
- Whole submittal is a consumer brochure, not product data -> document-level reject.

## 8. Recommendation
MAYBE. Determination (rejected) is unambiguous and F3 is a clean, quotable spec-vs-submittal row. But two of four GT rows cite 1.05 for requirements (Grade 1, commercial use) that 1.05 does not contain, and the "Grade 3" claim is not in the submittal. For our scoring, keep F3 (and F2 remapped to 3.05) as gold; treat F1/F4 as soft/inferred.
