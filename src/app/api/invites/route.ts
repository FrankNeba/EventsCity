import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const respondSchema = z.object({
  kind: z.enum(["event", "org"]).default("event"),
  inviteId: z.string().optional(),
  token: z.string().optional(),
  action: z.enum(["ACCEPT", "DECLINE"]),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");
    const user = await getSessionUser();

    let tokenInvite = null;
    let tokenOrgInvite = null;
    if (token) {
      tokenInvite = await prisma.eventInvite.findUnique({
        where: { token },
        include: {
          event: {
            select: { id: true, title: true, slug: true, startDate: true, organizerName: true },
          },
        },
      });
      if (!tokenInvite) {
        tokenOrgInvite = await prisma.organizationInvite.findUnique({
          where: { token },
          include: {
            organization: { select: { id: true, name: true, slug: true } },
          },
        });
      }
    }

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        invites: [],
        orgInvites: [],
        tokenInvite,
        tokenOrgInvite,
      });
    }

    const [invites, orgInvites] = await Promise.all([
      prisma.eventInvite.findMany({
        where: {
          OR: [{ email: user.email.toLowerCase() }, { acceptedById: user.id }],
        },
        include: {
          event: {
            select: { id: true, title: true, slug: true, startDate: true, organizerName: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.organizationInvite.findMany({
        where: {
          OR: [{ email: user.email.toLowerCase() }, { acceptedById: user.id }],
        },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      authenticated: true,
      userEmail: user.email,
      invites,
      orgInvites,
      tokenInvite,
      tokenOrgInvite,
    });
  } catch (error) {
    console.error("GET /api/invites error:", error);
    return NextResponse.json({ error: "Failed to load invites" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.inviteId && !parsed.data.token)) {
      return NextResponse.json({ error: "Invalid invite response" }, { status: 400 });
    }

    const { kind, inviteId, token, action } = parsed.data;

    if (kind === "org") {
      const invite = await prisma.organizationInvite.findFirst({
        where: inviteId ? { id: inviteId } : { token },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
        },
      });
      if (!invite) {
        return NextResponse.json({ error: "Organization invite not found" }, { status: 404 });
      }
      if (invite.email.toLowerCase() !== user.email.toLowerCase() && invite.acceptedById !== user.id) {
        return NextResponse.json(
          { error: `This invite was sent to ${invite.email}. Please sign in with that email.` },
          { status: 403 }
        );
      }

      const updated = await prisma.organizationInvite.update({
        where: { id: invite.id },
        data: {
          status: action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
          acceptedById: action === "ACCEPT" ? user.id : null,
        },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
        },
      });

      if (action === "ACCEPT") {
        await prisma.organizationMember.upsert({
          where: {
            organizationId_userId: {
              organizationId: invite.organizationId,
              userId: user.id,
            },
          },
          update: { role: invite.role },
          create: {
            organizationId: invite.organizationId,
            userId: user.id,
            role: invite.role,
          },
        });
      }

      return NextResponse.json({ orgInvite: updated });
    }

    const invite = await prisma.eventInvite.findFirst({
      where: inviteId ? { id: inviteId } : { token },
      include: {
        event: { select: { id: true, title: true, slug: true } },
      },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invite not found" }, { status: 404 });
    }

    if (invite.email.toLowerCase() !== user.email.toLowerCase() && invite.acceptedById !== user.id) {
      return NextResponse.json(
        {
          error: `This invite was sent to ${invite.email}. Please sign in with that email to respond.`,
        },
        { status: 403 }
      );
    }

    const updated = await prisma.eventInvite.update({
      where: { id: invite.id },
      data: {
        status: action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
        acceptedById: action === "ACCEPT" ? user.id : null,
      },
      include: {
        event: {
          select: { id: true, title: true, slug: true, startDate: true, organizerName: true },
        },
      },
    });

    return NextResponse.json({ invite: updated });
  } catch (error) {
    console.error("POST /api/invites error:", error);
    return NextResponse.json({ error: "Failed to respond to invite" }, { status: 500 });
  }
}
