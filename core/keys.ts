// API keys: process.env first (Vercel env vars, MCP client config). For local dev only, a gitignored `.env` next to
// package.json (pramaan/.env, KEY=value lines) is read too. Keys are never logged. The npx MCP package has no such
// file, so its users set GEMINI_API_KEY / EXA_API_KEY in their MCP client config.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function apiKey(name: "GEMINI_API_KEY" | "EXA_API_KEY"): string {
  if (process.env[name]) return process.env[name]!;
  for (const f of [new URL("../.env", import.meta.url), join(process.cwd(), ".env")]) {
    try {
      const line = readFileSync(f, "utf8").split("\n").find((l) => l.startsWith(name + "="));
      if (line) return line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "");
    } catch {}
  }
  throw new Error(`${name} not set: export it (or, for local dev, put ${name}=... in pramaan/.env).`);
}
