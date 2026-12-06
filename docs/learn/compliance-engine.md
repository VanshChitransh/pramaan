# The compliance engine: how Pramaan checks a submittal against a spec

## The big idea (one line)

> **The model proposes, code verifies and can veto.** One model pass reads both PDFs and proposes a verdict per requirement, with a quote and a page for each side. Code checks every quote is really on its page, recomputes the verdict wherever the values are numbers it can parse, and turns anything it cannot prove into NOT_SURE.

```
spec PDF ─┐
          ├─► primary reading (1 LLM call: verdict + spec quote/page + submittal quote/page per row)
sub PDF  ─┘        │
                   ├─► quote gate (code): spec quote on its page? evidence quote on its page, value inside it?
                   │        fail on a COMPLIES/DEVIATES → NOT_SURE "evidence not found on the cited page"
                   ├─► code re-check (code): both values parse as the same quantity → code computes the verdict
                   │        agree → keep (confidence up) · disagree → NOT_SURE, both readings shown
                   │        word properties → model's verdict kept, only on verified quotes (moderate confidence)
                   ├─► silence check (code): a MISSING is searched in the submittal text; found → NOT_SURE + the line
                   ├─► optional verify re-read (off by default): flips a DEVIATES only on a contradicting VERIFIED quote
                   └─► not-checkable list (pass 1, cached per spec): clauses a data sheet can never prove
```

## Why it changed (we measured)

The first engine was **"the LLM reads, code decides"**: the model only copied values, and code rules decided every verdict. On the 5 DEV cases (84 key rows, 21 true deviations) we compared it with **B1**, a plain model given both PDFs and one fair prompt:

| | deviations found | false deviations | accuracy |
|---|---|---|---|
| old engine (rules decide) | 2 / 21 | 0 | low |
| B1 (plain model) | 20 / 21 | 0 | 0.88 |

The plain model **read better than our rules**. Our misses were all rules being too clever: word properties judged by key terms (synonyms → NOT_SURE), a two-column table read as options, a "rating kind" rule blocking a real 50 kA vs 65 kA deviation, paraphrases treated as MISSING, and a verify re-read that threw away true deviations when it simply failed to find them.

So we **kept the model's reading and added proof**. The model's strength is reading messy documents. Code's strength is that it can't be talked into anything: a quote is on the page or it isn't; 42 kA is below 65 kA or it isn't. The new engine uses each for what it's good at.

Files:

```
core/quote.ts    the quote gate: is this text really on that page?
core/units.ts    "65 kAIC" → {current, 65000 A, interrupting}; NEMA types; UL numbers
core/compare.ts  one rule per operator → COMPLIES / DEVIATES / NOT_SURE + comparison_text
core/engine.ts   primary reading + proof layer (checkCompliance); pass 1 (extractRequirements) for not_checkable
scripts/check.ts the CLI: npx tsx scripts/check.ts <spec> <submittal> [--verify] [--noQuoteGate] [--noCodeRecheck] [--noSilenceCheck]
```

---

## v2 (5 Dec): two fixes found by the gate audit

The audit (`eval/results/gate_audit.json`) asked: when our checks overrule the model, who was right? Mostly the model. Two causes, two fixes:

```
v2 = v1 + two changes, nothing else
├── Fix 1: OCR scanned pages            (core/ocr.ts: scannedPages, ocrScannedPages)
│     a page with an empty text layer can't hold a quote → the gate failed every quote on it (SB03: 15 right answers lost)
│     ├── detect: text layer < 50 characters AND images cover ≥ 25% of the page (a blank page is skipped)
│     ├── proof text = Tesseract (open source, runs locally, $0): the page image, gray, upscaled 2x if < 200 dpi
│     ├── fallback  = Gemini's transcription of just that page, used ONLY for a quote Tesseract's text misses
│     ├── cache:  data/cache/ocr/<file hash>_tesseract.json and <file hash>_p<page>_<model>.json (reruns are free)
│     └── mark:   Source.ocr = "tesseract" → "read from a scanned page, independent OCR", confidence cap 0.6
│                 Source.ocr = "model"     → "model-read, weaker proof", confidence cap 0.5
└── Fix 2: code may overrule only when its own reading is confident   (core/engine.ts: codeCheck → weak)
      v1: any code/model disagreement → NOT_SURE. Audit: 6 of 7 such vetoes blocked a RIGHT model answer
      ├── confident → veto as before   (e.g. "80 °C rise ≤ 115 °C max": direction written, one figure, clean units)
      └── not confident → keep the model's verified verdict, show code's reading as a note:
            direction unknown ("=" only guessed) · a range · unit not in our table · several figures of that kind
            in the quote · hedged words (up to / or / optional) · per-unit vs total ((3), each, per, total)
            · spec names two rating kinds · standard cited as the method for a number ("TIF < 50 per NEMA MG1")
            · maker row about a component (meter maker, not the switchboard maker)
```

