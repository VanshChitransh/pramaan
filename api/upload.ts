// POST /api/upload: Vercel Blob client-upload token route. The browser uploads straight to Blob (the file never
// passes through this function's 4.5 MB body limit); we only sign a token restricted to PDFs under 20 MB.
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const json = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("uploads/") || !pathname.toLowerCase().endsWith(".pdf")) throw new Error("Only PDF uploads are allowed.");
        return { allowedContentTypes: ["application/pdf"], maximumSizeInBytes: MAX_UPLOAD_BYTES, addRandomSuffix: true, ttlDays: 2 };
      },
    });
    return Response.json(json);
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Upload failed." }, { status: 400 });
  }
}
