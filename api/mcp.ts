// Remote MCP endpoint: POST https://<app>/api/mcp  (stateless Streamable HTTP, JSON-RPC 2.0)
// mcp-handler returns a Web-standard (Request) => Promise<Response> handler; Vercel's Node runtime accepts
// named GET/POST/DELETE exports with that signature, so no Next.js is needed. Same tools as the npx package.
// Paid tools (they call Gemini/Exa) go through the same live-site guard as /api/run: global budget + per-IP limit.
import { AsyncLocalStorage } from "node:async_hooks";
import { createMcpHandler } from "mcp-handler";
import { registerTools } from "../core/tools.js";
import { gate, guarded, clientIp } from "./_guard.js";

const PAID = new Set(["check_submittal", "find_alternatives", "run_pipeline"]);
const caller = new AsyncLocalStorage<string>(); // the hashed IP of the HTTP request a tool call belongs to

const handler = createMcpHandler((server) => {
  const register = server.registerTool.bind(server) as (...a: any[]) => unknown;
  (server as any).registerTool = (name: string, config: unknown, cb: (...a: any[]) => Promise<unknown>) =>
    register(name, config, PAID.has(name) ? async (...args: any[]) => {
      const ip = caller.getStore() ?? "unknown";
      const blocked = await gate(ip);
      if (blocked) return { content: [{ type: "text", text: blocked.error }], isError: true };
      return guarded(ip, () => cb(...args));
    } : cb);
  registerTools(server);
}, { serverInfo: { name: "pramaan", version: "0.1.0" } });

const withCaller = (req: Request) => caller.run(clientIp(req), () => handler(req));
export { withCaller as GET, withCaller as POST, withCaller as DELETE };
