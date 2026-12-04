# medium-rr-firestop

## 1. Header
- Instance: medium-rr-firestop | Project: uccs
- Spec: Section 07 84 13 Penetration Firestopping, manual pp 343-347
- Product: Hilti Electrical Firestop Solutions | expected_determination: revise_and_resubmit | difficulty: medium

## 2. Submittal
- Hilti "Summary Brochure - Hilti - Electrical Firestop Solutions" (Hilti Cable Management), H520 3550528 08/16. 6 PDF pages: cover, product blurbs (Speed Sleeve CP 653, Sleeve Kit, Cable Collar, Plugs, Block, Composite Sheet, Gangplate, Cable Disc, FS ONE MAX, Smoke and Acoustic Sleeve), selection matrix, services page, order-information table.
- Text layer has lost the "fi"/"fl" ligatures ("irestop", "ill", "langes"), which hurts keyword matching. p4 selection matrix is a graphic grid; text extraction is scrambled.

## 3. Spec requirements relevant
1.4.A product data for each type; 1.4.B product schedule with design designations; 2.1.A.2.a(1)/(2) UL/Intertek classification marking; 2.2.B/C/D F/T/L ratings; 2.2.E E84 / VOC.

## 4. GT findings
**F1. 1.4.A product data vs marketing brochure, CANNOT_VERIFY**
- Spec p343: "A. Product Data: For each type of product."
- Submittal p2: "LEADING THE INDUSTRY IN FIRE PROTECTION PRODUCTS, SERVICES AND SOFTWARE"; "Don't be misled by imitators and marketing ploys"; p5 "Why is Hilti no. 1 for firestop solutions?". No technical data tables for any product.
- Verdict: **AGREE, document-level.**

**F2. 2.1.A.2.a.1 UL classification markings, CANNOT_VERIFY**
- Spec p344: "a. Penetration firestopping systems shall bear classification marking of a qualified testing agency. 1) UL in its 'Fire Resistance Directory.'"
- Submittal: only p3 "UL systems for a wide variety of base materials and penetrations" (Cable Disc). No UL directory designations, system numbers, or classification marks. Searched "UL", "classif", "directory", "system", "ASTM", "E814", "1479".
- Verdict: **AGREE.** Clause numbering "2.1.A.2.a.1" maps to the real "2.1.A.2.a.1)".

## 5. Approved audit
N/A.

## 6. Missed issues
- F/T/L ratings, E84, VOC values: absent for every product (p3 FS ONE MAX only "LEED compliant VOC results").
- Includes a non-firestop product: p3 "Non-Fire-Rated Walls / Smoke and Acoustic Sleeve CS-SL SA" - not applicable to rated penetrations.
- No indication which products are proposed for which penetrations (1.4.B).

## 7. Mapping to our schema
- F1 -> document-level NOT_SURE ("brochure, not product data"); per-requirement it becomes MISSING across 2.2.B-E.
- F2 -> MISSING.

## 8. Recommendation
**USE (F1 as document-level).** Labels defensible and clauses correct. Good test for "brochure with no values -> MISSING everywhere, not COMPLIES". Watch the ligature-dropped text ("irestop") if our extraction relies on keyword matches.
