import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, RsvpStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAnalyticsEvent } from "@/lib/permissions";
import { getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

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
    const ip = getClientIp(req);
    const rate = checkRateLimit(`campaign:submit:${ip}`, {
      limit: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate);
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid submission" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campaign.findFirst({
        where: { OR: [{ id }, { slug: id }] },
      });
      if (!campaign) {
        return { kind: "NOT_FOUND" as const };
      }

      await tx.$executeRaw`SELECT id FROM "Campaign" WHERE id = ${campaign.id} FOR UPDATE`;

      if (campaign.status !== "ACTIVE") {
        return { kind: "INACTIVE" as const };
      }

      if (campaign.participationLimit) {
        const count = await tx.campaignSubmission.count({
          where: { campaignId: campaign.id },
        });
        if (count >= campaign.participationLimit) {
          return { kind: "FULL" as const };
        }
      }

      const submission = await tx.campaignSubmission.create({
        data: {
          campaignId: campaign.id,
          name: parsed.data.name,
          email: parsed.data.email,
          phone: parsed.data.phone || null,
          answers: (parsed.data.answers as Prisma.InputJsonValue) ?? undefined,
          status: campaign.approvalRequired ? RsvpStatus.PENDING : RsvpStatus.APPROVED,
        },
      });

      return { kind: "OK" as const, campaign, submission };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }
    if (result.kind === "INACTIVE") {
      return NextResponse.json(
        { error: "This campaign is not currently accepting submissions" },
        { status: 409 }
      );
    }
    if (result.kind === "FULL") {
      return NextResponse.json(
        { error: "This campaign has reached its participation limit" },
        { status: 409 }
      );
    }

    await recordAnalyticsEvent({
      eventId: result.campaign.eventId,
      campaignId: result.campaign.id,
      eventType: "CAMPAIGN_SUBMISSION",
    });

    return NextResponse.json({ submission: result.submission }, { status: 201 });
  } catch (error) {
    console.error("POST /api/campaigns/[id]/submit error:", error);
    return NextResponse.json({ error: "Failed to submit application" }, { status: 500 });
  }
}
