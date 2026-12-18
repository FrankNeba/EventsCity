import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`event:share:${ip}`, {
      limit: 30,
      windowMs: 5 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate);
    }

    const { id } = await context.params;
    const event = await prisma.eventFlyer.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      select: { id: true },
    });
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const updated = await prisma.eventFlyer.update({
      where: { id: event.id },
      data: { sharesCount: { increment: 1 } },
      select: { sharesCount: true },
    });

    return NextResponse.json({ sharesCount: updated.sharesCount });
  } catch (error) {
    console.error("Share increment error:", error);
    return NextResponse.json({ error: "Failed to record share" }, { status: 500 });
  }
}
