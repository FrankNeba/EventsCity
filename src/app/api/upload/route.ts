import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getSessionUser } from "@/lib/auth";
import { isNeonS3Configured, uploadToNeonS3 } from "@/lib/s3";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

function getUploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported file type. Use JPG, PNG, WebP, or GIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image exceeds 8MB maximum size." },
        { status: 400 }
      );
    }

    const filename = `flyer-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isNeonS3Configured()) {
      await uploadToNeonS3({
        key: filename,
        body: buffer,
        contentType: file.type,
      });
    } else {
      const uploadDir = getUploadDir();
      await fs.mkdir(uploadDir, { recursive: true });
      const targetPath = path.join(/*turbopackIgnore: true*/ uploadDir, filename);
      await fs.writeFile(targetPath, buffer);
    }

    return NextResponse.json(
      {
        url: `/api/files/${filename}`,
        filename,
        size: file.size,
        mimeType: file.type,
        storage: isNeonS3Configured() ? "neon-s3" : "local",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
  }
}
