# The pitch, and the 10 hardest questions

## The big idea (one line)
> **Pramaan finds the problem in a submittal, says what it costs, and every answer comes with proof.**

Everything you say hangs off that line:

```
Pramaan
├── finds the problem      compliance: model reads, code verifies and can veto (quote gate, number re-check, NOT_SURE)
├── says what it costs     lead time (sourced range) → CPM (float, need date) → milestone slip → $ (only slip that moves energization)
├── proof                  every answer: spec quote + page, submittal quote + page; we measured it and list where we're wrong
└── fits Amber             one MCP URL, typed output, same code as the website
```

Numbers are from the final eval (eval/results/summary.json, gate_audit.json, 4 Dec). Learn them before you practice.

---

## The 60-second pitch (say it, don't read it)

> A switchboard for a data center comes with a data sheet. Someone has to check it against a spec with over a hundred requirements. In one published case study, only about one in five submittals got approved the first time.
>
> And a miss isn't just a red cell. It's a resubmittal. That's weeks. If that gear is on the critical path, a 60 megawatt data center can lose up to 467 thousand dollars a day.
>
> Pramaan does the whole chain. It checks every requirement, with the spec quote and the data sheet quote, and the page for each. Then it predicts the lead time from published sources, runs the schedule, and tells you if the energization date actually moves, and what that costs. If the product fails, it finds real alternatives and checks them the same way.
>
> We tried trusting rules first. A plain model beat them, so we kept its reading. What we add is that every yes or no answer can be checked by clicking: the quote, the page, and the math. The model proposes, code checks and can veto. Anything it can't check comes back "not sure", with the reason. Today that costs us some recall on scanned pages; OCR is next.
>
> We measured it on a held-out set and on AEC-Bench, and we publish every row we got wrong. Amber can call all of it over one MCP URL today.

Timing check: about 150 words, 60 seconds at a calm pace.

---

## The 10 hardest questions, with honest answers

Rule for all of them: **say the weak part first, then what you did about it.** Judges trust the team that names its own limits.

### 1. "Why not just give both PDFs to Claude or Gemini?"
- **Honest:** that's a strong baseline, and we measured it. On our dev cases, one plain Gemini Flash call caught 20 of 21 deviations. Our first rules engine caught 2. The plain model reads better than rules.
- **Don't say it's wrong. It mostly isn't.** 10.2% of its yes/no answers have a quote we couldn't find on the cited page, but our audit says 20 of those 22 were on one scanned sheet and most were correct. That number is about checkability, not correctness.
- **What we add:** we keep that same reading and make every yes/no answer checkable. Code checks every quote is in its page's text, re-computes every number it can parse (A vs kA, kW vs kVA), and turns anything it can't check into NOT_SURE. Ours: 0.0% we couldn't check. Plus the chain the model alone doesn't do: lead time, CPM, dollars.
- **Say the cost out loud:** the plain model's F1 is higher (0.96 vs our 0.85; recall 0.98 vs 0.76). Where our checks overruled its reading, it was right 23 times and wrong 4. Causes: no OCR on a scanned page (15), our re-check assuming "=" when the spec meant max or min (5), paraphrased quotes (2), maker/standard rules (1). Leave out the scanned case and we catch 40 of 44 with 1 false alarm; it catches 43 of 44 with 3. On the 3 hidden cases alone we're 0.97 vs 0.94. v2 (OCR + re-check only when the direction is known) is measured on a fresh held-out set.
- **Bigger model?** Gemini Pro with the same prompt scored 0.87 F1 at $0.857 a case on the 8 test cases. Bigger didn't help here, and its answers are no easier to check (16.7% we couldn't find on the page).
- **Claude specifically:** F1 not run. We have no Claude API key, so it is a manual run by a separate agent with the same prompt, labelled as such. If it says "not run", say that plainly.

### 2. "You wrote the answer key. Of course you score well."
- **Honest:** yes, we wrote it, so it's the weaker half of our evidence.
- **What we did:** (1) a second labeller re-labelled all 277 rows blind, without seeing our key. Cohen's κ = 0.93; 0.98 on "is this a deviation?". All 13 disagreements were about when to say "not sure", none was pass vs fail. (2) Dev / test / hidden split, config frozen before any test case ran (`eval/results/FREEZE.json`). (3) The baselines are scored against the same key, so if the key favoured anyone, it favoured everyone. (4) AEC-Bench, where someone else wrote the key and the grader.
- **If they push:** "The second labeller was also an AI agent, not a licensed engineer. A human PE checking the 13 disputed rows is the first thing in our Round 2 plan."

