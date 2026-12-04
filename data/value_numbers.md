# Customer-value numbers: verified against primary text

Checked 2026-12-04. I re-opened every number from the numbers bank in `research2/B_competitors.md §3` at its source.
**Only rows marked VERIFIED may appear on the site, in the deck, or in the video.** Use the quote as given and keep the caveat with it.

Legend:
- **VERIFIED**: I opened the page or PDF myself and the quote below is in it.
- **VERIFIED (vendor claim)**: the text is real, but the vendor is talking about its own product. Label it "vendor-reported".
- **REJECTED**: I couldn't open it, couldn't trace it to a primary source, or the primary source says something different.

## A. Cost of delay (data centers)

| # | Number | Status | Exact quote | Source (opened) | Caveat |
|---|---|---|---|---|---|
| A1 | **USD 14.2M per month** of delay, typical **60 MW US** data center | VERIFIED | "Delays in data centre construction can cost developers as much as USD14.2 million per month." + "This calculation is based on a typical 60 MW data centre in the US." | https://stlpartners.com/press/delays-in-data-centre-construction/ (STL Partners press release, London, 27 Mar 2025) | A consultancy model estimate. "as much as" means it is an upper-end figure. Say "up to". |
| A2 | Per day: **≈ USD 467K/day** | DERIVED from A1 | n/a (our arithmetic): 14,200,000 × 12 / 365 = 466,849 | — | The numbers bank's "≈$470K/day" rounds differently. Use **$467K/day** and show the formula. |
| A3 | IRR **17.1% → 15.5%** (1-month delay) **→ 12.6%** (3-month delay) | VERIFIED | "the IRR is 17.1% if delivered on time, falling to 15.5% in the case of a one-month delay" (the 12.6% three-month value is on the same page) | STL page above | "Indicative scenario" for a 60 MW project. |
| A4 | Breakdown of the $14.2M: lost revenue $10.8M, labour $2.2M, SLA fines $1.2M | **REJECTED** | The STL page text has no breakdown. Zinit (a vendor) says STL's *chart* splits it this way. | https://zinit.com/industries/data-centers | I couldn't see the split in STL's text. Don't use it. |
| A5 | Hyperscaler leases: **$5M+/day** penalties | **REJECTED** | The page returned HTTP 403. It was a single secondary crypto-news report. | beincrypto.com | Untraceable. |
| A6 | "~5% of project per month" | **REJECTED** | Zinit's own framing, not STL's. | zinit.com | Vendor framing. |

**Pitch math, corrected.** One resubmittal cycle is 21 days (median, C3). If that item has zero float, 21 days × $466,849/day = **$9.8M** of exposure. The numbers bank said "$9.9M". Use $9.8M, and always add "if it is on the critical path". With float, the cost is $0. That difference is the whole point of the Risk specialist.

## B. Delay frequency and lead-time headlines

