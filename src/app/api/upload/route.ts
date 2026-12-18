import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getSessionUser } from "@/lib/auth";
import { isNeonS3Configured, uploadToNeonS3 } from "@/lib/s3";
import { detectImageMagicBytes } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB

function getUploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const limit = checkRateLimit(`upload:${user.id}`, {
      limit: 30,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Upload rate limit reached. Please wait a few minutes.");
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 8MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageMagicBytes(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "Invalid image file. Only genuine JPG, PNG, WebP, or GIF images are accepted." },
        { status: 400 }
      );
    }

    const filename = `flyer-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${detected.ext}`;

    if (isNeonS3Configured()) {
      await uploadToNeonS3({
        key: filename,
        body: buffer,
        contentType: detected.mime,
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
        size: buffer.length,
        mimeType: detected.mime,
        storage: isNeonS3Configured() ? "neon-s3" : "local",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
  }
}
