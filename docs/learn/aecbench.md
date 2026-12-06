# AEC-Bench: our outside exam

## The big idea (one breath)
Our own test cases are ones we wrote, so a judge can say "you graded your own homework." **AEC-Bench is an exam somebody else wrote.** It contains 36 real submittal reviews, each with an answer key and an automatic grader. The best AI agent in their paper scored **23.1 out of 100**. If we take the same exam under the same grader, our number can sit next to theirs honestly.

```
AEC-Bench (Nomic AI, Apache-2.0, arXiv 2603.29199)
├── what it is: 196 construction-document tasks in 9 families
│     └── submittal-review family = 36 tasks  ← the one that matches Pramaan
├── one task = full spec book + drawings + ONE manufacturer submittal PDF
│     └── question: "does this submittal meet Section X?"
├── answer key = 0–4 "findings" per task (clause, status, keywords)
├── grader = small script (tests/test.sh)
└── published score: best 23.1/100 (Sonnet 4.6 + Nomic tools); best plain agent 17.1 (Opus 4.6)
```

## Branch 1: Why it is credible
- **Real documents, not made-up ones.** There are 3 public building projects (an army barracks, a university building, a public library). The submittals are real manufacturer PDFs: a Square D panelboard, a Daikin VRF unit, a Kohler toilet, Pella windows and so on. Each failure is a *natural* mismatch (a residential toilet submitted for a commercial spec), not a typo planted by editing the PDF.
- **Even design:** 9 spec sections × 4 outcomes (approved / "approved as noted" alternate / rejected / revise-and-resubmit) = 36.
- **Open:** Apache-2.0 code and data, with a public paper by Nomic AI plus an engineer from Aurecon (an engineering firm).
- **Hard for everyone:** every frontier agent scored 6.5–23.1. The paper says agents "over-generate findings" (too many false alarms) and that the task needs professional judgement.

## Branch 2: What 23.1/100 actually means
Think of it as an average of 36 per-task scores (single run):
- **On the 28 tasks with findings:** the score is the share of the answer key you hit. A hit needs **one line** of your output with:
  1. the **exact** clause string (e.g. `2.1.A`; `2.1 A` does not count),
  2. the **exact** status (NOT_MET / CANNOT_VERIFY / MET_WITH_NOTE),
  3. at least **2 keywords** from their list somewhere in that line.
  Extra wrong lines cost **nothing**.
- **On the 8 "approved" tasks:** you get 1 if you raise **no** NOT_MET or CANNOT_VERIFY at all, otherwise 0. A single "can't verify" wipes the task.

So 23.1 means "the best agent produced findings in exactly the right format on about a quarter of the answer key". It is strict, and partly a formatting test.

## Branch 3: What we found when we read all 36 (TRIAGE.md)
- **17 USE, 16 MAYBE, 3 DISCARD.** USE covers 35 answer-key findings across electrical (panelboards), mechanical (VRF), plumbing, fire-stopping and architectural. That breadth is good, because judges bring their own trades.
- **The answer key has real problems.** We checked them against verbatim quotes, which are in `data/aecbench/notes/`:
  - The "approved" Bobrick mirror's own sheet says Type-430 bright polished, while the spec says Type-304 satin. The key still says "no issues", so an honest checker scores 0.
  - The same missing item is flagged in one sibling task and ignored in another (the MPI paint list; a "complete hardware package").
  - Some clause numbers point at the wrong paragraph, so a correct finding scores 0.
  - Every prompt contains two answer lines from one task as "examples".
- **The biggest tension:** our rule is "say NOT_SURE instead of guessing". Their approved-task grader treats NOT_SURE as a failure. We keep our rule, because the Kaya brief rewards "not sure" over confident wrong answers, and we will explain the lost points.

## Branch 4: How we use it
1. **Score A (theirs):** run all 36 tasks, grade with an exact copy of their grader (`data/aecbench/load.ts → scoreTheirs`), and average ×100. **This is the only number we put next to 23.1.**
2. **Score B (ours):** precision and recall on the 17 USE tasks, against a corrected answer key where every added row has quotes.
3. Never quote a subset score next to 23.1. That would be cherry-picking.

## How a judge might attack this, and the answers
- **"You picked the easy tasks."** Score A uses all 36, the bad ones included. The subset is used only for our own precision/recall, and the triage reasons are published per task.
- **"Your setup is easier: you slice the spec section for the engine."** True, and we say so. Their agents had to find the section in a 1,000-page book; ours gets the section pages. Judges will also hand us section PDFs. In the other direction, we don't read drawings, so 2–3 findings are unreachable for us.
- **"Did you tune on the test set?"** It is held out. We develop on our own cases, run AEC-Bench once per engine version and log every run with the engine version.
- **"The model may have memorised it."** Possible: it has been public since April 2026. Our engine extracts quotes that must be found on the cited page, so memorised answers without evidence get dropped by the quote gate anyway.
- **"Why trust your relabels?"** Each disputed label has a spec quote and a submittal quote with page numbers in `notes/<id>.md`, and anyone can open the PDFs and check.

## Self-check (answer before reading the next file)
1. Why can an agent that writes 200 lines of findings still score well on rejected tasks but 0 on approved tasks?
2. Our engine says the Square D panel's copper bus DEVIATES from tin-plated aluminum. Their key says MET_WITH_NOTE. What does their grader give us for that finding, and why do we accept it?
3. Which number is fair to put next to 23.1, and which is not?