| # | Number | Status | Exact quote | Source | Caveat |
|---|---|---|---|---|---|
| B1 | JLL: **57%** of DC projects delayed 3+ months in 2025 | **REJECTED as "57%"** | JLL's own newsroom says "more than half". "57%" appears only on NextMSC, a third party. | https://www.nextmsc.com/industry-deep-dive/tariffs-vs-component-shortages | Use B2's wording instead. |
| B2 | **More than half** of projects in 2025 had 3+ month delays | VERIFIED | "Despite developers preordering materials up to 24 months in advance, more than half of projects in 2025 experienced construction delays of three months or more." | https://www.jll.com/en-ca/newsroom/global-data-center-sector-to-nearly-double-to-200gw-amid-ai-infrastructure-boom (JLL 2026 Global Data Center Outlook, 5 Jan 2026) | Global. |
| B3 | Average equipment lead time **33 weeks**, +50% vs pre-2020 | VERIFIED | "The average equipment lead time globally is now 33 weeks, a 50% increase from pre-2020 levels." | same JLL newsroom page | Global average across all equipment. |
| B4 | **42 weeks** in the US | **REJECTED** | Not on any JLL page I could open. It appears only on NextMSC. | nextmsc.com | Untraced. |
| B5 | Sightline: **30–50%** of large DCs due in 2026 expected delayed | **REJECTED** | Axios returned HTTP 403, so I couldn't re-open the page. | axios.com/2026/02/24/... | Can't verify. |
| B6 | Uptime 2025: **62%** report supply-chain delays; switchgear 25% / UPS 24% / generators 24% | **REJECTED** | The report is paywalled. The public page says only: "Data center operators reported fewer supply chain disruptions in 2025 than at any point in the past 5 years." (2 Dec 2025) | https://intelligence.uptimeinstitute.com/resource/supply-chains-show-signs-stability-delays-persist | Secondary summaries disagree on what 25/24/24 even measures ("vulnerable" in one, "lacking visibility" in another). Exactly the trap to avoid. |
| B7 | DC builders order generators ~**2 years** ahead; "procure before they design" | VERIFIED | "Ozgur Duzgunoglu, head of engineering and design at Telehouse, said generators can take two years to arrive and high-voltage transformers 12 to 18 months, depending on capacity." Headline: "Two-year generator waits push data centre builders to procure before they design" | https://capacityglobal.com/news/two-year-generator-waits-push-data-centre-builders-tp-procure/ (15 Oct 2026) | One UK operator's experience. |
| B8 | Large DC generators **>100 weeks**; MV and LV switchgear **>52 weeks**; pad-mount liquid transformers **60–85 weeks** | VERIFIED | "Large-scale generator lead times now consistently exceed 100 weeks." / "…medium- and low-voltage switchgear, which now exceed 52 weeks." / "Lead times for pad-mounted, liquid-filled transformers currently run between 60–85 weeks." | https://interactive.usa.skanska.com/fall-2026-construction-market-trends/supply-chain (Skanska, Fall 2026, release 19 Nov 2026) | GC market report. |
| B9 | DPR: generators **~56 wk**, switchgear/switchboards **~37 wk**, some MV **66–132 wk** | VERIFIED | "internal estimates of roughly 56 weeks for generators, 37 weeks for switchgear and switchboards, and 66 to 132 weeks for some medium-voltage equipment." | https://www.dpr.com/view/q4-2026-market-conditions-report (3 Nov 2026) | DPR: "project and supplier dependent, not universal industry benchmarks". |
| B10 | WoodMac Q2-2025: power transformers **128 wk**, GSU **143 wk**, switchgear **44 wk** | VERIFIED | "Power transformer lead times also eased in Q2, falling by 10 weeks to an average of 128 weeks, while switchgear edged down to an average of 44 weeks." GSU: "easing to 143 weeks on average" | https://www.woodmac.com/news/opinion/mind-the-gap-tackling-supply-chain-challenges-in-the-electric-td-sector/ (15 Oct 2025) + exec summary PDF | GSU is **143**, not "~144" as the numbers bank had it (the chart shows 143.4). The data is mid-2025, so call it 2025 data. |
| B11 | WoodMac: distribution transformers **~30 wk** (Q2 2025) | **REJECTED, wrong** | The WoodMac chart shows pad-mount 3-phase at **30.0 in Q1 2025 rising to 46.4 in Q2 2025** (+16.4). No text says "distribution transformers 30 weeks". | exec-summary PDF (POWER Magazine) | The secondary source used the wrong quarter or category. |
| B12 | US supply deficit **30% power / 10% distribution** transformers in 2025 | VERIFIED | Headline: "Power transformers and distribution transformers will face supply deficits of 30% and 10% in 2025, according to Wood Mackenzie" | https://www.woodmac.com/press-releases/power-transformers-and-distribution-transformers-will-face-supply-deficits-of-30-and-10-in-2025/ (14 Aug 2025) | Forecast, not a measurement. |
| B13 | APPA: HV transformers **~3 years**, distribution **~1 year** | VERIFIED | "On average, customers today wait three years for high-voltage transformers and one year for distribution transformers, said Adrienne Lotto…" | https://www.utilitydive.com/news/reshore-electrical-equipment-backlogs-transformer-breaker-nema/749265/ (29 May 2025) | Utility buyers, mid-2025. |
| B14 | Korthys: generators 51, ATS 35, UPS 35, switchgear 43 wk | **REJECTED** | The numbers are on the page, but there is no date and no method. | https://korthys.com/ | Can't say when they were true. |
| B15 | DatacenterIQ: MV switchgear 52 wk, 2 MW+ gensets 22 wk, UPS 500 kVA+ 18 wk | VERIFIED (undated) | "Medium-Voltage Switchgear 52 wks" / "Backup Generators (2MW+) 22 wks" / "UPS Systems (500kVA+) 18 wks" | https://www.datacenter-iq.com/leadtimes | Undated. Use only as the "sources disagree" example. |
| B16 | Schneider Electric Nov-2026 guide: switchboards 18–34 wk, LV drawout switchgear 50 wk, SureSeT MV 20–50 wk | VERIFIED | Table cells (see `leadtimes.csv` SE-01..SE-04). Cover page: "Lead times are based on release to manufacturing." | Schneider Lead Time Guide PDF (Published 11/03/26) | OEM; "for pre-planning only". |

## C. Submittals: first-pass approval, resubmittal, review time

