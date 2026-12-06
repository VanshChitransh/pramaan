# The website: how it works and how to change it

## The big idea
> **Three calm pages instead of one long one. Every number on them comes from a file, never from typing it into the copy.**

```
usepramaan.vercel.app  (web/, Vite + React; App.tsx picks the page from location.pathname, nav.ts)
├── /            Home: hero (one sentence) → 3 steps → upload box + "Try a sample" → one accuracy sentence → Who does what → Connect
├── /sample      the saved real run: findings table (click a quote → PDF page), lead time, risk, then "What this deviation costs you"
├── /result      same view for YOUR upload (kept for this tab in sessionStorage; upload finishes → app moves here)
├── /accuracy    the evidence: questions as chart titles, a computed takeaway under each, Known limits
└── footer       numbered sources (the [n] footnotes link here) on every page
```
No router library: `navigate()` does `history.pushState` and fires `popstate`; `usePath()` listens. vercel.json already rewrites every non-/api path to index.html, so reloading /accuracy works.

## Where each criterion shows up
| Criterion | What a judge sees | File |
|---|---|---|
| Accuracy | Their own PDFs through the real pipeline; "how many real problems did each tool catch" as counts | `TryIt.tsx`, `Accuracy.tsx`, `evalView.ts` |
| Trust | Quote + page on every row, click to the PDF; "can you check the answer yourself" chart; "not sure" rate next to accuracy; Known limits with status | `Results.tsx`, `Accuracy.tsx` |
| Customer value | Deviation → days → arrival → slip → $ on the result page; calculator; Who does what on Home | `Value.tsx`, `content.ts` (`who`) |
| Build quality | Copy-paste MCP setup; cost and time per check | `Connect.tsx`, `Accuracy.tsx` |

## The 5 December redesign (why it changed)
The owner's feedback: "cluttered, I have to *read* the charts to understand them." So:
- **Charts answer questions.** Each block's title is the question a buyer asks ("Out of 53 real problems, how many did each tool catch?"). Under it, ONE takeaway sentence computed in `evalView.ts` from results.json (who caught the most, how many of our misses are on the scanned sheet). New numbers → new sentences, no copy edits.
- **Counts before metrics.** "40 of 53 caught, 1 false alarm" instead of precision/recall/F1. The formal metrics with 95% intervals still exist, in a collapsed "For experts" box. tp/fp/fn come from results.json (`deviates.tp/fp/fn`); if a file lacks them the page shows "76% of real problems caught" instead of inventing counts.
- **Every tool has a face.** A small mark + name, same order and colour everywhere: our own mark (indigo; any `ours_*` version like `ours_v2` gets terracotta), a drawn sparkle for the Gemini runs (two sparkles for Pro), `</>` for the keyword checker, a page icon for numbers published in a paper (striped bars = "not run by us").
- **Removed:** the heatmap by trap type, the "what each step adds" waterfall (our own checks showed as red negative bars, which read as self-defeating), the cost-vs-F1 scatter, and CI whiskers. They didn't answer a buyer's question. The data is still in results.json. Cost and speed are now two columns of the "Side by side" table.
- **"Where we're wrong" → "Known limits, and what we're fixing".** A short list, each item = what fails · why · a chip (Fixing in v2 / Known limit). Counts are computed from the `wrong` rows (scanned sheet, re-check vetoes, requirements we never listed, confident wrong answers, AEC-Bench approved tasks). The full 41-row table is still one click away: honesty without clutter.
- **Who does what:** ✓ / ✗ / ? marks with tiny notes and the same footnotes.
- **Sample on its own page.** "Try a sample" goes to /sample; Home holds no result tables.

## Adding engine v2 to the page
Give it its own entry in results.json `systems` with `kind: "ours_v2"` (and a label like "Pramaan v2"). It appears second in every chart and table, in terracotta, and the takeaways mention it. Nothing else to edit. (The status chips "Fixing in v2" are copy in `content.ts` → `accuracy.limits.status_of`; switch them when v2 ships.)

## How upload works (and why Blob)
```
browser ──(1) ask for a token──► /api/upload  (tiny JSON)
browser ──(2) PDF bytes────────► Vercel Blob   (direct, up to 50 MB, multipart over 8 MB)
browser ──(3) {spec_url, submittal_url}──► /api/run (tiny JSON) ──► pipeline fetches the PDFs by URL
```
- **Why not POST the PDF to /api/run?** Vercel functions reject request bodies over **4.5 MB**. A project manual section with drawings is easily bigger. With Blob, the file never goes through our function; only two URLs do.
- **Same idea as MCP:** Amber also passes PDFs as HTTPS URLs, so the website and Amber hit the same code path.
- **Trade-off said plainly:** Blob files are public at an unguessable URL. The page tells users not to upload confidential files.
- The blob client library (100 KB) is loaded only when someone actually uploads.

