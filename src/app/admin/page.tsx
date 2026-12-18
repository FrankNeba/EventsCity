import { redirect } from "next/navigation";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { PAID_PLAN_CODES } from "@/lib/plans";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

async function loadAdminDashboardData() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  return Promise.all([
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
        provider: { notIn: ["ADMIN_BYPASS", "ADMIN_ADJUSTMENT"] },
      },
      _sum: { amount: true },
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
    prisma.pricingPlan.findMany({
      where: { isActive: true },
      orderBy: { amount: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        amount: true,
        currency: true,
        features: true,
      },
    }),
    prisma.eventWithdrawal.count({ where: { status: "PENDING" } }),
  ]);
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const sp = searchParams ? await searchParams : undefined;
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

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
    revenueAgg,
    visits30dCount,
    visitsAllTimeCount,
    countries30dRows,
    recentLogs,
    pricingPlans,
    pendingWithdrawalsCount,
  ] = await loadAdminDashboardData();

  return (
    <AdminDashboardClient
      currentAdminId={user.id}
      currentAdminName={user.name}
      initialTab={sp?.tab === "withdrawals" ? "withdrawals" : "analytics"}
      initialStats={{
        usersCount,
        verifiedUsersCount,
        adminsCount,
        organizationsCount,
        activeSubdomainsCount,
        eventsCount,
        paidEventsCount,
        rsvpsCount,
        campaignsCount,
        totalRevenueXaf: revenueAgg._sum.amount || 0,
        paidTransactionsCount: revenueAgg._count._all || 0,
        visits30dCount,
        visitsAllTimeCount,
        uniqueVisitors30d: Number(countries30dRows[0]?.unique_visitors || 0),
        countries30d: Number(countries30dRows[0]?.countries || 0),
        pendingWithdrawalsCount,
      }}
      initialAuditLogs={recentLogs.map((l) => ({
        id: l.id,
        action: l.action,
        target: l.target,
        metadata: l.metadata,
        createdAt: l.createdAt.toISOString(),
        actor: l.actor,
        event: l.event,
      }))}
      initialPricingPlans={pricingPlans}
    />
  );
}
