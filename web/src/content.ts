// Every piece of copy on the page, every number and its source, in one file.
// Rules (checked by content.test.ts): no em or en dash, every URL is https, every source has a year,
// no email addresses. Numbers that are not verified yet say so on the page.

// `checked` is the year we last opened the page, not its publish date.
export type Source = { title: string; url: string; checked: number };

const productName = "Pramaan";

/** Live URLs. null = not ready yet; the page shows "coming soon" text instead of a dead link. */
export const links = {
  mcpUrl: "https://usepramaan.vercel.app/api/mcp",
  githubUrl: null as string | null,
  demoVideoUrl: null as string | null,
};

export const site = {
  name: productName,
  description: `${productName} checks a submittal against its spec, row by row, with the quote and page for every answer. Then it works out lead time, schedule risk and alternatives. Each step is an MCP tool Kaya's agent Amber can call.`,
  team: "Built by Vansh Chitransh for the Kaya AI hackathon, December 2026.",
};

export const nav = [
  { label: "Home", href: "/" },
  { label: "Sample result", href: "/sample" },
  { label: "Accuracy", href: "/accuracy" },
  { label: "Connect", href: "/#connect" },
];

export const header = { skip: "Skip to content", navigation: "Pages", cta: "Try a sample", ctaHref: "/sample", darkMode: "Dark mode" };

export const hero = {
  tag: "Procurement checks for data centers and hospitals",
  meaning: "Pramaan means \"proof\" in Sanskrit.",
  headline: "Every answer comes with proof.",
  sub: "Upload a spec section and a product data sheet. Pramaan checks every requirement, shows the quote and page behind each answer, and tells you whether late gear will cost you money.",
  primaryCta: "Try a sample",
  primaryHref: "/sample",
  secondaryCta: "See how accurate it is",
  secondaryHref: "/accuracy",
  stepsLabel: "How it works",
  steps: [
    { title: "Upload two PDFs", body: "The spec section, and the submittal or data sheet you want checked." },
    { title: "Every requirement, checked", body: "Complies, deviates, missing or not sure. Each answer has a quote and page you can click to see in the PDF." },
    { title: "What it means for your schedule", body: "Lead time, whether the gear lands before you need it, and the dollar cost of any delay." },
  ],
};

export const chain = {
  tag: "Four specialists, one chain",
  heading: "One problem, solved in four steps.",
  lead: "Kaya's track lists eight procurement agents. We built the four that answer one question end to end: will this piece of gear make my opening date? Each specialist hands its answer to the next.",
  steps: [
    { name: "Compliance", question: "Is the submittal right?", does: "Checks every spec requirement against the data sheet, with quote and page as proof, and writes the review decision.", hands: "A deviation means a resubmittal, and the clock restarts." },
    { name: "Lead time", question: "How long until the right gear arrives?", does: "Best, likely and worst-case weeks for that item, from 174 published figures, next to the vendor's own claim.", hands: "Arrival weeks go into your schedule." },
    { name: "Schedule risk", question: "Does that delay my opening date?", does: "Critical-path math on your schedule: days late, the chance of missing the milestone, and the cost of delay.", hands: "If it's late, look for a faster product that also complies." },
    { name: "Alternatives", question: "Is there a product that fixes it?", does: "Finds real makers' data sheets and runs each one back through the compliance check. It suggests one only if the check proves it.", hands: "A proven replacement, back to step 1." },
  ],
};

