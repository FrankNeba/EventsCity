import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CampaignStatus, EventVisibility, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageCampaigns, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { optionalSafeCtaUrlSchema } from "@/lib/security";

const updateCampaignSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  objective: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  headline: z.string().trim().min(2).max(80).optional(),
  subheadline: z.string().trim().max(160).optional().nullable(),
  status: z.nativeEnum(CampaignStatus).optional(),
  visibility: z.nativeEnum(EventVisibility).optional(),
  participationLimit: z.number().int().positive().optional().nullable(),
  generationLimit: z.number().int().positive().optional().nullable(),
  approvalRequired: z.boolean().optional(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaUrl: optionalSafeCtaUrlSchema,
  templateDesignJson: z.unknown().optional().nullable(),
  configJson: z.unknown().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const existing = await prisma.campaign.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (!existing) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const { access } = await getEventWithAccess(existing.eventId, user.id, user.role);
    if (!canManageCampaigns(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign update" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updated = await prisma.campaign.update({
      where: { id: existing.id },
      data: {
        title: data.title ?? existing.title,
        objective: data.objective !== undefined ? data.objective : existing.objective,
        description: data.description !== undefined ? data.description : existing.description,
        headline: data.headline ?? existing.headline,
        subheadline:
          data.subheadline !== undefined ? data.subheadline : existing.subheadline,
        status: data.status ?? existing.status,
        visibility: data.visibility ?? existing.visibility,
        participationLimit:
          data.participationLimit !== undefined
            ? data.participationLimit
            : existing.participationLimit,
        generationLimit:
          data.generationLimit !== undefined
            ? data.generationLimit
            : existing.generationLimit,
        approvalRequired:
          data.approvalRequired !== undefined
            ? data.approvalRequired
            : existing.approvalRequired,
        ctaLabel: data.ctaLabel !== undefined ? data.ctaLabel : existing.ctaLabel,
        ctaUrl: data.ctaUrl !== undefined ? data.ctaUrl : existing.ctaUrl,
        templateDesignJson:
          data.templateDesignJson === null
            ? Prisma.JsonNull
            : data.templateDesignJson !== undefined
            ? (data.templateDesignJson as Prisma.InputJsonValue)
            : undefined,
        configJson:
          data.configJson === null
            ? Prisma.JsonNull
            : data.configJson !== undefined
            ? (data.configJson as Prisma.InputJsonValue)
            : undefined,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: existing.eventId,
      action: "CAMPAIGN_UPDATED",
      target: existing.id,
    });

    return NextResponse.json({ campaign: updated });
  } catch (error) {
    console.error("PATCH /api/campaigns/[id] error:", error);
    return NextResponse.json({ error: "Failed to update campaign" }, { status: 500 });
  }
}
