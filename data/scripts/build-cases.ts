// Build the Pramaan test cases: spec PDFs, submittal PDFs, answer key, case list.
//   npx tsx data/scripts/build-cases.ts
// Inputs : data/cases/src/instantiated/*.txt (from instantiate.ts), data/datasheets/*.pdf (real, unmodified)
// Outputs: data/cases/specs/*.pdf, data/cases/submittals/*.pdf, data/cases/key.jsonl, data/cases/cases.json
// Every generated PDF is marked SYNTHETIC-ALTERED in its file name AND metadata (Subject/Keywords).
// Page numbers in the key are NOT typed by hand: each row's quote is searched in the unpdf text of the built PDF
// (same loader the engine uses) and the build fails if a quote is not found. Rows on a rasterized page carry `sp`.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, PDFFont, rgb } from "pdf-lib";
import { loadPdf } from "../../core/pdf.ts";
import { CASES, SPEC_SOURCES, type CaseDef, type Row, type Sheet } from "./case-defs.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const D = (p: string) => join(ROOT, "data", p);
const MARK = "SYNTHETIC-ALTERED";

// ---------- text helpers ----------
const ASCII_MAP: Record<string, string> = { "≤": "<=", "≥": ">=", "⁰": "o", "−": "-", "→": "->", " ": " ", "ø": "o", "φ": "ph" };
function sanitize(s: string, font: PDFFont): string {
  let out = "";
  for (const ch of s) {
    const c = ASCII_MAP[ch] ?? ch;
    try { font.encodeText(c); out += c; } catch { out += "?"; } // WinAnsi can't encode it
  }
  return out;
}
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
function wrap(line: string, width: number): string[] {
  if (line.length <= width) return [line];
  const indent = line.match(/^\s*/)![0] + "   ";
  const out: string[] = [];
  let rest = line;
  while (rest.length > width) {
    let cut = rest.lastIndexOf(" ", width);
    if (cut <= indent.length) cut = width;
    out.push(rest.slice(0, cut));
    rest = indent + rest.slice(cut).trimStart();
  }
  out.push(rest);
  return out;
}
function mark(doc: PDFDocument, title: string, note: string) {
  doc.setTitle(`${title} (${MARK})`);
  doc.setSubject(`${MARK}: ${note}`);
  doc.setKeywords([MARK, "Pramaan test data", "not a real document"]);
  doc.setProducer("Pramaan data/scripts/build-cases.ts (pdf-lib)");
  doc.setCreator("Pramaan test-data agent");
  doc.setCreationDate(new Date("2026-12-04T00:00:00Z")); // fixed dates + seeded noise -> rebuilds are byte-stable
  doc.setModificationDate(new Date("2026-12-04T00:00:00Z"));
}

// ---------- spec PDF: typeset the instantiated text ----------
async function buildSpec(id: string): Promise<string> {
  const src = SPEC_SOURCES[id];
  const text = readFileSync(D(`cases/src/instantiated/${id}.txt`), "utf8");
  const doc = await PDFDocument.create();
  const mono = await doc.embedFont(StandardFonts.Courier);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const size = 8.5, lead = 10.4, W = 612, H = 792, top = H - 46, bottom = 40, cols = 100;
  const header = [`${MARK} test instantiation of ${src.owner} (brackets frozen for a fictional project)`, `Source: ${src.url}`].map((h) => sanitize(h, sans));
  let page = doc.addPage([W, H]), y = top;
  const newPage = () => { page = doc.addPage([W, H]); y = top; };
  for (const [i, chunk] of text.split("\f").entries()) {
    if (i > 0 && y < top) newPage();
    for (const raw of chunk.split("\n")) {
      for (const line of wrap(sanitize(raw.replace(/\t/g, "    "), mono), cols)) {
        if (y < bottom) newPage();
        if (line.trim()) page.drawText(line, { x: 40, y, size, font: mono });
        y -= lead;
      }
    }
  }
  for (const p of doc.getPages()) header.forEach((h, i) => p.drawText(h, { x: 36, y: H - 18 - 8 * i, size: 6, font: sans, color: rgb(0.45, 0.45, 0.45) }));
  mark(doc, `${src.owner} ${src.section} (instantiated ${id})`, `owner guide spec with brackets/blanks frozen to one project; text otherwise as published. Source ${src.url}`);
  const out = D(`cases/specs/${id}__${MARK}.pdf`);
  writeFileSync(out, await doc.save());
  return out;
}

