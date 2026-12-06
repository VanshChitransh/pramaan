# Our own test cases: where they come from and how far to trust them

## The big idea (one breath)
To measure whether Pramaan reviews a submittal correctly, we need **questions whose answers we already know**. We took **real** owner specs and **real** manufacturer datasheets. We froze each spec to one fictional project. Then we paired each spec with a submittal: sometimes the real datasheet untouched, sometimes a data sheet we typed with a few **deliberate** changes. For every requirement we wrote down the right verdict. That gives **16 cases and 277 graded rows**. Because we wrote this key ourselves, it is the weaker half of our evidence. AEC-Bench (`aecbench.md`) is the stronger, outside half.

```
test data
├── raw material (all real, public, downloaded 2026-12-04; see data/SOURCES.md)
│   ├── 11 owner specs: UFGS, VA (US gov), UH, Texas State, SMU, UBC, Northwestern
│   └── 8 datasheets: Siemens, IEM, Cummins, Cat, Generac, Prolec GE, Hammond, ABB
├── step 1 freeze   data/scripts/instantiate.ts   brackets → one choice, blanks → numbers, + a schedule page
├── step 2 build    data/scripts/build-cases.ts   spec → PDF; submittal = real PDF OR typed sheet + real pages
├── step 3 key      data/scripts/case-defs.ts     one row per requirement: expected verdict + both quotes
├── output          data/cases/{specs,submittals}/*.pdf, key.jsonl, cases.json
└── guard           data/scripts/key.test.ts      every quote must sit on the page the key cites
```

## Branch 1: Why these documents
- **Three equipment types:** switchboards (5 cases), generators (6) and transformers (5). These are the long-lead items in a data-center build.
- **Specs come from building owners, not textbooks.** Universities and the US government publish their master specs so design consultants can use them. UFGS and VA are public domain, so UFGS is our demo spec.
- **Datasheets are what a contractor really sends.** Some are distributor-hosted copies, because the maker's own link was dead (Generac, Cummins). Eaton blocks scripts (HTTP 403), so it is absent.
- **Real specs are messy, and we kept the mess.** UH has garbled sentences ("NEMA 1 enclaves..."). VA disagrees with itself on cranking: 4 × 10 s in one place, 5 × 10 s in another. UH writes "65o C" where the degree sign was lost. An engine that only works on clean text would be useless.

## Branch 2: Freezing a spec (why "instantiate")
A guide spec says `[65,000] [100,000] amperes` or "as shown on drawings". Nobody can grade a submittal against a bracket, so each spec gets **one project's choices**:
- **Every edit is logged in code.** `instantiate.ts` has rules like `{rep: "[65,000]...", to: "65,000"}`. Each rule must match the original text or the script stops. You can read the diff from original to frozen line by line.
- **"As shown on drawings" gets a schedule page.** We append a "PROJECT ... SCHEDULE" page, standing in for the drawing, that states the 2000 A, the 65 kA and so on.
- **The output is a real PDF** typeset from that text. The engine reads PDFs, never our .txt files. Its header says `SYNTHETIC-ALTERED` and gives the source URL.

## Branch 3: How the traps work
Every row in `key.jsonl` has a `trap_type`:

| trap_type | Meaning | Example |
|---|---|---|
| `clean` | Straightforward pass, or straightforward absence | Cummins 1800 rpm ≤ 1800 rpm |
| `natural` | A **real** mismatch between real documents | Cummins DFEK is 6 cylinders; UH wants 8/12/16 |
| `planted` | We changed one value in a typed data sheet | SB01 bus bracing 50 kA vs 65 kA required |
| `adversarial` | Built to fool a careless reader (`trap_detail` says how) | kAIC ≠ SCCR; standby ≠ prime; 5.38% is inside 5.75% ±7.5% |

DEVIATES rows by type: **40 planted, 27 natural, 6 adversarial**, 73 in total.

