import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { getFromNeonS3 } from "@/lib/s3";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(filename);
    if (!safeName || safeName !== filename || safeName.startsWith(".")) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const fallbackMime = MIME_MAP[ext] || "application/octet-stream";

    const s3Obj = await getFromNeonS3(safeName);
    if (s3Obj) {
      return new NextResponse(Buffer.from(s3Obj.body), {
        status: 200,
        headers: {
          "Content-Type": s3Obj.contentType || fallbackMime,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    const uploadDir = path.resolve(
      /*turbopackIgnore: true*/ process.cwd(),
      process.env.UPLOAD_DIR || "./uploads"
    );
    const filePath = path.join(/*turbopackIgnore: true*/ uploadDir, safeName);
    const data = await fs.readFile(filePath);

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": fallbackMime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
