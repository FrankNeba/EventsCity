import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CampaignStatus, EventStatus, EventVisibility } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getEventWithAccess } from "@/lib/permissions";
import { EventDetailClient } from "@/components/EventDetailClient";

export const dynamic = "force-dynamic";

function getSiteOrigin() {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  if (appUrl.startsWith("https://")) return appUrl;
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online").split(":")[0].trim();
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
    // Fallback to configured origin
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
      category: true,
      visibility: true,
      coverImageUrl: true,
      startDate: true,
      city: true,
      isOnline: true,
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
  const locationLabel = event.isOnline ? "Online" : event.city || "Live Event";
  const rawDesc = (event.description || "").replace(/\s+/g, " ").trim();
  const description =
    rawDesc ||
    event.tagline ||
    `${event.title} • ${dateLabel} (${locationLabel}) by ${event.organizerName}`;

  const rawCover = (event.coverImageUrl || "").trim();
  const isDataUri = rawCover.startsWith("data:");
  const isWebp = /\.webp(\?|$)/i.test(rawCover);
  const ogFallbackUrl = `${origin}/events/${event.slug}/opengraph-image`;

  const imageUrl =
    rawCover && !isDataUri && !isWebp
      ? rawCover.startsWith("http://") || rawCover.startsWith("https://")
        ? rawCover
        : `${origin}${rawCover.startsWith("/") ? "" : "/"}${rawCover}`
      : ogFallbackUrl;

  const isPrivate = event.visibility !== EventVisibility.PUBLIC;

  return {
    metadataBase: new URL(origin),
    title: event.title,
    description,
    ...(isPrivate ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: `${event.title} — ${dateLabel}`,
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
          alt: `${event.title} Flyer`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.title} — ${dateLabel}`,
      description,
      images: [imageUrl],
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
        },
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

  // DRAFT events remain strictly restricted to authorized organizers/staff/admins.
  // PRIVATE events are hidden from all platform listings/feeds/search engines and accessible only via direct link.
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

  // Run view increment, optional referral click, bookmark lookup, and org events in parallel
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
            status: { in: [EventStatus.PUBLISHED, EventStatus.ONGOING, EventStatus.COMPLETED] },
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

  const serialized = {
    ...event,
    viewsCount: event.viewsCount + 1,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate ? event.endDate.toISOString() : null,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    announcements: event.announcements.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    campaigns: event.campaigns.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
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
