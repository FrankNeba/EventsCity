import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CampaignStatus, EventStatus, EventVisibility } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getEventWithAccess } from "@/lib/permissions";
import { isOrganizationProActive } from "@/lib/plans";
import { EventDetailClient } from "@/components/EventDetailClient";

export const dynamic = "force-dynamic";

function getSiteOrigin() {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  if (appUrl.startsWith("https://")) return appUrl;
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online")
    .split(":")[0]
    .trim();
  return `https://${root}`;
}

async function resolveRequestOrigin(): Promise<string> {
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
  return getSiteOrigin();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await prisma.eventFlyer.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
      status: { not: EventStatus.DRAFT },
    },
    select: {
      slug: true,
      title: true,
      tagline: true,
      description: true,
      visibility: true,
      coverImageUrl: true,
      startDate: true,
      city: true,
      isOnline: true,
      isFree: true,
      ticketPrice: true,
      currency: true,
      organizerName: true,
    },
  });

  if (!event) {
    return { title: "Event Not Found" };
  }

  const origin = await resolveRequestOrigin();
  const pageUrl = `${origin}/events/${event.slug}`;
  const dateLabel = new Date(event.startDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const priceLabel =
    !event.isFree && event.ticketPrice > 0
      ? `${Math.round(event.ticketPrice).toLocaleString()} ${event.currency}`
      : "Free Registration";
  const rawDesc = (event.tagline || event.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const description = `${priceLabel} • ${dateLabel} — ${rawDesc}`;

  // Always preview the actual event flyer across WhatsApp, Facebook, X, Telegram & LinkedIn
  const rawCover = (event.coverImageUrl || "").trim();
  const isDirectOgImage =
    Boolean(rawCover) &&
    !rawCover.startsWith("data:") &&
    !/\.webp(\?|$)/i.test(rawCover);

  const directFlyerUrl = isDirectOgImage
    ? rawCover.startsWith("http://") || rawCover.startsWith("https://")
      ? rawCover
      : `${origin}${rawCover.startsWith("/") ? "" : "/"}${rawCover}`
    : null;

  const ogRenderUrl = `${origin}/events/${event.slug}/opengraph-image`;
  const primaryImageUrl = directFlyerUrl || ogRenderUrl;

  const isPrivate = event.visibility !== EventVisibility.PUBLIC;

  return {
    metadataBase: new URL(origin),
    title: event.title,
    description,
    ...(isPrivate ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: event.title,
      description,
      url: pageUrl,
      siteName: "EventsCity",
      type: "website",
      images: [
        {
          url: primaryImageUrl,
          secureUrl: primaryImageUrl.startsWith("https://") ? primaryImageUrl : undefined,
          alt: `${event.title} Event Flyer`,
        },
        ...(directFlyerUrl
          ? [
              {
                url: ogRenderUrl,
                secureUrl: ogRenderUrl.startsWith("https://") ? ogRenderUrl : undefined,
                width: 1200,
                height: 630,
                alt: `${event.title} Event Flyer`,
              },
            ]
          : []),
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: event.title,
      description,
      images: [primaryImageUrl],
    },
  };
}

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const refCode = sp.ref?.trim().toUpperCase() || null;

  const event = await prisma.eventFlyer.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          brandColor: true,
          secondaryColor: true,
          proExpiresAt: true,
          subdomainActive: true,
        },
      },
      ticketTiers: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      speakers: { orderBy: { sortOrder: "asc" } },
      sponsors: { orderBy: { sortOrder: "asc" } },
      sessions: { orderBy: { sortOrder: "asc" } },
      announcements: { orderBy: { createdAt: "desc" } },
      registrationFields: { orderBy: { sortOrder: "asc" } },
      campaigns: {
        where: { status: CampaignStatus.ACTIVE },
        orderBy: { createdAt: "desc" },
      },
      _count: {
        select: { rsvps: true, bookmarks: true },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const sessionUser = await getSessionUser();

  if (event.status === "DRAFT") {
    const { access } = await getEventWithAccess(
      event.id,
      sessionUser?.id,
      sessionUser?.role
    );
    if (!access) {
      notFound();
    }
  }

  const [, , bm, orgEvents] = await Promise.all([
    prisma.eventFlyer.update({
      where: { id: event.id },
      data: { viewsCount: { increment: 1 } },
    }),
    refCode
      ? prisma.ambassador.updateMany({
          where: { eventId: event.id, referralCode: refCode },
          data: { clicksCount: { increment: 1 } },
        })
      : Promise.resolve(null),
    sessionUser
      ? prisma.bookmark.findUnique({
          where: {
            eventId_userId: {
              eventId: event.id,
              userId: sessionUser.id,
            },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    event.organizationId
      ? prisma.eventFlyer.findMany({
          where: {
            organizationId: event.organizationId,
            id: { not: event.id },
            status: {
              in: [EventStatus.PUBLISHED, EventStatus.ONGOING, EventStatus.COMPLETED],
            },
            visibility: EventVisibility.PUBLIC,
          },
          orderBy: { startDate: "asc" },
          take: 40,
          select: {
            id: true,
            slug: true,
            title: true,
            category: true,
            status: true,
            startDate: true,
            city: true,
            isOnline: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const isBookmarked = Boolean(bm);

  let orgUpcomingEvents: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    startDate: string;
    city: string | null;
    isOnline: boolean;
  }> = [];
  let orgPastEvents: typeof orgUpcomingEvents = [];

  if (orgEvents.length > 0) {
    const now = new Date();
    orgUpcomingEvents = orgEvents
      .filter((e) => new Date(e.startDate) >= now && e.status !== EventStatus.COMPLETED)
      .slice(0, 6)
      .map((e) => ({ ...e, startDate: e.startDate.toISOString() }));
    orgPastEvents = orgEvents
      .filter((e) => new Date(e.startDate) < now || e.status === EventStatus.COMPLETED)
      .reverse()
      .slice(0, 6)
      .map((e) => ({ ...e, startDate: e.startDate.toISOString() }));
  }

  // SECURITY: Never expose `onlineUrl` or `attendanceCode` in public event payloads.
  // Online meeting links unlock strictly through the personal `/join/[token]` check-in gate.
  const serialized = {
    id: event.id,
    slug: event.slug,
    title: event.title,
    tagline: event.tagline,
    description: event.description,
    category: event.category,
    format: event.format,
    status: event.status,
    theme: event.theme,
    layout: event.layout,
    accentColor: event.accentColor,
    secondaryColor: event.secondaryColor,
    coverImageUrl: event.coverImageUrl,
    flyerBadge: event.flyerBadge,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate ? event.endDate.toISOString() : null,
    timezone: event.timezone,
    isOnline: event.isOnline,
    venueName: event.venueName,
    address: event.address,
    city: event.city,
    country: event.country,
    hasOnlineLink: Boolean(event.onlineUrl),
    isFree: event.isFree,
    ticketPrice: event.ticketPrice,
    currency: event.currency,
    feeMode: event.feeMode,
    isOrgPro: isOrganizationProActive(event.organization),
    capacity: event.capacity,
    registrationOpen: event.registrationOpen,
    approvalRequired: event.approvalRequired,
    certificateEnabled: event.certificateEnabled,
    organizerName: event.organizerName,
    organizerEmail: event.organizerEmail,
    organizerPhone: event.organizerPhone,
    websiteUrl: event.websiteUrl,
    tags: event.tags,
    viewsCount: event.viewsCount + 1,
    sharesCount: event.sharesCount,
    organization: event.organization
      ? {
          id: event.organization.id,
          name: event.organization.name,
          slug: event.organization.slug,
          subdomainActive: event.organization.subdomainActive,
          brandColor: event.organization.brandColor,
          secondaryColor: event.organization.secondaryColor,
        }
      : null,
    ticketTiers: event.ticketTiers.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      price: t.price,
      currency: t.currency,
      quantity: t.quantity,
    })),
    speakers: event.speakers,
    sponsors: event.sponsors,
    sessions: event.sessions,
    announcements: event.announcements.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    registrationFields: event.registrationFields,
    campaigns: event.campaigns.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      headline: c.headline,
      subheadline: c.subheadline,
      accentColor: c.accentColor,
      generationsCount: c.generationsCount,
    })),
    _count: event._count,
  };

  return (
    <EventDetailClient
      event={serialized}
      initialBookmarked={isBookmarked}
      isAuthenticated={Boolean(sessionUser)}
      referralCode={refCode}
      orgUpcomingEvents={orgUpcomingEvents}
      orgPastEvents={orgPastEvents}
    />
  );
}
