import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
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
