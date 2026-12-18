import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const [
      usersCount,
      organizationsCount,
      eventsCount,
      rsvpsCount,
      campaignsCount,
      recentEvents,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.organization.count(),
      prisma.eventFlyer.count(),
      prisma.rsvp.count(),
      prisma.campaign.count(),
      prisma.eventFlyer.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          format: true,
          city: true,
          organizerName: true,
          viewsCount: true,
          createdAt: true,
          _count: { select: { rsvps: true, campaigns: true } },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          actor: { select: { name: true, email: true } },
          event: { select: { title: true, slug: true } },
        },
      }),
    ]);

    return NextResponse.json({
      stats: {
        usersCount,
        organizationsCount,
        eventsCount,
        rsvpsCount,
        campaignsCount,
      },
      recentEvents,
      recentAuditLogs,
    });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}