### 3. "16 cases is tiny."
- **Honest:** it is. That's why every number has a 95% interval, bootstrapped by case, not by row (rows in one case share documents, so they aren't independent).
- **Say:** "Don't trust the point, trust the interval. Our F1 is 0.85 with an interval of 0.61 to 0.97. The claim we make is about checkability, not about beating the model: every yes/no answer we give has its quote in the text of its page."
- 16 cases is 277 graded rows on 3 equipment types, from real public specs and real data sheets. Round 2: more types and more real mismatches.

### 4. "Your AEC-Bench score is low / not comparable."
- **Their scale:** the best agent in the paper scored 23.1 out of 100; the best plain agent 17.1. It's a hard exam: exact clause string, exact status, keywords, all in one line.
- **Our score:** 21.1 on all 36 tasks, comparable to the paper. Plain Flash with the same prompt: 23.8. On the 28 tasks with findings we tie (27.1 each); we lose on the 8 "approved" tasks (0/8 vs 1/8), because one CANNOT_VERIFY zeroes a task. Say that plainly; don't say we beat the paper.
- **Differences, both ways:** we give the engine the spec section's pages (easier than searching a 1,000-page manual). We don't read drawings (harder: a few findings are out of reach). Their grader zeroes an "approved" task if you raise even one "can't verify"; we keep NOT_SURE anyway and lose those points on purpose, because the Kaya brief rewards "not sure" over confident wrong answers.
- **Also:** public since April 2026, so a model may have seen it. And we found real errors in their key (a Type-430 mirror "approved" against a Type-304 spec). We still score against their key as published.
- **Never:** quote a subset score or our "lenient clause" number next to 23.1.

### 5. "Lead-time sources disagree. How can you give a P50?"
- **Honest:** they disagree a lot. Large generators: about 56 weeks (DPR) vs over 100 weeks (Skanska), both November 2026.
- **That's the design:** we never give one number. We give P10, P50, P90 built from every published row we have (weighted by source type and how recent it is), and we list each source. Fewer than 2 publishers: NOT_SURE, no number.
- **How good is it:** 5 of 6 held-out lead-time quotes fell inside our P10 to P90. The miss was UPS (our range is too short there; we say so in the README).
- **The clock:** most publishers don't say when the clock starts (order vs approval). We count from submittal approval, the later, conservative anchor, and write that on every result.
- **Round 2:** Amber already talks to suppliers. A confirmed ship date is better evidence than any index; it slots in as one more sourced row.

