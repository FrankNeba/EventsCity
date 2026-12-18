import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { PaymentStatus, Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canCheckIn, getEventWithAccess, recordAnalyticsEvent } from "@/lib/permissions";
import { getPayunitCallbackOrigin, initializePayunitGateway } from "@/lib/payunit";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const rsvpSchema = z.object({
  guestName: z.string().trim().min(2, "Your name is required").max(100),
  guestEmail: z.string().trim().email("Valid email is required").toLowerCase(),
  guestPhone: z.string().trim().max(40).optional().nullable(),
  ticketCount: z.number().int().min(1).max(10).default(1),
  notes: z.string().trim().max(300).optional().nullable(),
  customAnswers: z.record(z.string(), z.union([z.string(), z.boolean()])).optional(),
  consentGiven: z.boolean().default(true),
  referralCode: z.string().trim().max(40).optional().nullable(),
  paymentConfirmed: z.boolean().optional(),
  payerPhone: z.string().trim().max(40).optional().nullable(),
});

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
      limit: 25,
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
      ticketCount,
      notes,
      customAnswers,
      consentGiven,
      referralCode,
      paymentConfirmed,
      payerPhone,
    } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const event = await tx.eventFlyer.findFirst({
        where: { OR: [{ id }, { slug: id }] },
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
      if (event.status === "COMPLETED" || eventCutoff < new Date()) {
        return { kind: "ENDED" as const };
      }
      if (!event.registrationOpen) {
        return { kind: "CLOSED" as const };
      }

      const isPaidEvent = !event.isFree && event.ticketPrice > 0;
      if (isPaidEvent && !paymentConfirmed && !payerPhone) {
        return { kind: "PAYMENT_REQUIRED" as const };
      }

      const existing = await tx.rsvp.findUnique({
        where: {
          eventId_guestEmail: {
            eventId: event.id,
            guestEmail,
          },
        },
      });

      // SECURITY: Prevent overwriting or leaking ticketToken of an already registered / paid attendee
      if (existing) {
        const isUnpaidPendingCheckout =
          isPaidEvent && existing.status === RsvpStatus.PENDING && existing.amountPaid === 0;
        const isSameAuthenticatedOwner =
          Boolean(sessionUser) &&
          (existing.userId === sessionUser!.id ||
            sessionUser!.email.toLowerCase() === guestEmail);

        if (!isUnpaidPendingCheckout && !isSameAuthenticatedOwner) {
          return { kind: "ALREADY_REGISTERED" as const };
        }
        if (existing.amountPaid > 0) {
          return { kind: "ALREADY_REGISTERED" as const };
        }
      }

      const activeTicketSum = await tx.rsvp.aggregate({
        where: {
          eventId: event.id,
          status: { in: [RsvpStatus.CONFIRMED, RsvpStatus.APPROVED] },
        },
        _sum: { ticketCount: true },
      });
      const currentTickets = activeTicketSum._sum.ticketCount || 0;

      let targetStatus: RsvpStatus = isPaidEvent
        ? RsvpStatus.PENDING
        : event.approvalRequired
        ? RsvpStatus.PENDING
        : RsvpStatus.CONFIRMED;

      if (!existing && event.capacity && currentTickets + ticketCount > event.capacity) {
        if (event.waitlistEnabled) {
          targetStatus = RsvpStatus.WAITLISTED;
        } else {
          return { kind: "FULL" as const };
        }
      }

      const computedPaymentRef = isPaidEvent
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
              paymentRef: computedPaymentRef ?? existing.paymentRef,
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
              guestEmail,
              guestPhone: guestPhone || null,
              ticketCount,
              amountPaid: 0,
              paymentRef: computedPaymentRef,
              notes: notes || null,
              customAnswers: (customAnswers as Prisma.InputJsonValue) ?? undefined,
              consentGiven,
              status: targetStatus,
              referenceCode: refCode,
              ticketToken: token,
              referralCode: cleanRef,
            },
          });

      if (!existing && cleanRef) {
        await tx.ambassador.updateMany({
          where: { eventId: event.id, referralCode: cleanRef },
          data: { registrationsCount: { increment: 1 } },
        });
      }

      const totalCount = await tx.rsvp.count({ where: { eventId: event.id } });
      return {
        kind: "OK" as const,
        event,
        rsvp,
        totalCount,
        isPaidEvent,
        paymentRef: computedPaymentRef,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
    }
    if (result.kind === "CANCELLED") {
      return NextResponse.json({ error: "This event has been cancelled" }, { status: 409 });
    }
    if (result.kind === "ENDED") {
      return NextResponse.json(
        { error: "This event has already passed and registration is closed" },
        { status: 409 }
      );
    }
    if (result.kind === "CLOSED") {
      return NextResponse.json({ error: "Registration is currently closed" }, { status: 409 });
    }
    if (result.kind === "PAYMENT_REQUIRED") {
      return NextResponse.json(
        { error: "Payment is required to complete registration for this paid event" },
        { status: 402 }
      );
    }
    if (result.kind === "ALREADY_REGISTERED") {
      return NextResponse.json(
        { error: "This email address is already registered for this event." },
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

    if (result.isPaidEvent && result.paymentRef) {
      const totalAmount = Math.round(result.event.ticketPrice * ticketCount);
      const callbackOrigin = getPayunitCallbackOrigin(getCanonicalOrigin(req));
      const returnUrl = `${callbackOrigin}/events/${result.event.slug}?tx=${encodeURIComponent(
        result.paymentRef
      )}`;
      const notifyUrl = `${callbackOrigin}/api/payments/webhook`;

      const txRecord = await prisma.paymentTransaction.create({
        data: {
          transactionId: result.paymentRef,
          userId: sessionUser?.id || null,
          eventId: result.event.id,
          planCode: "EVENT_TICKET",
          amount: totalAmount,
          currency: result.event.currency,
          provider: "PAYUNIT",
          status: PaymentStatus.PENDING,
          returnUrl,
          notifyUrl,
          metadata: {
            rsvpId: result.rsvp.id,
            approvalRequired: result.event.approvalRequired,
            ticketCount,
            payerPhone: payerPhone || null,
          },
        },
      });

      const gatewayRes = await initializePayunitGateway({
        transactionId: result.paymentRef,
        totalAmount,
        currency: result.event.currency,
        returnUrl,
        notifyUrl,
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
          rsvp: result.rsvp,
          totalRsvps: result.totalCount,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { rsvp: result.rsvp, totalRsvps: result.totalCount },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/events/[id]/rsvp error:", error);
    return NextResponse.json({ error: "Failed to submit registration" }, { status: 500 });
  }
}
