import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { loadPdf } from "../pdf.js";
import { scannedPages } from "../ocr.js";

/** Builds a valid PDF with one text line per page (empty string → page with no text, like a scan). */
function makePdf(pageTexts: string[]): Uint8Array {
  const objs: string[] = [];
  const n = pageTexts.length;
  const pageIds = pageTexts.map((_, i) => 4 + i * 2);
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${n} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pageTexts.forEach((t, i) => {
    const stream = t ? `BT /F1 12 Tf 72 720 Td (${t}) Tj ET` : "";
    objs[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`;
    objs[pageIds[i] + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objs.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objs.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const tmp = (name: string, bytes: Uint8Array) => {
  const p = join(mkdtempSync(join(tmpdir(), "pramaan-pdf-")), name);
  writeFileSync(p, bytes);
  return p;
};

test("splits text per page, 1-based page i = pages[i-1], flags empty pages as scanned", async () => {
  const long = "Short circuit current rating shall be not less than 65,000 A symmetrical at 480 V.";
  const path = tmp("three.pdf", makePdf(["PAGE ONE " + long, "PAGE TWO " + long, ""]));
  const pdf = await loadPdf(path);
  expect(pdf.pageCount).toBe(3);
  expect(pdf.pages[0]).toContain("PAGE ONE");
  expect(pdf.pages[0]).not.toContain("PAGE TWO");
  expect(pdf.pages[1]).toContain("PAGE TWO");
  expect(pdf.pages[1]).toContain("65,000 A");
  expect(pdf.isLikelyScanned).toEqual([false, false, true]);
  expect(new TextDecoder().decode(pdf.bytes.subarray(0, 5))).toBe("%PDF-"); // bytes still intact after parsing
});

test("rejects non-PDFs, oversize files, local paths when disallowed, private hosts", async () => {
  await expect(loadPdf(tmp("fake.pdf", new TextEncoder().encode("<html>not a pdf</html>")))).rejects.toThrow(/Not a PDF/);
  await expect(loadPdf(tmp("big.pdf", makePdf(["x"])), { maxBytes: 100 })).rejects.toThrow(/limit/);
  await expect(loadPdf(tmp("ok.pdf", makePdf(["x"])), { allowLocal: false })).rejects.toThrow(/not allowed/);
  await expect(loadPdf("http://127.0.0.1/x.pdf")).rejects.toThrow(/private/);
  await expect(loadPdf("http://localhost:3000/x.pdf")).rejects.toThrow(/private/);
});

test("OCR is only for scanned pages: (near-)empty text layer AND an image covering the page; blank pages are skipped", async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([612, 792]).drawText("Short circuit current rating shall be not less than 65,000 A symmetrical at 480 V.", { x: 72, y: 720, size: 10, font });
  doc.addPage([612, 792]); // blank separator page: no text, no image → not OCR'd
  const png = await doc.embedPng(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
  doc.addPage([612, 792]).drawImage(png, { x: 0, y: 0, width: 612, height: 792 }); // a "scan"
  const pdf = await loadPdf(tmp("mixed.pdf", await doc.save()));
  expect(pdf.isLikelyScanned).toEqual([false, true, true]);
  expect(await scannedPages(pdf)).toEqual([3]);
});
