import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canCheckIn, getEventWithAccess } from "@/lib/permissions";
import { EventWorkspaceClient } from "@/components/EventWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function EventWorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=/dashboard/events/${id}`);
  }

  const { event: baseEvent, access } = await getEventWithAccess(id, user.id, user.role);
  if (!baseEvent) {
    notFound();
  }
  if (!canCheckIn(access)) {
    redirect("/dashboard");
  }

  const [
    rsvps,
    speakers,
    sponsors,
    sessions,
    announcements,
    registrationFields,
    campaigns,
    ambassadors,
    auditLogs,
    linkedOrg,
  ] = await Promise.all([
    prisma.rsvp.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.speaker.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.sponsor.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.session.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.announcement.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.registrationField.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.campaign.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ambassador.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { registrationsCount: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { eventId: baseEvent.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { actor: { select: { name: true, email: true } } },
    }),
    baseEvent.organizationId
      ? prisma.organization.findUnique({
          where: { id: baseEvent.organizationId },
          select: {
            id: true,
            name: true,
            slug: true,
            subdomainActive: true,
            brandColor: true,
            secondaryColor: true,
          },
        })
      : Promise.resolve(null),
  ]);

  return (
    <EventWorkspaceClient
      initialTab={sp.tab}
      event={{
        id: baseEvent.id,
        slug: baseEvent.slug,
        title: baseEvent.title,
        tagline: baseEvent.tagline,
        description: baseEvent.description,
        category: baseEvent.category,
        status: baseEvent.status,
        format: baseEvent.format,
        visibility: baseEvent.visibility,
        startDate: baseEvent.startDate.toISOString(),
        endDate: baseEvent.endDate ? baseEvent.endDate.toISOString() : null,
        isOnline: baseEvent.isOnline,
        venueName: baseEvent.venueName,
        address: baseEvent.address,
        city: baseEvent.city,
        country: baseEvent.country,
        onlineUrl: baseEvent.onlineUrl,
        organizerName: baseEvent.organizerName,
        organizerEmail: baseEvent.organizerEmail,
        organizerPhone: baseEvent.organizerPhone,
        websiteUrl: baseEvent.websiteUrl,
        tags: baseEvent.tags,
        accentColor: baseEvent.accentColor,
        secondaryColor: baseEvent.secondaryColor,
        coverImageUrl: baseEvent.coverImageUrl,
        flyerDesignJson: baseEvent.flyerDesignJson,
        viewsCount: baseEvent.viewsCount,
        sharesCount: baseEvent.sharesCount,
        capacity: baseEvent.capacity,
        isFree: baseEvent.isFree,
        ticketPrice: baseEvent.ticketPrice,
        currency: baseEvent.currency,
        feeMode: baseEvent.feeMode,
        planCode: baseEvent.planCode,
        registrationOpen: baseEvent.registrationOpen,
        approvalRequired: baseEvent.approvalRequired,
        waitlistEnabled: baseEvent.waitlistEnabled,
        organization: linkedOrg,
      }}
      accessRole={access || "OWNER"}
      isSystemAdmin={user.role === "ADMIN"}
      initialRsvps={rsvps.map((r) => ({
        ...r,
        checkedInAt: r.checkedInAt ? r.checkedInAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }))}
      initialSpeakers={speakers}
      initialSponsors={sponsors}
      initialSessions={sessions}
      initialAnnouncements={announcements.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }))}
      initialFields={registrationFields}
      initialCampaigns={campaigns.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))}
      initialAmbassadors={ambassadors.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }))}
      initialAuditLogs={auditLogs.map((l) => ({
        id: l.id,
        action: l.action,
        target: l.target,
        actorName: l.actor?.name || "System",
        createdAt: l.createdAt.toISOString(),
      }))}
    />
  );
}
