import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LedgerEntryType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/permissions";
import { getCanonicalOrigin } from "@/lib/security";
import { sendWithdrawalAcceptedEmail } from "@/lib/email";

const patchSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT"]),
  adminNote: z.string().trim().max(500).optional(),
  payoutRef: z.string().trim().max(120).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const admin = auth.user!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid action payload" },
        { status: 400 }
      );
    }

    const { action, adminNote, payoutRef } = parsed.data;
    const nextStatus = action === "ACCEPT" ? "COMPLETED" : "REJECTED";
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.eventWithdrawal.findUnique({
        where: { id },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              slug: true,
              currency: true,
              organizerEmail: true,
              author: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });
      if (!existing) {
        return { kind: "not_found" as const };
      }
      if (existing.status !== "PENDING") {
        return { kind: "already_processed" as const, status: existing.status };
      }

      const lockResult = await tx.eventWithdrawal.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status: nextStatus,
          adminNote: adminNote || null,
          payoutRef: payoutRef || null,
          processedById: admin.id,
          processedAt: now,
        },
      });
      if (lockResult.count === 0) {
        return { kind: "already_processed" as const, status: existing.status };
      }

      if (action === "ACCEPT") {
        await tx.ledgerEntry.create({
          data: {
            eventId: existing.eventId,
            withdrawalId: existing.id,
            type: LedgerEntryType.WITHDRAWAL_DEBIT,
            amount: -Math.round(existing.amount),
            currency: existing.currency,
            description: `Payout via ${existing.provider} (${existing.momoNumber})${payoutRef ? ` Ref: ${payoutRef}` : ""}`,
          },
        });
      }

      const record = await tx.eventWithdrawal.findUnique({
        where: { id },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              slug: true,
              currency: true,
              organizerEmail: true,
              author: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      return { kind: "updated" as const, record };
    });

    if (updated.kind === "not_found") {
      return NextResponse.json({ error: "Withdrawal request not found" }, { status: 404 });
    }
    if (updated.kind === "already_processed") {
      return NextResponse.json(
        { error: `Withdrawal request already ${updated.status.toLowerCase()}` },
        { status: 409 }
      );
    }

    const withdrawal = updated.record!;

    await recordAuditLog({
      actorId: admin.id,
      eventId: withdrawal.eventId,
      action: action === "ACCEPT" ? "WITHDRAWAL_ACCEPTED" : "WITHDRAWAL_REJECTED",
      target: `${withdrawal.amount} ${withdrawal.currency} -> ${withdrawal.momoNumber} (${withdrawal.momoName})${adminNote ? ` | Note: ${adminNote}` : ""}`,
    });

    let emailSent = false;
    if (action === "ACCEPT") {
      const recipient =
        withdrawal.requestedByEmail ||
        withdrawal.event.author?.email ||
        withdrawal.event.organizerEmail ||
        "";
      if (recipient) {
        try {
          const dashboardUrl = `${getCanonicalOrigin(req)}/dashboard/events/${withdrawal.eventId}?tab=balance`;
          const res = await sendWithdrawalAcceptedEmail({
            to: recipient,
            eventTitle: withdrawal.event.title,
            amount: withdrawal.amount,
            currency: withdrawal.currency,
            provider: withdrawal.provider,
            momoNumber: withdrawal.momoNumber,
            momoName: withdrawal.momoName,
            adminNote: withdrawal.adminNote,
            dashboardUrl,
          });
          emailSent = res.ok;
        } catch (emailError) {
          console.error("Failed to send withdrawal confirmation email:", emailError);
        }
      }
    }

    return NextResponse.json({ withdrawal, emailSent });
  } catch (error) {
    console.error("PATCH /api/admin/withdrawals/[id] error:", error);
    return NextResponse.json({ error: "Failed to update withdrawal request" }, { status: 500 });
  }
}