**Why these rules and not others:** each is a property of the *wording*, testable on any document. None names a document, value or row. The 6 wrong vetoes went away and the 1 right one (TX04: 80 °C vs 115 °C max) still fires.

**v1 is still there:** `noOcr: true, legacyRecheck: true` gives exactly the frozen v1 (checked: 858 of 858 rows identical on the old cases).

**How a judge might attack it:**
- *"You verify Gemini's quote against Gemini's own OCR: that's circular."* That's why the proof text is Tesseract, a separate open-source reader that has never seen the spec or the question. On SB03 every quote was verified by Tesseract alone. Tesseract is weaker on low-resolution dense tables (we measured it on old-set pages we rasterized ourselves: it finds 20-86% of a page's numeric lines, Gemini 91-100%), so where Tesseract misses a quote we still check it against Gemini's own transcription, but we say so on that answer: "model-read, weaker proof", lower confidence. You can count how many answers rest on each (test2 REPORT.md).
- *"OCR noise could make a wrong number pass."* The fuzzy match forgives a mangled word (≥ 85% of words) but never a different number: every number in the quote must appear exactly.
- *"You tuned the rules on the test set."* Yes, the old test set; that's why v2 numbers on it are labelled "not held-out", and v2 was frozen (`FREEZE_v2.json`) before it ever ran on the new set test2.
- *"Fewer vetoes = more wrong answers."* Possible. A non-confident disagreement now ships the model's verdict (on a verified quote) with code's reading attached, instead of NOT_SURE. The test2 run measures what that costs.

## v3: asymmetric veto policy (default on; flag `asymmetricVeto`)

**What:** checks may still turn a model **COMPLIES** into NOT SURE. They may never hide a model **DEVIATES**. If the quote gate, the number rule, the code re-check or the maker rule disagrees with a DEVIATES, it stays DEVIATES with `verified: false`, confidence ≤ 0.3, and `unverified_reason: "Possible deviation, check this: <which check failed>"`. Also, the number rule now accepts derived text: "6 spaces (14.3%)" is fine if "6 spaces" is in the quote. Only a claimed figure that's missing from the quote fails.

**Why:** the two mistakes don't cost the same. A false alarm costs a reviewer a few minutes. A missed deviation means approving the wrong gear, which is a schedule and safety problem. v2 sent a true deviation to NOT SURE whenever a check stumbled, and on test2 that was most of the gap to plain Flash.

**Measured (replay, $0, NOT held-out):** test2 caught 26 → 30 of 32, false alarms 1 → 2, F1 0.88 → 0.94 (Flash 0.92), coverage 0.80 → 0.84. Of the 37 deviation flags, 35 come with checked proof and 2 are "possible". Old test+hidden: 50 → 52 of 53.

**How a judge might attack it:**
- *"You just stopped checking deviations."* No. Every DEVIATES still goes through every check, and the result is on the row: `verified: true` (checked proof) or `false` (possible, with the reason). We count both. The checks still block a COMPLIES, which is the dangerous direction.
- *"More false alarms."* Yes, by design, and they're labelled. On the old set the one veto that was right (TX04: 80 °C rise vs 115 °C max) now shows as a possible deviation instead of NOT SURE. A reviewer clears it in a minute; a missed deviation can't be cleared because nobody sees it.
- *"These numbers are on seen data."* Yes. test2 had been scored before v3 existed, so the v3 numbers are labelled not held-out. The held-out number is still v2's.

## 1. The four verdicts (keep these meanings clean)

| Verdict | Meaning | AEC-Bench status |
|---|---|---|
| COMPLIES | A verified quote shows a value that meets the requirement (code agrees, or it is a word property) | MET |
| DEVIATES | A verified quote shows a value that fails it (code agrees, or it is a word property) | NOT_MET |
| MISSING | The model found nothing, and code's text search found no line naming the property | CANNOT_VERIFY |
| NOT_SURE | There is evidence but it doesn't settle it: model and code disagree, evidence not on its page, options not marked, different rating kinds, kW vs kVA, "or approved equal" | CANNOT_VERIFY |

