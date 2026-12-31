import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { PaymentStatus, Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canCheckIn, getEventWithAccess, recordAnalyticsEvent } from "@/lib/permissions";
import { getPayunitCallbackOrigin, initializePayunitGateway } from "@/lib/payunit";
import { calculateTicketFees } from "@/lib/fees";
import { isOrganizationProActive } from "@/lib/plans";
import { ensureTicketsForRsvp } from "@/lib/payment-fulfillment";
import { sendTicketConfirmationEmail } from "@/lib/email";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const SEAT_HOLD_MINUTES = 15;

const rsvpSchema = z
  .object({
    guestName: z.string().trim().min(2, "Please enter your full name").max(100),
    guestEmail: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .toLowerCase()
      .optional()
      .nullable()
      .or(z.literal("")),
    guestPhone: z.string().trim().max(40).optional().nullable(),
    ticketTierId: z.string().trim().optional().nullable(),
    ticketCount: z.number().int().min(1).max(10).default(1),
    notes: z.string().trim().max(300).optional().nullable(),
    customAnswers: z.record(z.string(), z.union([z.string(), z.boolean()])).optional(),
    consentGiven: z.boolean().default(true),
    referralCode: z.string().trim().max(40).optional().nullable(),
  })
  .refine(
    (d) => Boolean((d.guestEmail && d.guestEmail.trim()) || (d.guestPhone && d.guestPhone.trim().length >= 6)),
    { message: "Please provide your WhatsApp/phone number or email address" }
  );

