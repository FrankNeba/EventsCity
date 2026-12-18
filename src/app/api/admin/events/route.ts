import { NextRequest, NextResponse } from "next/server";
import { EventStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { PAID_PLAN_CODES } from "@/lib/plans";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const statusFilter = searchParams.get("status") || "ALL";
    const planFilter = searchParams.get("planCode") || "ALL";
    const paidOnly = searchParams.get("paidOnly") === "true";
    const rawPage = Number(searchParams.get("page") || 1);
    const rawPageSize = Number(searchParams.get("pageSize") || 25);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const pageSize = Number.isFinite(rawPageSize)
      ? Math.max(1, Math.min(Math.floor(rawPageSize), 50))
      : 25;

    const where: Prisma.EventFlyerWhereInput = {};
    if (
      statusFilter !== "ALL" &&
      Object.values(EventStatus).includes(statusFilter as EventStatus)
    ) {
      where.status = statusFilter as EventStatus;
    }
    if (planFilter !== "ALL") {
      where.planCode = planFilter;
    } else if (paidOnly) {
      where.planCode = { in: PAID_PLAN_CODES };
    }
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { organizerName: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { author: { email: { contains: q, mode: "insensitive" } } },
        { author: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [total, events, pricingPlans, planDistribution, recentTransactions] =
      await Promise.all([
        prisma.eventFlyer.count({ where }),
        prisma.eventFlyer.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: {
            author: {
              select: { id: true, name: true, email: true, role: true },
            },
            organization: {
              select: { id: true, name: true, slug: true, subdomainActive: true },
            },
            _count: {
              select: { rsvps: true, campaigns: true, bookmarks: true },
            },
            payments: {
              orderBy: { createdAt: "desc" },
              take: 8,
              select: {
                id: true,
                transactionId: true,
                planCode: true,
                amount: true,
                currency: true,
                provider: true,
                paymentChannel: true,
                status: true,
                paidAt: true,
                createdAt: true,
              },
            },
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
        prisma.eventFlyer.groupBy({
          by: ["planCode"],
          _count: { _all: true },
        }),
        prisma.paymentTransaction.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            transactionId: true,
            planCode: true,
            amount: true,
            currency: true,
            provider: true,
            paymentChannel: true,
            status: true,
            paidAt: true,
            createdAt: true,
            user: { select: { id: true, name: true, email: true } },
            event: { select: { id: true, title: true, slug: true, planCode: true } },
          },
        }),
      ]);

    const paidRevenueAgg = await prisma.paymentTransaction.aggregate({
      where: {
        status: PaymentStatus.SUCCESS,
        provider: { notIn: ["ADMIN_BYPASS", "ADMIN_ADJUSTMENT"] },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });

    return NextResponse.json({
      events: events.map((ev) => ({
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        tagline: ev.tagline,
        category: ev.category,
        format: ev.format,
        visibility: ev.visibility,
        status: ev.status,
        planCode: ev.planCode,
        isFeatured: ev.isFeatured,
        isFree: ev.isFree,
        ticketPrice: ev.ticketPrice,
        currency: ev.currency,
        capacity: ev.capacity,
        startDate: ev.startDate,
        endDate: ev.endDate,
        venueName: ev.venueName,
        city: ev.city,
        country: ev.country,
        isOnline: ev.isOnline,
        organizerName: ev.organizerName,
        organizerEmail: ev.organizerEmail,
        viewsCount: ev.viewsCount,
        sharesCount: ev.sharesCount,
        createdAt: ev.createdAt,
        author: ev.author,
        organization: ev.organization,
        counts: ev._count,
        payments: ev.payments,
      })),
      pricingPlans,
      planDistribution: planDistribution.map((d) => ({
        planCode: d.planCode,
        count: d._count._all,
      })),
      recentTransactions,
      revenueSummary: {
        totalRevenueXaf: paidRevenueAgg._sum.amount || 0,
        successfulTransactions: paidRevenueAgg._count._all || 0,
      },
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/events error:", error);
    return NextResponse.json({ error: "Failed to load admin events" }, { status: 500 });
  }
}