export const tryIt = {
  tag: "Try it",
  heading: "Check your own documents",
  lead: "A run takes about 1 to 3 minutes. PDFs up to 20 MB and 60 pages each.",
  specLabel: "Spec section (PDF)",
  submittalLabel: "Submittal or data sheet (PDF)",
  run: "Check it",
  sample: "Try a sample",
  sampleHref: "/sample",
  sampleShort: "Not ready to upload? Open a real saved run. It's instant and free.",
  privacy: "Files are stored at an unlisted public link on Vercel Blob so our server can read them. Don't upload anything confidential.",
  maxMb: 20,
  tooBig: "This file is over 20 MB. Try just the spec section, not the whole project manual.",
  notPdf: "That isn't a PDF.",
  bothNeeded: "Pick both files first.",
  cancel: "Cancel",
  stagesNote: "These are the usual steps. The server sends one answer at the end, so this list is a guide, not live progress.",
  stages: [
    "Uploading the two PDFs",
    "Reading the spec and listing each requirement",
    "Finding each value in the submittal",
    "Checking every quote against the PDF text",
    "Working out lead time and schedule risk",
    "Looking for alternatives if something fails",
  ],
  placeholderBanner: "Placeholder sample. The quotes are real and checked against the PDFs, but the verdicts, lead time and risk were filled in by hand until the pipeline run replaces this file.",
  errorTitle: "That run didn't finish.",
  notSureTitle: "Some answers came back as not sure.",
  notSureBody: "That's on purpose. When a value is missing, unclear, or the quote can't be found on the page, Pramaan says so instead of guessing. Check those rows by hand.",
};

export const resultPage = {
  back: "Back to home",
  sampleTag: "Sample result",
  sampleTitle: "A real run, saved",
  sampleNote: "UFGS spec 26 24 13 (switchboards, options filled in) checked against a Siemens FCII switchboard data sheet with some values deliberately changed. Both PDFs are test documents marked SYNTHETIC-ALTERED. This is the saved output of a real, unedited run.",
  ownTag: "Your result",
  ownTitle: "Your documents, checked",
  none: "There's no result here yet. Upload two PDFs on the home page, or open the sample.",
  loading: "Loading the sample",
};

export const results = {
  summaryLabel: "Summary",
  untitled: "The submittal",
  chips: { complies: "Complies", deviates: "Deviates", missing: "Missing", not_sure: "Not sure", coverage: "Answered", cost: "Cost", seconds: "Time" },
  verdicts: { COMPLIES: "Complies", DEVIATES: "Deviates", MISSING: "Missing", NOT_SURE: "Not sure" },
  columns: ["Requirement", "Verdict", "Spec says", "Submittal says", "Why", "Confidence"],
  tableCaption: "Each requirement in the spec, checked against the submittal",
  noQuote: "Not found in the submittal",
  quoteHint: "Click a quote to open the PDF at that page.",
  panelClose: "Close",
  panelVerified: "Quote found on this page of the PDF text.",
  panelNotVerified: "Quote NOT found in the text of this page. Check this value by hand.",
  panelOpen: "Open the PDF in a new tab",
  panelFind: "Your browser's PDF viewer may not highlight text. Use Find (Ctrl or Cmd + F) with the quote above.",
  leadTitle: "Lead time",
  leadNotSure: "Lead time: not sure",
  clock: { ARO: "Clock starts at order (ARO).", after_approval: "Clock starts after submittal approval.", unstated: "The sources don't say when the clock starts." },
  riskTitle: "Schedule risk",
  riskNotSure: "Schedule risk: not sure",
  needDate: "Needed on site",
  arrival: "Expected arrival",
  float: "Float",
  late: "Days late vs need date",
  slip: "Milestone slip",
  costOfDelay: "Cost of delay",
  criticalPath: "On the critical path",
  offCriticalPath: "Not on the critical path",
  altTitle: "Is there a product that fixes it?",
  altNone: "No verified alternative.",
  altNoneWhy: "We only suggest a product after the same compliance check proves it fixes every failing requirement. Here is why each candidate we checked was not suggested:",
  altMore: (n: number) => `${n} more not checked by the engine (screened out by code, failed to download, or ranked lower)`,
  possible: "Possible deviation, check this",
  possibleWhy: "The model found a deviation that our checks could not prove. We show it instead of hiding it.",
  ocrTesseract: "read from a scanned page (quote checked against Tesseract OCR)",
  ocrModel: "read from a scanned page by the model only (weaker proof)",
  decisionTitle: "Review decision",
  decisionComments: "Comments for the submitter",
  copyLetter: "Copy review letter",
  copiedLetter: "Copied",
  downloadLetter: "Download as .md",
  vendorStates: (vendor: string, p50: number) => `Vendor states ${vendor}; market P50 ${p50} weeks.`,
  mcTitle: "Chance the milestone slips",
  mcItem: (p: string) => `${p} chance this item arrives after its breaking point and moves the milestone.`,
  mcAll: (p: string, pc: string, n: number) => `${p} chance the project milestone slips, with every item's lead time drawn together (${n.toLocaleString("en-US")} draws). If one market shock hits every item at once: ${pc}.`,
  mcNote: "The schedule is Pramaan's fictional sample, Project Kestrel, until you bring your own.",
  rateLabel: "Your cost of delay ($ per day)",
  rateNote: "Default: STL Partners' \"as much as\" figure for a 60 MW data center, an upper end, not a typical cost. Put in your own (liquidated damages, lease, financing).",
  costItem: (p50: string, p90: string) => `This item: ${p50} at P50, up to ${p90} at P90.`,
  costAll: (med: string, p90: string) => `Whole project: ${med} at the median slip, up to ${p90} at P90.`,
  altDatasheet: "Datasheet",
  altShow: "Show its rows",
  sources: "Sources",
};

