import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";

const withdrawalSchema = z.object({
  amount: z.number().positive("Withdrawal amount must be greater than 0"),
  momoNumber: z.string().trim().min(6, "MoMo number is required").max(40),
  momoName: z.string().trim().min(2, "MoMo account name is required").max(100),
  provider: z.string().trim().min(2).max(40).default("MTN MoMo"),
});

async function computeEventBalance(eventId: string) {
  const [rsvpAgg, withdrawalAgg, withdrawals] = await Promise.all([
    prisma.rsvp.aggregate({
      where: { eventId },
      _sum: { amountPaid: true },
    }),
    prisma.eventWithdrawal.aggregate({
      where: { eventId, status: { in: ["PENDING", "COMPLETED"] } },
      _sum: { amount: true },
    }),
    prisma.eventWithdrawal.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const grossCollected = rsvpAgg._sum.amountPaid || 0;
  const platformFee = Math.round(grossCollected * 0.08);
  const netEarnings = Math.max(0, grossCollected - platformFee);
  const totalWithdrawn = withdrawalAgg._sum.amount || 0;
  const availableBalance = Math.max(0, netEarnings - totalWithdrawn);
  return {
    grossCollected,
    platformFee,
    totalCollected: netEarnings,
    totalWithdrawn,
    availableBalance,
    withdrawals,
  };
}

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
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const balance = await computeEventBalance(event.id);
    return NextResponse.json({
      currency: event.currency,
      ...balance,
    });
  } catch (error) {
    console.error("GET /api/events/[id]/withdrawals error:", error);
    return NextResponse.json({ error: "Failed to load event balance" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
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
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = withdrawalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid withdrawal details" },
        { status: 400 }
      );
    }

    const { amount, momoNumber, momoName, provider } = parsed.data;
    const balance = await computeEventBalance(event.id);

    if (amount > balance.availableBalance) {
      return NextResponse.json(
        {
          error: `Requested amount exceeds available balance (${balance.availableBalance.toLocaleString()} ${event.currency})`,
        },
        { status: 400 }
      );
    }

    const withdrawal = await prisma.eventWithdrawal.create({
      data: {
        eventId: event.id,
        amount,
        currency: event.currency,
        momoNumber,
        momoName,
        provider,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "WITHDRAWAL_REQUESTED",
      target: `${amount} ${event.currency} -> ${momoNumber} (${momoName})`,
    });

    const updatedBalance = await computeEventBalance(event.id);
    return NextResponse.json(
      { withdrawal, currency: event.currency, ...updatedBalance },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/events/[id]/withdrawals error:", error);
    return NextResponse.json({ error: "Failed to submit withdrawal request" }, { status: 500 });
  }
}