A fifth bucket is **not a verdict**: `not_checkable`. Clauses a product data sheet can never prove (installation, warranty, field tests, shop-drawing content), listed with the document they need. Not MISSING, not in coverage.

**Coverage** = rows answered (not NOT_SURE) ÷ judged rows. Reported next to accuracy so nobody can hide behind "not sure".

---

## 2. Step by step (and why each step exists)

### a. Primary reading (the model proposes)
- Gemini Flash gets **both PDFs** and the prompt in `eval/baselines/PROMPT.md`, verbatim (`PRIMARY_PROMPT`; a test asserts they are equal). So our reading and the B1 baseline are the *same* model call: any difference in results comes from the proof layer alone. That makes the comparison honest.
- The prompt is trade-agnostic. It asks for `article_ref` in the spec's own numbering ("2.01.B.3"; AEC-Bench matches it character for character), a verdict, both quotes and pages, and a reason.
- Ids: rows are `R01, R02…` in reading order; the manufacturer row is `M`. `requirementIds` selects rows (meaningful on a replayed or cached reading).

### b. Quote gate (`core/quote.ts`)
Every quote is searched on its cited page: exact → normalized → squashed (number-bounded, so "5 kA" is never found inside "65 kA") → fuzzy (≥ 85% word overlap, **every number must match**) → page ±1 → any page.
- **Spec quote fails** → NOT_SURE: the requirement itself is unverified. One fallback, spec only: a table row quoted as one line ("Size (KVA) 1500, Load Losses (Watts) 12,100") passes if every word and number of it is on one page (score 0.7). PDF tables come out as separate cells, so the string can't match, but the requirement is really there.
- **Evidence quote fails** on a COMPLIES/DEVIATES, or it's more than one page from where the model said, or the value's numbers aren't inside it (a k-prefix may scale: "65,000 A" ↔ "65 kA") → NOT_SURE, "evidence not found on the cited page". This is the guarantee: **no value with a failed quote reaches COMPLIES or DEVIATES.**
- A stitched quote ("...") never decides a DEVIATES.

### c. Code re-check (code can veto)
Code recomputes the verdict only where it can do so cleanly:
- **Numbers:** both values parse as one quantity of the same kind (units.ts). Direction comes from the spec's words ("minimum", "not exceed", "rise"); otherwise ratings (kA, kW, kVA) are "at least", and everything else is "equal". Agree → confidence 0.95 × quote scores. Disagree → NOT_SURE, both readings shown ("model says COMPLIES; code says DEVIATES: 42,000 A < 65,000 A required"). **Code never silently picks.** A wrong direction guess only costs coverage, never a wrong verdict.
- **NEMA types:** compared as sets of NEMA 250 protections (below).
- **Standards:** the required standard must be written in the evidence, and in a listing/compliance sentence. "Operating temperatures are in accordance with ... UL Standard 891" names UL 891 but isn't a listing → NOT_SURE.
- **Manufacturer:** listed (aliases: Cutler-Hammer/Westinghouse = Eaton, Square D = Schneider, Cat = Caterpillar) → COMPLIES; unlisted + "or approved equal" → NOT_SURE; unlisted, no equal → DEVIATES. Model disagrees → NOT_SURE.
- **Hard rules kept (they are physics, not taste):**
  - kW ≠ kVA. Only two cases are provable without a power factor: kVA offered < kW required → DEVIATES (kW never exceeds kVA); kW offered ≥ kVA required → COMPLIES. Everything else → NOT_SURE.
  - Standby ≠ prime. Prime offered ≥ standby required → COMPLIES; standby offered < prime required → DEVIATES; else NOT_SURE.
  - Rating kinds (interrupting / SCCR / bracing): different kinds can never give COMPLIES. A model DEVIATES may stand (narrowed: the old rule blocked a true 50 kA vs 65 kA deviation).
- **Word properties** ("silver-plated copper", "drawout"): code has no independent way to decide, so the model's verdict stands, **only on verified quotes**, at moderate confidence (0.75 × quote scores).

