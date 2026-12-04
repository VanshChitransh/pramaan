// Smoke test: real PDF download + per-page text, ONE tiny Gemini call (< $0.01), ledger total.
// Run: npm run smoke
import { z } from "zod";
import { loadPdf } from "../core/pdf.js";
import { extractJSON } from "../core/llm.js";
import { totalSpent } from "../core/spend.js";

const URL =
  "https://www.uh.edu/facilities-planning-construction/vendor-resources/owners-design-criteria/master-specs/pdf/26-24-13-low-voltage-switchboards.pdf";

const pdf = await loadPdf(URL);
console.log(`pages: ${pdf.pageCount}, bytes: ${pdf.bytes.byteLength}, scanned-looking pages: ${pdf.isLikelyScanned.filter(Boolean).length}`);
console.log(`page 1 (first 200 chars): ${JSON.stringify(pdf.pages[0].slice(0, 200))}`);

// Tiny text-only call: page-1 text (not the whole PDF) keeps the cost well under a cent.
const r = await extractJSON({
  model: "flash",
  op: "smoke",
  system: "Extract fields from the text. Use only what the text says; quote it verbatim.",
  parts: [pdf.pages[0].slice(0, 1500)],
  schema: z.object({ section_number: z.string(), section_title: z.string(), quote: z.string() }),
  thinking: "LOW",
});
console.log(
  "gemini:", JSON.stringify(r.data),
  `| ${r.model} | in ${r.tokens_in} out ${r.tokens_out} tok | $${r.usd.toFixed(6)} | ${r.latency_ms} ms | attempts ${r.attempts}`,
);
console.log(`quote found verbatim on page 1: ${pdf.pages[0].includes(r.data.quote)}`);
console.log(`ledger total gemini: $${totalSpent("gemini").toFixed(6)}`);
