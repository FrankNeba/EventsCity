import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageCampaigns, getEventWithAccess, recordAuditLog } from "@/lib/permissions";

const updateSubSchema = z.object({
  status: z.nativeEnum(RsvpStatus),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; subId: string }> }
) {
  try {
    const { id, subId } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const campaign = await prisma.campaign.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const { access } = await getEventWithAccess(campaign.eventId, user.id, user.role);
    if (!canManageCampaigns(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // SECURITY: Verify submission strictly belongs to this campaign to prevent cross-tenant IDOR
    const existingSubmission = await prisma.campaignSubmission.findFirst({
      where: { id: subId, campaignId: campaign.id },
    });
    if (!existingSubmission) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = updateSubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const updated = await prisma.campaignSubmission.update({
      where: { id: existingSubmission.id },
      data: { status: parsed.data.status },
    });

    // Auto-create Ambassador referral record when an Ambassador application is approved
    let createdAmbassador = null;
    if (
      campaign.type === "AMBASSADOR_RECRUITMENT" &&
      parsed.data.status === RsvpStatus.APPROVED
    ) {
      const code = `${updated.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6)}${Math.random()
        .toString(36)
        .slice(2, 6)}`.toUpperCase();
      createdAmbassador = await prisma.ambassador.upsert({
        where: {
          eventId_email: {
            eventId: campaign.eventId,
            email: updated.email,
          },
        },
        update: { name: updated.name },
        create: {
          eventId: campaign.eventId,
          name: updated.name,
          email: updated.email,
          referralCode: code,
        },
      });
    }

    await recordAuditLog({
      actorId: user.id,
      eventId: campaign.eventId,
      action: "CAMPAIGN_SUBMISSION_UPDATED",
      target: updated.id,
      metadata: { status: updated.status },
    });

    return NextResponse.json({ submission: updated, ambassador: createdAmbassador });
  } catch (error) {
    console.error("PATCH /api/campaigns/[id]/submissions/[subId] error:", error);
    return NextResponse.json({ error: "Failed to update submission" }, { status: 500 });
  }
}
