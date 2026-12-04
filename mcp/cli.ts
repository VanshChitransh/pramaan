#!/usr/bin/env node
// `npx pramaan-mcp` — the same Pramaan tools as https://usepramaan.vercel.app/api/mcp, over stdio.
// Local runs can pass PDF file paths as well as https URLs. Keys come from env: GEMINI_API_KEY, EXA_API_KEY.
// stdout is the MCP wire: never console.log here (use stderr).
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { registerTools } from "../core/tools.js";

// MCP clients often start us with cwd "/" (read-only) → keep the spend ledger and cache in ~/.pramaan.
const home = join(homedir(), ".pramaan");
mkdirSync(home, { recursive: true });
process.env.PRAMAAN_LEDGER ??= join(home, "ledger.jsonl");
process.env.PRAMAAN_CACHE_DIR ??= join(home, "cache");

serveStdio(() => {
  const server = new McpServer({ name: "pramaan", version: "0.1.0" }, { capabilities: { tools: {} } });
  registerTools(server);
  return server;
}, { onerror: (e) => console.error("[pramaan-mcp]", e) });
