# pramaan-mcp

Pramaan's procurement specialists as an MCP server: **submittal compliance, lead time, schedule risk (CPM), verified alternatives.** Every answer carries its source (document, page, verbatim quote) and says NOT_SURE instead of guessing.

Tools: `check_submittal`, `predict_lead_time`, `assess_delivery_risk`, `find_alternatives`, `run_pipeline`.

## Use the hosted server (nothing to install)

Claude Code:
```bash
claude mcp add --transport http pramaan https://usepramaan.vercel.app/api/mcp
```

Cursor (`~/.cursor/mcp.json`) and other URL-capable clients:
```json
{ "mcpServers": { "pramaan": { "url": "https://usepramaan.vercel.app/api/mcp" } } }
```

Claude Desktop (`claude_desktop_config.json`), via the `mcp-remote` bridge — or Settings → Connectors → Add custom connector with the URL:
```json
{ "mcpServers": { "pramaan": { "command": "npx", "args": ["-y", "mcp-remote", "https://usepramaan.vercel.app/api/mcp"] } } }
```

The hosted server takes PDFs as **https URLs**.

## Run it locally (stdio; accepts local file paths too)

Needs Node 24+, a Gemini API key, and an Exa API key (Exa only for `find_alternatives`).

Claude Desktop / Cursor:
```json
{ "mcpServers": { "pramaan": {
  "command": "npx", "args": ["-y", "pramaan-mcp"],
  "env": { "GEMINI_API_KEY": "<your key>", "EXA_API_KEY": "<your key>" } } } }
```

Claude Code:
```bash
claude mcp add pramaan -e GEMINI_API_KEY=<key> -e EXA_API_KEY=<key> -- npx -y pramaan-mcp
```

Spend ledger and result cache live in `~/.pramaan/` (override with `PRAMAAN_LEDGER`, `PRAMAAN_CACHE_DIR`; `PRAMAAN_NO_CACHE=1` disables the cache). Hard stops: $25 Gemini, $3 Exa per ledger (core/spend.ts). Keys come only from the environment (`GEMINI_API_KEY`, `EXA_API_KEY`), or a `.env` file in the working directory. Scanned pages are read with Tesseract (tesseract.js, installed as a dependency, no network download), with a labelled Gemini fallback.

## Develop

```bash
npm --prefix mcp install
npm --prefix mcp run build                  # bundles core/ into mcp/dist/cli.js (tesseract.js stays external: it loads its WASM by path), copies data/leadtimes.csv + data/schedule.json
npx @modelcontextprotocol/inspector --cli node mcp/dist/cli.js --method tools/list
npx tsx mcp/serve-http.ts                   # the HTTP endpoint locally: http://localhost:3333/api/mcp
```

## Publish (maintainer only)

```bash
cd mcp && npm run build && npm pack --dry-run   # check: dist/cli.js, data/leadtimes.csv, data/schedule.json, README.md, package.json; and: grep -c hitrate dist/cli.js → 0
npm login && npm publish --access public        # name "pramaan-mcp" was free on 2026-12-04
```
