import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { IWillBeThereClient } from "@/components/IWillBeThereClient";
import { CampaignLandingClient } from "@/components/CampaignLandingClient";
import { DEFAULT_BRAND_PRIMARY, resolveEventBrandColors } from "@/lib/brand-colors";

export const dynamic = "force-dynamic";

async function resolveOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    if (host) {
      const protoHeader = (h.get("x-forwarded-proto") || "").split(",")[0].trim();
      const proto =
        protoHeader === "http" || protoHeader === "https"
          ? protoHeader
          : host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https";
      return `${proto}://${host}`;
    }
  } catch {
    // Fallback
  }
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online").split(":")[0].trim();
  return `https://${root}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await prisma.campaign.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
      status: { notIn: ["DRAFT", "ARCHIVED"] },
    },
    select: {
      slug: true,
      title: true,
      headline: true,
      subheadline: true,
      event: {
        select: {
          slug: true,
          title: true,
          tagline: true,
          description: true,
          coverImageUrl: true,
        },
      },
    },
  });

  if (!campaign) {
    return { title: "Campaign Not Found" };
  }

  const origin = await resolveOrigin();
  const pageUrl = `${origin}/c/${campaign.slug}`;
  const rawCover = (campaign.event.coverImageUrl || "").trim();
  const isDataUri = rawCover.startsWith("data:");
  const isWebp = /\.webp(\?|$)/i.test(rawCover);
  const imageUrl =
    rawCover && !isDataUri && !isWebp
      ? rawCover.startsWith("http://") || rawCover.startsWith("https://")
        ? rawCover
        : `${origin}${rawCover.startsWith("/") ? "" : "/"}${rawCover}`
      : `${origin}/events/${campaign.event.slug}/opengraph-image`;

  const title = `${campaign.headline || campaign.title} — ${campaign.event.title}`;
  const rawEventDesc = (campaign.event.description || "").replace(/\s+/g, " ").trim();
  const description =
    rawEventDesc ||
    campaign.subheadline ||
    campaign.event.tagline ||
    `Create your personalized flyer for ${campaign.event.title} on EventsCity.`;

  return {
    metadataBase: new URL(origin),
    title,
    description,
    openGraph: {
      title,
      description,
      url: pageUrl,
      siteName: "EventsCity",
      type: "website",
      images: [
        {
          url: imageUrl,
          secureUrl: imageUrl.startsWith("https://") ? imageUrl : undefined,
          width: 1200,
          height: 630,
          alt: `${campaign.event.title} Flyer`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function CampaignPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const campaign = await prisma.campaign.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      event: {
        select: {
          id: true,
          slug: true,
          title: true,
          tagline: true,
          category: true,
          startDate: true,
          timezone: true,
          isOnline: true,
          venueName: true,
          city: true,
          country: true,
          organizerName: true,
          theme: true,
          accentColor: true,
          secondaryColor: true,
          organization: {
            select: {
              brandColor: true,
              secondaryColor: true,
            },
          },
        },
      },
    },
  });

  if (!campaign || campaign.status === "DRAFT" || campaign.status === "ARCHIVED") {
    notFound();
  }

  if (campaign.type === "I_WILL_BE_THERE") {
    const resolved = resolveEventBrandColors({
      eventAccentColor: campaign.event.accentColor,
      eventSecondaryColor: campaign.event.secondaryColor,
      orgAccentColor: campaign.event.organization?.brandColor,
      orgSecondaryColor: campaign.event.organization?.secondaryColor,
    });
    const effectiveCampaignAccent =
      campaign.accentColor && campaign.accentColor.toLowerCase() !== DEFAULT_BRAND_PRIMARY
        ? campaign.accentColor
        : resolved.primary;

    return (
      <IWillBeThereClient
        campaign={{
          id: campaign.id,
          slug: campaign.slug,
          title: campaign.title,
          headline: campaign.headline,
          subheadline: campaign.subheadline,
          instructions: campaign.instructions,
          consentText: campaign.consentText,
          accentColor: effectiveCampaignAccent,
          theme: campaign.theme,
          templateDesignJson: campaign.templateDesignJson,
          viewsCount: campaign.viewsCount,
          generationsCount: campaign.generationsCount,
          downloadsCount: campaign.downloadsCount,
        }}
        event={{
          ...campaign.event,
          startDate: campaign.event.startDate.toISOString(),
        }}
      />
    );
  }

  return (
    <CampaignLandingClient
      campaign={{
        id: campaign.id,
        slug: campaign.slug,
        title: campaign.title,
        type: campaign.type,
        objective: campaign.objective,
        description: campaign.description,
        headline: campaign.headline,
        subheadline: campaign.subheadline,
        ctaLabel: campaign.ctaLabel,
        ctaUrl: campaign.ctaUrl,
        fields: campaign.fields,
      }}
      event={{
        slug: campaign.event.slug,
        title: campaign.event.title,
        startDate: campaign.event.startDate.toISOString(),
        isOnline: campaign.event.isOnline,
        venueName: campaign.event.venueName,
        city: campaign.event.city,
        organizerName: campaign.event.organizerName,
      }}
    />
  );
}
