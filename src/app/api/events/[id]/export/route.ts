import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canCheckIn, canExportAttendees, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { escapeCsvCell, sanitizeFilenameSegment } from "@/lib/security";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const checkedInOnly = searchParams.get("checkedIn") === "true";
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    const allowed = checkedInOnly ? canCheckIn(access) : canExportAttendees(access);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const rsvps = await prisma.rsvp.findMany({
      where: {
        eventId: event.id,
        ...(checkedInOnly ? { checkedInAt: { not: null } } : {}),
      },
      orderBy: checkedInOnly ? { checkedInAt: "desc" } : { createdAt: "desc" },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "ATTENDEES_CSV_EXPORTED",
      target: event.id,
      metadata: { count: rsvps.length, checkedInOnly },
    });

    const headers = [
      "Reference Code",
      "Guest Name",
      "Guest Email",
      "Phone",
      "Tickets",
      "Status",
      "Checked In",
      "Checked In At",
      "Referral Code",
      "Registered At",
    ];

    const rows = rsvps.map((r) => [
      escapeCsvCell(r.referenceCode),
      escapeCsvCell(r.guestName),
      escapeCsvCell(r.guestEmail),
      escapeCsvCell(r.guestPhone || ""),
      escapeCsvCell(r.ticketCount),
      escapeCsvCell(r.status),
      escapeCsvCell(r.checkedInAt ? "YES" : "NO"),
      escapeCsvCell(r.checkedInAt ? r.checkedInAt.toISOString() : ""),
      escapeCsvCell(r.referralCode || ""),
      escapeCsvCell(r.createdAt.toISOString()),
    ]);

    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const safeSlug = sanitizeFilenameSegment(event.slug, "event");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-${checkedInOnly ? "checked-in" : "attendees"}.csv"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/events/[id]/export error:", error);
    return NextResponse.json({ error: "Failed to export attendees" }, { status: 500 });
  }
}
