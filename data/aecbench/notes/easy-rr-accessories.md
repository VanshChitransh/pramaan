# easy-rr-accessories

## 1. Header
- Instance: easy-rr-accessories
- Project: REES
- Spec: 10 28 00 Toilet, Bath, and Laundry Accessories, manual pp 365-366
- Product: ASI Washroom Accessories Catalog
- expected_determination: revise_and_resubmit; difficulty: easy; GT findings: 2 (both CANNOT_VERIFY)

## 2. Submittal
ASI full-line marketing/product catalog "Washroom Accessories", © 2019, 114 printed pages (the text split has 115 entries; the last is empty). Text layer is mostly clean but multi-column, so columns interleave. Page 3 is image-only. Many product photos.

**Long-document rule applied:** I read pp 1-10 fully, including the navigation and category index on p8-9 (Mirrors p62, Feminine Hygiene p67, Specialty Accessories p70, Shelves p90, Custodial p92). I then read every page that grep hit for the spec's products: mirror/0620 (pp 62-66, 110, 112), napkin/tampon (67-68), robe/coat hook (70-71), seat cover (72), utility shelf/mop (91-93).

## 3. Spec requirements relevant
- 1.02.B Product data: "Submit data on accessories describing size, finish, details of function, and attachment methods."
- 2.01.B.2 ASI is a listed manufacturer.
- 2.04.D-I and 2.05.A list the required items, each tied to a Bobrick model: coat hook B-233, towel hook B-6827, framed mirror B-165, seat cover dispenser B-221, napkin/tampon vendor B-2706-25, napkin disposal B-254, utility shelf B-239.

## 4. Per GT finding

### GT1: 1.02.B, CANNOT_VERIFY, product data vs catalog
- Spec p365: "B. Product Data: Submit data on accessories describing size, finish, details of function, and attachment methods."
- Submittal p2: "How to use this brochure: This brochure offers three ways to navigate our comprehensive portfolio of washroom accessories". The catalog covers hand dryers, partitions, lockers, Velare cabinets, and more. Attachment methods are mostly absent (p62-64 mirrors give gauge and finish but no mounting details beyond "installed on two wall brackets").
- **Verdict: AGREE.** The clause is correct. This is document-level.

### GT2: 2.04, CANNOT_VERIFY, specific model identification
- Spec p365-366: 2.04 lists the accessory types and Bobrick models.
- Submittal: no page marks or identifies the proposed models. Equivalents exist in the catalog: 0620 channel-frame mirror p62 ("½" x ½" ... 20 gauge type 304 satin finish stainless steel channel"), 0600 angle-frame mirror p63, napkin vendors 0864/0468 p67-68, 6471/9471 disposals p68, robe hooks 7340/0745-Z p70, 1315-4 utility shelf p93. None is selected.
- **Verdict: AGREE.** The parent clause "2.04" is acceptable since the finding spans all items. Document-level.

## 6. Missed issues
- 2.05.A utility shelf is part of the scope and is also unidentified. That is covered by the spirit of GT2, though the clause is 2.05.
- If a mirror were selected, the same 2.04.F.2 gauge issue applies (20 ga channel vs 0.05 in angle).
- 1.02.C manufacturer's installation instructions are not provided: CANNOT_VERIFY.

## 7. Mapping to our schema
- GT1 → MISSING (product data with required content not provided). It is document-level ("submittal is a catalog").
- GT2 → MISSING per item (2.04.D through 2.04.I). Our per-requirement engine would emit many MISSING/NOT_SURE rows. Mapping them back to a single "2.04" row needs a roll-up rule.

## 8. Recommendation
**MAYBE.** The labels are defensible, but both findings are document-level judgements about submittal completeness rather than spec-value checks. Our engine needs a "wrong document type / no model selected" detector to match. Long input (114 pp) is a useful stress test for retrieval.
