// OCR for scanned pages (v2). A scanned page has no text layer, so the quote gate had nothing to check quotes against.
// Proof text must be INDEPENDENT of the model whose quotes it checks: so the page image is read by Tesseract
// (open source, Apache-2.0, runs locally via tesseract.js WASM, $0). Only if Tesseract fails do we fall back to a Gemini
// transcription, and that page is labelled "model", a weaker proof (model checked against model), with lower confidence.
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { extractImages, getDocumentProxy, inspectPages } from "unpdf";
import { z } from "zod";
import { cached, hash, readCache, writeCache } from "./cache.js";
import { extractJSON } from "./llm.js";
import type { LoadedPdf, OcrEngine } from "./pdf.js";

// A page is "scanned" when its text layer is (nearly) empty (pdf.ts SCANNED_CHARS = 50 non-space chars) AND an image
// covers a real part of it. Text alone is not enough: a blank separator page has no text either.
export const OCR_MIN_IMAGE_COVERAGE = 0.25;
const MIN_OCR_CHARS = 20; // less than this from Tesseract = it read nothing useful → fallback
// ponytail: a scan with a typed header (≥ 50 chars of real text) is not OCR'd; add a text-per-image-area ratio if seen.

/** 1-based pages that need OCR. Cheap pre-filter on the text we already have; images inspected only then. */
export async function scannedPages(pdf: LoadedPdf): Promise<number[]> {
  const cand = pdf.isLikelyScanned.map((s, i) => (s ? i + 1 : 0)).filter(Boolean);
  if (!cand.length) return [];
  const { pages } = await inspectPages(await getDocumentProxy(pdf.bytes.slice()));
  return cand.filter((p) => (pages[p - 1]?.imageCoverage ?? 0) >= OCR_MIN_IMAGE_COVERAGE);
}

/** Tesseract on the page's largest image (a scan is one big image). English model bundled (@tesseract.js-data/eng,
 *  4.0.0_best_int, 2.9 MB), so no download at run time. */
// ponytail: reads the largest embedded image, not a full render: a page built from several image tiles, or a rotated
// scan, reads worse; render the page (unpdf renderPageAsImage + @napi-rs/canvas) if such pages show up.
async function tesseractPages(pdf: LoadedPdf, pages: number[]): Promise<Map<number, string>> {
  const { createWorker } = await import("tesseract.js");
  const langPath = join(dirname(createRequire(import.meta.url).resolve("@tesseract.js-data/eng")), "4.0.0_best_int");
  const worker = await createWorker("eng", 1, { langPath, cachePath: join(tmpdir(), "pramaan-tesseract") });
  const doc = await getDocumentProxy(pdf.bytes.slice());
  const out = new Map<number, string>();
  try {
    for (const p of pages) {
      const imgs = await extractImages(doc, p);
      const big = imgs.sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!big) continue;
      // Tesseract wants ~300 dpi; low-res scans (100-150 dpi) read far better upscaled 2x (measured on our scanned test cases)
      const dpi = big.width / Math.max(1, big.bounds.width / 72);
      out.set(p, (await worker.recognize(grayPng(big.data, big.width, big.height, dpi < 200 ? 2 : 1))).data.text);
    }
  } finally { await worker.terminate(); }
  return out;
}

