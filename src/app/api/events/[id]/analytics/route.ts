import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canViewAnalytics, getEventWithAccess } from "@/lib/permissions";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canViewAnalytics(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [rsvpGroups, checkedInCount, campaigns, ambassadors, auditLogs] = await Promise.all([
      prisma.rsvp.groupBy({
        by: ["status"],
        where: { eventId: event.id },
        _count: { _all: true },
        _sum: { ticketCount: true },
      }),
      prisma.rsvp.count({
        where: { eventId: event.id, checkedInAt: { not: null } },
      }),
      prisma.campaign.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ambassador.findMany({
        where: { eventId: event.id },
        orderBy: { registrationsCount: "desc" },
      }),
      prisma.auditLog.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          actor: { select: { name: true, email: true } },
        },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      CONFIRMED: 0,
      APPROVED: 0,
      PENDING: 0,
      WAITLISTED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    };

    let totalRegistrations = 0;
    let totalTickets = 0;
    for (const g of rsvpGroups) {
      statusCounts[g.status] = g._count._all;
      totalRegistrations += g._count._all;
      if (g.status === "CONFIRMED" || g.status === "APPROVED") {
        totalTickets += g._sum.ticketCount || 0;
      }
    }

    const campaignTotals = campaigns.reduce(
      (acc, c) => ({
        views: acc.views + c.viewsCount,
        generations: acc.generations + c.generationsCount,
        downloads: acc.downloads + c.downloadsCount,
      }),
      { views: 0, generations: 0, downloads: 0 }
    );

    return NextResponse.json({
      analytics: {
        viewsCount: event.viewsCount,
        sharesCount: event.sharesCount,
        totalRegistrations,
        totalTickets,
        checkedInCount,
        statusCounts,
        campaignTotals,
        campaigns,
        ambassadors,
        auditLogs,
      },
    });
  } catch (error) {
    console.error("GET /api/events/[id]/analytics error:", error);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