| # | Number | Status | Exact quote | Source | Caveat |
|---|---|---|---|---|---|
| C1 | Only **~1 in 5** submittals approved as submitted; **over a third** revised entirely | VERIFIED | Abstract: "…indicates that only about a fifth of the submittals in a project are approved as submitted, whereas less than half of them need additional work to be finalized, and over a third need to be revised entirely before they can be accepted and distributed." Body: "Only 19% of the submittals were approved" | Alves, Pestana, Gilbert, Hamzeh (2016), "Lean Principles for the Management of Construction Submittals and RFIs", ASCE, DOI 10.1061/(ASCE)EI.1943-5541.0000285. Full text at https://scholarworks.aub.edu.lb/server/api/core/bitstreams/f7ff8f2e-5517-4542-a22e-df42dc56aabb/content | **One case-study project.** Say "in one published case study". |
| C2 | **33.1 days** actual vs **11** planned review cycle (139 submittals) | **REJECTED** | Seen only on Helonic's blog. The primary (Pestana & Alves 2011, MISBE proceedings) wasn't found. | https://helonic.com/blog/submittal-review-time-benchmarks | Untraced. |
| C3 | **25.4%** resubmittal rate (91 of 358); **median review 21 days**, mean 32.5, top quartile >41 days | VERIFIED (vendor's own data) | "25.4 percent of decided reviews (91 of 358) came back for resubmittal, and the median review took 21 days." / "21 days median and 32.5 days mean" / "one quarter took longer than 41 days." | https://submittalkit.com/learn/submittal-resubmittal-rates (updated 28 Oct 2026) | Author's words: "a convenience sample… not an industry benchmark". These are a controls integrator's 13 logs. We use 21 days as the review duration in `schedule.json`. |
| C4 | **72% non-compliant / 25% partial / 3% compliant** (Gilbane, 2,000+ submittals) | **REJECTED** | ENR returned HTTP 403 to every fetch, so I couldn't re-open it. A search snippet shows the sentence, but the numbers are vendor-measured (Trunk Tools). | enr.com/articles/61435-… | If you need it, open it in a browser, quote it, and label it "vendor-reported". |
| C5 | Cleveland: 55 → 13-day cycle; 96% caught pre-architect | **REJECTED** | No URL to the Trunk PDF in the numbers bank. | — | Untraced. |
| C6 | Manual first-pass review takes **45–60+ min** | VERIFIED (vendor claim) | "3.92 min Median time to first-pass review Compared to the 45–60+ minutes a proper manual review takes." | https://trunktools.com/tools/trunksubmittal/ | Trunk marketing. |
| C7 | Haskell: **~1 hour saved** | VERIFIED (vendor claim), **reworded** | "The Haskell team estimates that every use saves one hour in an APM's day." | https://www.procore.com/advantage/haskell-cut-submittal-reviews | It is "per use, per APM day", not "per review". |
| C8 | Rejected submittal = **$340–660** direct | **REJECTED** | These numbers are not on the cited page. It gives "$805… according to industry research" instead, with no source. | https://constructionreviewonline.com/knowhow/the-hidden-cost-of-submittal-rejections-a-data-driven-analysis/ | Untraced either way. |
| C9 | Average RFI costs **$1,080** and ~**8 h** (1,362 projects); rework ≈ **5%** of contract | VERIFIED (as reported by ASCC) | "This study analyzed 1,362 projects and found an average of about 800 RFIs per project." / "the average time to review and respond to an RFI was about 8 hours, and the average cost per RFI was $1,080." / "the direct cost of rework averages about 5% of the original contract cost." | https://ascconline.org/Home/News/articleType/ArticleView/articleId/121/Request-for-Information-RFI-and-Rework | The underlying study isn't named in the excerpt (it is commonly attributed to Navigant). Cite it as "per ASCC". |
| C10 | Rework median **4.03%** (Navigant); **48%** from poor data (FMI/PlanGrid) | **REJECTED** | Not re-opened. The qvery.ai blog is secondary. | qvery.ai | Use C9's "about 5%" instead. |
| C11 | Resubmittals per $1M: **1.83 DBB / 1.01 CMAR / 0.34 IPD** | **REJECTED** | Seen only via Helonic. The thesis wasn't opened. | helonic.com | Untraced. |

## D. Substitution

| # | Number | Status | Exact quote | Source | Caveat |
|---|---|---|---|---|---|
| D1 | **47%** cite unavailability within deadlines as a reason for substitution | VERIFIED, **reworded** | "The main reason cited was cost-cutting measures (68%), with cheaper alternatives taking precedence. This was followed by original products no longer being available within project deadlines (47%) caused by ongoing supply chain issues…" | https://theaij.co.uk/nearly-half-of-construction-professionals-are-seeing-spec-breaking/ (13 Mar 2023, NBS Product Information Report) | **UK, 2023.** 47% is the share citing *this reason* among respondents. It is not "47% of specifiers saw substitution". The same article: "Over a third of respondents (35%) reported this had become a regular occurrence, whilst nearly half (46%) had seen it happen on occasion." |

## Safe-to-say lines (all VERIFIED)

- "Delays can cost a 60 MW US data center **up to $14.2M a month** (STL Partners, 2025), about **$467K a day**."
- "**More than half** of data-center projects in 2025 slipped three months or more (JLL 2026 outlook)."
- "In one published case study, **only about a fifth** of submittals were approved as submitted (Alves et al., ASCE 2016)."
- "Median submittal review in one integrator's 13 logs: **21 days**; **1 in 4** came back for resubmittal (SubmittalKit, 2026)."
- "Lead-time sources disagree by up to **5×**: 3 MW gensets are quoted anywhere from **22 to over 100 weeks** (DatacenterIQ, undated page, vs Skanska, Nov 2026). That is why we show a range and its sources, not one number."
