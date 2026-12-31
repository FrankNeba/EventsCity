import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { EventStaffRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { hasEventProEntitlement } from "@/lib/entitlements";
import { sendEventInviteEmail } from "@/lib/email";
import { getCanonicalOrigin } from "@/lib/security";

const inviteSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  role: z.nativeEnum(EventStaffRole).default(EventStaffRole.CHECKIN),
});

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
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const invites = await prisma.eventInvite.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invites });
  } catch (error) {
    console.error("GET /api/events/[id]/invites error:", error);
    return NextResponse.json({ error: "Failed to load invites" }, { status: 500 });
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

    const org = event.organizationId
      ? await prisma.organization.findUnique({
          where: { id: event.organizationId },
          select: { proExpiresAt: true, subdomainActive: true },
        })
      : null;

    if (
      !hasEventProEntitlement({ planCode: event.planCode, organization: org }, user.role)
    ) {
      return NextResponse.json(
        {
          error:
            "Team & Check-In Staff invitations require Event Pro Pass (3,000 XAF) or Organization Pro (10,000 XAF/month).",
          upgradeRequired: true,
        },
        { status: 402 }
      );
    }

    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invite details" },
        { status: 400 }
      );
    }

    const { email, role } = parsed.data;
    const token = crypto.randomBytes(16).toString("hex");

    const invite = await prisma.eventInvite.upsert({
      where: {
        eventId_email: {
          eventId: event.id,
          email,
        },
      },
      update: {
        role,
        status: "PENDING",
        invitedById: user.id,
      },
      create: {
        eventId: event.id,
        email,
        role,
        token,
        status: "PENDING",
        invitedById: user.id,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "STAFF_INVITED",
      target: `${email} (${role})`,
    });

    const inviteUrl = `${getCanonicalOrigin(req)}/invites?token=${encodeURIComponent(invite.token)}`;
    const emailResult = await sendEventInviteEmail({
      to: invite.email,
      eventTitle: event.title,
      role: invite.role,
      inviterName: user.name,
      inviteUrl,
    });

    return NextResponse.json({ invite, emailSent: emailResult.ok }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events/[id]/invites error:", error);
    return NextResponse.json({ error: "Failed to send invite" }, { status: 500 });
  }
}

export async function DELETE(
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

    const { searchParams } = new URL(req.url);
    const inviteId = searchParams.get("inviteId");
    if (!inviteId) {
      return NextResponse.json({ error: "inviteId is required" }, { status: 400 });
    }

    await prisma.eventInvite.deleteMany({
      where: { id: inviteId, eventId: event.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/events/[id]/invites error:", error);
    return NextResponse.json({ error: "Failed to revoke invite" }, { status: 500 });
  }
}
