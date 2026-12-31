import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OnlineCheckInMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canCheckIn, canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";

const onlineActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("TOGGLE_DOORS"),
    open: z.boolean(),
  }),
  z.object({
    action: z.literal("SET_MODE"),
    mode: z.nativeEnum(OnlineCheckInMode),
  }),
  z.object({
    action: z.literal("DROP_ATTENDANCE_CODE"),
    durationMinutes: z.number().int().min(2).max(120).default(15),
  }),
  z.object({
    action: z.literal("CLEAR_ATTENDANCE_CODE"),
  }),
]);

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
    if (!canCheckIn(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const checkedInTickets = await prisma.ticket.findMany({
      where: {
        eventId: event.id,
        checkedInAt: { not: null },
      },
      orderBy: { checkedInAt: "desc" },
      take: 200,
      select: {
        id: true,
        holderName: true,
        holderEmail: true,
        holderPhone: true,
        referenceCode: true,
        checkedInAt: true,
        checkInGate: true,
        attendanceVerifiedAt: true,
        certificateCode: true,
      },
    });

    return NextResponse.json({
      onlineCheckInMode: event.onlineCheckInMode,
      onlineDoorsOpen: event.onlineDoorsOpen,
      attendanceCode: event.attendanceCode,
      attendanceCodeExpiresAt: event.attendanceCodeExpiresAt,
      checkedInTickets,
    });
  } catch (error) {
    console.error("GET /api/events/[id]/online-checkin error:", error);
    return NextResponse.json({ error: "Failed to load online check-in console" }, { status: 500 });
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
    const parsed = onlineActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.action === "TOGGLE_DOORS") {
      const updated = await prisma.eventFlyer.update({
        where: { id: event.id },
        data: { onlineDoorsOpen: data.open },
        select: { onlineDoorsOpen: true },
      });
      await recordAuditLog({
        actorId: user.id,
        eventId: event.id,
        action: data.open ? "ONLINE_DOORS_OPENED" : "ONLINE_DOORS_CLOSED",
        target: event.id,
      });
      return NextResponse.json({ ok: true, onlineDoorsOpen: updated.onlineDoorsOpen });
    }

    if (data.action === "SET_MODE") {
      const updated = await prisma.eventFlyer.update({
        where: { id: event.id },
        data: { onlineCheckInMode: data.mode },
        select: { onlineCheckInMode: true },
      });
      return NextResponse.json({ ok: true, onlineCheckInMode: updated.onlineCheckInMode });
    }

    if (data.action === "DROP_ATTENDANCE_CODE") {
      const prefix = (event.city || "EVT")
        .replace(/[^a-zA-Z]/g, "")
        .slice(0, 3)
        .toUpperCase() || "EVT";
      const code = `${prefix}-${crypto.randomInt(100, 999)}`;
      const expiresAt = new Date(Date.now() + data.durationMinutes * 60 * 1000);

      const updated = await prisma.eventFlyer.update({
        where: { id: event.id },
        data: {
          attendanceCode: code,
          attendanceCodeExpiresAt: expiresAt,
        },
        select: { attendanceCode: true, attendanceCodeExpiresAt: true },
      });

      await recordAuditLog({
        actorId: user.id,
        eventId: event.id,
        action: "ATTENDANCE_CODE_DROPPED",
        target: `${code} (${data.durationMinutes}m)`,
      });

      return NextResponse.json({
        ok: true,
        attendanceCode: updated.attendanceCode,
        attendanceCodeExpiresAt: updated.attendanceCodeExpiresAt,
      });
    }

    await prisma.eventFlyer.update({
      where: { id: event.id },
      data: { attendanceCode: null, attendanceCodeExpiresAt: null },
    });
    return NextResponse.json({ ok: true, attendanceCode: null, attendanceCodeExpiresAt: null });
  } catch (error) {
    console.error("POST /api/events/[id]/online-checkin error:", error);
    return NextResponse.json({ error: "Failed to update online check-in" }, { status: 500 });
  }
}
