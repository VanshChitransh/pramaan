// Build held-out set "test2": spec PDFs, submittal PDFs, answer key, case list.
//   npx tsx data/scripts/instantiate2.ts && npx tsx data/scripts/build-cases2.ts
// Same method as build-cases.ts (copied, not imported: that script runs on import and rewrites data/cases).
// New here: (1) a REAL manufacturer page can be rasterized (scanned-page trap, `raster` in a `real` entry);
// (2) a two-column compliance matrix ("spec requirement | offered") can be typeset as a submittal page.
// Outputs: data/cases2/{specs,submittals}/*.pdf, key.jsonl, cases.json, and the verdict-free
// data/review/blind_requirements2.jsonl + blind_cases2.json for a blind reviewer.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, PDFFont, rgb } from "pdf-lib";
import { loadPdf } from "../../core/pdf.ts";
import { CASES2, SPEC_SOURCES2, type CaseDef2, type Matrix, type Sheet } from "./case-defs2.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const D = (p: string) => join(ROOT, "data", p);
const MARK = "SYNTHETIC-ALTERED";

const ASCII_MAP: Record<string, string> = { "≤": "<=", "≥": ">=", "⁰": "o", "−": "-", "→": "->", " ": " ", "ø": "o", "φ": "ph", "Ø": "ph" };
function sanitize(s: string, font: PDFFont): string {
  let out = "";
  for (const ch of s) {
    const c = ASCII_MAP[ch] ?? ch;
    try { font.encodeText(c); out += c; } catch { out += "?"; }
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
  doc.setProducer("Pramaan data/scripts/build-cases2.ts (pdf-lib)");
  doc.setCreator("Pramaan test-data agent");
  doc.setCreationDate(new Date("2026-12-04T00:00:00Z"));
  doc.setModificationDate(new Date("2026-12-04T00:00:00Z"));
}

async function buildSpec(id: string): Promise<string> {
  const src = SPEC_SOURCES2[id];
  const text = readFileSync(D(`cases2/src/instantiated/${id}.txt`), "utf8");
  const doc = await PDFDocument.create();
  const mono = await doc.embedFont(StandardFonts.Courier);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const size = 8.5, lead = 10.4, W = 612, H = 792, top = H - 46, bottom = 40, cols = 100;
  const header = [`${MARK} test instantiation of ${src.owner} (brackets/blanks frozen for a fictional project)`, `Source: ${src.url}`].map((h) => sanitize(h, sans));
  let page = doc.addPage([W, H]), y = top;
  const newPage = () => { page = doc.addPage([W, H]); y = top; };
  for (const [i, chunk] of text.split("\f").entries()) {
    if (!chunk.trim()) continue;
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
  mark(doc, `${src.owner} (instantiated ${id})`, `owner guide spec with brackets/blanks frozen to one project; text otherwise as published. Source ${src.url}`);
  const out = D(`cases2/specs/${id}__${MARK}.pdf`);
  writeFileSync(out, await doc.save());
  return out;
}

const FOOT = `${MARK} test document (Pramaan). Typed for a fictional project from the manufacturer's public literature; some values deliberately changed. Not a real manufacturer submittal.`;

async function sheetPdf(s: Sheet): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792;
  let page = doc.addPage([W, H]), y = H - 60;
  const T = (t: string, x: number, size: number, font = f) => page.drawText(sanitize(t, font), { x, y, size, font });
  T(s.title ?? "SUBMITTAL DATA SHEET", 50, 15, b); y -= 20;
  for (const h of s.head) { T(h, 50, 10); y -= 13; }
  y -= 8;
  page.drawLine({ start: { x: 50, y: y + 6 }, end: { x: W - 50, y: y + 6 }, thickness: 0.6 });
  y -= 8;
  for (const [label, value] of s.rows) {
    if (y < 90) { page = doc.addPage([W, H]); y = H - 60; }
    if (value === undefined) { y -= 4; T(label, 50, 10.5, b); y -= 15; continue; }
    T(label, 50, 9);
    for (const [i, l] of wrap(value, 62).entries()) { if (i) y -= 11.5; T(l.trim(), 240, 9); }
    y -= 13.5;
  }
  if (s.notes?.length) { y -= 8; for (const n of s.notes) for (const l of wrap(n, 105)) { T(l.trim(), 50, 8); y -= 10.5; } }
  for (const p of doc.getPages()) p.drawText(sanitize(FOOT, f), { x: 50, y: 30, size: 6.5, font: f, color: rgb(0.4, 0.4, 0.4), maxWidth: W - 100 });
  return doc;
}

// Two-column compliance matrix: "Spec ref | Specification requirement | Offered / compliance".
async function matrixPdf(m: Matrix): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792, X = [40, 100, 330], WR = [10, 42, 44];
  let page = doc.addPage([W, H]), y = H - 56;
  const T = (t: string, x: number, size: number, font = f) => page.drawText(sanitize(t, font), { x, y, size, font });
  const header = () => {
    ["Spec ref", "Specification requirement", "Offered / compliance"].forEach((h, i) => T(h, X[i], 9, b));
    y -= 6; page.drawLine({ start: { x: 40, y }, end: { x: W - 40, y }, thickness: 0.6 }); y -= 12;
  };
  T(m.title, 40, 14, b); y -= 18;
  for (const h of m.head) { T(h, 40, 9.5); y -= 12; }
  y -= 8; header();
  for (const row of m.rows) {
    const cells = row.map((c, i) => wrap(c, WR[i]).map((l) => l.trim()));
    const n = Math.max(...cells.map((c) => c.length));
    if (y - n * 10.5 < 70) { page = doc.addPage([W, H]); y = H - 56; header(); }
    for (let k = 0; k < n; k++) { cells.forEach((c, i) => c[k] && T(c[k], X[i], 8.5)); y -= 10.5; }
    y -= 3; page.drawLine({ start: { x: 40, y: y + 6 }, end: { x: W - 40, y: y + 6 }, thickness: 0.2, color: rgb(0.6, 0.6, 0.6) });
  }
  if (m.notes?.length) { y -= 8; for (const n of m.notes) for (const l of wrap(n, 110)) { T(l.trim(), 40, 8); y -= 10; } }
  for (const p of doc.getPages()) p.drawText(sanitize(FOOT, f), { x: 40, y: 30, size: 6.5, font: f, color: rgb(0.4, 0.4, 0.4), maxWidth: W - 80 });
  return doc;
}

