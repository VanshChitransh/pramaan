# Review decision (disposition): what a reviewer actually sends back

## The big idea (one breath)
A table with 30 rows of COMPLIES / DEVIATES / MISSING is not what a procurement manager receives. They receive a **decision** (*Approved*, *Approved as noted*, *Revise and resubmit*, or *Rejected*) with **numbered comments**. `core/disposition.ts` turns our rows into that decision in plain code. It costs $0 and uses no LLM, and it never changes a row's verdict.

```
rows from the engine (verdict + verified quotes)
  └─ 1. severity per row  (keyword table: critical / major / minor; unknown → major)
       └─ 2. decision for the item (the most severe issue wins)
            ├─ Rejected            : wrong product (maker the spec doesn't allow, wrong product type)
            ├─ Revise & resubmit   : any critical row DEVIATES/MISSING/NOT_SURE, or any major row DEVIATES
            ├─ Approved as noted   : only major silence or minor issues → numbered notes
            └─ Approved            : every row complies
                 └─ 3. review letter (markdown): spec section, product, decision, comments with clause + spec quote + datasheet quote + page + action
```

## Branch 1: Severity, meaning "how bad is it if this row is wrong?"
- **Critical** covers electrical, structural and life-safety items: voltage, current, interrupting/withstand/SCCR, kVA/kW, phases/wires, UL/NRTL listing, seismic/IEEE 344, fire/smoke/F-T-L ratings, NEMA enclosure, temperature rise/insulation class, code-mandated efficiency (SEER, U-factor, SHGC), grounding/surge/breakers, and the named manufacturer when the spec allows no substitution.
- **Major** covers performance and fit: capacity, flow, pressure, sound, dimensions, mounting, type, material, standards in general.
- **Minor** covers appearance and paperwork: finish, colour, accessories, trim, warranty, documentation, qualifications.
- **How a row is classed:**
  1. The attribute name is checked first.
  2. If the attribute only says something generic like "test standard" or "type", the spec quote is also read. A critical word there wins. "Test standard" for firestopping "rated per ASTM E814" is a fire rating.
  3. The quote can only *raise* a generic row to critical. It never lowers a specific one: a "colour" row stays minor even if its quote mentions UL.
- **Unknown rows are major.** That is the conservative middle: a major DEVIATES still blocks.
- **The maker row is special.** "Not on the list, but the spec allows an approved equal" is the engine's NOT_SURE, and it becomes a **major note**: the engineer must accept the equal. A maker the spec forbids (DEVIATES) or a maker that is never named (MISSING) stays critical.

## Branch 2: Why these rules
- **Silence on a minor row is a note, not a blocker.** Real reviewers approve a toilet "as noted: confirm colour". Before this layer, one cautious "cannot verify" on a colour row made the whole package look failed.
- **A major DEVIATES still blocks.** This is our deliberate departure from the brief, which said "only major/minor issues → approved as noted". A pump short on flow, approved "as noted", would be exactly the confident wrong answer that the Kaya brief punishes.
- **Silence on a critical row blocks.** We will not approve a panelboard whose SCCR we could not verify. The comment says "Provide data" instead.
- **Nothing is invented.** Every comment is the engine's own `comparison_text` plus the spec and datasheet quotes it already verified, with page numbers. An unverified quote is printed with "[quote not verified on that page]".

## Branch 3: Where it shows up
- `check_submittal` (MCP) and `checkSubmittal()` return `disposition` with these fields: `decision`, `reason`, `counts`, `comments[]` and `letter`. The text summary for the calling agent starts with "Review decision: …".
- `run_pipeline` returns `compliance.disposition`. The field is additive and optional, and no existing field changed.
- `eval/aecbench_disposition.ts` runs the $0 offline rescore (see `eval/results/aecbench-disposition/REPORT.md`).

## Numbers (not held-out)
- **AEC-Bench, their grader:** the original **21.1** stays unchanged. With the layer it becomes **30.1**: approved tasks go from 0/8 to 2/8, and non-approved tasks go from 27.1 to 31.5, with 2 findings gained and 1 lost.
- **Relaxing minor rows only gives 22.5.** Most of the gain comes from the "major silence = note" rule, so be ready to defend it.
- **Our own 16 cases:** 0 of 74 key DEVIATES rows are classed minor, after one disclosed fix ("service entrance label" is a listing).
- **Our decision vs AEC's 4-way label:** 13/36 match exactly. When they block, we block 19/20. When they don't block, we let 4/16 through. We are cautious.

## How a judge might attack it, and the answers
- **"You tuned the table on AEC."** Yes, and every AEC number is labelled not held-out. The rules are word classes with no document names, ids or values, and the tests use invented rows. The original 21.1 is still reported.
- **"Keyword tables are brittle."** True. The failure we accept is a false *critical*, which pushes toward R&R (safe). The failure we check for is a false *minor*, which could let a defect through, and our key had 0 of those.
- **"Approving with missing type or material data is sloppy."** It is "approved *as noted*", with a numbered "confirm" comment, not "approved". If you switch that rule off, approved-pass goes back to 0/8, and we say so.
- **"Firestop was approved in their key; you say R&R."** F, T and L ratings are life safety. A datasheet that says "rated up to 4 hours" is not a listed system for this penetration. We would rather lose that point.
- **"Rejected vs R&R is often wrong."** Correct, only 3/11. Their rejections are often about the document type (a brochure instead of product data) or facts found only in the drawings, and we don't read drawings. Our Rejected needs a maker or product-type deviation.

## Self-check
<details><summary>1. A colour row is MISSING and everything else complies. What is the decision?</summary>Approved as noted, with 1 non-blocking comment.</details>
<details><summary>2. A cooling-capacity row DEVIATES. Why not "approved as noted"?</summary>A major DEVIATES blocks, because a performance value that fails is not fixable by a note. The decision is Revise and resubmit.</details>
<details><summary>3. The spec allows "or approved equal" and the maker isn't listed. What happens?</summary>The engine says NOT_SURE. The layer classes the row as a major note: the engineer must accept the equal. It does not block.</details>
