// Talking to our own server. Contract: web/API_CONTRACT.md.
import type { ShownResult } from "./types";

export const MAX_BYTES = 20 * 1024 * 1024; // same cap as api/upload.ts
const RUN_TIMEOUT_MS = 330_000; // Vercel maxDuration (300 s, vercel.json) + polling slack

export function checkPdf(file: File): "ok" | "notPdf" | "tooBig" {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return "notPdf";
  if (file.size > MAX_BYTES) return "tooBig";
  return "ok";
}

/** Browser → Vercel Blob directly (the file never passes through our 4.5 MB function body limit). */
export async function uploadPdf(file: File, onProgress: (pct: number) => void): Promise<string> {
  const { upload } = await import("@vercel/blob/client"); // loaded only when someone uploads
  let safe = file.name.replace(/[^\w.-]+/g, "_").slice(-80);
  if (!/\.pdf$/i.test(safe)) safe += ".pdf"; // api/upload.ts only accepts names ending in .pdf
  const blob = await upload(`uploads/${safe}`, file, {
    access: "public",
    handleUploadUrl: "/api/upload",
    contentType: "application/pdf",
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(percentage),
  });
  return blob.url;
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Server said ${res.status} ${res.statusText}`.trim());
  if (body === null) throw new Error("The server sent something that isn't JSON.");
  return body as T;
}

/** POST starts the run (202 {id}); then poll GET ?id= every 3 s until the result is there. See API_CONTRACT.md §2. */
export async function runPipeline(spec_url: string, submittal_url: string, signal: AbortSignal): Promise<ShownResult> {
  const all = AbortSignal.any([signal, AbortSignal.timeout(RUN_TIMEOUT_MS)]);
  const start = await fetch("/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ spec_url, submittal_url }),
    signal: all,
  });
  if (start.status !== 202) return json<ShownResult>(start); // an error, or an older server that answers directly
  const { id } = await json<{ id: string }>(start);
  for (;;) {
    await new Promise((ok, fail) => {
      const stop = () => { clearTimeout(t); fail(all.reason?.name === "TimeoutError" ? new Error("The run took longer than 5 minutes, so we stopped waiting. Try again, or try the sample.") : all.reason); };
      const t = setTimeout(() => { all.removeEventListener("abort", stop); ok(undefined); }, 3000);
      all.addEventListener("abort", stop, { once: true });
    });
    // A dropped poll is harmless (the run continues server-side): retry on the next tick unless the user cancelled.
    const res = await fetch(`/api/run?id=${encodeURIComponent(id)}`, { signal: all }).catch((e) => { if (all.aborted) throw e; return null; });
    if (res && res.status !== 202) return json<ShownResult>(res);
  }
}

