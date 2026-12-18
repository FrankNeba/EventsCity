import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EventFormat, EventStatus, EventVisibility, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { optionalMediaUrlSchema, optionalSafeUrlSchema } from "@/lib/security";

const updateEventSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().min(10).max(5000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  format: z.nativeEnum(EventFormat).optional(),
  visibility: z.nativeEnum(EventVisibility).optional(),
  theme: z.string().trim().optional(),
  layout: z.string().trim().optional(),
  coverImageUrl: optionalMediaUrlSchema,
  flyerBadge: z.string().trim().max(32).optional().nullable(),
  accentColor: z.string().trim().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color").optional(),
  secondaryColor: z.string().trim().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color").optional(),
  flyerDesignJson: z.unknown().optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
  timezone: z.string().trim().optional(),
  isOnline: z.boolean().optional(),
  venueName: z.string().trim().max(140).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  onlineUrl: optionalSafeUrlSchema,
  isFree: z.boolean().optional(),
  ticketPrice: z.number().min(0).optional(),
  currency: z.string().trim().min(2).max(10).optional(),
  capacity: z.number().int().positive().optional().nullable(),
  registrationOpen: z.boolean().optional(),
  approvalRequired: z.boolean().optional(),
  waitlistEnabled: z.boolean().optional(),
  organizerName: z.string().trim().min(2).max(100).optional(),
  organizerEmail: z.string().trim().email().optional().nullable().or(z.literal("")),
  organizerPhone: z.string().trim().max(40).optional().nullable(),
  websiteUrl: optionalSafeUrlSchema,
  tags: z.array(z.string().trim()).max(10).optional(),
  status: z.nativeEnum(EventStatus).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const event = await prisma.eventFlyer.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        speakers: { orderBy: { sortOrder: "asc" } },
        sponsors: { orderBy: { sortOrder: "asc" } },
        sessions: { orderBy: { sortOrder: "asc" } },
        announcements: { orderBy: { createdAt: "desc" } },
        registrationFields: { orderBy: { sortOrder: "asc" } },
        campaigns: { orderBy: { createdAt: "desc" } },
        _count: {
          select: { rsvps: true, bookmarks: true, campaigns: true },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
    }

    if (event.status === EventStatus.DRAFT) {
      const sessionUser = await getSessionUser();
      const { access } = await getEventWithAccess(
        event.id,
        sessionUser?.id,
        sessionUser?.role
      );
      if (!access) {
        return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
      }
    }

    return NextResponse.json({ event });
  } catch (error) {
    console.error("GET /api/events/[id] error:", error);
    return NextResponse.json({ error: "Failed to load event" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { event: existing, access } = await getEventWithAccess(id, sessionUser.id, sessionUser.role);
    if (!existing) {
      return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Prevent publishing a 4th active free event without upgrading to a paid plan
    if (
      sessionUser.role !== "ADMIN" &&
      existing.planCode === "FREE_LAUNCH" &&
      (data.status === EventStatus.PUBLISHED || data.status === EventStatus.ONGOING) &&
      existing.status === EventStatus.DRAFT
    ) {
      const now = new Date();
      const otherActiveFreeCount = await prisma.eventFlyer.count({
        where: {
          authorId: existing.authorId || sessionUser.id,
          id: { not: existing.id },
          planCode: "FREE_LAUNCH",
          status: {
            notIn: [
              EventStatus.CANCELLED,
              EventStatus.COMPLETED,
              EventStatus.ARCHIVED,
              EventStatus.DRAFT,
            ],
          },
          OR: [
            { endDate: { gte: now } },
            { AND: [{ endDate: null }, { startDate: { gte: now } }] },
          ],
        },
      });
      if (otherActiveFreeCount >= 3) {
        return NextResponse.json(
          {
            error:
              "You already have 3 active events on the Free plan. Please pay for an event plan (starting at 1,000 XAF) to publish this event.",
            limitReached: true,
          },
          { status: 402 }
        );
      }
    }

    const updated = await prisma.eventFlyer.update({
      where: { id: existing.id },
      data: {
        ...data,
        flyerDesignJson:
          data.flyerDesignJson === null
            ? Prisma.JsonNull
            : data.flyerDesignJson !== undefined
            ? (data.flyerDesignJson as Prisma.InputJsonValue)
            : undefined,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate === null ? null : data.endDate ? new Date(data.endDate) : undefined,
        organizerEmail: data.organizerEmail === "" ? null : data.organizerEmail,
      },
      include: {
        _count: {
          select: { rsvps: true, bookmarks: true, campaigns: true },
        },
      },
    });

    await recordAuditLog({
      actorId: sessionUser.id,
      eventId: existing.id,
      action: "EVENT_UPDATED",
      target: existing.id,
      metadata: { status: updated.status, registrationOpen: updated.registrationOpen },
    });

    return NextResponse.json({ event: updated });
  } catch (error) {
    console.error("PATCH /api/events/[id] error:", error);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { event: existing, access } = await getEventWithAccess(id, sessionUser.id, sessionUser.role);
    if (!existing) {
      return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.eventFlyer.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/events/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