// Every external reference on the page, so the footer can list them and footnotes can point at them.
export const refs = {
  stl: { title: "STL Partners, delays in data centre construction (delay can cost as much as $14.2M a month for a 60 MW US data center: an upper end)", url: "https://stlpartners.com/press/delays-in-data-centre-construction/", checked: 2026 },
  submittalkit: { title: "SubmittalKit, submittal resubmittal rates (median review 21 days)", url: "https://submittalkit.com/learn/submittal-resubmittal-rates", checked: 2026 },
  trunkFaq: { title: "Trunk Tools, TrunkSubmittal review FAQ", url: "https://intercom.help/trunk-tools/en/articles/12693264-trunksubmittal-submittal-review-faq", checked: 2026 },
  trunkPage: { title: "Trunk Tools, TrunkSubmittal product page", url: "https://trunktools.com/tools/trunksubmittal/", checked: 2026 },
  procore: { title: "Procore, AI Submittal Review Agent", url: "https://www.procore.com/ai/agents/submittal-review", checked: 2026 },
  autodeskBlog: { title: "Autodesk, AU 2026 Forma product highlights (Submittals Evaluation Agent, beta)", url: "https://www.autodesk.com/blogs/construction/autodesk-university-2026-forma-product-highlights-across-the-construction-lifecycle/", checked: 2026 },
  autodeskFaq: { title: "Autodesk, Assistant in ACC FAQ", url: "https://help.autodesk.com/cloudhelp/ENU/Assistant-ACC/files/FAQ_Assistant_In_ACC.html", checked: 2026 },
  primepoint: { title: "Primepoint, submittal review", url: "https://www.primepoint.ai/submittal-review", checked: 2026 },
  schneider: { title: "Schneider Electric, Lead Time Guide (November 2026)", url: "https://www.se.com/us/en/download/document/Monthly_Lead/", checked: 2026 },
  dpr: { title: "DPR Construction, Q4 2026 Market Conditions Report", url: "https://www.dpr.com/view/q4-2026-market-conditions-report", checked: 2026 },
  ufgsSpec: { title: "UFGS 26 24 13 Switchboards, US government guide spec (the sample spec is built from it)", url: "https://www.wbdg.org/FFC/DOD/UFGS/UFGS%2026%2024%2013.pdf", checked: 2026 },
} satisfies Record<string, Source>;