function normalizeContactEmail(email?: string | null, phone?: string | null): {
  resolvedEmail: string;
  hasRealEmail: boolean;
} {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (cleanEmail) {
    return { resolvedEmail: cleanEmail, hasRealEmail: true };
  }
  const digits = (phone || "").replace(/\D/g, "");
  return {
    resolvedEmail: `${digits || crypto.randomBytes(4).toString("hex")}@phone.eventscity.local`,
    hasRealEmail: false,
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { event, access } = await getEventWithAccess(id, sessionUser.id, sessionUser.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canCheckIn(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const rsvps = await prisma.rsvp.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      include: {
        ticketTier: { select: { id: true, name: true, price: true } },
        tickets: {
          orderBy: { ticketNumber: "asc" },
          select: {
            id: true,
            ticketNumber: true,
            ticketToken: true,
            referenceCode: true,
            checkedInAt: true,
            checkInGate: true,
            attendanceVerifiedAt: true,
            certificateCode: true,
          },
        },
      },
    });

    return NextResponse.json({ rsvps });
  } catch (error) {
    console.error("GET /api/events/[id]/rsvp error:", error);
    return NextResponse.json({ error: "Failed to load registrations" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`rsvp:ip:${ip}`, {
      limit: 30,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate, "Too many registration attempts. Please try again shortly.");
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = rsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    const {
      guestName,
      guestEmail,
      guestPhone,
      ticketTierId,
      ticketCount,
      notes,
      customAnswers,
      consentGiven,
      referralCode,
    } = parsed.data;

    const { resolvedEmail, hasRealEmail } = normalizeContactEmail(guestEmail, guestPhone);
    const rawIdemKey = req.headers.get("idempotency-key")?.trim();
    const idempotencyKey =
      rawIdemKey && rawIdemKey.length <= 120
        ? `rsvp:${id}:${resolvedEmail}:${rawIdemKey}`
        : null;

    if (idempotencyKey) {
      const existingTx = await prisma.paymentTransaction.findUnique({
        where: { idempotencyKey },
      });
      if (existingTx && existingTx.checkoutUrl) {
        const meta = (existingTx.metadata as Record<string, unknown> | null) || {};
        const rsvpId = typeof meta.rsvpId === "string" ? meta.rsvpId : null;
        const rsvp = rsvpId
          ? await prisma.rsvp.findUnique({
              where: { id: rsvpId },
              include: { tickets: { orderBy: { ticketNumber: "asc" } } },
            })
          : null;
        return NextResponse.json({
          idempotent: true,
          requiresPayment: existingTx.status === PaymentStatus.PENDING,
          transactionId: existingTx.transactionId,
          checkoutUrl: existingTx.checkoutUrl,
          simulated: existingTx.payunitTransactionId?.startsWith("PU_SIM_") ?? false,
          rsvp,
        });
      }
    }

    const now = new Date();
    const holdUntil = new Date(now.getTime() + SEAT_HOLD_MINUTES * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      const event = await tx.eventFlyer.findFirst({
        where: { OR: [{ id }, { slug: id }] },
        include: {
          organization: { select: { proExpiresAt: true, subdomainActive: true } },
          ticketTiers: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        },
      });
      if (!event) {
        return { kind: "NOT_FOUND" as const };
      }

      // Lock event row so concurrent RSVPs cannot oversell capacity
      await tx.$executeRaw`SELECT id FROM "EventFlyer" WHERE id = ${event.id} FOR UPDATE`;

      if (event.status === "CANCELLED") {
        return { kind: "CANCELLED" as const };
      }
      if (event.status === "DRAFT") {
        return { kind: "CLOSED" as const };
      }
      const eventCutoff = event.endDate ?? event.startDate;
      if (event.status === "COMPLETED" || eventCutoff < now) {
        return { kind: "ENDED" as const };
      }
      if (!event.registrationOpen) {
        return { kind: "CLOSED" as const };
      }

      // Resolve selected tier (if event uses multi-tier tickets)
      let selectedTier = null;
      if (event.ticketTiers.length > 0) {
        selectedTier = ticketTierId
          ? event.ticketTiers.find((t) => t.id === ticketTierId) || null
          : event.ticketTiers[0];
        if (ticketTierId && !selectedTier) {
          return { kind: "INVALID_TIER" as const };
        }
      }

      const unitPrice = selectedTier
        ? selectedTier.price
        : event.isFree
        ? 0
        : Math.round(event.ticketPrice);
      const currency = selectedTier?.currency || event.currency || "XAF";
      const isPaidEvent = unitPrice > 0;

      // Expire stale pending paid seat holds before checking capacity
      await tx.rsvp.updateMany({
        where: {
          eventId: event.id,
          status: RsvpStatus.PENDING,
          amountPaid: 0,
          expiresAt: { lt: now },
        },
        data: { status: RsvpStatus.CANCELLED, expiresAt: null },
      });

      const existing = await tx.rsvp.findUnique({
        where: {
          eventId_guestEmail: {
            eventId: event.id,
            guestEmail: resolvedEmail,
          },
        },
        include: { tickets: { orderBy: { ticketNumber: "asc" } } },
      });

      if (existing) {
        const isRetryableUnpaid =
          isPaidEvent &&
          existing.amountPaid === 0 &&
          (existing.status === RsvpStatus.PENDING || existing.status === RsvpStatus.CANCELLED);
        if (!isRetryableUnpaid) {
          return { kind: "ALREADY_REGISTERED" as const };
        }
      }

      // Count CONFIRMED, APPROVED, and unexpired PENDING paid holds
      const [activeTicketSum, tierTicketSum] = await Promise.all([
        tx.rsvp.aggregate({
          where: {
            eventId: event.id,
            ...(existing ? { id: { not: existing.id } } : {}),
            OR: [
              { status: { in: [RsvpStatus.CONFIRMED, RsvpStatus.APPROVED] } },
              {
                status: RsvpStatus.PENDING,
                expiresAt: { gte: now },
              },
            ],
          },
          _sum: { ticketCount: true },
        }),
        selectedTier?.quantity
          ? tx.rsvp.aggregate({
              where: {
                eventId: event.id,
                ticketTierId: selectedTier.id,
                ...(existing ? { id: { not: existing.id } } : {}),
                OR: [
                  { status: { in: [RsvpStatus.CONFIRMED, RsvpStatus.APPROVED] } },
                  {
                    status: RsvpStatus.PENDING,
                    expiresAt: { gte: now },
                  },
                ],
              },
              _sum: { ticketCount: true },
            })
          : Promise.resolve({ _sum: { ticketCount: 0 } }),
      ]);

      const currentEventTickets = activeTicketSum._sum.ticketCount || 0;
      const currentTierTickets = tierTicketSum._sum.ticketCount || 0;

      if (
        selectedTier?.quantity &&
        currentTierTickets + ticketCount > selectedTier.quantity
      ) {
        return {
          kind: "TIER_FULL" as const,
          tierName: selectedTier.name,
        };
      }

      let isWaitlisted = false;
      let targetStatus: RsvpStatus = isPaidEvent
        ? RsvpStatus.PENDING
        : event.approvalRequired
        ? RsvpStatus.PENDING
        : RsvpStatus.CONFIRMED;

      if (event.capacity && currentEventTickets + ticketCount > event.capacity) {
        if (event.waitlistEnabled) {
          targetStatus = RsvpStatus.WAITLISTED;
          isWaitlisted = true;
        } else {
          return { kind: "FULL" as const };
        }
      }

      // Never charge a waitlisted attendee!
      const requiresGatewayCheckout = isPaidEvent && !isWaitlisted;

      const computedPaymentRef = requiresGatewayCheckout
        ? `EVT_${Date.now()}_${crypto.randomBytes(6).toString("hex").toUpperCase()}`
        : null;

      const refCode =
        existing?.referenceCode ||
        `EF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const token =
        existing?.ticketToken ||
        `TKT-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

      const cleanRef = referralCode?.trim().toUpperCase() || null;

      const rsvp = existing
        ? await tx.rsvp.update({
            where: { id: existing.id },
            data: {
              guestName,
              guestPhone: guestPhone || null,
              ticketCount,
              ticketTierId: selectedTier?.id || null,
              currency,
              paymentRef: computedPaymentRef ?? existing.paymentRef,
              status: targetStatus,
              expiresAt: requiresGatewayCheckout ? holdUntil : null,
              notes: notes || null,
              customAnswers: (customAnswers as Prisma.InputJsonValue) ?? undefined,
              consentGiven,
              userId: existing.userId ?? sessionUser?.id ?? null,
            },
          })
        : await tx.rsvp.create({
            data: {
              eventId: event.id,
              userId: sessionUser?.id || null,
              guestName,
              guestEmail: resolvedEmail,
              guestPhone: guestPhone || null,
              ticketCount,
              ticketTierId: selectedTier?.id || null,
              amountPaid: 0,
              currency,
              paymentRef: computedPaymentRef,
              expiresAt: requiresGatewayCheckout ? holdUntil : null,
              notes: notes || null,
              customAnswers: (customAnswers as Prisma.InputJsonValue) ?? undefined,
              consentGiven,
              status: targetStatus,
              referenceCode: refCode,
              ticketToken: token,
              referralCode: cleanRef,
            },
          });

      // For free registrations (not waitlisted), generate individual QR Tickets right away
      const tickets = !requiresGatewayCheckout
        ? await ensureTicketsForRsvp(tx, rsvp)
        : [];

      if (!existing && cleanRef) {
        await tx.ambassador.updateMany({
          where: { eventId: event.id, referralCode: cleanRef },
          data: { registrationsCount: { increment: 1 } },
        });
      }

      const totalCount = await tx.rsvp.count({
        where: {
          eventId: event.id,
          status: { not: RsvpStatus.CANCELLED },
        },
      });

      const fees = requiresGatewayCheckout
        ? calculateTicketFees({
            unitPrice,
            quantity: ticketCount,
            feeMode: event.feeMode,
            isOrgPro: isOrganizationProActive(event.organization),
          })
        : null;

      return {
        kind: "OK" as const,
        event,
        rsvp,
        tickets,
        totalCount,
        isPaidEvent: requiresGatewayCheckout,
        isWaitlisted,
        paymentRef: computedPaymentRef,
        currency,
        fees,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (result.kind === "CANCELLED") {
      return NextResponse.json({ error: "This event has been cancelled" }, { status: 409 });
    }
    if (result.kind === "ENDED") {
      return NextResponse.json(
        { error: "This event has already ended and registration is closed" },
        { status: 409 }
      );
    }
    if (result.kind === "CLOSED") {
      return NextResponse.json({ error: "Registration is currently closed" }, { status: 409 });
    }
    if (result.kind === "INVALID_TIER") {
      return NextResponse.json({ error: "Selected ticket tier is unavailable" }, { status: 400 });
    }
    if (result.kind === "TIER_FULL") {
      return NextResponse.json(
        { error: `"${result.tierName}" tickets are sold out. Please choose another tier.` },
        { status: 409 }
      );
    }
    if (result.kind === "ALREADY_REGISTERED") {
      return NextResponse.json(
        { error: "This phone number or email is already registered for this event." },
        { status: 409 }
      );
    }
    if (result.kind === "FULL") {
      return NextResponse.json(
        { error: "This event has reached full capacity" },
        { status: 409 }
      );
    }

    await recordAnalyticsEvent({
      eventId: result.event.id,
      eventType: "REGISTRATION_SUBMITTED",
      referralCode: result.rsvp.referralCode,
    });

    if (result.isPaidEvent && result.paymentRef && result.fees) {
      const callbackOrigin = getPayunitCallbackOrigin(getCanonicalOrigin(req));
      const returnUrl = `${callbackOrigin}/events/${result.event.slug}?tx=${encodeURIComponent(
        result.paymentRef
      )}`;
      const notifyUrl = `${callbackOrigin}/api/payments/webhook`;

      const txRecord = await prisma.paymentTransaction.create({
        data: {
          transactionId: result.paymentRef,
          idempotencyKey,
          userId: sessionUser?.id || null,
          eventId: result.event.id,
          planCode: "EVENT_TICKET",
          amount: result.fees.grossCharge,
          grossAmount: result.fees.grossCharge,
          gatewayFee: result.fees.gatewayFee,
          platformFee: result.fees.platformFee,
          netOrganizerAmount: result.fees.netOrganizerAmount,
          currency: result.currency,
          provider: "PAYUNIT",
          status: PaymentStatus.PENDING,
          returnUrl,
          notifyUrl,
          expiresAt: holdUntil,
          metadata: {
            rsvpId: result.rsvp.id,
            approvalRequired: result.event.approvalRequired,
            ticketCount,
            feeMode: result.fees.feeMode,
            ticketSubtotal: result.fees.ticketSubtotal,
            buyerServiceFee: result.fees.buyerServiceFee,
          },
        },
      });

      const gatewayRes = await initializePayunitGateway({
        transactionId: result.paymentRef,
        totalAmount: result.fees.grossCharge,
        currency: result.currency,
        returnUrl,
        notifyUrl,
        description: `${result.event.title} (${ticketCount} pass)`,
      });

      await prisma.paymentTransaction.update({
        where: { id: txRecord.id },
        data: {
          checkoutUrl: gatewayRes.checkoutUrl || null,
          payunitTransactionId: gatewayRes.payunitTransactionId || null,
          rawInitResponse: gatewayRes.raw as Prisma.InputJsonValue,
          status: gatewayRes.success ? PaymentStatus.PENDING : PaymentStatus.FAILED,
        },
      });

      if (!gatewayRes.success) {
        // Release seat hold immediately on gateway initialization failure
        await prisma.rsvp.update({
          where: { id: result.rsvp.id },
          data: { status: RsvpStatus.CANCELLED, expiresAt: null },
        });
        return NextResponse.json(
          { error: gatewayRes.message || "Payment gateway initialization failed" },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          requiresPayment: true,
          transactionId: result.paymentRef,
          checkoutUrl: gatewayRes.checkoutUrl,
          simulated: gatewayRes.simulated,
          fees: result.fees,
          holdMinutes: SEAT_HOLD_MINUTES,
          rsvp: {
            id: result.rsvp.id,
            referenceCode: result.rsvp.referenceCode,
            status: result.rsvp.status,
          },
          totalRsvps: result.totalCount,
        },
        { status: 201 }
      );
    }

    // Send confirmation email for free registration if attendee entered a real email
    if (hasRealEmail && !result.isWaitlisted) {
      const origin = getCanonicalOrigin(req);
      const isOnlineOrHybrid =
        result.event.isOnline ||
        result.event.format === "VIRTUAL" ||
        result.event.format === "HYBRID";
      const firstToken = result.tickets[0]?.ticketToken || result.rsvp.ticketToken;

      sendTicketConfirmationEmail({
        to: resolvedEmail,
        guestName: result.rsvp.guestName,
        eventTitle: result.event.title,
        eventDate: result.event.startDate.toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        eventLocation: result.event.isOnline
          ? "Online Event (Use Private Check-In Link)"
          : [result.event.venueName, result.event.city].filter(Boolean).join(", ") || "TBA",
        referenceCode: result.rsvp.referenceCode,
        ticketToken: firstToken,
        ticketCount: result.rsvp.ticketCount,
        amountPaid: 0,
        currency: result.currency,
        eventUrl: `${origin}/events/${result.event.slug}`,
        joinUrl: isOnlineOrHybrid
          ? `${origin}/join/${encodeURIComponent(firstToken)}`
          : null,
      }).catch((err) => console.error("Free ticket email failed:", err));
    }

    return NextResponse.json(
      {
        waitlisted: result.isWaitlisted,
        rsvp: {
          ...result.rsvp,
          tickets: result.tickets.map((t) => ({
            id: t.id,
            ticketNumber: t.ticketNumber,
            ticketToken: t.ticketToken,
            referenceCode: t.referenceCode,
            holderName: t.holderName,
          })),
        },
        totalRsvps: result.totalCount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/events/[id]/rsvp error:", error);
    return NextResponse.json({ error: "Failed to submit registration" }, { status: 500 });
  }
}
