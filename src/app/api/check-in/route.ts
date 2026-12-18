import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  canCheckIn,
  getEventWithAccess,
  recordAnalyticsEvent,
  recordAuditLog,
} from "@/lib/permissions";

const checkInSchema = z.object({
  eventId: z.string().min(1),
  tokenOrRef: z.string().trim().min(2, "Ticket token or reference code is required"),
  gate: z.string().trim().max(60).default("Main Gate"),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid check-in request" },
        { status: 400 }
      );
    }

    const { eventId, tokenOrRef, gate } = parsed.data;
    const { event, access } = await getEventWithAccess(eventId, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canCheckIn(access)) {
      return NextResponse.json({ error: "Forbidden: check-in permission required" }, { status: 403 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const rsvp = await tx.rsvp.findFirst({
        where: {
          eventId: event.id,
          OR: [
            { ticketToken: { equals: tokenOrRef, mode: "insensitive" } },
            { referenceCode: { equals: tokenOrRef, mode: "insensitive" } },
            { guestEmail: tokenOrRef.toLowerCase() },
          ],
        },
      });

      if (!rsvp) {
        return { kind: "NOT_FOUND" as const };
      }

      if (rsvp.status !== "CONFIRMED" && rsvp.status !== "APPROVED") {
        return { kind: "INVALID_STATUS" as const, rsvp };
      }

      if (rsvp.checkedInAt) {
        return { kind: "ALREADY_CHECKED_IN" as const, rsvp };
      }

      const updated = await tx.rsvp.update({
        where: { id: rsvp.id },
        data: {
          checkedInAt: new Date(),
          checkedInBy: user.name,
          checkInGate: gate,
        },
      });

      return { kind: "SUCCESS" as const, rsvp: updated };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "No matching registration or ticket found for this event." },
        { status: 404 }
      );
    }

    if (result.kind === "INVALID_STATUS") {
      return NextResponse.json(
        {
          error: `Ticket cannot be checked in because registration status is ${result.rsvp.status}.`,
          rsvp: result.rsvp,
        },
        { status: 409 }
      );
    }

    if (result.kind === "ALREADY_CHECKED_IN") {
      return NextResponse.json(
        {
          error: `Already checked in at ${result.rsvp.checkedInAt?.toLocaleString()} (${result.rsvp.checkInGate || "Main Gate"}).`,
          alreadyCheckedIn: true,
          rsvp: result.rsvp,
        },
        { status: 409 }
      );
    }

    await Promise.all([
      recordAnalyticsEvent({
        eventId: event.id,
        eventType: "CHECK_IN",
        source: gate,
      }),
      recordAuditLog({
        actorId: user.id,
        eventId: event.id,
        action: "ATTENDEE_CHECKED_IN",
        target: result.rsvp.id,
        metadata: { gate, guestName: result.rsvp.guestName },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      rsvp: result.rsvp,
      message: `${result.rsvp.guestName} checked in successfully.`,
    });
  } catch (error) {
    console.error("POST /api/check-in error:", error);
    return NextResponse.json({ error: "Check-in failed" }, { status: 500 });
  }
}