// ---------- submittal data sheet (typeset) ----------
async function sheetPdf(s: Sheet): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792;
  let page = doc.addPage([W, H]), y = H - 60;
  const T = (t: string, x: number, size: number, font = f) => page.drawText(sanitize(t, font), { x, y, size, font });
  T("SUBMITTAL DATA SHEET", 50, 15, b); y -= 20;
  for (const h of s.head) { T(h, 50, 10); y -= 13; }
  y -= 8;
  page.drawLine({ start: { x: 50, y: y + 6 }, end: { x: W - 50, y: y + 6 }, thickness: 0.6 });
  y -= 8;
  for (const [label, value] of s.rows) {
    if (y < 90) { page = doc.addPage([W, H]); y = H - 60; }
    if (value === undefined) { y -= 4; T(label, 50, 10.5, b); y -= 15; continue; } // section heading
    T(label, 50, 9);
    const lines = wrap(value, 62);
    for (const [i, l] of lines.entries()) { if (i) y -= 11.5; T(l.trim(), 240, 9); }
    y -= 13.5;
  }
  if (s.notes?.length) { y -= 8; for (const nline of s.notes) for (const l of wrap(nline, 105)) { T(l.trim(), 50, 8); y -= 10.5; } }
  for (const p of doc.getPages()) {
    p.drawText(sanitize(`${MARK} test document (Pramaan). Values typed from the manufacturer's public literature, some deliberately changed. Not a real manufacturer submittal.`, f),
      { x: 50, y: 30, size: 6.5, font: f, color: rgb(0.4, 0.4, 0.4), maxWidth: W - 100 });
  }
  return doc;
}

// Render a one-page PDF to a skewed, slightly noisy PNG and return a PDF page holding only that image (scanned-page trap).
async function rasterize(one: PDFDocument): Promise<PDFDocument> {
  const tmp = mkdtempSync(join(tmpdir(), "pramaan-raster-"));
  writeFileSync(join(tmp, "p.pdf"), await one.save());
  execFileSync("pdftoppm", ["-r", "110", "-png", "-singlefile", join(tmp, "p.pdf"), join(tmp, "p")]);
  execFileSync("magick", [join(tmp, "p.png"), "-colorspace", "Gray", "-background", "white", "-rotate", "1.3", "-seed", "7", "-attenuate", "0.25", "+noise", "Gaussian", join(tmp, "s.png")]);
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(readFileSync(join(tmp, "s.png")));
  const page = doc.addPage([612, 792]);
  const sc = Math.min(612 / img.width, 792 / img.height);
  page.drawImage(img, { x: (612 - img.width * sc) / 2, y: (792 - img.height * sc) / 2, width: img.width * sc, height: img.height * sc });
  return doc;
}

async function buildSubmittal(c: CaseDef): Promise<string> {
  const sub = c.submittal;
  if (sub.kind === "real") return D(`datasheets/${sub.file}`); // untouched original
  const out = await PDFDocument.create();
  const add = async (src: PDFDocument, idx: number[]) => { for (const p of await out.copyPages(src, idx)) out.addPage(p); };
  if (sub.sheet) {
    let sd = await sheetPdf(sub.sheet);
    if (sub.raster) sd = await rasterize(sd);
    await add(sd, sd.getPageIndices());
  }
  for (const r of sub.real ?? []) {
    const src = await PDFDocument.load(readFileSync(D(`datasheets/${r.file}`)), { ignoreEncryption: true });
    await add(src, r.pages.map((p) => p - 1));
  }
  mark(out, `${c.id} submittal`, "composed test submittal (typeset data sheet and/or real manufacturer pages); not a real manufacturer submittal");
  const file = D(`cases/submittals/${c.id}_${sub.name}__${MARK}.pdf`);
  writeFileSync(file, await out.save());
  return file;
}