// Scanned-page trap: render ONE page of a real PDF to a skewed, noisy grayscale PNG and return a PDF page
// holding only that image, at the source page's size. The text layer is gone; only OCR/vision can read it.
async function rasterPage(file: string, pageNo: number): Promise<PDFDocument> {
  const tmp = mkdtempSync(join(tmpdir(), "pramaan-raster2-"));
  execFileSync("pdftoppm", ["-r", "150", "-f", String(pageNo), "-l", String(pageNo), "-png", "-singlefile", file, join(tmp, "p")]);
  execFileSync("magick", [join(tmp, "p.png"), "-colorspace", "Gray", "-background", "white", "-rotate", "0.9", "-seed", "11", "-attenuate", "0.2", "+noise", "Gaussian", join(tmp, "s.png")]);
  const src = await PDFDocument.load(readFileSync(file), { ignoreEncryption: true });
  const { width: W, height: H } = src.getPage(pageNo - 1).getSize();
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(readFileSync(join(tmp, "s.png")));
  const sc = Math.min(W / img.width, H / img.height);
  doc.addPage([W, H]).drawImage(img, { x: (W - img.width * sc) / 2, y: (H - img.height * sc) / 2, width: img.width * sc, height: img.height * sc });
  return doc;
}

// Returns the file and the 1-based page numbers that are rasterized (rows with `scan` cite that page).
async function buildSubmittal(c: CaseDef2): Promise<{ file: string; scans: number[] }> {
  const sub = c.submittal;
  if (sub.kind === "real") return { file: D(`datasheets/${sub.file}`), scans: [] };
  const scans: number[] = [];
  const out = await PDFDocument.create();
  const add = async (src: PDFDocument, idx: number[]) => { for (const p of await out.copyPages(src, idx)) out.addPage(p); };
  if (sub.sheet) { const d = await sheetPdf(sub.sheet); await add(d, d.getPageIndices()); }
  if (sub.matrix) { const d = await matrixPdf(sub.matrix); await add(d, d.getPageIndices()); }
  for (const r of sub.real ?? []) {
    const path = D(`datasheets/${r.file}`);
    const src = await PDFDocument.load(readFileSync(path), { ignoreEncryption: true });
    for (const p of r.pages) {
      if (r.raster?.includes(p)) { const d = await rasterPage(path, p); await add(d, [0]); scans.push(out.getPageCount()); }
      else await add(src, [p - 1]);
    }
  }
  mark(out, `${c.id} submittal`, "composed test submittal (typed cover/matrix and/or real manufacturer pages, some rasterized); not a real manufacturer submittal");
  const file = D(`cases2/submittals/${c.id}_${sub.name}__${MARK}.pdf`);
  writeFileSync(file, await out.save());
  return { file, scans };
}

