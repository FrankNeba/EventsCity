import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Sign in to bookmark flyers" }, { status: 401 });
    }

    const { id } = await context.params;
    const event = await prisma.eventFlyer.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (!event) {
      return NextResponse.json({ error: "Event flyer not found" }, { status: 404 });
    }

    const existing = await prisma.bookmark.findUnique({
      where: {
        eventId_userId: {
          eventId: event.id,
          userId: sessionUser.id,
        },
      },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return NextResponse.json({ bookmarked: false });
    }

    await prisma.bookmark.create({
      data: {
        eventId: event.id,
        userId: sessionUser.id,
      },
    });

    return NextResponse.json({ bookmarked: true });
  } catch (error) {
    console.error("Bookmark error:", error);
    return NextResponse.json({ error: "Failed to update bookmark" }, { status: 500 });
  }
}
