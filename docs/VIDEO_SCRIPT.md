# Demo video script (target 3:30, hard limit 5:00)

Plain talk. Short sentences. Say numbers the way they are written on screen. Numbers updated 5 Dec from web/public/eval/results.json (test2 = new held-out set, specialists, aecbench.with_layer). If a number changes, update the 2:00 and 2:30 lines by hand.

| Time | On screen | What Vansh says |
|---|---|---|
| **0:00 to 0:20** · the problem | Site hero (usepramaan.vercel.app, top of page). | "A data center switchboard comes with a data sheet. Someone has to check it against a spec with over a hundred requirements. In one published case study, only about one in five submittals got approved the first time. And on a 60 megawatt data center, a day of delay can cost up to 467 thousand dollars. That's the upper end, but it tells you why this matters." |
| **0:20 to 0:35** · the sample | Click **Use the sample**. The table loads. | "This is Pramaan. Give it a spec section and a submittal. It checks every requirement. This is a saved real run: a UFGS switchboard spec against a Siemens data sheet where we changed some values on purpose." |
| **0:35 to 0:55** · proof | Point at the summary chips (complies, deviates, missing, not sure, cost, time). Click a **Deviates** row's submittal quote. The PDF panel opens at that page. | "Every answer has two quotes: what the spec says, and what the submittal says, with the page. Click one and the PDF opens at that page. It also says whether our code found that exact text there." |
| **0:55 to 1:10** · not sure | Scroll to a **Not sure** row. Hover the "why" column. | "When it can't check something, it says not sure and tells you why. Here: [read the reason on screen]. We'd rather say not sure than be confidently wrong." |
| **1:10 to 1:25** · the chain | Scroll to the lead time and risk card under the table. | "Then it keeps going. Lead time: a range, P10 to P90 weeks, and every number has a source. Then the schedule: when it's needed on site, how much float there is, and whether the energization date moves. Only days that move the milestone get a dollar figure, as an upper end. At the top: the review decision, revise and resubmit, with numbered comments you can copy as a letter." |
| **1:25 to 1:35** · start an upload | Pick the two PDFs from Finder (see checklist). Click **Check it**. Timer starts. | "Now a fresh one. A generator spec and a Cummins data sheet. This is a real run, it takes a minute or two." |
| **1:35** · CUT | Jump cut. Keep the elapsed timer visible after the cut so viewers see real time. | (nothing) |
| **1:35 to 2:00** · upload result | Result table for the upload. Point at one deviation, then the risk card (generator is on the sample schedule as GEN). | Say what is actually on screen, in this shape: "It found [N] deviations. This one: the spec wants [X], the data sheet says [Y], page [P]. And the generator on our sample schedule is [risk level]: [P(miss)] chance it arrives too late to hold the milestone." Don't read numbers you can't see. |
| **2:00 to 2:30** · accuracy | Scroll to **Accuracy**. Hover the Pramaan bar, then the Gemini Flash bar. | "We measured it on seven new cases nothing had seen, frozen before the run. Thirty-two real problems. We caught 26, with one false alarm. Honestly: one plain Gemini call caught 29, with two. What you get from us: 99 percent of our yes or no answers can be checked by clicking. The quote, the page, and the math, now including scanned pages through OCR. We've since stopped our checks from hiding a deviation the model found; that catches 30 of 32, but we scored it on documents we'd already seen, so it's not a fair test." |
| **2:30 to 2:45** · where we're wrong | Scroll to **Where we're wrong**. Scroll the list slowly. | "And here's every row we got wrong, with what we said and why. On AEC-Bench, an outside exam with someone else's answer key, we scored 21.1; the best agent in their paper scores 23.1. Adding the review decision took us to 30.1. Plain Flash with the same layer gets 31.5, so that gain is the layer, and we designed it after seeing the tasks. Details in the README." |
| **2:45 to 3:15** · MCP | Terminal with Claude Code. Type the prompt below. Tool call appears, then the answer. | "Kaya's agent Amber can call all of this over MCP. Here's Claude Code using our live URL." (type the prompt) "Same tools, same code, same proof. It came back fast because this pair is cached on our server." |
| **3:15 to 3:35** · close | Back to the site hero. Then the Connect section with the MCP URL. | "Pramaan finds the problem in a submittal, tells you what it costs, and every answer comes with proof. It's live at usepramaan.vercel.app, and the MCP URL is right here. Thanks." |

**Claude Code prompt for 2:45** (type it, don't paste a long blob):
```
Use the pramaan tool check_submittal on spec https://usepramaan.vercel.app/sample/spec.pdf and submittal https://usepramaan.vercel.app/sample/submittal.pdf. Then list the deviations with their pages.
```
Backup if the first call is slow: `Use pramaan predict_lead_time for a 2,500 kW diesel generator.` (code only, instant, free).

---

## Recording checklist

**Before you record (15 minutes)**
- [ ] Numbers match the site (fill-numbers.ts only covers the old-set placeholders; the 2:00 and 2:30 lines were edited by hand on 5 Dec). The site's Accuracy section shows real numbers, no PLACEHOLDER banner.
- [ ] The sample on the site is the new engine's run (re-run `scripts/sample.ts` after the redesign and redeploy). Check that the sample table has at least one **Deviates** row to click at 0:35.
- [ ] Live budget has room for 2 paid runs (DECISIONS.md D3). One for a dry run, one for the take.
- [ ] Dry run the upload once with the exact two PDFs. Note the deviation and risk you will talk about at 1:35. If the pair shows no deviation, use the TX05 pair instead (below).
- [ ] Claude Code has the server: `claude mcp add --transport http pramaan https://usepramaan.vercel.app/api/mcp`, then `claude mcp list` shows `pramaan` connected. Run the prompt once so the call is warm.

**Screen**
- [ ] 1920 x 1080 recording (or 1440 x 900 on a laptop). Browser zoom 110% so table text is readable.
- [ ] Light mode (the table reads better on video). Hide bookmarks bar. Do Not Disturb on. Close Slack and mail.
- [ ] Mouse moves slowly. Pause half a second on anything you point at.

**Tabs, in this order**
1. https://usepramaan.vercel.app (scrolled to top)
2. Finder window with the two upload PDFs:
   - `data/cases/specs/VA_263213_PRIME__SYNTHETIC-ALTERED.pdf` (generator spec)
   - `data/datasheets/Cummins_DFEK_500kW.pdf` (generator data sheet)
   - Backup pair: `data/cases/specs/UH_261219_A__SYNTHETIC-ALTERED.pdf` + `data/datasheets/ABB_linecard_pptr.pdf` (transformer)
3. Terminal, big font (18 pt), in an empty folder, Claude Code open.
4. README on GitHub (only if you want a 2-second shot at the end).

**What to click, in order**
1. Use the sample → wait for the table.
2. A Deviates row's submittal quote → PDF panel → close it.
3. Scroll to a Not sure row → then the lead time and risk card.
4. Spec file, data sheet file → Check it → cut → result.
5. Accuracy section → bars → Where we're wrong list.
6. Terminal → prompt → answer.
7. Back to top → Connect section.

**After**
- [ ] Watch it once at 1x. Under 4 minutes? Every number on screen matches what you said?
- [ ] Upload (YouTube unlisted or Drive with link access), then `npx tsx scripts/fill-numbers.ts --write --set VIDEO_URL=<link>`.
