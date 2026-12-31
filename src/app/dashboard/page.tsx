import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { DashboardClient } from "@/components/DashboardClient";
import { LogIn, PlusCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
        <div className="w-full rounded-3xl bg-white border border-orange-200 p-8 sm:p-12 shadow-sm space-y-5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Sign In to Access Your Organizer Workspace
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            You can design and publish event flyers right away without an account, or sign in to
            manage attendees, run QR check-in, launch I Will Be There campaigns, and export CSVs.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-orange-200 bg-orange-50 text-sage-950 text-sm font-bold hover:bg-orange-100 transition-colors"
            >
              Create Free Account
            </Link>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 transition-colors"
            >
              <PlusCircle className="w-4 h-4 text-sage-700" />
              Create Event
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [memberships, acceptedInvites, bookmarks] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { userId: user.id },
      include: {
        organization: {
          include: { _count: { select: { members: true, events: true } } },
        },
      },
    }),
    prisma.eventInvite.findMany({
      where: {
        status: "ACCEPTED",
        OR: [{ acceptedById: user.id }, { email: user.email.toLowerCase() }],
      },
      select: { eventId: true },
    }),
    prisma.bookmark.findMany({
      where: { userId: user.id },
      include: {
        event: {
          include: {
            _count: { select: { rsvps: true, campaigns: true } },
            organization: { select: { slug: true, subdomainActive: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const orgIds = memberships.map((m) => m.organizationId);
  const invitedEventIds = acceptedInvites.map((i) => i.eventId);

  const myEvents = await prisma.eventFlyer.findMany({
    where: {
      OR: [
        { authorId: user.id },
        ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
        ...(invitedEventIds.length > 0 ? [{ id: { in: invitedEventIds } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { rsvps: true, campaigns: true } },
      organization: { select: { slug: true, subdomainActive: true } },
    },
  });

  const serialize = (ev: (typeof myEvents)[number]) => ({
    id: ev.id,
    slug: ev.slug,
    orgSlug: ev.organization?.slug ?? null,
    orgSubdomainActive: Boolean(ev.organization?.subdomainActive),
    title: ev.title,
    tagline: ev.tagline,
    category: ev.category,
    format: ev.format,
    status: ev.status,
    visibility: ev.visibility,
    planCode: ev.planCode,
    isFeatured: ev.isFeatured,
    theme: ev.theme,
    layout: ev.layout,
    coverImageUrl: ev.coverImageUrl,
    flyerBadge: ev.flyerBadge,
    startDate: ev.startDate.toISOString(),
    endDate: ev.endDate ? ev.endDate.toISOString() : null,
    venueName: ev.venueName,
    city: ev.city,
    country: ev.country,
    organizerName: ev.organizerName,
    tags: ev.tags,
    isFree: ev.isFree,
    isOnline: ev.isOnline,
    viewsCount: ev.viewsCount,
    sharesCount: ev.sharesCount,
    rsvpCount: ev._count.rsvps,
    campaignsCount: ev._count.campaigns,
  });

  return (
    <DashboardClient
      userName={user.name}
      initialEvents={myEvents.map(serialize)}
      bookmarkedEvents={bookmarks.map((b) => serialize(b.event))}
      initialOrganizations={memberships.map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        brandColor: m.organization.brandColor,
        secondaryColor: m.organization.secondaryColor,
        subdomainActive: m.organization.subdomainActive,
        myRole: m.role,
        membersCount: m.organization._count.members,
        eventsCount: m.organization._count.events,
      }))}
    />
  );
}
