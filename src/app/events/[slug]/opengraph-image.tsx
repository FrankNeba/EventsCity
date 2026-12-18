import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { resolveEventBrandColors } from "@/lib/brand-colors";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
      description: true,
      category: true,
      startDate: true,
      city: true,
      venueName: true,
      isOnline: true,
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
  const title = event?.title || "EventsCity Event";
  const tagline =
    event?.tagline ||
    event?.description?.replace(/\s+/g, " ").trim().slice(0, 140) ||
    "Register online and get your QR ticket pass";

  if (event?.coverImageUrl && event.coverImageUrl.startsWith("data:image/")) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            backgroundColor: event.accentColor || "#0f172a",
          }}
        >
          <img
            src={event.coverImageUrl}
            alt={event.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      ),
      { ...size }
    );
  }

  const dateStr = event
    ? new Date(event.startDate).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Upcoming Event";
  const location = event?.isOnline
    ? "Live Online Event"
    : [event?.venueName, event?.city].filter(Boolean).join(" • ") || "Location TBA";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: primary,
          color: "#ffffff",
          padding: "56px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              backgroundColor: secondary,
              color: "#0f172a",
              padding: "10px 22px",
              fontSize: "20px",
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: "1.5px",
            }}
          >
            {event?.category || "EVENT"}
          </div>
          <div style={{ fontSize: "24px", fontWeight: 900, color: secondary }}>EventsCity</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "64px", fontWeight: 900, lineHeight: 1.08 }}>{title}</div>
          <div style={{ fontSize: "28px", color: secondary, fontWeight: 600 }}>{tagline}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid rgba(255,255,255,0.25)",
            paddingTop: "24px",
            fontSize: "24px",
            fontWeight: 700,
          }}
        >
          <div>{dateStr}</div>
          <div>{location}</div>
          <div>By {event?.organizerName || "EventsCity"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
