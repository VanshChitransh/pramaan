// Quote gate: is this quote really on the cited page? Pure code, no LLM.
// Tiers: exact → normalized → fuzzy (token window) → same tiers on page ±1 (lower score, page corrected).
// A quote that fails the gate voids the value it carries (core/engine.ts).

export type QuoteMethod = "exact" | "normalized" | "fuzzy" | "none";

export interface QuoteCheck {
  verified: boolean;
  page: number | undefined;   // page where it was found (may differ from the cited one by ±1)
  score: number;              // 0..1
  method: QuoteMethod;
  pageCorrected: boolean;     // found on a neighbour page, not the cited one
  elided: boolean;            // quote contained "..." and was matched piecewise
}

const FUZZY_MIN = 0.85;       // token overlap needed for a fuzzy match
const ADJACENT_FACTOR = 0.9;  // score penalty when the quote sits on page ±1
const FAR_PAGE_FACTOR = 0.75; // quote exists, but on a page the reader did not cite

/** Degree-sign variants → "°" BEFORE NFKC: NFKC turns superscript-0 into a plain "0" (115⁰C → 1150C, a real competitor bug)
 *  and the masculine ordinal º into "o". Also "90oC" (letter o as degree, seen in Siemens' catalogue text) and "deg C". */
export function fixDegrees(s: string): string {
  return s
    .replace(/(\d)\s*[°º˚⁰]\s*([CF])\b/g, "$1°$2")
    .replace(/[º˚⁰](?=\s*[CF]\b)/g, "°")
    .replace(/(\d)\s*[oO]\s*([CF])\b/g, "$1°$2")
    .replace(/(\d)\s*(?:deg(?:rees?)?\.?)\s*([CF])\b/gi, (_, d, u) => `${d}°${u.toUpperCase()}`);
}

/** Canonical text for matching: degree fix, NFKC (ligatures ﬁ→fi), quotes/dashes unified,
 *  words hyphenated across a line break rejoined, whitespace collapsed, lowercase. */
export function normalize(s: string): string {
  return fixDegrees(s)
    .normalize("NFKC")
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−﹘﹣－]/g, "-")
    .replace(/­/g, "")                       // soft hyphen
    .replace(/([a-z])-\s*\n\s*([a-z])/gi, "$1$2") // manufac-\nturer → manufacturer
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Even looser: no whitespace, no hyphens (cross-\nsectional vs cross-sectional, "65 kA" vs "65kA"). */
function squash(s: string): string {
  return normalize(s).replace(/[\s-]/g, "");
}

/** Number-safe substring: a hit that starts/ends with a digit must not be glued to more digits
 *  ("5 kA" must not be found inside "65 kA" or "0.5 kA"). */
function includesBounded(hay: string, needle: string): boolean {
  if (!needle) return false;
  let i = hay.indexOf(needle);
  while (i !== -1) {
    const before = hay[i - 1] ?? "", after = hay[i + needle.length] ?? "";
    const badBefore = /\d/.test(needle[0]) && /[\d.,]/.test(before);
    const badAfter = /\d/.test(needle[needle.length - 1]) && /\d/.test(after);
    if (!badBefore && !badAfter) return true;
    i = hay.indexOf(needle, i + 1);
  }
  return false;
}

export function tokens(s: string): string[] {
  return normalize(s).match(/[a-z]+|\d+(?:[.,]\d+)*|[°%]/g) ?? [];
}

const isNum = (t: string) => /^\d/.test(t);

/** Best token-window overlap of quote inside page. Every number in the quote must be inside the window,
 *  so fuzzy matching can forgive a mangled word but never a different number. */
export function fuzzyScore(quote: string, page: string): number {
  const q = tokens(quote), p = tokens(page);
  if (q.length < 4 || p.length === 0) return 0;
  const need = new Map<string, number>();
  for (const t of q) need.set(t, (need.get(t) ?? 0) + 1);
  const nums = q.filter(isNum);
  const L = Math.min(p.length, Math.ceil(q.length * 1.25));
  let best = 0;
  // ponytail: O(pageTokens × windowLen) per quote; fine for datasheet pages (≤ a few thousand tokens).
  for (let i = 0; i + L <= p.length || (i === 0 && p.length < L); i++) {
    const win = p.slice(i, i + L);
    const have = new Map<string, number>();
    for (const t of win) have.set(t, (have.get(t) ?? 0) + 1);
    if (nums.some((n) => !have.has(n))) continue;
    let hit = 0;
    for (const [t, c] of need) hit += Math.min(c, have.get(t) ?? 0);
    best = Math.max(best, hit / q.length);
    if (best === 1) break;
  }
  return best;
}

function matchOnPage(quote: string, page: string): { method: QuoteMethod; score: number } {
  if (includesBounded(page, quote)) return { method: "exact", score: 1 };
  if (includesBounded(normalize(page), normalize(quote))) return { method: "normalized", score: 0.98 };
  if (includesBounded(squash(page), squash(quote))) return { method: "normalized", score: 0.95 };
  const f = fuzzyScore(quote, page);
  if (f >= FUZZY_MIN) return { method: "fuzzy", score: 0.9 * f };
  return { method: "none", score: 0 };
}

/** Find `quote` on page `page` (1-based) of `pages`. Quotes with "..." are checked piece by piece on one page. */
export function findQuote(quote: string, pages: string[], page: number | undefined): QuoteCheck {
  const fail: QuoteCheck = { verified: false, page, score: 0, method: "none", pageCorrected: false, elided: false };
  const parts = quote.split(/\.{3,}|…/).map((s) => s.trim()).filter((s) => s.length > 0);
  if (!parts.length) return fail;
  const elided = parts.length > 1;
  // cited page first, then its neighbours (page-break spill), then anywhere else (wrong page number: still a real
  // quote, but the citation was wrong, so it scores lower)
  const near = page ? [page, page - 1, page + 1] : [];
  const order = [...near, ...pages.map((_, i) => i + 1).filter((p) => !near.includes(p))].filter((p) => p >= 1 && p <= pages.length);
  const rank: QuoteMethod[] = ["none", "fuzzy", "normalized", "exact"];
  for (const p of order) {
    const ms = parts.map((part) => matchOnPage(part, pages[p - 1]));
    if (ms.some((m) => m.method === "none")) continue;
    const method = ms.reduce((a, m) => (rank.indexOf(m.method) < rank.indexOf(a) ? m.method : a), "exact" as QuoteMethod);
    const adj = p !== page;
    const far = !page || Math.abs(p - page) > 1;
    const score = Math.min(...ms.map((m) => m.score)) * (far ? FAR_PAGE_FACTOR : adj ? ADJACENT_FACTOR : 1);
    return { verified: true, page: p, score, method, pageCorrected: adj, elided };
  }
  return { ...fail, elided };
}

/** All numbers written in a text ("65,000" → 65000, "480Y/277" → 480 and 277, "12.47" → 12.47). */
export function numbersIn(s: string): number[] {
  const t = normalize(s);
  return (t.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d*\.\d+|\d+/g) ?? []).map((x) => Number(x.replace(/,/g, "")));
}

/** Every number of the claimed value text must be written in the quote itself (no borrowing from elsewhere). */
export function valueNumbersInQuote(valueText: string, quote: string): boolean {
  const want = numbersIn(valueText);
  const have = new Set(numbersIn(quote));
  return want.every((n) => have.has(n));
}
