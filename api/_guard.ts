// Live-site spend guards, shared by /api/run and the paid tools of /api/mcp. (Files starting with "_" are not routes.)
// Why: the local .spend ledger lives in /tmp on Vercel (per instance, wiped on cold start), so it can't hold a
// site-wide budget. The durable record is Vercel Blob: every paid request writes ONE tiny blob whose NAME carries
// its cost and a hashed IP, e.g. `spend/1764842400000_a1b2c3d4e5f6_0.083100-<random>.txt`.
// The total = sum of names from list(). Append-only, so there is no read-modify-write race to lose an update.
// Known race (accepted): N requests that start at the same moment all see the same total, so the budget can be
// overshot by at most N × one run's cost (~$0.10–0.50 each). The per-IP limits keep N small.
import { createHash } from "node:crypto";
import { list, put } from "@vercel/blob";
import { readLedger } from "../core/spend.js";

export const BUDGET_USD = Number(process.env.LIVE_BUDGET_USD ?? 3);
export const MAX_PAGES_PER_PDF = 60;
export const MAX_PAGES_PER_RUN = 90;      // spec + submittal together
export const RUNS_PER_IP_PER_HOUR = Number(process.env.LIVE_RUNS_PER_IP_PER_HOUR ?? 6); // paid runs, counted from the durable log, so it survives cold starts
const RESERVE_USD = 0.5;                 // a run may only start if this much budget is left (worst case of one run)
const PREFIX = "spend/";

// Page caps are read by core/pdf.ts (per PDF) and core/pipeline.ts (per run) from these env vars.
process.env.PRAMAAN_MAX_PAGES ??= String(MAX_PAGES_PER_PDF);
process.env.PRAMAAN_MAX_RUN_PAGES ??= String(MAX_PAGES_PER_RUN);

export const BUDGET_MESSAGE =
  "The demo budget for this live site is used up. Click \"Try a sample\" to see a saved real run, or run Pramaan locally with your own key (see the README).";

export function clientIp(req: Request): string {
  const raw = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(raw).digest("hex").slice(0, 12); // never store raw IPs
}

const inFlight = new Map<string, number>(); // ponytail: per instance only; the durable hourly count is the real limit

/** null = go ahead; otherwise a plain-English reason and the HTTP status to send. */
export async function gate(ip: string): Promise<{ status: number; error: string } | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null; // local dev: the .spend ledger caps apply instead
  if ((inFlight.get(ip) ?? 0) >= 1) return { status: 429, error: "You already have a run going. Wait for it to finish." };
  const { total, recentForIp } = await tally(ip);
  if (total + RESERVE_USD > BUDGET_USD) return { status: 402, error: BUDGET_MESSAGE };
  if (recentForIp >= RUNS_PER_IP_PER_HOUR) return { status: 429, error: `Limit of ${RUNS_PER_IP_PER_HOUR} paid live runs per hour reached. Try the sample, or come back later.` };
  return null;
}

async function tally(ip: string) {
  let total = 0, recentForIp = 0, cursor: string | undefined;
  const hourAgo = Date.now() - 3600_000;
  do {
    const r = await list({ prefix: PREFIX, cursor, limit: 1000 });
    for (const b of r.blobs) {
      const rec = parseRecord(b.pathname);
      total += rec.usd;
      if (rec.ip === ip && rec.ms > hourAgo && rec.usd > 0) recentForIp++; // each run's reservation counts once (settle records are ≤ 0 unless a run cost more than the reserve)
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return { total, recentForIp };
}

/** `spend/<ms>_<ipHash>_<usd>-<random>.txt` → its parts (parseFloat stops at the "-<random>.txt" suffix). */
export function parseRecord(pathname: string) {
  const [ms, ip, usd] = pathname.slice(PREFIX.length).split("_");
  return { ms: Number(ms), ip, usd: parseFloat(usd) || 0 };
}

const ledgerUsd = () => readLedger().reduce((s, e) => s + e.usd, 0);

/**
 * Runs fn under the guard and records what it really spent: the delta of this instance's ledger (Gemini + Exa),
 * which also catches money spent by calls that later threw. Two concurrent requests on one instance both see each
 * other's spend, so this over-counts, never under-counts: the safe direction for a budget.
 */
const record = (ip: string, usd: number) =>
  put(`${PREFIX}${Date.now()}_${ip}_${usd.toFixed(6)}.txt`, String(usd), { access: "public", addRandomSuffix: true });

export async function guarded<T>(ip: string, fn: () => Promise<T>): Promise<T> {
  inFlight.set(ip, (inFlight.get(ip) ?? 0) + 1);
  const before = ledgerUsd();
  // Reserve the worst case BEFORE spending: if Vercel kills the function at maxDuration, `finally` never runs,
  // and without this the money already paid would never reach the durable total or the per-IP count.
  let reserved = 0;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await record(ip, RESERVE_USD).then(() => { reserved = RESERVE_USD; }).catch((e) => console.error("spend reservation failed", e));
  }
  try {
    return await fn();
  } finally {
    inFlight.set(ip, (inFlight.get(ip) ?? 1) - 1);
    const usd = Math.max(0, ledgerUsd() - before);
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      // Settle: the reservation plus this (possibly negative) record = what the run really spent.
      await record(ip, usd - reserved).catch((e) => console.error("spend record failed", e)); // ponytail: a lost settle over-counts (safe side)
    }
  }
}
