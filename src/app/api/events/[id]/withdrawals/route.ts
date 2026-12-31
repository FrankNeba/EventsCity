import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LedgerEntryType, Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCanonicalOrigin } from "@/lib/security";
import { sendWithdrawalRequestAdminEmail } from "@/lib/email";
import { isEscrowReleased } from "@/lib/entitlements";

const MIN_WITHDRAWAL_XAF = 1000;

const withdrawalSchema = z.object({
  amount: z.number().positive("Withdrawal amount must be greater than 0").max(100_000_000),
  momoNumber: z
    .string()
    .trim()
    .min(9, "Enter a valid Mobile Money number (e.g. 67XXXXXXX or +237 6XXXXXXXX)")
    .max(25)
    .regex(/^[+\d\s()-]+$/, "Mobile Money number must contain digits only"),
  momoName: z.string().trim().min(2, "MoMo account name is required").max(100),
  provider: z.string().trim().min(2).max(40).default("MTN MoMo"),
});

async function computeEventBalance(
  event: { id: string; startDate: Date; currency: string },
  db: Prisma.TransactionClient | typeof prisma = prisma
) {
  const [ledgerRows, rsvpAgg, withdrawalAgg, withdrawals] = await Promise.all([
    db.ledgerEntry.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    // Fallback for legacy RSVPs settled prior to LedgerEntry rollout
    db.rsvp.aggregate({
      where: {
        eventId: event.id,
        status: { in: [RsvpStatus.CONFIRMED, RsvpStatus.APPROVED] },
      },
      _sum: { amountPaid: true },
    }),
    db.eventWithdrawal.aggregate({
      where: { eventId: event.id, status: { in: ["PENDING", "COMPLETED"] } },
      _sum: { amount: true },
    }),
    db.eventWithdrawal.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  let grossCollected = 0;
  let gatewayFees = 0;
  let platformFees = 0;
  let refundsTotal = 0;

  if (ledgerRows.length > 0) {
    for (const entry of ledgerRows) {
      if (entry.type === LedgerEntryType.TICKET_SALE_GROSS) {
        grossCollected += entry.amount;
      } else if (entry.type === LedgerEntryType.GATEWAY_FEE) {
        gatewayFees += Math.abs(entry.amount);
      } else if (entry.type === LedgerEntryType.PLATFORM_FEE) {
        platformFees += Math.abs(entry.amount);
      } else if (entry.type === LedgerEntryType.REFUND_DEBIT) {
        refundsTotal += Math.abs(entry.amount);
      }
    }
  } else {
    grossCollected = Math.round(rsvpAgg._sum.amountPaid || 0);
    gatewayFees = Math.round(grossCollected * 0.05);
    platformFees = Math.max(0, Math.round(grossCollected * 0.08) - gatewayFees);
  }

  const totalFees = gatewayFees + platformFees;
  const netEarnings = Math.max(0, grossCollected - totalFees - refundsTotal);
  const totalWithdrawn = Math.round(withdrawalAgg._sum.amount || 0);
  const escrow = isEscrowReleased(event);

  const rawRemaining = Math.max(0, netEarnings - totalWithdrawn);
  const escrowHeld = escrow.released ? 0 : rawRemaining;
  const availableBalance = escrow.released ? rawRemaining : 0;

  return {
    grossCollected,
    gatewayFee: gatewayFees,
    platformFee: totalFees,
    eventsCityFee: platformFees,
    totalCollected: netEarnings,
    totalWithdrawn,
    escrowHeld,
    escrowReleased: escrow.released,
    escrowReleaseAt: escrow.releaseAt.toISOString(),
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

    const balance = await computeEventBalance(event);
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
    const roundedAmount = Math.round(amount);
    if (event.currency === "XAF" && roundedAmount < MIN_WITHDRAWAL_XAF) {
      return NextResponse.json(
        { error: `Minimum withdrawal amount is ${MIN_WITHDRAWAL_XAF.toLocaleString()} XAF.` },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "EventFlyer" WHERE id = ${event.id} FOR UPDATE`;
      const balance = await computeEventBalance(event, tx);

      // Enforce 24h post-event escrow hold for non-admin organizers
      const effectiveAvailable =
        user.role === "ADMIN"
          ? Math.max(balance.availableBalance, balance.escrowHeld)
          : balance.availableBalance;

      if (!balance.escrowReleased && user.role !== "ADMIN") {
        return {
          ok: false as const,
          reason: "ESCROW" as const,
          releaseAt: balance.escrowReleaseAt,
          availableBalance: 0,
        };
      }

      if (roundedAmount > effectiveAvailable) {
        return {
          ok: false as const,
          reason: "INSUFFICIENT" as const,
          availableBalance: effectiveAvailable,
        };
      }

      const withdrawal = await tx.eventWithdrawal.create({
        data: {
          eventId: event.id,
          amount: roundedAmount,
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

      const updatedBalance = await computeEventBalance(event, tx);
      return {
        ok: true as const,
        withdrawal,
        updatedBalance,
      };
    });

    if (!txResult.ok) {
      if (txResult.reason === "ESCROW") {
        return NextResponse.json(
          {
            error: `Ticket funds are held safely in escrow until ${new Date(
              txResult.releaseAt
            ).toLocaleString()} (24 hours after event start).`,
          },
          { status: 400 }
        );
      }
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
      target: `${roundedAmount} ${event.currency} -> ${momoNumber} (${momoName})`,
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
            amount: roundedAmount,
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
