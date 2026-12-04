// CLI: npx tsx scripts/check.ts <spec.pdf|url> <submittal.pdf|url> [--json out.json] [--product "name"] [--tau 0.5] [--model id] [--specCache pass1.json]
//      ablations: [--verify] [--noQuoteGate] [--noCodeRecheck] [--noSilenceCheck]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { checkCompliance, extractRequirements, type CheckOptions } from "../core/engine.js";
import { loadPdf } from "../core/pdf.js";

const args = process.argv.slice(2);
const VALUED = ["--json", "--product", "--tau", "--model", "--specCache"];
const flag = (n: string) => args.includes(`--${n}`);
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.includes(args[i - 1])));
if (pos.length < 2) {
  console.error("usage: npx tsx scripts/check.ts <spec> <submittal> [--json out.json] [--product name] [--tau 0.5] [--model id] [--verify] [--noQuoteGate] [--noCodeRecheck] [--noSilenceCheck]");
  process.exit(1);
}

const options: CheckOptions = {
  product: val("product"), model: val("model"), notSureBelow: val("tau") ? Number(val("tau")) : undefined,
  verify: flag("verify"), noQuoteGate: flag("noQuoteGate"), noCodeRecheck: flag("noCodeRecheck"), noSilenceCheck: flag("noSilenceCheck"),
};

async function main() {
  // --specCache file: reuse the pass-1 reading of the same spec (dev/eval economy; one spec, many submittals)
  const cache = val("specCache");
  let spec: string | Awaited<ReturnType<typeof loadPdf>> = pos[0];
  if (cache) {
    spec = await loadPdf(pos[0]);
    if (existsSync(cache)) options.specReading = { ...JSON.parse(readFileSync(cache, "utf8")), usd: 0 };
    else {
      options.specReading = await extractRequirements(spec, { model: options.model });
      writeFileSync(cache, JSON.stringify(options.specReading));
      console.log(`pass 1 cached to ${cache} ($${options.specReading.usd.toFixed(4)})`);
    }
  }
  const res = await checkCompliance({ spec, submittal: pos[1], options });
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s).replace(/\s+/g, " ");
  console.log(`\n${res.spec_section} ${res.equipment_type} | submittal: ${res.manufacturer ?? "?"} ${res.model ?? ""}`);
  console.log("-".repeat(150));
  for (const f of res.findings) {
    const subP = f.submitted?.source.page ? `p.${f.submitted.source.page}` : "-";
    console.log(`${f.verdict.padEnd(9)} ${f.confidence.toFixed(2)} ${cut(f.req.article_ref, 12).padEnd(12)} ${cut(f.req.attribute, 34).padEnd(34)} ${cut(f.comparison_text, 72).padEnd(72)} spec p.${f.spec_source.page ?? "?"} sub ${subP}`);
    if (f.reason_if_not_sure) console.log(`${" ".repeat(15)}↳ ${cut(f.reason_if_not_sure, 130)}`);
  }
  console.log("-".repeat(150));
  const s = res.summary;
  console.log(`COMPLIES ${s.complies} | DEVIATES ${s.deviates} | MISSING ${s.missing} | NOT_SURE ${s.not_sure} | coverage ${(s.coverage * 100).toFixed(0)}% | not checkable ${res.not_checkable?.length ?? 0} | $${res.cost_usd.toFixed(4)} | ${(res.latency_ms / 1000).toFixed(1)} s`);
  const out = val("json");
  if (out) { writeFileSync(out, JSON.stringify(res, null, 2)); console.log(`JSON → ${out}`); }
  else console.log(JSON.stringify(res));
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
