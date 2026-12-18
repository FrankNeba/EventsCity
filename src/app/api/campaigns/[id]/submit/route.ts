import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAnalyticsEvent } from "@/lib/permissions";

const submitSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phone: z.string().trim().max(40).optional().nullable(),
  answers: z.record(z.string(), z.union([z.string(), z.boolean()])).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid submission" },
        { status: 400 }
      );
    }

    const campaign = await prisma.campaign.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: { _count: { select: { submissions: true } } },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }
    if (campaign.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "This campaign is not currently accepting submissions" },
        { status: 409 }
      );
    }
    if (
      campaign.participationLimit &&
      campaign._count.submissions >= campaign.participationLimit
    ) {
      return NextResponse.json(
        { error: "This campaign has reached its participation limit" },
        { status: 409 }
      );
    }

    const submission = await prisma.campaignSubmission.create({
      data: {
        campaignId: campaign.id,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        answers: (parsed.data.answers as Prisma.InputJsonValue) ?? undefined,
        status: campaign.approvalRequired ? RsvpStatus.PENDING : RsvpStatus.APPROVED,
      },
    });

    await recordAnalyticsEvent({
      eventId: campaign.eventId,
      campaignId: campaign.id,
      eventType: "CAMPAIGN_SUBMISSION",
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    console.error("POST /api/campaigns/[id]/submit error:", error);
    return NextResponse.json({ error: "Failed to submit application" }, { status: 500 });
  }
}
