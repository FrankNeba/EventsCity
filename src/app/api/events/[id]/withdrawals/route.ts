import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCanonicalOrigin } from "@/lib/security";
import { sendWithdrawalRequestAdminEmail } from "@/lib/email";

const withdrawalSchema = z.object({
  amount: z.number().positive("Withdrawal amount must be greater than 0").max(100_000_000),
  momoNumber: z.string().trim().min(6, "MoMo number is required").max(40),
  momoName: z.string().trim().min(2, "MoMo account name is required").max(100),
  provider: z.string().trim().min(2).max(40).default("MTN MoMo"),
});

async function computeEventBalance(
  eventId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  const [rsvpAgg, withdrawalAgg, withdrawals] = await Promise.all([
    db.rsvp.aggregate({
      where: { eventId },
      _sum: { amountPaid: true },
    }),
    db.eventWithdrawal.aggregate({
      where: { eventId, status: { in: ["PENDING", "COMPLETED"] } },
      _sum: { amount: true },
    }),
    db.eventWithdrawal.findMany({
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
    if (access !== "OWNER" && access !== "ADMIN") {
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

    const limit = checkRateLimit(`withdrawals:${user.id}`, {
      limit: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Too many withdrawal requests. Please wait a moment.");
    }

    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (access !== "OWNER" && access !== "ADMIN") {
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

    // Atomic row-locked transaction prevents concurrent double-spend withdrawals
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "EventFlyer" WHERE id = ${event.id} FOR UPDATE`;
      const balance = await computeEventBalance(event.id, tx);

      if (amount > balance.availableBalance) {
        return {
          ok: false as const,
          availableBalance: balance.availableBalance,
        };
      }

      const withdrawal = await tx.eventWithdrawal.create({
        data: {
          eventId: event.id,
          amount,
          currency: event.currency,
          momoNumber,
          momoName,
          provider,
          status: "PENDING",
          requestedById: user.id,
          requestedByName: user.name || null,
          requestedByEmail: user.email,
        },
      });

      const updatedBalance = await computeEventBalance(event.id, tx);
      return {
        ok: true as const,
        withdrawal,
        updatedBalance,
      };
    });

    if (!txResult.ok) {
      return NextResponse.json(
        {
          error: `Requested amount exceeds available balance (${txResult.availableBalance.toLocaleString()} ${event.currency})`,
        },
        { status: 400 }
      );
    }

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "WITHDRAWAL_REQUESTED",
      target: `${amount} ${event.currency} -> ${momoNumber} (${momoName})`,
    });

    try {
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN" },
        select: { email: true },
      });
      const recipientSet = new Set<string>(
        admins.map((a) => a.email.trim()).filter(Boolean)
      );
      if (process.env.ADMIN_EMAIL?.trim()) {
        recipientSet.add(process.env.ADMIN_EMAIL.trim());
      }
      const adminUrl = `${getCanonicalOrigin(req)}/admin?tab=withdrawals`;
      await Promise.all(
        Array.from(recipientSet).map((to) =>
          sendWithdrawalRequestAdminEmail({
            to,
            eventTitle: event.title,
            amount,
            currency: event.currency,
            provider,
            momoNumber,
            momoName,
            requesterName: user.name || user.email,
            requesterEmail: user.email,
            adminUrl,
          })
        )
      );
    } catch (emailError) {
      console.error("Failed to send admin withdrawal notification email:", emailError);
    }

    return NextResponse.json(
      { withdrawal: txResult.withdrawal, currency: event.currency, ...txResult.updatedBalance },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/events/[id]/withdrawals error:", error);
    return NextResponse.json({ error: "Failed to submit withdrawal request" }, { status: 500 });
  }
}
