// Local stand-in for the Vercel function: serves api/mcp.ts at http://localhost:3333/api/mcp.
// Run: npx tsx mcp/serve-http.ts   (PORT env to change). Dev only; Vercel runs api/mcp.ts directly.
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { POST } from "../api/mcp.js";

const port = Number(process.env.PORT ?? 3333);
createServer(async (req, res) => {
  if (!req.url?.startsWith("/api/mcp")) { res.writeHead(404).end(); return; }
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : (Readable.toWeb(req) as ReadableStream);
  const r = await POST(new Request(`http://localhost:${port}${req.url}`, {
    method: req.method, headers: req.headers as Record<string, string>, body, duplex: "half",
  } as RequestInit));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  if (r.body) for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) res.write(chunk);
  res.end();
}).listen(port, () => console.error(`pramaan MCP (local) on http://localhost:${port}/api/mcp`));
