import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const statusParam = (req.nextUrl.searchParams.get("status") || "ALL").toUpperCase();
    const q = (req.nextUrl.searchParams.get("q") || "").trim();

    const where: Prisma.EventWithdrawalWhereInput = {};
    if (statusParam === "PENDING" || statusParam === "COMPLETED" || statusParam === "REJECTED") {
      where.status = statusParam;
    }

    if (q) {
      where.OR = [
        { momoNumber: { contains: q, mode: "insensitive" } },
        { momoName: { contains: q, mode: "insensitive" } },
        { provider: { contains: q, mode: "insensitive" } },
        { requestedByName: { contains: q, mode: "insensitive" } },
        { requestedByEmail: { contains: q, mode: "insensitive" } },
        { event: { title: { contains: q, mode: "insensitive" } } },
        { event: { author: { email: { contains: q, mode: "insensitive" } } } },
      ];
    }

    const [withdrawals, pending, completed, rejected] = await Promise.all([
      prisma.eventWithdrawal.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        take: 200,
        include: {
          event: {
            select: {
              id: true,
              title: true,
              slug: true,
              currency: true,
              isFree: true,
              ticketPrice: true,
              organizerEmail: true,
              author: { select: { id: true, name: true, email: true } },
              organization: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.eventWithdrawal.count({ where: { status: "PENDING" } }),
      prisma.eventWithdrawal.count({ where: { status: "COMPLETED" } }),
      prisma.eventWithdrawal.count({ where: { status: "REJECTED" } }),
    ]);

    return NextResponse.json({
      withdrawals,
      counts: {
        pending,
        completed,
        rejected,
        total: pending + completed + rejected,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/withdrawals error:", error);
    return NextResponse.json({ error: "Failed to load withdrawal requests" }, { status: 500 });
  }
}