function findPage(pages: string[], quote: string, what: string): number {
  const q = norm(quote);
  const hits = pages.flatMap((p, i) => (norm(p).includes(q) ? [i + 1] : []));
  if (!hits.length) throw new Error(`${what}: quote not found: "${quote}"`);
  return hits[0];
}

async function main() {
  for (const d of ["cases2/specs", "cases2/submittals", "review"]) mkdirSync(D(d), { recursive: true });
  const rel = (p: string) => p.slice(ROOT.length + 1);
  const specCache = new Map<string, { path: string; pages: string[] }>();
  const key: Record<string, unknown>[] = [], cases: Record<string, unknown>[] = [];
  const blindReq: object[] = [], blindCases: object[] = [];
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Courier);

  for (const c of CASES2) {
    if (!specCache.has(c.spec)) {
      const path = await buildSpec(c.spec);
      specCache.set(c.spec, { path, pages: (await loadPdf(path)).pages });
    }
    const spec = specCache.get(c.spec)!;
    const { file: subPath, scans } = await buildSubmittal(c);
    const sub = await loadPdf(subPath);
    cases.push({
      case_id: c.id, spec_pdf: rel(spec.path), submittal_pdf: rel(subPath), equipment_type: c.equipment, split: "test2",
      description: c.description,
      submittal_composition: c.submittal.kind === "real" ? "real manufacturer PDF, unmodified" : c.submittal.note,
    });
    blindCases.push({ case_id: c.id, spec_pdf: rel(spec.path), submittal_pdf: rel(subPath), equipment_type: c.equipment, split: "test2", description: c.blind });
    c.rows.forEach((r, i) => {
      const id = `${c.id} R${i + 1}`;
      const sq = sanitize(r.sq, font);
      if (r.ev === "MISSING" && r.subq) throw new Error(`${id}: MISSING row must not cite a submittal quote`);
      if (r.ev !== "MISSING" && !r.subq) throw new Error(`${id}: non-MISSING row needs a submittal quote`);
      if (r.scan && scans.length !== 1) throw new Error(`${id}: scan row needs exactly one rasterized page`);
      if (r.scan && sub.pages[scans[0] - 1].replace(/\s+/g, "").length >= 50) throw new Error(`${id}: scan page still has a text layer`);
      const base = {
        case_id: c.id, req_id: `R${String(i + 1).padStart(2, "0")}`, article_ref: r.a, attribute: r.attr, operator: r.op,
        req_value: r.v, req_unit: r.u ?? null, spec_page: findPage(spec.pages, sq, `${id} spec`), spec_quote: sq,
      };
      blindReq.push(base);
      key.push({
        ...base, expected_verdict: r.ev, expected_submittal_value: r.sv ?? null,
        submittal_page: r.subq ? (r.scan ? scans[0] : findPage(sub.pages, r.subq, `${id} submittal`)) : null,
        trap_type: r.trap, trap_detail: r.td ?? null, ambiguous: !!r.amb, notes: r.n ?? "",
        submittal_quote: r.subq ?? null, acceptable_verdicts: [r.ev, ...(r.alt ?? [])],
      });
    });
  }
  const jsonl = (rows: object[]) => rows.map((k) => JSON.stringify(k)).join("\n") + "\n";
  writeFileSync(D("cases2/key.jsonl"), jsonl(key));
  writeFileSync(D("cases2/cases.json"), JSON.stringify(cases, null, 2) + "\n");
  writeFileSync(D("review/blind_requirements2.jsonl"), jsonl(blindReq));
  writeFileSync(D("review/blind_cases2.json"), JSON.stringify(blindCases, null, 2) + "\n");
  const by = (v: string) => key.filter((k) => k.expected_verdict === v).length;
  console.log(`test2: cases ${cases.length}, rows ${key.length}, DEVIATES ${by("DEVIATES")}, COMPLIES ${by("COMPLIES")}, MISSING ${by("MISSING")}, NOT_SURE ${by("NOT_SURE")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
