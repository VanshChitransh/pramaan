# easy-rejected-painting

## 1. Header
- Instance: easy-rejected-painting | Project: UCCS
- Spec: 09 91 23 Interior Painting, manual pp 525-531
- Product: Rust-Oleum Professional High Performance DTM Alkyd Enamel (450 VOC), form PRO-02
- expected_determination: rejected | difficulty: easy | 3 GT findings (all NOT_MET)

## 2. Submittal
- Rust-Oleum Technical Data sheet (Form GDH-762 Rev 072720), 2 PDF pages (+ empty p3 in text).
- Text clean. Physical properties in a simple two-column table on p2, readable.

## 3. Spec requirements relevant
1.4.A.1 MPI APL printout; 1.4.A.2 indicate VOC; 2.2.A MPI listed; 2.2.A.2 BOD SW Pro-Mar 200 Zero VOC or equal; 2.2.C VOC limits: flat 5, nonflat 5, primers 50, rust-preventive 100 g/L; 3.7.A-E schedule: all topcoats latex; 3.7.B.1.a steel prime coat "Primer, alkyd, anti-corrosive, for metal, MPI #79"; 1.2.A substrates include galvanized metal.

## 4. Per GT finding
**F1: 2.2.C, VOC content, NOT_MET**
- Spec p527: "C. VOC Content: ... 1. Flat Paints and Coatings: 5 g/L. 2. Nonflat Paints and Coatings: 5 g/L. 3. Primers, Sealers, and Undercoaters: 50 g/L. 4. Rust-Preventive Coatings: 100 g/L."
- Submittal p2: "Volatile Organic Compounds <450 g/l (3.75 lbs./gal.)"; title "DTM ALKYD ENAMEL (450 VOC)".
- Verdict: **AGREE.** Clause 2.2.C correct; 5 g/L confirmed for nonflat (2.2.C.2). Even under the most lenient category (rust-preventive, 100 g/L, arguably applicable since sheet says "excellent rust prevention") 450 fails.

**F2: 3.7, paint system type, NOT_MET**
- Spec p530-531: 3.7 "INTERIOR PAINTING SCHEDULE"; every topcoat is "Latex, interior ..." e.g. 3.7.B.1.c "Topcoat: Latex, interior, high performance architectural, semi-gloss (MPI Gloss Level 5)."
- Submittal p1: "Rust-Oleum® Professional DTM Alkyd Enamels are oil-modified alkyds"; p2 "Resin Type Modified Alkyd".
- Verdict: **AGREE with caveat.** GT note "All painting schedules specify latex systems" is slightly overbroad: 3.7.B.1.a calls for an alkyd anti-corrosive primer on steel. As a topcoat/finish system, alkyd does not match. Clause 3.7 (parent) is acceptable; a model citing 3.7.B.1.c would miss on exact match.

**F3: 2.2.A, MPI listing, NOT_MET**
- Spec p527: "A. MPI Standards: Products shall comply with MPI standards indicated and shall be listed in its "MPI Approved Products Lists.""
- Submittal: absent after searching "MPI", "Master Painters", "Approved Products", "#" numbers - no MPI reference anywhere.
- Verdict: **DEBATABLE.** The submittal is silent; it does not prove the product is unlisted. CANNOT_VERIFY is the more defensible status from the documents alone; NOT_MET requires outside knowledge. Clause number correct.

## 5. N/A

## 6. Missed issues
- Submittal p1: "Not for use on galvanized steel." Spec 1.2.A.2 includes galvanized metal substrates (3.7.C). Real limitation.
- 1.4.A.1 MPI APL printout missing (document-level).
- Application window "32-90ºF ... humidity is below 65%" vs spec 1.8 50-95 °F - not a product deviation.
- BOD substitution (2.2.A.2) - different manufacturer, not "equal".

## 7. Mapping to our schema
- F1 -> DEVIATES (2.2.C.2, value 450 vs 5 g/L). Requirement-level, numeric. Ideal test row.
- F2 -> DEVIATES (3.7.x topcoat type latex vs alkyd). Requirement-level.
- F3 -> NOT_SURE (or MISSING evidence). Our engine should not say DEVIATES here; treat GT's NOT_MET as a label disagreement.

## 8. Recommendation
**USE.** Clear numeric VOC failure and resin-type failure; F3 status is debatable (would map to NOT_SURE for us), so score F3 leniently.
