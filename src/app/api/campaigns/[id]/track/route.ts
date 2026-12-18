import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAnalyticsEvent } from "@/lib/permissions";
import { getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const trackSchema = z.object({
  action: z.enum(["VIEW", "GENERATE", "DOWNLOAD", "SHARE"]),
});

// Privacy-safe campaign analytics endpoint.
// Never accepts, processes, or stores any participant photo or generated flyer image.
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`campaign:track:${ip}`, {
      limit: 60,
      windowMs: 5 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate);
    }
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid tracking action" }, { status: 400 });
    }

    const campaign = await prisma.campaign.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const { action } = parsed.data;
    const dataUpdate =
      action === "VIEW"
        ? { viewsCount: { increment: 1 } }
        : action === "GENERATE"
        ? { generationsCount: { increment: 1 } }
        : action === "DOWNLOAD"
        ? { downloadsCount: { increment: 1 } }
        : { sharesCount: { increment: 1 } };

    const updated = await prisma.campaign.update({
      where: { id: campaign.id },
      data: dataUpdate,
      select: {
        id: true,
        viewsCount: true,
        generationsCount: true,
        downloadsCount: true,
        sharesCount: true,
      },
    });

    await recordAnalyticsEvent({
      eventId: campaign.eventId,
      campaignId: campaign.id,
      eventType: `CAMPAIGN_${action}`,
    });

    return NextResponse.json({ ok: true, stats: updated });
  } catch (error) {
    console.error("POST /api/campaigns/[id]/track error:", error);
    return NextResponse.json({ error: "Failed to track campaign metric" }, { status: 500 });
  }
}
