import { ImageResponse } from "next/og";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getFromNeonS3 } from "@/lib/s3";
import { resolveEventBrandColors } from "@/lib/brand-colors";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
};

async function loadFlyerAsDataUri(coverUrl: string): Promise<string | null> {
  if (!coverUrl) return null;
  if (coverUrl.startsWith("data:image/png") || coverUrl.startsWith("data:image/jpeg")) {
    return coverUrl;
  }

  // Load locally/S3 uploaded `/api/files/<filename>` directly on server
  if (coverUrl.startsWith("/api/files/")) {
    const filename = path.basename(coverUrl.split("?")[0]);
    const ext = path.extname(filename).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (!mime) return null;

    try {
      const s3Obj = await getFromNeonS3(filename);
      if (s3Obj) {
        const b64 = Buffer.from(s3Obj.body).toString("base64");
        return `data:${mime};base64,${b64}`;
      }
      const uploadDir = path.resolve(
        /*turbopackIgnore: true*/ process.cwd(),
        process.env.UPLOAD_DIR || "./uploads"
      );
      const buf = await fs.readFile(path.join(/*turbopackIgnore: true*/ uploadDir, filename));
      return `data:${mime};base64,${buf.toString("base64")}`;
    } catch {
      return null;
    }
  }

  // External HTTP(S) PNG/JPEG flyer URL
  if (/^https?:\/\//i.test(coverUrl) && !/\.webp(\?|$)/i.test(coverUrl)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(coverUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const ct = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!["image/png", "image/jpeg", "image/jpg", "image/gif"].includes(ct)) return null;
      const arr = await res.arrayBuffer();
      if (arr.byteLength > 8 * 1024 * 1024) return null;
      return `data:${ct === "image/jpg" ? "image/jpeg" : ct};base64,${Buffer.from(arr).toString("base64")}`;
    } catch {
      return null;
    }
  }

  return null;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await prisma.eventFlyer.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
      status: { not: "DRAFT" },
    },
    select: {
      title: true,
      tagline: true,
      organizerName: true,
      accentColor: true,
      secondaryColor: true,
      coverImageUrl: true,
      organization: {
        select: {
          brandColor: true,
          secondaryColor: true,
        },
      },
    },
  });

  const { primary, secondary } = resolveEventBrandColors({
    eventAccentColor: event?.accentColor,
    eventSecondaryColor: event?.secondaryColor,
    orgAccentColor: event?.organization?.brandColor,
    orgSecondaryColor: event?.organization?.secondaryColor,
  });

  // Always preview the actual uploaded event flyer cleanly without text clutter
  if (event?.coverImageUrl) {
    const flyerDataUri = await loadFlyerAsDataUri(event.coverImageUrl);
    if (flyerDataUri) {
      return new ImageResponse(
        (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: primary,
            }}
          >
            <img
              src={flyerDataUri}
              alt={event.title}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
              }}
            />
          </div>
        ),
        { ...size }
      );
    }
  }

  const title = event?.title || "EventsCity Event";
  const tagline = event?.tagline || "Tap to register & get your event pass";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
          backgroundColor: primary,
          color: "#ffffff",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            fontSize: "68px",
            fontWeight: 900,
            lineHeight: 1.08,
            maxWidth: "1020px",
          }}
        >
          {title}
        </div>
        <div
          style={{
            marginTop: "24px",
            fontSize: "30px",
            color: secondary,
            fontWeight: 700,
            maxWidth: "900px",
          }}
        >
          {tagline}
        </div>
        {event?.organizerName && (
          <div
            style={{
              marginTop: "36px",
              fontSize: "22px",
              fontWeight: 700,
              opacity: 0.85,
            }}
          >
            {event.organizerName}
          </div>
        )}
      </div>
    ),
    { ...size }
  );
}
