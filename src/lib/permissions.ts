import { OrganizationRole, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type EventAccessLevel =
  | "OWNER"
  | "ADMIN"
  | "MANAGER"
  | "PROMOTER"
  | "CHECKIN_STAFF"
  | "VIEWER";

export async function getEventWithAccess(
  eventIdOrSlug: string,
  userId?: string | null,
  userRole?: string | null
) {
  const event = await prisma.eventFlyer.findFirst({
    where: {
      OR: [{ id: eventIdOrSlug }, { slug: eventIdOrSlug }],
    },
  });

  if (!event) return { event: null, access: null as EventAccessLevel | null };

  if (userRole === "ADMIN") {
    return { event, access: "ADMIN" as EventAccessLevel };
  }

  if (userId && event.authorId === userId) {
    return { event, access: "OWNER" as EventAccessLevel };
  }

  if (userId && event.organizationId) {
    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: event.organizationId,
          userId,
        },
      },
    });
    if (membership) {
      return { event, access: membership.role as EventAccessLevel };
    }
  }

  if (userId) {
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    const invite = await prisma.eventInvite.findFirst({
      where: {
        eventId: event.id,
        status: "ACCEPTED",
        OR: [
          { acceptedById: userId },
          ...(userRecord?.email ? [{ email: userRecord.email.toLowerCase() }] : []),
        ],
      },
    });
    if (invite) {
      return {
        event,
        access: (invite.role === "ADMIN" ? "ADMIN" : "CHECKIN_STAFF") as EventAccessLevel,
      };
    }
  }

  return { event, access: null as EventAccessLevel | null };
}

export function canManageEvent(access: EventAccessLevel | null): boolean {
  return access === "OWNER" || access === "ADMIN" || access === "MANAGER";
}

export function canManageCampaigns(access: EventAccessLevel | null): boolean {
  return (
    access === "OWNER" ||
    access === "ADMIN" ||
    access === "MANAGER" ||
    access === "PROMOTER"
  );
}

export function canCheckIn(access: EventAccessLevel | null): boolean {
  return (
    access === "OWNER" ||
    access === "ADMIN" ||
    access === "MANAGER" ||
    access === "CHECKIN_STAFF"
  );
}

export function canViewAnalytics(access: EventAccessLevel | null): boolean {
  return access !== null;
}

export function canExportAttendees(access: EventAccessLevel | null): boolean {
  return access === "OWNER" || access === "ADMIN" || access === "MANAGER";
}

export function isOrgAdmin(role: OrganizationRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  eventId?: string | null;
  action: string;
  target: string;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        eventId: params.eventId || null,
        action: params.action,
        target: params.target,
        metadata: params.metadata ?? undefined,
      },
    });
  } catch (err) {
    console.error("AuditLog error:", err);
  }
}

export async function recordAnalyticsEvent(params: {
  eventId?: string | null;
  campaignId?: string | null;
  eventType: string;
  referralCode?: string | null;
  source?: string | null;
}) {
  try {
    await prisma.analyticsEvent.create({
      data: {
        eventId: params.eventId || null,
        campaignId: params.campaignId || null,
        eventType: params.eventType,
        referralCode: params.referralCode || null,
        source: params.source || null,
      },
    });
  } catch (err) {
    console.error("AnalyticsEvent error:", err);
  }
}