/** RGBA → grayscale, bilinear upscale by k, encoded as an 8-bit gray PNG (node zlib; no image library needed). */
export function grayPng(rgba: Uint8Array, w: number, h: number, k = 1): Buffer {
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2];
  const W = Math.round(w * k), H = Math.round(h * k), raw = Buffer.alloc((W + 1) * H); // each row: filter byte 0 + pixels
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, y / k), y0 = Math.floor(sy), y1 = Math.min(h - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < W; x++) {
      const sx = Math.min(w - 1, x / k), x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), fx = sx - x0;
      raw[y * (W + 1) + 1 + x] = (g[y0 * w + x0] * (1 - fx) + g[y0 * w + x1] * fx) * (1 - fy) + (g[y1 * w + x0] * (1 - fx) + g[y1 * w + x1] * fx) * fy;
    }
  }
  const chunk = (tag: string, d: Buffer) => {
    const b = Buffer.concat([Buffer.from(tag), d]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(d.length); crc.writeUInt32BE(crc32(b));
    return Buffer.concat([len, b, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 0; // 8-bit gray
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const OCR_SYSTEM = `You transcribe ONE scanned document page. Copy every piece of text on the page VERBATIM, in reading order: same words, numbers, units, symbols (°, ±, %, /), capitalisation. Tables: one table row per line, cells separated by " | ". Do not summarise, correct, translate, complete or add anything. Unreadable text: write [illegible].`;
async function modelPage(pdf: LoadedPdf, p: number, model?: string): Promise<{ text: string; usd: number }> {
  const { PDFDocument } = await import("pdf-lib");
  const one = await PDFDocument.create();
  const [pg] = await one.copyPages(await PDFDocument.load(pdf.bytes.slice(), { ignoreEncryption: true }), [p - 1]);
  one.addPage(pg); // send only that page
  const r = await extractJSON({ model: model ?? "flash", op: "ocr_page", system: OCR_SYSTEM, schema: z.object({ text: z.string() }), thinking: "LOW",
    parts: [{ pdf: await one.save() }, 'Transcribe this page. Return {"text": "..."}.'] });
  return { text: r.data.text, usd: r.usd };
}

/** OCR every scanned page. Proof text = Tesseract; Gemini's transcription is kept beside it (ocrModelText) and used only
 *  for a quote Tesseract's text misses (engine labels that "model", weaker proof). Cached by file hash + page.
 *  Returns a copy whose pages[] carry the OCR text and whose `ocr` says which engine read each page; usd = new spend. */
export async function ocrScannedPages(pdf: LoadedPdf, o: { model?: string; noModelFallback?: boolean } = {}): Promise<{ pdf: LoadedPdf; usd: number }> {
  const todo = await scannedPages(pdf);
  if (!todo.length) return { pdf, usd: 0 };
  const key = hash(pdf.bytes);
  let tess = readCache<Record<number, string>>("ocr", `${key}_tesseract`);
  if (!tess) {
    tess = Object.fromEntries(await tesseractPages(pdf, todo).catch(() => new Map<number, string>())); // failure is not cached
    if (Object.keys(tess).length) writeCache("ocr", `${key}_tesseract`, tess);
  }
  let usd = 0;
  const pages = [...pdf.pages], ocr: Record<number, OcrEngine> = {}, ocrModelText: Record<number, string> = {};
  for (const p of todo) {
    const t = tess![p] ?? "";
    // Gemini's transcription is read too (cheap, cached): it is the fallback text when Tesseract misreads a quote.
    // A failed call leaves only Tesseract's text (or, with neither, the page as it was: NOT_SURE, the v1 behaviour).
    const m = o.noModelFallback ? "" : (await cached("ocr", `${key}_p${p}_${o.model ?? "flash"}`, () => modelPage(pdf, p, o.model).then((r) => { usd += r.usd; return r.text; }))
      .catch((e) => { usd += e?.usd ?? 0; return { value: "" }; })).value;
    const join2 = (x: string) => `${pdf.pages[p - 1]}\n${x}`.trim();
    if (t.replace(/\s+/g, "").length >= MIN_OCR_CHARS) {
      pages[p - 1] = join2(t); ocr[p] = "tesseract";
      if (m.trim()) ocrModelText[p] = join2(m);
    } else if (m.trim()) { pages[p - 1] = join2(m); ocr[p] = "model"; }
  }
  return { pdf: { ...pdf, pages, ocr, ...(Object.keys(ocrModelText).length ? { ocrModelText } : {}) }, usd };
}