export const accuracy = {
  tag: "Accuracy",
  heading: "How good is it?",
  accent: "We tested it.",
  lead: "We test every specialist against answer keys and published examples, and show how fair each test was.",
  counts: { cases: "test cases (a spec section and a submittal each)", rows: "requirements checked", problems: "real problems: places where the submittal doesn't meet the spec" },
  placeholder: "PLACEHOLDER: eval not run yet. These charts show the layout only. The numbers are dummies and mean nothing.",
  loading: "Loading results",
  failed: "Couldn't load the eval results.",
  caught: {
    title: (n: number) => `Out of ${n} real problems in the documents, how many did each tool catch?`,
    note: "A false alarm is flagging a problem that isn't there.",
    caughtWord: "caught",
    noCounts: "of real problems caught",
  },
  check: {
    title: "Can you check the answer yourself?",
    note: "Share of yes/no answers whose quote we found on the page it cites. This is about whether you can verify an answer by clicking, not whether it is right: most of the plain models' uncheckable answers were on a scanned page, and were correct.",
    word: "checkable",
    left: (name: string, answered: string) => `${name} is left out of this chart: it answered only ${answered} of rows, so its few answers being checkable says little.`,
  },
  answered: {
    title: "How often does it give an answer instead of \"not sure\"?",
    note: "Saying \"not sure\" to everything would be safe and useless, so we show this next to accuracy.",
    word: "answered",
  },
  table: {
    title: "Side by side",
    note: "One check = one spec section against one submittal.",
    columns: ["Tool", "Problems caught", "False alarms", "Checkable answers", "Answered", "Cost per check", "Time per check"],
  },
  experts: {
    summary: "For experts: precision, recall and F1",
    columns: ["Tool", "Precision", "Recall", "F1 (95% interval)"],
    note: "On the deviation rows. Intervals are bootstrapped by case.",
  },
  aec: {
    title: "On someone else's test, how do we compare?",
    note: "AEC-Bench is a public set of 36 construction review tasks with its own answer key and grader. Higher is better.",
    published: "Published in the AEC-Bench paper, not run by us",
    flash: "Gemini Flash, same prompt",
    withTools: "Best agent with tools",
    plain: "Best plain agent",
  },
  cases: { summary: "Every test case, one by one (Pramaan)", columns: ["Case", "Problems caught", "Rows right", "Said not sure"] },
  limits: {
    title: "Known limits, and what we're fixing",
    note: "Where Pramaan went wrong in testing, grouped by cause, and what we changed.",
    status: { fixed: "Fixed", improved: "Improved, not held-out", known: "Known limit" },
    why: {
      scan: "Fixed with Tesseract OCR: scanned pages are now read by an independent OCR, and quotes are checked against that text.",
      recheck: "Fixed: the re-check now overrules only when it knows which way the requirement goes, and a check can never hide a deviation the model found; it shows it as \"possible\".",
      noRow: "Our reading of the spec skipped them or grouped them differently from the key.",
      confident: "Traps built to look right, such as a number from a different rating, option or test basis.",
      approved: "Their grader scores any \"can't verify\" line as 0. The review-decision layer now treats an unclear non-safety row as a note, not a blocker.",
    },
    status_of: { scan: "fixed", recheck: "fixed", noRow: "known", confident: "known", approved: "improved" } as Record<string, "fixed" | "improved" | "known">,
    allRows: (n: number) => `See all ${n} rows we got wrong`,
    columns: ["Case", "Requirement", "Answer key", "We said", "Why"],
  },
  homeCard: { tag: "Accuracy", title: "Tested on documents it never saw", link: "See the full results" },
  score: {
    caught: "real problems caught",
    alarms: "false alarms",
    check: "of yes/no answers come with a quote you can click and check",
    baseline: (caught: string, fa: string) => `For reference, plain Gemini Flash given both PDFs in one prompt caught ${caught} with ${fa}. Catching problems is table stakes; good models are close. What a buyer pays for is everything after the catch:`,
    getsTitle: "What you get from a plain AI call, and what you get from Pramaan",
    cols: ["What you get", "Plain AI call", "Pramaan"],
    rows: [
      ["Complies / deviates for each requirement", "Yes", "Yes"],
      ["Every quote checked against the PDF page by code (OCR for scans)", "No, you trust it", "Yes"],
      ["Says \"not sure\" when it can't prove an answer", "No, it guesses", "Yes"],
      ["Review decision and a ready-to-send review letter", "No", "Yes"],
      ["Lead time for the item, from 174 published figures", "No", "Yes"],
      ["Days late, chance of missing the milestone, cost of delay", "No", "Yes, from your schedule"],
      ["A replacement product, only if proven to fix the problem", "No", "Yes"],
      ["Callable by Amber, Claude or Cursor (MCP)", "No", "Yes"],
    ] as [string, string, string][],
  },
  newSet: {
    question: "How accurate is it?",
    lead: "7 test cases that development had not seen, scored against an answer key a second reviewer re-labelled blind. One fix was made after the first scored run.",
    afterFix: "After the fix",
    afterFixLine: (caught: number, of: number, fa: number, checked: number, possible: number) =>
      `${caught} of ${of} caught, ${fa} false alarms. Of its deviation flags, ${checked} come with checked proof and ${possible} are marked "possible deviation, check this".`,
    report: "Full report:",
  },
  oldSet: {
    summary: (cases: number, problems: number) => `Older test set (${cases} cases, ${problems} real problems): the first engine, frozen`,
    lead: "Our first engine (v1) and the baselines on the earlier held-out set. Kept as it was run; the dev work for v2 looked at these documents afterwards.",
  },
  few: (answered: string) => `of the ${answered} it answered`,
  evidence: {
    tag: "Each specialist",
    title: "How do we test each specialist?",
    note: "One number per specialist, with how fair the test was. Each links to its full report in the repo.",
    report: "Report:",
  },
};

