import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageCampaigns, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { hasEventProEntitlement } from "@/lib/entitlements";

const createAmbassadorSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  referralCode: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, "Referral code must be letters, numbers, - or _")
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId");
    if (!eventId) {
      return NextResponse.json({ error: "eventId is required" }, { status: 400 });
    }

    const { event, access } = await getEventWithAccess(eventId, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!access) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ambassadors = await prisma.ambassador.findMany({
      where: { eventId: event.id },
      orderBy: { registrationsCount: "desc" },
    });

    return NextResponse.json({ ambassadors });
  } catch (error) {
    console.error("GET /api/ambassadors error:", error);
    return NextResponse.json({ error: "Failed to load ambassadors" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createAmbassadorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ambassador data" },
        { status: 400 }
      );
    }

    const { event, access } = await getEventWithAccess(parsed.data.eventId, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canManageCampaigns(access)) {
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
            "Ambassador referral tracking requires Event Pro Pass (3,000 XAF) or Organization Pro (10,000 XAF/month).",
          upgradeRequired: true,
        },
        { status: 402 }
      );
    }

    const code = (
      parsed.data.referralCode ||
      `${parsed.data.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6)}${Math.random()
        .toString(36)
        .slice(2, 6)}`
    ).toUpperCase();

    const ambassador = await prisma.ambassador.upsert({
      where: {
        eventId_email: {
          eventId: event.id,
          email: parsed.data.email,
        },
      },
      update: { name: parsed.data.name },
      create: {
        eventId: event.id,
        name: parsed.data.name,
        email: parsed.data.email,
        referralCode: code,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "AMBASSADOR_ADDED",
      target: ambassador.id,
      metadata: { referralCode: ambassador.referralCode },
    });

    return NextResponse.json({ ambassador }, { status: 201 });
  } catch (error) {
    console.error("POST /api/ambassadors error:", error);
    return NextResponse.json({ error: "Failed to add ambassador" }, { status: 500 });
  }
}