### d. Silence check (before accepting MISSING)
For a MISSING, code looks for one submittal line that names the property (≥ 2 of the attribute's content words, or its acronym: "BIL", "THD") and, for a numeric requirement, also carries a number of the same kind. Found → NOT_SURE with that line ("model says not stated, but p.3 has ..."). Not found → MISSING.

### e. Optional verify re-read (`verify: true`, off by default)
An isolated question per DEVIATES row. It can flip a DEVIATES to NOT_SURE **only** when it returns a contradicting value with a **verified** quote. "I didn't find it" never flips anything (that was the old verify's mistake: it discarded 6 true deviations on dev).

### f. Confidence and abstention
Confidence comes from evidence: quote-match scores × (0.95 code agrees | 0.75 word property) . Below τ (default 0.5) a COMPLIES/DEVIATES becomes NOT_SURE and the reason says what was proposed.

### g. Not checkable (pass 1)
`extractRequirements` (cached per spec, shared across submittals) classifies every spec clause by the evidence that can prove it. Clauses needing shop drawings, test reports, warranty or site work are listed in `not_checkable`, except where the primary reading already judged that article.

### h. Measured (DEV split only, $0 replay of the same saved reading as B1)

| 84 key rows, 21 true deviations | deviation recall | false deviations | accuracy | NOT_SURE |
|---|---|---|---|---|
| B1 (plain model) | 20/21 (0.95) | 0 | 0.88 | 4 |
| **Ours (B1's reading + proof layer)** | **20/21 (0.95)** | **0** | **0.90** | 7 (6 acceptable) |

All 133 judged rows: coverage 0.88; C/D with a failed citation: 0. The layer catches what it should (a UL 891 "listing" taken from a sentence about temperatures; a stitched evidence quote) and costs nothing in recall. Cost: one call per pair ≈ $0.03–0.05 (SB01 live: $0.035, 55 s) + pass 1 once per spec.

Ablations (same replay): `noCodeRecheck` → accuracy 0.89, NOT_SURE 12 of 133; `noSilenceCheck` → NOT_SURE 15; `noQuoteGate` → no change on dev (B1's dev quotes all verify; the gate is a guarantee, not a dev-score booster).

---

## 3. The traps, and how each is handled

| Trap | What goes wrong | Our handling |
|---|---|---|
| Degree sign as superscript zero | Unicode NFKC turns "115⁰C" into "1150C". A competitor approved a failing transformer this way | Degree variants (°, º, ˚, ⁰, "deg", and "90oC" with a letter o) are fixed **before** NFKC. Tested. |
| Line breaks inside quotes | Gemini writes "26 05 \n73" where the PDF has "26 05 73" | Whitespace is collapsed, hyphenated line breaks are re-joined |
| Ligatures, curly quotes, dashes | "ﬁnal" ≠ "final", "–" ≠ "-" | NFKC + quote/dash unification |
| Number inside a number | "5 kA" found inside "65 kA" | Digit-boundary check on every match |
| kAIC vs SCCR vs bus bracing | 65 kA bracing is not 65 kA interrupting | `ratingKind` kept. Different kinds never give COMPLIES; a model DEVIATES may stand |
| kW vs kVA | 500 kW ≠ 625 kVA without a power factor | Never converted. Only kVA < kW required (DEVIATES) or kW ≥ kVA required (COMPLIES) is provable; else NOT_SURE |
| Standby vs prime | 500 kW standby ≠ 500 kW prime | `basis` kept. Prime ≥ standby required → COMPLIES; standby < prime required → DEVIATES; else NOT_SURE |
| 480Y/277 V, 4,160 V, 12.47 kV | Parsing "4,160" as 4 or 160 | Wye form, thousands separators and kV handled |
| "600 V max" | An equipment rating, not a system voltage | 600 V max serves a 480 V system (COMPLIES), never a 4,160 V one (DEVIATES) |
| Temperature rise | Lower is better; a °F rise has no +32 offset | Operator ≤; a rise converts as a difference |
| Impedance tolerance | 5.5% vs 5.75% ±7.5% looks like a fail | ±7.5% is read as 7.5% *of* 5.75% (IEEE style) → 5.32–6.18% → COMPLIES |
| NEMA types | "1" found inside "12"; 3R offered where 4 is required | Types compared whole, as sets of protections (next section) |
| "UL Listed" | Doesn't say which UL standard | NOT_SURE; UL 1558 or a CSA certificate where UL 891 is required → DEVIATES |
| Family catalog | A range "400–4000 A" or "Type 1 or 3R" with nothing marked | Every option meets → COMPLIES; none meets → DEVIATES; some → NOT_SURE "mark the selected option" |
| Unknown unit | Guessing a conversion | Kept as written ("64 steps") and compared only with the same unit; otherwise NOT_SURE |
| Missing value | The model overlooks a value | Silence check: a line naming the property → NOT_SURE with that line |
| Table rows in the spec | "Size 1500, Load Losses 12,100" is not one string in the PDF text | Spec-only fallback: every word and number on one page |
| Mixed fractions | "4 - 2 1/2%" read as 2% | "2 1/2%" → 2.5% (fractions before % and length units only) |

### NEMA enclosure logic (cite this)
Source: NEMA, "NEMA Enclosure Types" (Nov 2005), Tables 1 and 2 [from NEMA 250-2003], plus the type definitions. Each type is the set of protections it is tested for (falling dirt, dripping water, windblown dust, rain, hosedown, corrosion, submersion, oil, outdoor use...). An offered type satisfies a required type if it gives every protection the required one gives:
- 4X satisfies 4 (4X = 4 + corrosion). 4 does **not** satisfy 4X.
- 3R does **not** satisfy 3 (no windblown dust) or 4 (no hosedown, no dust).
- 12 gives every Type 1 protection (Table 1), so it is a superset. We say COMPLIES, but at lower confidence, and the text says "a more protective type, not the same type". 1 does not satisfy 12. 12 never satisfies 3R (indoor only).
- A competitor approved Type 12 where Type 1 was required because it matched the text "1" inside "12". We compare whole types.

---


---

## 4. How a judge might attack it, and the answers

**"So you just ask Gemini whether it complies?"**
Gemini proposes. Nothing it says reaches the user unchecked: every quote must be on its cited page with the value inside it, every number comparison is recomputed by code, and any disagreement is shown as NOT_SURE with both readings. We tried the opposite (rules decide everything) and measured it: 2 of 21 deviations found vs 20 of 21 for the plain model. Then we kept the reading and added proof. Same recall, zero unproven verdicts.

**"Then what does the proof layer actually buy?"**
A guarantee, not a score bump. On dev the model's quotes were all real, so the gate vetoed nothing. On a bad day (a hallucinated quote, a value from another page, a standard named in an unrelated sentence) the gate and the re-check turn a confident wrong answer into NOT_SURE. Ablation flags (`noQuoteGate`, `noCodeRecheck`, `noSilenceCheck`, `verify`) show each piece's effect.

**"What if the model and code disagree?"**
NOT_SURE, with both readings in `comparison_text`. Code never silently overrules the model and the model never silently overrules code.

**"What if the spec says 'or approved equal'?"**
An unlisted maker under "or equal" is NOT_SURE ("a substitution needs the engineer's approval"), even if the model said COMPLIES. With no "or equal", an unlisted maker is DEVIATES.

**"Your MISSING could just be the model not finding it."**
Before MISSING, code searches the submittal's text for a line naming the property. If one exists, the row is NOT_SURE and shows that line.

**"Where does confidence come from?"**
From evidence: quote-match quality and whether code could independently confirm the verdict. Never from the model saying "I'm 90% sure".

## 5. Known weaknesses (be honest about these)

- **Word properties** rest on the model's judgement (on verified quotes). Code can't check "drawout" vs "fixed".
- **The quote gate proves text exists, not that it is the best evidence.** The listing-sentence check catches one known case (a standard named in a sentence about temperatures); others can slip.
- **Direction guesses:** when the spec doesn't say "minimum/maximum", code assumes "at least" for ratings and "equal" otherwise. A wrong guess gives NOT_SURE, never a wrong verdict.
- **Scanned submittals:** the model sees the images, but code can only check text. Quotes from image-only pages fail the gate → NOT_SURE. No OCR.
- **Rows depend on the reading:** the model decides how to split the spec into rows. Ids (`R01…`) are stable only for a saved/cached reading.
- **Dev is small** (84 key rows). The test and hidden splits are run once, after freeze.

## 6. Self-check questions
1. Why does the degree-sign fix have to run *before* Unicode NFKC?
2. The model says COMPLIES for "65 kA SCCR required, 50 kA bracing offered". What does code answer, and why can a DEVIATES on the same row stand?
3. A spec asks 500 kW; the datasheet says 480 kVA. Which verdict can code *prove*, and why can't it prove the reverse case (520 kVA offered)?
4. The model says MISSING, but page 3 has "Primary BIL 95 kV". What happens, and why does the acronym matter?
5. Why is the primary prompt identical to the B1 baseline prompt?
6. The old verify re-read lowered recall from 8/21 to 2/21. What exactly did the new verify change?
