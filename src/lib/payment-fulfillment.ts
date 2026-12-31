import crypto from "crypto";
import {
  EventStatus,
  LedgerEntryType,
  PaymentStatus,
  Prisma,
  RsvpStatus,
} from "@prisma/client";
import { prisma } from "./prisma";
import { planEnablesFeatured, planEnablesSubdomain } from "./plans";
import { sendTicketConfirmationEmail } from "./email";

export interface FinalizePaymentParams {
  transactionId: string;
  nextStatus: PaymentStatus;
  returnedAmount?: number;
  returnedCurrency?: string;
  paymentChannel?: string | null;
  rawWebhookPayload?: Record<string, unknown>;
  origin?: string;
}

export interface FinalizePaymentResult {
  ok: boolean;
  idempotent?: boolean;
  amountMismatch?: boolean;
  error?: string;
  transaction?: {
    id: string;
    transactionId: string;
    eventId: string | null;
    organizationId: string | null;
    planCode: string | null;
    amount: number;
    grossAmount: number | null;
    gatewayFee: number | null;
    platformFee: number | null;
    netOrganizerAmount: number | null;
    currency: string;
    provider: string;
    paymentChannel: string | null;
    status: PaymentStatus;
    paidAt: Date | null;
    createdAt: Date;
  };
  rsvp?: {
    id: string;
    referenceCode: string;
    ticketToken: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string | null;
    ticketCount: number;
    amountPaid: number;
    status: RsvpStatus;
    tickets: Array<{
      id: string;
      ticketNumber: number;
      ticketToken: string;
      referenceCode: string;
      holderName: string;
    }>;
  } | null;
}

/**
 * Create individual Ticket rows for an RSVP if they do not already exist.
 * Pass 1 reuses the RSVP's primary ticketToken & referenceCode for full backwards compatibility.
 */
