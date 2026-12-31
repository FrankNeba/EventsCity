import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EventFormat, EventStatus, EventVisibility, FeeMode, OnlineCheckInMode, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/permissions";
import { optionalMediaUrlSchema, optionalSafeUrlSchema } from "@/lib/security";

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "event"}-${suffix}`;
}

const createEventSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  tagline: z.string().trim().max(180).optional().nullable(),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(5000),
  category: z.string().trim().min(2).max(60),
  format: z.nativeEnum(EventFormat).default(EventFormat.PHYSICAL),
  visibility: z.nativeEnum(EventVisibility).default(EventVisibility.PUBLIC),
  theme: z.string().trim().default("ocean-pulse"),
  layout: z.string().trim().default("poster"),
  coverImageUrl: optionalMediaUrlSchema,
  flyerBadge: z.string().trim().max(32).optional().nullable(),
  accentColor: z.string().trim().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color").default("#3d5c3d"),
  secondaryColor: z.string().trim().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color").default("#fed7aa"),
  flyerDesignJson: z.unknown().optional(),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional().nullable(),
  timezone: z.string().trim().default("Africa/Douala"),
  isOnline: z.boolean().default(false),
  venueName: z.string().trim().max(140).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  onlineUrl: optionalSafeUrlSchema,
  isFree: z.boolean().default(true),
  ticketPrice: z.number().min(0).default(0),
  currency: z.string().trim().default("XAF"),
  feeMode: z.nativeEnum(FeeMode).default(FeeMode.BUYER_PAYS),
  onlineCheckInMode: z.nativeEnum(OnlineCheckInMode).default(OnlineCheckInMode.OTP_REQUIRED),
  ticketTiers: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        description: z.string().trim().max(200).optional().nullable(),
        price: z.number().int().min(0),
        quantity: z.number().int().positive().optional().nullable(),
      })
    )
    .max(10)
    .optional(),
  capacity: z.number().int().positive().optional().nullable(),
  registrationOpen: z.boolean().default(true),
  approvalRequired: z.boolean().default(false),
  waitlistEnabled: z.boolean().default(true),
  organizerName: z.string().trim().min(2, "Organizer name is required").max(100),
  organizerEmail: z.string().trim().email().optional().nullable().or(z.literal("")),
  organizerPhone: z.string().trim().max(40).optional().nullable(),
  websiteUrl: optionalSafeUrlSchema,
  tags: z.array(z.string().trim()).max(10).default([]),
  status: z.enum(["PUBLISHED", "DRAFT"]).default("PUBLISHED"),
  organizationId: z.string().optional().nullable(),
  createIWillBeThereCampaign: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const city = searchParams.get("city")?.trim() || "";
    const featured = searchParams.get("featured") === "true";
    const mine = searchParams.get("mine") === "true";
    const rawLimit = Number(searchParams.get("limit") || 40);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(Math.floor(rawLimit), 100))
      : 40;

    const sessionUser = await getSessionUser();

    const where: Prisma.EventFlyerWhereInput = {};
    if (mine) {
      if (!sessionUser) {
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
      }
      const memberships = await prisma.organizationMember.findMany({
        where: { userId: sessionUser.id },
        select: { organizationId: true },
      });
      const orgIds = memberships.map((m) => m.organizationId);
      where.OR = [
        { authorId: sessionUser.id },
        ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
      ];
    } else {
      where.status = { in: [EventStatus.PUBLISHED, EventStatus.ONGOING] };
      where.visibility = EventVisibility.PUBLIC;
    }

    if (category && category !== "All") {
      where.category = category;
    }
    if (city && city !== "All") {
      where.city = { equals: city, mode: "insensitive" };
    }
    if (featured) {
      where.isFeatured = true;
    }
    if (q) {
      const searchFilter: Prisma.EventFlyerWhereInput[] = [
        { title: { contains: q, mode: "insensitive" } },
        { tagline: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { venueName: { contains: q, mode: "insensitive" } },
        { organizerName: { contains: q, mode: "insensitive" } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchFilter }];
        delete where.OR;
      } else {
        where.OR = searchFilter;
      }
    }

    const events = await prisma.eventFlyer.findMany({
      where,
      orderBy: [{ isFeatured: "desc" }, { startDate: "asc" }],
      take: limit,
      include: {
        _count: {
          select: { rsvps: true, bookmarks: true, campaigns: true },
        },
      },
    });

    return NextResponse.json({ events });
  } catch (error) {
    console.error("GET /api/events error:", error);
    return NextResponse.json({ error: "Failed to load events" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Authentication required to create an event" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = createEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid event payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    // Free Forever: Unlimited active events & unlimited registrations!
    const otherActiveFreeCount = 0;
    const requiresPlanPayment = false;

    const start = new Date(data.startDate);
    if (Number.isNaN(start.getTime())) {
      return NextResponse.json({ error: "Invalid start date" }, { status: 400 });
    }
    const end = data.endDate ? new Date(data.endDate) : null;

    let validOrgId: string | null = null;
    if (data.organizationId && sessionUser) {
      if (sessionUser.role === "ADMIN") {
        const orgExists = await prisma.organization.findUnique({
          where: { id: data.organizationId },
          select: { id: true },
        });
        if (orgExists) validOrgId = orgExists.id;
      } else {
        const membership = await prisma.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: data.organizationId,
              userId: sessionUser.id,
            },
          },
        });
        if (
          membership &&
          (membership.role === "OWNER" ||
            membership.role === "ADMIN" ||
            membership.role === "MANAGER")
        ) {
          validOrgId = data.organizationId;
        }
      }
    }

    const effectiveOnline = data.format === EventFormat.VIRTUAL || data.isOnline;

    const event = await prisma.eventFlyer.create({
      data: {
        slug: slugify(data.title),
        title: data.title,
        tagline: data.tagline || null,
        description: data.description,
        category: data.category,
        format: data.format,
        visibility: data.visibility,
        theme: data.theme,
        layout: data.layout,
        coverImageUrl: data.coverImageUrl || null,
        flyerBadge: data.flyerBadge || null,
        accentColor: data.accentColor,
        secondaryColor: data.secondaryColor,
        flyerDesignJson: (data.flyerDesignJson as Prisma.InputJsonValue) ?? undefined,
        startDate: start,
        endDate: end && !Number.isNaN(end.getTime()) ? end : null,
        timezone: data.timezone,
        isOnline: effectiveOnline,
        venueName: data.venueName || null,
        address: data.address || null,
        city: data.city || (effectiveOnline ? "Online" : null),
        country: data.country || null,
        onlineUrl: data.onlineUrl || null,
        isFree: data.isFree,
        ticketPrice: data.isFree ? 0 : Math.round(data.ticketPrice),
        currency: data.currency,
        feeMode: data.feeMode,
        onlineCheckInMode: data.onlineCheckInMode,
        capacity: data.capacity ?? null,
        registrationOpen: data.registrationOpen,
        approvalRequired: data.approvalRequired,
        waitlistEnabled: data.waitlistEnabled,
        organizerName: data.organizerName,
        organizerEmail: data.organizerEmail || null,
        organizerPhone: data.organizerPhone || null,
        websiteUrl: data.websiteUrl || null,
        tags: data.tags,
        planCode: sessionUser.role === "ADMIN" ? "FEATURED_BOOST" : "FREE_LAUNCH",
        status: data.status === "DRAFT" ? EventStatus.DRAFT : EventStatus.PUBLISHED,
        authorId: sessionUser?.id || null,
        organizationId: validOrgId,
        ...(data.ticketTiers && data.ticketTiers.length > 0
          ? {
              ticketTiers: {
                create: data.ticketTiers.map((t, idx) => ({
                  name: t.name,
                  description: t.description || null,
                  price: data.isFree ? 0 : t.price,
                  currency: data.currency,
                  quantity: t.quantity ?? null,
                  sortOrder: idx,
                })),
              },
            }
          : {}),
      },
      include: {
        _count: {
          select: { rsvps: true, bookmarks: true, campaigns: true },
        },
      },
    });

    if (sessionUser.role === "ADMIN" && validOrgId) {
      await prisma.organization
        .update({
          where: { id: validOrgId },
          data: { subdomainActive: true },
        })
        .catch(() => {});
    }

    await recordAuditLog({
      actorId: sessionUser?.id || null,
      eventId: event.id,
      action: "EVENT_CREATED",
      target: event.id,
      metadata: { title: event.title, status: event.status, format: event.format },
    });

    if (data.createIWillBeThereCampaign) {
      await prisma.campaign.create({
        data: {
          eventId: event.id,
          slug: `${event.slug}-i-will-be-there`,
          title: `${event.title} — I Will Be There`,
          type: "I_WILL_BE_THERE",
          status: "ACTIVE",
          headline: "I WILL BE THERE",
          subheadline: "Create your personalized attendee flyer in your browser",
          accentColor: event.accentColor,
          theme: event.theme,
        },
      });
    }

    return NextResponse.json(
      {
        event,
        canContinueFree: sessionUser.role === "ADMIN" || !requiresPlanPayment,
        requiresPlanPayment,
        activeFreeEventsCount: otherActiveFreeCount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/events error:", error);
    return NextResponse.json({ error: "Failed to create event flyer" }, { status: 500 });
  }
}
