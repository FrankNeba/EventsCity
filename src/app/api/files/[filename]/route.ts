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

const SAFE_IMAGE_MIMES = new Set(Object.values(MIME_MAP));

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const safeName = path.basename(filename);
    if (
      !safeName ||
      safeName !== filename ||
      safeName.startsWith(".") ||
      !/^[a-zA-Z0-9._-]+$/.test(safeName)
    ) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const expectedMime = MIME_MAP[ext];
    if (!expectedMime) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }

    const securityHeaders = {
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };

    const s3Obj = await getFromNeonS3(safeName);
    if (s3Obj) {
      const safeContentType =
        s3Obj.contentType && SAFE_IMAGE_MIMES.has(s3Obj.contentType)
          ? s3Obj.contentType
          : expectedMime;
      return new NextResponse(Buffer.from(s3Obj.body), {
        status: 200,
        headers: {
          "Content-Type": safeContentType,
          ...securityHeaders,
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
        "Content-Type": expectedMime,
        ...securityHeaders,
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