// ---------- quote → page ----------
function findPage(pages: string[], quote: string, what: string): number {
  const q = norm(quote);
  const hits = pages.flatMap((p, i) => (norm(p).includes(q) ? [i + 1] : []));
  if (!hits.length) throw new Error(`${what}: quote not found: "${quote}"`);
  return hits[0];
}

async function main() {
  for (const d of ["cases/specs", "cases/submittals"]) mkdirSync(D(d), { recursive: true });
  const rel = (p: string) => p.slice(ROOT.length + 1);
  const specCache = new Map<string, { path: string; pages: string[] }>();
  const key: object[] = [], cases: object[] = [];
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Courier);

  for (const c of CASES) {
    if (!specCache.has(c.spec)) {
      const path = await buildSpec(c.spec);
      specCache.set(c.spec, { path, pages: (await loadPdf(path)).pages });
    }
    const spec = specCache.get(c.spec)!;
    const subPath = await buildSubmittal(c);
    const sub = await loadPdf(subPath);
    cases.push({
      case_id: c.id, spec_pdf: rel(spec.path), submittal_pdf: rel(subPath), equipment_type: c.equipment, split: c.split,
      ...(c.hidden ? { hidden: true } : {}), description: c.description,
      submittal_composition: c.submittal.kind === "real" ? "real manufacturer PDF, unmodified" : c.submittal.note,
    });
    c.rows.forEach((r: Row, i: number) => {
      const sq = sanitize(r.sq, font);
      const row: Record<string, unknown> = {
        case_id: c.id, req_id: `R${String(i + 1).padStart(2, "0")}`, article_ref: r.a, attribute: r.attr, operator: r.op,
        req_value: r.v, req_unit: r.u ?? null, spec_page: findPage(spec.pages, sq, `${c.id} R${i + 1} spec`),
        expected_verdict: r.ev, expected_submittal_value: r.sv ?? null,
        submittal_page: r.subq ? (r.sp ?? findPage(sub.pages, r.subq, `${c.id} R${i + 1} submittal`)) : null,
        trap_type: r.trap, trap_detail: r.td ?? null, ambiguous: !!r.amb, notes: r.n ?? "",
        spec_quote: sq, submittal_quote: r.subq ?? null, acceptable_verdicts: [r.ev, ...(r.alt ?? [])],
      };
      if (r.ev === "MISSING" && r.subq) throw new Error(`${c.id} R${i + 1}: MISSING row must not cite a submittal quote`);
      if (r.sp && sub.pages[r.sp - 1]?.replace(/\s+/g, "").length >= 50) throw new Error(`${c.id} R${i + 1}: sp page is not a scan`);
      key.push(row);
    });
  }
  writeFileSync(D("cases/key.jsonl"), key.map((k) => JSON.stringify(k)).join("\n") + "\n");
  writeFileSync(D("cases/cases.json"), JSON.stringify(cases, null, 2) + "\n");
  const by = (f: (k: any) => boolean) => key.filter(f).length;
  console.log(`cases ${cases.length}, rows ${key.length}, DEVIATES ${by((k: any) => k.expected_verdict === "DEVIATES")}, ` +
    `COMPLIES ${by((k: any) => k.expected_verdict === "COMPLIES")}, MISSING ${by((k: any) => k.expected_verdict === "MISSING")}, NOT_SURE ${by((k: any) => k.expected_verdict === "NOT_SURE")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
