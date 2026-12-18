import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    const payunit = getPayunitConfig();

    const plans = await prisma.pricingPlan.findMany({
      where: { isActive: true },
      orderBy: { amount: "asc" },
    });

    const transactions = sessionUser
      ? await prisma.paymentTransaction.findMany({
          where: { userId: sessionUser.id },
          orderBy: { createdAt: "desc" },
          take: 25,
          include: {
            event: {
              select: { id: true, title: true, slug: true },
            },
          },
        })
      : [];

    return NextResponse.json({
      plans,
      transactions,
      gateway: {
        provider: "PAYUNIT",
        mode: payunit.mode,
        paymentsEnabled: payunit.paymentsEnabled,
        configured: payunit.isConfigured,
      },
    });
  } catch (error) {
    console.error("GET /api/payments/history error:", error);
    return NextResponse.json(
      { error: "Failed to load billing history" },
      { status: 500 }
    );
  }
}
