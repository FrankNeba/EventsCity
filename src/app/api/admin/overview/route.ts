import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { PAID_PLAN_CODES } from "@/lib/plans";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      usersCount,
      verifiedUsersCount,
      adminsCount,
      organizationsCount,
      activeSubdomainsCount,
      eventsCount,
      paidEventsCount,
      rsvpsCount,
      campaignsCount,
      planRevenueAgg,
      ticketRevenueAgg,
      visits30dCount,
      visitsAllTimeCount,
      countries30dRows,
      recentAuditLogs,
      pendingWithdrawalsCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { emailVerified: true } }),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.organization.count(),
      prisma.organization.count({ where: { subdomainActive: true } }),
      prisma.eventFlyer.count(),
      prisma.eventFlyer.count({ where: { planCode: { in: PAID_PLAN_CODES } } }),
      prisma.rsvp.count(),
      prisma.campaign.count(),
      prisma.paymentTransaction.aggregate({
        where: {
          status: PaymentStatus.SUCCESS,
          currency: "XAF",
          planCode: { not: "EVENT_TICKET" },
          provider: { notIn: ["ADMIN_BYPASS", "ADMIN_ADJUSTMENT"] },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: {
          status: PaymentStatus.SUCCESS,
          currency: "XAF",
          planCode: "EVENT_TICKET",
          provider: { notIn: ["ADMIN_BYPASS", "ADMIN_ADJUSTMENT"] },
        },
        _sum: { amount: true, platformFee: true, gatewayFee: true },
        _count: { _all: true },
      }),
      prisma.webVisit.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
      prisma.webVisit.count(),
      prisma.$queryRaw<Array<{ countries: bigint; unique_visitors: bigint }>>`
        SELECT
          COUNT(DISTINCT "countryCode")::bigint AS countries,
          COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors
        FROM "WebVisit"
        WHERE "createdAt" >= ${thirtyDaysAgo}
      `,
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          actor: { select: { id: true, name: true, email: true } },
          event: { select: { id: true, title: true, slug: true } },
        },
      }),
      prisma.eventWithdrawal.count({ where: { status: "PENDING" } }),
    ]);

    const planRevenueXaf = planRevenueAgg._sum.amount || 0;
    const ticketGmvXaf = ticketRevenueAgg._sum.amount || 0;
    const ticketPlatformMarginXaf =
      ticketRevenueAgg._sum.platformFee ?? Math.round(ticketGmvXaf * 0.03);
    const totalRevenueXaf = planRevenueXaf + ticketPlatformMarginXaf;

    return NextResponse.json({
      stats: {
        usersCount,
        verifiedUsersCount,
        adminsCount,
        organizationsCount,
        activeSubdomainsCount,
        eventsCount,
        paidEventsCount,
        rsvpsCount,
        campaignsCount,
        totalRevenueXaf,
        planRevenueXaf,
        ticketGmvXaf,
        ticketPlatformMarginXaf,
        paidTransactionsCount:
          (planRevenueAgg._count._all || 0) + (ticketRevenueAgg._count._all || 0),
        visits30dCount,
        visitsAllTimeCount,
        uniqueVisitors30d: Number(countries30dRows[0]?.unique_visitors || 0),
        countries30d: Number(countries30dRows[0]?.countries || 0),
        pendingWithdrawalsCount,
      },
      recentAuditLogs,
    });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}
