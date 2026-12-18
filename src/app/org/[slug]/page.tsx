import Link from "next/link";
import { notFound } from "next/navigation";
import { EventStatus, EventVisibility } from "@prisma/client";
import { Calendar, Globe, History } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { safeExternalHref } from "@/lib/url-safe";
import { EventCard } from "@/components/EventCard";
import { CopyLinkButton } from "@/components/CopyLinkButton";

export const dynamic = "force-dynamic";

export default async function OrganizationPortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const organization = await prisma.organization.findUnique({
    where: { slug: slug.toLowerCase() },
  });

  if (!organization) {
    notFound();
  }

  if (!organization.subdomainActive) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-12">
        <div className="max-w-2xl mx-auto rounded-3xl bg-white border border-orange-200 p-8 sm:p-10 text-center shadow-sm space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-sage-900 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
            <Globe className="w-3.5 h-3.5 text-sage-700" />
            {organization.slug}.eventscity.online
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {organization.name} Subdomain Pending Activation
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Organization subdomains are activated after creating an event under this organization
            and completing a <strong>2,000 XAF Growth Event</strong> (or higher) plan payment.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/create"
              className="px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
            >
              Create Event Under Organization
            </Link>
            <Link
              href="/pricing"
              className="px-5 py-2.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 text-xs font-bold"
            >
              View Plans
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const allEvents = await prisma.eventFlyer.findMany({
    where: {
      organizationId: organization.id,
      status: { in: [EventStatus.PUBLISHED, EventStatus.ONGOING, EventStatus.COMPLETED] },
      visibility: EventVisibility.PUBLIC,
    },
    orderBy: [{ startDate: "asc" }],
    include: {
      _count: {
        select: { rsvps: true, bookmarks: true, campaigns: true },
      },
    },
  });

  const now = new Date();
  const upcomingEvents = allEvents.filter(
    (e) => new Date(e.startDate) >= now && e.status !== EventStatus.COMPLETED
  );
  const pastEvents = allEvents
    .filter((e) => new Date(e.startDate) < now || e.status === EventStatus.COMPLETED)
    .reverse();

  const brandColor = organization.brandColor || "#3d5c3d";
  const secondaryColor = organization.secondaryColor || "#fed7aa";

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
      {/* Organization Hero */}
      <section
        style={{ backgroundColor: brandColor, borderColor: secondaryColor }}
        className="rounded-3xl text-white p-8 sm:p-12 shadow-lg border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="space-y-3 max-w-3xl">
          <div
            style={{ backgroundColor: secondaryColor }}
            className="inline-flex items-center gap-2 rounded-full text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider"
          >
            <Globe className="w-3.5 h-3.5" />
            {organization.slug}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            {organization.name}
          </h1>
          {organization.description && (
            <p className="text-sm sm:text-base text-white/95 leading-relaxed whitespace-pre-line max-w-2xl">
              {organization.description}
            </p>
          )}
          <div
            style={{ color: secondaryColor }}
            className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold"
          >
            <span>{upcomingEvents.length} Upcoming Events</span>
            <span>•</span>
            <span>{pastEvents.length} Past Events</span>
            {organization.websiteUrl && safeExternalHref(organization.websiteUrl, "") && (
              <>
                <span>•</span>
                <a
                  href={safeExternalHref(organization.websiteUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-white"
                >
                  {organization.websiteUrl}
                </a>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <CopyLinkButton
            kind="org"
            slug={organization.slug}
            subdomainActive={organization.subdomainActive}
            label="Copy Org Link"
            variant="dark"
          />
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Calendar className="w-6 h-6" style={{ color: brandColor }} />
            Upcoming Events ({upcomingEvents.length})
          </h2>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-orange-200 p-8 text-center text-sm font-medium text-slate-500">
            No upcoming events scheduled by {organization.name} yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {upcomingEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={{
                  ...ev,
                  startDate: ev.startDate.toISOString(),
                  endDate: ev.endDate ? ev.endDate.toISOString() : null,
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Past Events */}
      {pastEvents.length > 0 && (
        <section className="space-y-5 pt-4 border-t border-orange-200">
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <History className="w-6 h-6 text-sage-700" />
            Past Events ({pastEvents.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {pastEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={{
                  ...ev,
                  startDate: ev.startDate.toISOString(),
                  endDate: ev.endDate ? ev.endDate.toISOString() : null,
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