export async function ensureTicketsForRsvp(
  db: Prisma.TransactionClient | typeof prisma,
  rsvp: {
    id: string;
    eventId: string;
    ticketTierId: string | null;
    ticketCount: number;
    ticketToken: string;
    referenceCode: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string | null;
  }
) {
  const existing = await db.ticket.findMany({
    where: { rsvpId: rsvp.id },
    orderBy: { ticketNumber: "asc" },
  });

  if (existing.length >= rsvp.ticketCount) {
    return existing;
  }

  const existingNumbers = new Set(existing.map((t) => t.ticketNumber));
  const toCreate: Prisma.TicketCreateManyInput[] = [];

  for (let i = 1; i <= rsvp.ticketCount; i++) {
    if (existingNumbers.has(i)) continue;
    const isFirst = i === 1;
    toCreate.push({
      rsvpId: rsvp.id,
      eventId: rsvp.eventId,
      ticketTierId: rsvp.ticketTierId,
      ticketNumber: i,
      ticketToken: isFirst
        ? rsvp.ticketToken
        : `TKT-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
      referenceCode: isFirst
        ? rsvp.referenceCode
        : `${rsvp.referenceCode}-${i}`,
      holderName: rsvp.guestName,
      holderEmail: rsvp.guestEmail,
      holderPhone: rsvp.guestPhone,
    });
  }

  if (toCreate.length > 0) {
    await db.ticket.createMany({ data: toCreate, skipDuplicates: true });
  }

  return db.ticket.findMany({
    where: { rsvpId: rsvp.id },
    orderBy: { ticketNumber: "asc" },
  });
}

/**
 * Unified, idempotent, row-locked payment finalization used by BOTH
 * POST /api/payments/webhook and GET /api/payments/verify.
 *
 * Guarantees:
 * 1. PostgreSQL row-level FOR UPDATE lock prevents concurrent double fulfillment.
 * 2. Strict amount & currency matching against gateway verification response.
 * 3. Atomic updates to PaymentTransaction, Rsvp, individual Tickets, LedgerEntry,
 *    EventFlyer plan/status, and Organization Pro entitlements.
 * 4. Post-commit ticket confirmation email with personal online join link.
 */
export async function finalizePaymentTransaction(
  params: FinalizePaymentParams
): Promise<FinalizePaymentResult> {
  const emailJobs: Array<() => Promise<void>> = [];

  const outcome = await prisma.$transaction(async (db) => {
    // True PostgreSQL row lock on PaymentTransaction
    await db.$executeRaw`SELECT id FROM "PaymentTransaction" WHERE "transactionId" = ${params.transactionId} FOR UPDATE`;

    const current = await db.paymentTransaction.findUnique({
      where: { transactionId: params.transactionId },
    });

    if (!current) {
      return { ok: false as const, error: "Transaction not found" };
    }

    // Already finalized as SUCCESS — strictly idempotent
    if (current.status === PaymentStatus.SUCCESS) {
      const meta = (current.metadata as Record<string, unknown> | null) || {};
      const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
      let rsvp = null;
      if (rsvpId) {
        const found = await db.rsvp.findUnique({
          where: { id: rsvpId },
          include: { tickets: { orderBy: { ticketNumber: "asc" } } },
        });
        if (found) {
          const tickets =
            found.tickets.length >= found.ticketCount
              ? found.tickets
              : await ensureTicketsForRsvp(db, found);
          rsvp = { ...found, tickets };
        }
      }
      return {
        ok: true as const,
        idempotent: true,
        transaction: current,
        rsvp,
      };
    }

    // Enforce amount & currency match whenever gateway provides them on SUCCESS
    if (params.nextStatus === PaymentStatus.SUCCESS) {
      if (
        typeof params.returnedAmount === "number" &&
        Math.abs(params.returnedAmount - current.amount) > 1
      ) {
        console.error("SECURITY: PayUnit amount mismatch", {
          transactionId: current.transactionId,
          expected: current.amount,
          returned: params.returnedAmount,
        });
        await db.paymentTransaction.update({
          where: { id: current.id },
          data: {
            status: PaymentStatus.FAILED,
            rawWebhookPayload: (params.rawWebhookPayload || {
              error: "AMOUNT_MISMATCH",
              expected: current.amount,
              returned: params.returnedAmount,
            }) as Prisma.InputJsonValue,
          },
        });
        return {
          ok: false as const,
          amountMismatch: true,
          error: "Payment amount mismatch detected and rejected.",
        };
      }

      if (
        params.returnedCurrency &&
        params.returnedCurrency.toUpperCase() !== current.currency.toUpperCase()
      ) {
        console.error("SECURITY: PayUnit currency mismatch", {
          transactionId: current.transactionId,
          expected: current.currency,
          returned: params.returnedCurrency,
        });
        return {
          ok: false as const,
          amountMismatch: true,
          error: "Payment currency mismatch detected and rejected.",
        };
      }
    }

    const updatedTx = await db.paymentTransaction.update({
      where: { id: current.id },
      data: {
        status: params.nextStatus,
        paymentChannel: params.paymentChannel || current.paymentChannel,
        ...(params.rawWebhookPayload
          ? { rawWebhookPayload: params.rawWebhookPayload as Prisma.InputJsonValue }
          : {}),
        paidAt:
          params.nextStatus === PaymentStatus.SUCCESS
            ? current.paidAt || new Date()
            : current.paidAt,
      },
    });

    const meta = (current.metadata as Record<string, unknown> | null) || {};
    const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
    let finalizedRsvp = null;

    if (params.nextStatus === PaymentStatus.SUCCESS) {
      if (rsvpId) {
        // 1. Paid Event Ticket Fulfillment
        const existingRsvp = await db.rsvp.findUnique({
          where: { id: rsvpId },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                slug: true,
                startDate: true,
                isOnline: true,
                format: true,
                venueName: true,
                city: true,
                organizerName: true,
                approvalRequired: true,
              },
            },
          },
        });

        if (existingRsvp) {
          const approvalRequired = Boolean(
            meta.approvalRequired ?? existingRsvp.event.approvalRequired
          );
          const targetStatus = approvalRequired
            ? RsvpStatus.PENDING
            : RsvpStatus.CONFIRMED;

          const updatedRsvp = await db.rsvp.update({
            where: { id: existingRsvp.id },
            data: {
              amountPaid: current.amount,
              currency: current.currency,
              status: targetStatus,
              expiresAt: null,
            },
          });

          const tickets = await ensureTicketsForRsvp(db, updatedRsvp);

          // Double-entry ledger entries (idempotent check by transactionId)
          const existingLedgerCount = await db.ledgerEntry.count({
            where: { transactionId: current.id },
          });

          if (existingLedgerCount === 0 && current.eventId) {
            const gross = current.grossAmount ?? current.amount;
            const gwFee = current.gatewayFee ?? Math.round(gross * 0.05);
            const platFee =
              current.platformFee ??
              Math.max(0, Math.round(gross * 0.08) - gwFee);

            await db.ledgerEntry.createMany({
              data: [
                {
                  eventId: current.eventId,
                  transactionId: current.id,
                  type: LedgerEntryType.TICKET_SALE_GROSS,
                  amount: gross,
                  currency: current.currency,
                  description: `Ticket sale (${updatedRsvp.ticketCount} pass) — ${updatedRsvp.referenceCode}`,
                },
                ...(gwFee > 0
                  ? [
                      {
                        eventId: current.eventId,
                        transactionId: current.id,
                        type: LedgerEntryType.GATEWAY_FEE,
                        amount: -gwFee,
                        currency: current.currency,
                        description: "Mobile Money payment processor fee (5%)",
                      },
                    ]
                  : []),
                ...(platFee > 0
                  ? [
                      {
                        eventId: current.eventId,
                        transactionId: current.id,
                        type: LedgerEntryType.PLATFORM_FEE,
                        amount: -platFee,
                        currency: current.currency,
                        description: "EventsCity ticketing platform fee",
                      },
                    ]
                  : []),
              ],
            });
          }

          finalizedRsvp = { ...updatedRsvp, tickets };

          // Queue confirmation email post-commit
          if (
            updatedRsvp.guestEmail &&
            !updatedRsvp.guestEmail.endsWith("@phone.eventscity.local")
          ) {
            const origin = (
              params.origin ||
              process.env.NEXT_PUBLIC_APP_URL ||
              "https://eventscity.online"
            ).replace(/\/+$/, "");
            const isOnlineOrHybrid =
              existingRsvp.event.isOnline ||
              existingRsvp.event.format === "VIRTUAL" ||
              existingRsvp.event.format === "HYBRID";

            emailJobs.push(async () => {
              await sendTicketConfirmationEmail({
                to: updatedRsvp.guestEmail,
                guestName: updatedRsvp.guestName,
                eventTitle: existingRsvp.event.title,
                eventDate: existingRsvp.event.startDate.toLocaleString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                }),
                eventLocation: existingRsvp.event.isOnline
                  ? "Online Event (Private Check-In Link Below)"
                  : [existingRsvp.event.venueName, existingRsvp.event.city]
                      .filter(Boolean)
                      .join(", ") || "Venue TBA",
                referenceCode: updatedRsvp.referenceCode,
                ticketToken: tickets[0]?.ticketToken || updatedRsvp.ticketToken,
                ticketCount: updatedRsvp.ticketCount,
                amountPaid: current.amount,
                currency: current.currency,
                eventUrl: `${origin}/events/${existingRsvp.event.slug}`,
                joinUrl: isOnlineOrHybrid
                  ? `${origin}/join/${encodeURIComponent(
                      tickets[0]?.ticketToken || updatedRsvp.ticketToken
                    )}`
                  : null,
              });
            });
          }
        }
      } else if (current.planCode === "ORG_PRO_MONTHLY" && current.organizationId) {
        // 2. Organization Pro Monthly Subscription (10,000 XAF / month)
        const org = await db.organization.findUnique({
          where: { id: current.organizationId },
          select: { id: true, proExpiresAt: true },
        });
        if (org) {
          const baseDate =
            org.proExpiresAt && org.proExpiresAt.getTime() > Date.now()
              ? org.proExpiresAt
              : new Date();
          const nextExpiry = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
          await db.organization.update({
            where: { id: org.id },
            data: {
              proExpiresAt: nextExpiry,
              subdomainActive: true,
            },
          });
        }
      } else if (
        current.eventId &&
        current.planCode &&
        current.planCode !== "EVENT_TICKET"
      ) {
        // 3. Per-Event Plan / Boost Activation
        const ev = await db.eventFlyer.findUnique({
          where: { id: current.eventId },
          select: { id: true, status: true, organizationId: true },
        });
        if (ev) {
          await db.eventFlyer.update({
            where: { id: ev.id },
            data: {
              planCode: current.planCode,
              ...(planEnablesFeatured(current.planCode) ? { isFeatured: true } : {}),
              // Automatically publish DRAFT events once paid
              ...(ev.status === EventStatus.DRAFT
                ? { status: EventStatus.PUBLISHED }
                : {}),
            },
          });
          if (planEnablesSubdomain(current.planCode) && ev.organizationId) {
            await db.organization.update({
              where: { id: ev.organizationId },
              data: { subdomainActive: true },
            });
          }
        }
      }
    } else if (
      params.nextStatus === PaymentStatus.FAILED ||
      params.nextStatus === PaymentStatus.CANCELLED ||
      params.nextStatus === PaymentStatus.EXPIRED
    ) {
      // Release seat reservation if unpaid RSVP failed/expired
      if (rsvpId) {
        await db.rsvp.updateMany({
          where: {
            id: rsvpId,
            amountPaid: 0,
            status: RsvpStatus.PENDING,
          },
          data: {
            status: RsvpStatus.CANCELLED,
            expiresAt: null,
          },
        });
      }
    }

    return {
      ok: true as const,
      idempotent: false,
      transaction: updatedTx,
      rsvp: finalizedRsvp,
    };
  });

  if (outcome.ok && emailJobs.length > 0) {
    for (const job of emailJobs) {
      job().catch((err: unknown) =>
        console.error("Post-payment ticket email failed:", err)
      );
    }
  }

  return outcome;
}
