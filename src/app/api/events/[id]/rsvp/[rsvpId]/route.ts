import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";

const updateRsvpSchema = z.object({
  status: z.nativeEnum(RsvpStatus).optional(),
  internalNotes: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; rsvpId: string }> }
) {
  try {
    const { id, rsvpId } = await context.params;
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
    const parsed = updateRsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.rsvp.findFirst({
      where: { id: rsvpId, eventId: event.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const updated = await prisma.rsvp.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status ?? existing.status,
        internalNotes:
          parsed.data.internalNotes !== undefined
            ? parsed.data.internalNotes
            : existing.internalNotes,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "REGISTRATION_UPDATED",
      target: existing.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: updated.status,
      },
    });

    return NextResponse.json({ rsvp: updated });
  } catch (error) {
    console.error("PATCH /api/events/[id]/rsvp/[rsvpId] error:", error);
    return NextResponse.json({ error: "Failed to update registration" }, { status: 500 });
  }
}
