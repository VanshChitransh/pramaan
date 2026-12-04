// Load a PDF from an http(s) URL or a local path → raw bytes (for Gemini) + per-page text (for the quote gate).
// Page numbering: page i (1-based, as printed in citations) = pages[i - 1].
import { readFile } from "node:fs/promises";
import { isIP } from "node:net";
import { extractText, getDocumentProxy } from "unpdf";

export interface LoadedPdf {
  bytes: Uint8Array;           // original file bytes, untouched (send these to the LLM)
  pages: string[];             // unpdf text per page; pages[0] = page 1
  pageCount: number;
  isLikelyScanned: boolean[];  // per page: < SCANNED_CHARS of text → probably an image/scan, quotes can't be verified
  source: string;              // the url or path it came from
  ocr?: Record<number, OcrEngine>; // v2: 1-based page → who produced its text when it is a scan (core/ocr.ts), not the PDF's text layer
  ocrModelText?: Record<number, string>; // v2: scanned page → its full text with Gemini's transcription instead of Tesseract's (fallback proof)
}

/** "tesseract" = independent open-source OCR (the proof text); "model" = Gemini transcription, fallback only (weaker proof). */
export type OcrEngine = "tesseract" | "model";

export interface LoadOptions {
  maxBytes?: number;           // default 50 MB (Gemini's per-file PDF limit)
  maxPages?: number;           // default env PRAMAAN_MAX_PAGES (live site: 60, set by api/_guard.ts), else 1000 (Gemini's per-file limit)
  timeoutMs?: number;          // download + parse budget, default 60 s
  allowLocal?: boolean;        // local paths allowed? default: yes locally, NO on Vercel (don't read server files for callers)
}

export const SCANNED_CHARS = 50;
const MB = 1024 * 1024;

export async function loadPdf(urlOrPath: string, opts: LoadOptions = {}): Promise<LoadedPdf> {
  const { maxBytes = 50 * MB, maxPages = Number(process.env.PRAMAAN_MAX_PAGES) || 1000, timeoutMs = 60_000, allowLocal = !process.env.VERCEL } = opts;
  const signal = AbortSignal.timeout(timeoutMs);

  let bytes: Uint8Array;
  if (/^https?:\/\//i.test(urlOrPath)) {
    bytes = await download(urlOrPath, maxBytes, signal);
  } else {
    if (!allowLocal) throw new Error("Local file paths are not allowed here; pass an https URL.");
    bytes = new Uint8Array(await readFile(urlOrPath));
    if (bytes.byteLength > maxBytes) throw new Error(`PDF is ${(bytes.byteLength / MB).toFixed(1)} MB; limit is ${maxBytes / MB} MB.`);
  }

  // Magic-byte check beats trusting a content-type header or a file extension.
  if (new TextDecoder().decode(bytes.subarray(0, 1024)).indexOf("%PDF-") === -1) {
    throw new Error(`Not a PDF (no %PDF- header): ${urlOrPath}`);
  }

  // PDF.js may transfer/detach the buffer it is given, so hand it a copy and keep `bytes` intact for the LLM.
  const parse = (async () => {
    const doc = await getDocumentProxy(bytes.slice(), { maxImageSize: 16_777_216 });
    if (doc.numPages > maxPages) throw new Error(`PDF has ${doc.numPages} pages; limit is ${maxPages}.`);
    return (await extractText(doc)).text; // no mergePages → one string per page
  })();
  const pages = await Promise.race([
    parse,
    new Promise<never>((_, rej) => signal.addEventListener("abort", () => rej(new Error(`PDF parse timed out after ${timeoutMs} ms`)))),
  ]);

  return {
    bytes,
    pages,
    pageCount: pages.length,
    isLikelyScanned: pages.map((p) => p.replace(/\s+/g, "").length < SCANNED_CHARS),
    source: urlOrPath,
  };
}

async function download(url: string, maxBytes: number, signal: AbortSignal): Promise<Uint8Array> {
  assertPublicHost(new URL(url).hostname);
  const res = await fetch(url, { signal, redirect: "follow", headers: { accept: "application/pdf,*/*;q=0.5" } });
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status} for ${url}`);

  // Content-type: accept pdf or generic binary (many servers send octet-stream); reject html error pages etc.
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ct && !/application\/(pdf|x-pdf|octet-stream)|binary\//.test(ct)) {
    throw new Error(`URL did not return a PDF (content-type: ${ct}): ${url}`);
  }
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new Error(`PDF is ${(declared / MB).toFixed(1)} MB; limit is ${maxBytes / MB} MB.`);

  // Stream with a running size check: content-length can be missing or wrong.
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new Error(`PDF exceeds ${maxBytes / MB} MB limit.`);
    chunks.push(chunk);
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.byteLength; }
  return out;
}

// Basic SSRF guard for caller-supplied URLs: refuse localhost and private/link-local IP literals.
// ponytail: checks the hostname as written, not its DNS answer (DNS rebinding / redirects to private IPs not blocked);
// add a resolve-then-check (dns.lookup) if the API is ever exposed beyond the demo.
function assertPublicHost(host: string): void {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  const privateV4 = /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
  const bad =
    h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") ||
    (isIP(h) === 4 && privateV4.test(h)) ||
    (isIP(h) === 6 && (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h.startsWith("::ffff:")));
  if (bad) throw new Error(`Refusing to fetch from a private/local address: ${host}`);
}
