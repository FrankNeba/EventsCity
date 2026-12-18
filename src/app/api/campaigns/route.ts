import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CampaignStatus,
  CampaignType,
  EventVisibility,
  FieldType,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageCampaigns, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { optionalSafeCtaUrlSchema } from "@/lib/security";

const createCampaignSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  type: z.nativeEnum(CampaignType).default(CampaignType.I_WILL_BE_THERE),
  visibility: z.nativeEnum(EventVisibility).default(EventVisibility.PUBLIC),
  objective: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  headline: z.string().trim().min(2).max(80).default("I WILL BE THERE"),
  subheadline: z.string().trim().max(160).optional().nullable(),
  instructions: z.string().trim().max(500).optional(),
  consentText: z.string().trim().max(400).optional(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaUrl: optionalSafeCtaUrlSchema,
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  participationLimit: z.number().int().positive().optional().nullable(),
  generationLimit: z.number().int().positive().optional().nullable(),
  approvalRequired: z.boolean().default(false),
  accentColor: z.string().trim().default("#3d5c3d"),
  theme: z.string().trim().default("ocean-pulse"),
  templateDesignJson: z.unknown().optional().nullable(),
  configJson: z.unknown().optional().nullable(),
  fields: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(100),
        type: z.nativeEnum(FieldType).default(FieldType.SHORT_TEXT),
        required: z.boolean().default(false),
        options: z.array(z.string().trim()).default([]),
      })
    )
    .optional(),
});

function slugifyCampaign(title: string) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "campaign"}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId");

    let where: Prisma.CampaignWhereInput = {
      status: CampaignStatus.ACTIVE,
      visibility: EventVisibility.PUBLIC,
      event: {
        visibility: EventVisibility.PUBLIC,
        status: { in: ["PUBLISHED", "ONGOING"] },
      },
    };

    if (eventId) {
      const user = await getSessionUser();
      const { event, access } = await getEventWithAccess(eventId, user?.id, user?.role);
      if (!event) {
        return NextResponse.json({ campaigns: [] });
      }
      if (access) {
        where = { eventId: event.id };
      } else if (event.visibility === EventVisibility.PUBLIC && event.status !== "DRAFT") {
        where = {
          eventId: event.id,
          status: CampaignStatus.ACTIVE,
          visibility: EventVisibility.PUBLIC,
        };
      } else {
        return NextResponse.json({ campaigns: [] });
      }
    }

    const campaigns = await prisma.campaign.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        _count: { select: { submissions: true } },
        event: {
          select: {
            id: true,
            slug: true,
            title: true,
            startDate: true,
            city: true,
            venueName: true,
            isOnline: true,
            organizerName: true,
            theme: true,
          },
        },
      },
    });

    return NextResponse.json({ campaigns });
  } catch (error) {
    console.error("GET /api/campaigns error:", error);
    return NextResponse.json({ error: "Failed to load campaigns" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign payload" },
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

    const data = parsed.data;

    const campaign = await prisma.campaign.create({
      data: {
        eventId: event.id,
        slug: slugifyCampaign(data.title),
        title: data.title,
        type: data.type,
        status: CampaignStatus.ACTIVE,
        visibility: data.visibility,
        objective: data.objective || null,
        description: data.description || null,
        headline: data.headline,
        subheadline: data.subheadline || null,
        instructions:
          data.instructions ||
          "Upload your photo, adjust the frame, add your name, and download your personalized flyer. Your photo stays in your browser and is never saved.",
        consentText:
          data.consentText ||
          "Your photo stays in your browser and is never uploaded or stored on EventsCity servers.",
        ctaLabel: data.ctaLabel || null,
        ctaUrl: data.ctaUrl || null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        participationLimit: data.participationLimit ?? null,
        generationLimit: data.generationLimit ?? null,
        approvalRequired: data.approvalRequired,
        accentColor: data.accentColor,
        theme: data.theme,
        templateDesignJson:
          (data.templateDesignJson as Prisma.InputJsonValue) ?? undefined,
        configJson: (data.configJson as Prisma.InputJsonValue) ?? undefined,
        fields:
          data.fields && data.fields.length > 0
            ? {
                create: data.fields.map((f, idx) => ({
                  label: f.label,
                  fieldKey:
                    f.label
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "_")
                      .slice(0, 28) +
                    "_" +
                    idx,
                  type: f.type,
                  required: f.required,
                  options: f.options,
                  sortOrder: idx,
                })),
              }
            : undefined,
      },
      include: {
        fields: true,
        _count: { select: { submissions: true } },
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "CAMPAIGN_CREATED",
      target: campaign.id,
      metadata: { type: campaign.type, slug: campaign.slug },
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    console.error("POST /api/campaigns error:", error);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