export const value = {
  tag: "Cost of delay",
  heading: "What this deviation",
  accent: "costs you.",
  lead: "Other tools stop at \"not compliant\". Here is what the sample's deviation does to the schedule, step by step. Every number comes from the result above.",
  chainLabel: "The sample, from deviation to dollars",
  calcTitle: "Try your own numbers",
  calcMw: "Data center size (MW)",
  calcDays: "Days of slip",
  calcResult: "Rough cost of delay",
  calcFormula: (perMwDay: string) => `Formula: MW × days × ${perMwDay} per MW per day.`,
  calcFlag: "Upper-end rate, not a typical cost. STL Partners says delays \"can cost developers as much as\" $14.2M a month for a 60 MW US data center, which is about $467K a day (14.2M × 12 / 365). We spread it evenly per MW; scaling by MW is our simplification.",
  whoTag: "Other tools",
  whoTitle: "Who does what",
  whoNote: "From each company's public pages, checked 4 December 2026. \"Not found\" means we looked and didn't see it, not that it can't exist.",
  whoLegend: { yes: "Yes", no: "No", unknown: "Not found" },
  // Dollars per MW per day: STL $14.2M/month for a 60 MW site, month = 365/12 days.
  perMwDay: 14_200_000 / 60 / (365 / 12),
  verified: true,
};

export type Cell = { mark: "yes" | "no" | "unknown"; note?: string; ref?: keyof typeof refs };