### 6. "How is this different from Trunk Tools? Or from the other team building the same thing?"
- **Trunk Tools, Procore, Primepoint, Helonic:** they check submittals and cite sources, and they're good. We couldn't find any of them publishing measured accuracy, or connecting a deviation to lead time and schedule cost. Their answer ends at "not compliant, draft email". Ours goes on to "this resubmittal moves energization 21 days, about $9.8M upper end" or "float absorbs it, $0".
- **The other team's public repo (Amaan Khan's amber-procurement-specialists):** we read it for lessons only (no license, we copied nothing). Two lessons we built against: a degree sign bug read 115 °C as 1150 °C and approved a failing part (our quote gate normalizes degree sign variants and has a test for it), and over 90% of clauses on an unfamiliar spec went to human review (we report coverage next to accuracy so that can't hide).
- **Short version:** measured accuracy with intervals, every row we got wrong published, and the chain to dollars.

### 7. "What does it cost to run?"
- Compliance: $0.229 per case in the eval, median 68.2 s. Gemini Flash.
- Lead time and CPM risk: code only, $0, under a second.
- Alternatives: about $0.24 per candidate data sheet checked (measured once on a 132-row spec), so the live site checks one candidate.
- Compare: the Gemini Pro baseline was $0.857 a case. A manual first-pass review takes 45 to 60+ minutes (Trunk Tools' own number, vendor-reported).
- Every paid call is logged and hard-capped in code. The live site has its own budget and per-IP limits, so nobody can drain the key.

### 8. "What happens to the PDFs I upload?"
- **Honest:** on the demo site, uploads go to Vercel Blob at a random, unguessable URL. It's unlisted, but public if someone has the link. Uploads are set to expire after 2 days. The PDF text is sent to Google's Gemini API to be read.
- The site says "don't upload anything confidential", and we mean it.
- **For a real customer:** run it inside their own cloud, with their own model key (the stdio package already runs locally and takes file paths). That's a deployment choice, not a redesign.

### 9. "What breaks it?"
Say these before they find them:
- **Scanned pages** with no text layer: no OCR yet, so the quote check can't find anything and rows come back NOT_SURE, even when the model read them right. This is most of our held-out recall gap.
- **Our number re-check** assumes "=" when the model's reading doesn't say max or min. It overruled 5 correct answers on the held-out set.
- **Word properties** (materials, features): code can't re-compute those, so we keep the model's verdict when its quotes verify, at lower confidence.
- **Equipment types with thin lead-time data** (panelboards, busway, static transfer switches): NOT_SURE.
- **Risk on uploads** runs against our sample 60 MW schedule (fictional). If the item doesn't match an activity, the risk step says so instead of guessing.
- **CPM in calendar days**, no working-day calendars. A resubmittal counts as review time only (21 days), which under-states it.
- **Slow cold runs:** about a minute; some MCP clients time out at 60 s. We send progress updates and cache results; job ids are on the Round 2 list.
- **$ per day** is an upper-end figure ("as much as $14.2M a month").

### 10. "What would you do in Round 2?"
In order of what moves the score:
1. v2 engine: OCR for scanned pages, and re-check numbers only when the requirement's direction is known. Developed on dev, measured once on a fresh held-out set (data/cases2) so it can't be tuned to today's numbers.
2. A licensed electrical engineer reviews the 13 disputed key rows and every row we got wrong.
3. More equipment (UPS, ATS, MV switchgear, busway), more real mismatches, and drawing schedules.
4. Amber's supplier confirmations as lead-time sources; working-day calendars in CPM.
5. Job ids for long MCP calls.
6. Publish the npm package.

---

## Numbers to know cold (all VERIFIED in `data/value_numbers.md`)
| Say | Source | Caveat to add |
|---|---|---|
| About 1 in 5 approved as first submitted | Alves et al., ASCE 2016 | "in one published case study" |
| Up to $14.2M a month, about $467K a day, 60 MW US | STL Partners 2025 | "as much as", upper end |
| More than half of DC projects slipped 3+ months in 2025 | JLL 2026 outlook | global |
| 33 weeks average equipment lead time, +50% vs pre-2020 | JLL 2026 outlook | global, all equipment |
| 21-day median review, 1 in 4 resubmitted | SubmittalKit 2026 | one integrator's 13 logs, "not an industry benchmark" |
| Generators: ~56 wk (DPR) vs 100+ wk (Skanska) | DPR Q4-2026, Skanska Fall 2026 | DPR: "not universal benchmarks" |
| 45 to 60+ min manual first-pass review | Trunk Tools product page | vendor-reported |

**Never say:** "57% of projects delayed" (only on a third-party site), "42 weeks in the US", "72% non-compliant" (couldn't re-open), "$9.9M" (it's $9.8M), or any number marked REJECTED.

## Self-check
<details><summary>1. A judge says "the raw model got higher recall than you". What do you say first?</summary>"Yes. It reads well, and we kept that reading. Most of the gap is a scanned sheet we can't read yet, so we say not sure there. In return every yes/no answer we give can be checked by clicking. OCR is the v2 fix, measured on a fresh held-out set."</details>
<details><summary>2. Why is the same 21-day resubmittal $9.8M on one item and $0 on another?</summary>Only days that move the milestone cost money. MV switchgear has 0 float, so every day moves energization. LV switchgear has 114 days of float, so the 21 days are absorbed.</details>
<details><summary>3. Which AEC-Bench number can go next to 23.1?</summary>Only their grader on all 36 tasks. Never a subset, never the lenient-clause number.</details>
<details><summary>4. Why does κ = 0.93 matter more than "95% agreement"?</summary>Kappa removes the agreement two labellers would get by luck. 95% raw agreement could be luck if almost every row had the same label.</details>
