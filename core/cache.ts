// Tiny JSON disk cache for paid results (spec readings, compliance results, discovery), keyed by a content hash.
// Why: repeatable demos (same input → same answer), no repeat spend, and a retry after an MCP client timeout is instant.
// Reads the repo cache (data/cache/, committed demo results) and the writable one; writes only the writable one.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const VERSION = 1; // bump when a cached shape or the engine's meaning changes
const REPO = join(process.cwd(), "data", "cache");
const base = () => process.env.PRAMAAN_CACHE_DIR ?? (process.env.VERCEL ? "/tmp/pramaan-cache" : REPO);
const off = () => process.env.PRAMAAN_NO_CACHE === "1";

export const hash = (o: unknown) =>
  createHash("sha256").update(o instanceof Uint8Array ? o : JSON.stringify({ VERSION, o })).digest("hex").slice(0, 20);

export function readCache<T>(kind: string, key: string): T | undefined {
  if (off()) return undefined;
  for (const d of [base(), REPO]) {
    try { return JSON.parse(readFileSync(join(d, kind, `${key}.json`), "utf8")); } catch {}
  }
}

export function writeCache(kind: string, key: string, v: unknown): void {
  try { mkdirSync(join(base(), kind), { recursive: true }); writeFileSync(join(base(), kind, `${key}.json`), JSON.stringify(v, null, 2)); }
  catch {} // a read-only disk must not fail the request
}

/** Cached call: returns the stored value (hit=true) or runs fn and stores its result. */
export async function cached<T>(kind: string, key: string, fn: () => Promise<T>): Promise<{ value: T; hit: boolean }> {
  const v = readCache<T>(kind, key);
  if (v !== undefined) return { value: v, hit: true };
  const value = await fn();
  writeCache(kind, key, value);
  return { value, hit: false };
}