export const who = {
  columns: ["", "Checks against spec", "Quote and page", "Published accuracy", "Lead time and delay cost", "Finds alternatives"],
  rows: [
    {
      name: "Trunk Tools",
      cells: [
        { mark: "yes", ref: "trunkFaq" },
        { mark: "yes", ref: "trunkFaq" },
        { mark: "unknown", ref: "trunkPage" },
        { mark: "unknown", ref: "trunkFaq" },
        { mark: "unknown", ref: "trunkFaq" },
      ],
    },
    {
      name: "Procore",
      cells: [
        { mark: "yes", note: "draft for a human", ref: "procore" },
        { mark: "yes", ref: "procore" },
        { mark: "unknown", ref: "procore" },
        { mark: "unknown", ref: "procore" },
        { mark: "unknown", ref: "procore" },
      ],
    },
    {
      name: "Autodesk",
      cells: [
        { mark: "yes", note: "beta", ref: "autodeskBlog" },
        { mark: "yes", ref: "autodeskBlog" },
        { mark: "no", note: "\"may not be complete or accurate\"", ref: "autodeskFaq" },
        { mark: "unknown", ref: "autodeskBlog" },
        { mark: "unknown", ref: "autodeskBlog" },
      ],
    },
    {
      name: "Primepoint",
      cells: [
        { mark: "yes", ref: "primepoint" },
        { mark: "yes", ref: "primepoint" },
        { mark: "unknown", ref: "primepoint" },
        { mark: "unknown", ref: "primepoint" },
        { mark: "unknown", ref: "primepoint" },
      ],
    },
    {
      name: productName,
      ours: true,
      cells: [
        { mark: "yes", note: "including \"not sure\"" },
        { mark: "yes", note: "checked against the PDF" },
        { mark: "yes", note: "on this site" },
        { mark: "yes" },
        { mark: "yes" },
      ],
    },
  ] as { name: string; ours?: boolean; cells: Cell[] }[],
};

export const connect = {
  tag: "Connect to Amber",
  heading: "Four specialists, five tools,",
  accent: "one MCP URL.",
  lead: "Amber, or any MCP client, can call each check on its own or the whole chain. PDFs go in as HTTPS links.",
  urlLabel: "MCP server URL",
  more: "The full tool list",
  copy: "Copy",
  copied: "Copied",
  clientsLabel: "MCP client",
  clients: [
    { name: "Claude Code", file: "Terminal", lang: "shell", code: `claude mcp add --transport http pramaan ${links.mcpUrl}` },
    { name: "Cursor", file: "~/.cursor/mcp.json", lang: "json", code: JSON.stringify({ mcpServers: { pramaan: { url: links.mcpUrl } } }, null, 2) },
    { name: "Claude Desktop", file: "claude_desktop_config.json", lang: "json", code: JSON.stringify({ mcpServers: { pramaan: { command: "npx", args: ["-y", "mcp-remote", links.mcpUrl] } } }, null, 2) },
    { name: "Local (stdio)", file: "Terminal · takes local file paths · npm publish pending, see the README to build it", lang: "shell", code: "npx -y pramaan-mcp" },
  ] as const,
  toolsTitle: "Tools",
  toolsNote: "The server's tools/list is the source of truth, with full input and output schemas.",
  tools: [
    { name: "check_submittal", body: "Spec PDF + submittal PDF in. One row per requirement out, with verdict, both quotes and pages, and confidence." },
    { name: "predict_lead_time", body: "Equipment type and size in. P10, P50 and P90 weeks out, each with its sources, or not sure." },
    { name: "assess_delivery_risk", body: "The schedule in. Per item: arrival against the need date, float, days of milestone slip and cost of delay." },
    { name: "find_alternatives", body: "Searches for real datasheets of other products and runs each through check_submittal." },
    { name: "run_pipeline", body: "All four in order, the same chain this page runs." },
  ],
};

export const footer = {
  sourcesTitle: "Sources",
  github: "GitHub",
  githubSoon: "GitHub repo (link coming)",
  video: "Demo video",
  videoSoon: "Demo video (coming)",
};

/** Every source shown on the page, in the order the footer lists them. */
export const sources: Source[] = Object.values(refs);

export const allContent = { links, site, nav, header, hero, chain, tryIt, resultPage, results, refs, accuracy, value, who, connect, footer };