## Progress while it runs
The server answers once, at the end (30 to 90 s). The page shows elapsed seconds and the usual list of stages, and says honestly that the list is a guide, not live progress. Cancel aborts the request; it gives up after 300 s (the function limit).

## The PDF side panel
Click any quote → a panel opens with `<iframe src="file.pdf#page=N">`. Browsers' built-in PDF viewers jump to the page but can't reliably highlight text, so the panel shows the quote highlighted above the PDF and says whether the quote gate found it on that page. (pdf.js would allow true highlighting but adds about 1 MB; not worth it now.)

## Placeholders (and how they disappear)
- `web/public/sample/result.json`: hand-built. **Its quotes are real** (each checked against the PDF text with unpdf), but the verdicts, lead time and risk are hand-filled. A yellow banner says so. Integration replaces it with a real run and drops `_placeholder`.
- `web/public/eval/results.json`: dummy numbers + `"placeholder": true` → big dashed banner and faded charts. The eval harness overwrites it.
- Calculator rate: STL Partners' $14.2M a month for a 60 MW site, spread per MW per day. Flagged until `data/value_numbers.md` is verified; scaling linearly by MW is our simplification, and the page says so.

## How to change copy
All words live in `web/src/content.ts`. Edit there, then `npm test` (it fails on em or en dashes, non-https links, sources without URLs, emails, and competitor claims without a source). Tool names and the MCP URL are also in `content.ts` (`links`, `connect`).

## Commands (in web/)
`npm run dev` (site) · `npm test` (20 checks incl. axe accessibility and "sample matches the schema") · `npm run build` (typecheck + lint + build, what Vercel runs).
For /api locally, run `vercel dev` at the repo root; the Vite dev server proxies /api to port 3000.

## How a judge might attack it
- "Your chart numbers are made up." → Today they're labelled PLACEHOLDER in a banner you can't miss; the real file comes from `eval/` and the schema test checks its shape.
- "The $ figure is invented." → It's computed from the result's slip days × a cited rate (footnote [1]), and the calculator shows its formula.
- "Competitor claims are unfair." → Each cell links to that company's page; "Not found" means we looked and didn't see it.
- "Does the PDF link really go to the quote?" → It opens the cited page; the panel shows whether our quote gate verified the text there.

## Self-check
1. Why can't the browser just POST a 20 MB PDF to /api/run?
2. Where does the "8 days" on the Value section come from? (Hint: not content.ts.)
3. What makes the big PLACEHOLDER banner go away?
5. Why does each chart have a sentence under it computed in code rather than written in content.ts?
6. If results.json loses its tp/fp/fn fields, what does the "caught" chart show, and why not estimate counts from recall?
4. Why are the result types imported with `import type` from core/schema.ts?

## Colours and theme (Sahay palette, light by default)
- `web/src/styles/tokens.css` starts with the Sahay colour tokens copied **exactly** (same names, same hex) from `tarani/website/src/styles/tokens.css`. A test-free check: `diff` of the hex lines matched when this was done.
- Pramaan's extra roles are **aliases onto Sahay colours**, not new hues:

| Role | Sahay token | Hex |
|---|---|---|
| card / raised surface | `--white` | #fffaf1 |
| dark panels, primary buttons | `--indigo` | #22235a |
| text on panels/buttons | `--cream` | #f6eedf |
| COMPLIES badge | `--neem-700` on `--neem-100` | #3f6831 on #e3ecd8 |
| DEVIATES badge, high risk | `--sindoor-700` on `--sindoor-100` | #b42318 on #f8dcd2 |
| MISSING badge, placeholder banners | `--yellow-700` on `--yellow-100` | #7a4f0a on #faeed3 |
| NOT SURE badge | `--charcoal-600` on `--charcoal-200` | #4a4878 on #e5d6bb |
| chart: ours / baselines / grid | `--indigo` / `--charcoal-300` / `--rule` | #22235a / #d6c4a4 / #e2d2b4 |

- **Light is the default for everyone**, even when the visitor's system is dark (no `prefers-color-scheme` anywhere). Dark mode is only the ◐ button in the header (`ThemeToggle.tsx`): it sets `html[data-theme="dark"]` and remembers the choice in localStorage; a 1-line script in `index.html` applies it before paint. A test checks "system dark → still light; toggle → dark → light".
