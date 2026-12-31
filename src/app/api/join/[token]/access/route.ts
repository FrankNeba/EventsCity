import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/**
 * Protected online event redirect gate.
 * Only redirects to `event.onlineUrl` after this exact device completed
 * verified check-in (cookie matches Ticket.activeSessionHash).
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ticket = await prisma.ticket.findUnique({
    where: { ticketToken: token.trim() },
    include: {
      rsvp: { select: { status: true } },
      event: {
        select: {
          slug: true,
          onlineUrl: true,
          status: true,
        },
      },
    },
  });

  if (!ticket || !ticket.event.onlineUrl) {
    return NextResponse.redirect(new URL(`/join/${encodeURIComponent(token)}`, req.url));
  }

  const cookieStore = await cookies();
  const cName = `ef_online_${ticket.id.slice(-12)}`;
  const secret = cookieStore.get(cName)?.value || "";

  const isVerifiedDevice =
    Boolean(ticket.checkedInAt) &&
    Boolean(secret && ticket.activeSessionHash) &&
    sha256(secret) === ticket.activeSessionHash &&
    (ticket.rsvp.status === "CONFIRMED" || ticket.rsvp.status === "APPROVED") &&
    ticket.event.status !== "CANCELLED";

  if (!isVerifiedDevice) {
    return NextResponse.redirect(new URL(`/join/${encodeURIComponent(token)}`, req.url));
  }

  if (!/^https?:\/\//i.test(ticket.event.onlineUrl)) {
    return NextResponse.json({ error: "Invalid online event link" }, { status: 400 });
  }

  const res = NextResponse.redirect(ticket.event.onlineUrl, { status: 302 });
  res.headers.set("Cache-Control", "no-store, max-age=0");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