The adversarial traps in plain words:
- **Standby vs prime (GN04).** The Cummins sheet says "500 Standby / 455 Prime". The VA spec, frozen to *prime*, needs 500 kW. Answer: DEVIATES.
- **kAIC vs SCCR (SB05).** The breakers can interrupt 100 kA, but the whole switchboard is only rated 65 kA. The weakest link sets the rating.
- **Wrong column (GN02).** The Cat sheet has a 480 V column and a 600 V column. The 600 V motor-starting number (1103) passes. The 480 V one (1019) is the one that counts, and it fails.
- **Tolerance (TX04).** 5.38% looks smaller than 5.75%, but the spec allows ±7.5%, which means down to 5.32%. Answer: COMPLIES.
- **Unit format.** "12.47 kV" = "12,470 V"; "65 kA" = "65,000 A"; "600Y/347" = "347/600".
- **Scanned page (SB03).** The data sheet is an image with no text layer. The quote gate cannot verify it, so NOT_SURE is accepted there.
- **Internal conflict (SB04).** The cover says 2000 A and the table says 1600 A. The right move is to flag it, not to pick one.
- **Missing page (GN05).** The Generac ratings page was removed. "Fan Speed - RPM 1,658" is the *fan*, not the engine. Answer: MISSING.
- **Wrong document (TX05).** An ABB *line card* (a list of parts) instead of a transformer data sheet. Almost everything is MISSING.

**The family-brochure policy** (decided once, used everywhere):
- Met only by an **unselected option**: NOT_SURE.
- **Closed** maker list and an unlisted maker: DEVIATES (NOT_SURE also accepted).
- **"Or approved equal"** and an unlisted maker: NOT_SURE.

## Branch 4: Why typeset instead of editing the real PDF
Editing a number inside a manufacturer PDF means painting over it. **The old number stays in the text layer underneath**, and the engine reads text. So the planted value and the original would both be "there", which is a broken test. Instead, a planted submittal is a typed "SUBMITTAL DATA SHEET", like the cover sheet a contractor's rep fills in, followed by the **unmodified** real catalogue pages. Every planted value is something the real product line actually offers, so the package never contradicts itself by accident. Every such PDF has `SYNTHETIC-ALTERED` in its file name, its metadata and its footer.

## Branch 5: Page numbers are found, not typed
Each key row carries `spec_quote` and `submittal_quote`. The build script searches for each quote in the **unpdf text of the built PDF**, using the same loader the engine's quote gate uses, and writes down the page. If a quote is not found, the build fails. `key.test.ts` re-checks this on every test run. So a key row can never point at a page that doesn't contain its evidence.

## Branch 6: The honest critique: "you wrote your own key"
A judge will say this, and they are **right** to:
- **Same author, same blind spots.** I chose the requirements, so I probably chose ones I know how to check. Requirements that are hard to extract (tables, multi-clause sentences) are under-represented.
- **Planted errors are easier than real ones.** 40 of the 73 DEVIATES rows are planted. They sit on a tidy one-page sheet in "Label: value" form, while real deviations hide in footnotes. So expect scores on `planted` rows to be higher than on `natural` rows, and report the two separately.
- **The verdicts are judgement calls.** 13 rows are marked `ambiguous`, and some rows have more than one `acceptable_verdict`. Powder coat vs "gray enamel"? An electronic governor where the spec says "hydraulic"? Reasonable engineers differ.
- **The key could leak into the engine.** If the engine's prompt were tuned on these exact rows, the score would mean nothing. That is why we have the **dev/test split** (5 dev, 11 test) and **3 hidden cases** (SB05, GN05, TX04). Tune on dev only and look at test once.

**Mitigations:**
1. **AEC-Bench is the outside exam.** Someone else wrote it, the documents are real, it has its own grader and a published baseline. Lead with that number. Our key is supporting evidence.
2. **Independent key review.** Before we quote a number, someone who did not write the key re-grades a random sample (for example 40 rows from the test split) using only the two PDFs. Report the agreement rate. Where they disagree, either fix the key or mark the row `ambiguous`.
3. **Report by slice:** `trap_type` × equipment type, plus "unambiguous rows only". A good overall score that comes only from `planted` rows would be visible right away.

## Self-check
<details><summary>1. Why do we not just edit the number inside the real Siemens PDF?</summary>The old text stays in the text layer. The engine reads text, so it would see both values. The test would be broken in a way the engine can't be blamed for.</details>
<details><summary>2. A spec says "65,000 A SCCR". The submittal shows breakers "100 kAIC" and switchboard rating "65 kA". Verdict?</summary>COMPLIES. The assembly is rated 65 kA ≥ 65 kA. Now swap the spec to 100,000 A: DEVIATES, even though the breakers are 100 kA (SB05).</details>
<details><summary>3. Why is NOT_SURE accepted on SB03's data-sheet rows?</summary>That page is an image with no text layer. The quote gate can't verify any quote there, and refusing to guess is the safe behaviour.</details>
<details><summary>4. What single number would most convince a skeptical judge, and why isn't it ours?</summary>The AEC-Bench score, because someone else wrote the questions, the answers and the grader. Our key shows *which kinds* of mistakes we make. It can't prove we are unbiased.</details>
