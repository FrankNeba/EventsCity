import { EventStatus, EventVisibility } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DiscoveryFeed } from "@/components/DiscoveryFeed";

export const dynamic = "force-dynamic";

export default async function UpcomingEventsPage() {
  const now = new Date();
  const events = await prisma.eventFlyer.findMany({
    where: {
      status: { in: [EventStatus.PUBLISHED, EventStatus.ONGOING] },
      visibility: EventVisibility.PUBLIC,
      OR: [
        { endDate: { gte: now } },
        { AND: [{ endDate: null }, { startDate: { gte: now } }] },
      ],
    },
    orderBy: [{ isFeatured: "desc" }, { startDate: "asc" }],
    take: 60,
    include: {
      _count: {
        select: { rsvps: true, bookmarks: true, campaigns: true },
      },
    },
  });

  const serializedEvents = events.map((ev) => ({
    ...ev,
    startDate: ev.startDate.toISOString(),
    endDate: ev.endDate ? ev.endDate.toISOString() : null,
  }));

  return <DiscoveryFeed initialEvents={serializedEvents} />;
}
