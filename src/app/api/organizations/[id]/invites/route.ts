import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { OrganizationRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isOrgAdmin } from "@/lib/permissions";
import { sendOrgInviteEmail } from "@/lib/email";
import { getCanonicalOrigin } from "@/lib/security";

const orgInviteSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  role: z.nativeEnum(OrganizationRole).default(OrganizationRole.ADMIN),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const membership = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: id, userId: user.id } },
    });
    if (!membership || !isOrgAdmin(membership.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const invites = await prisma.organizationInvite.findMany({
      where: { organizationId: id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invites });
  } catch (error) {
    console.error("GET /api/organizations/[id]/invites error:", error);
    return NextResponse.json({ error: "Failed to load organization invites" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const membership = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: id, userId: user.id } },
    });
    if (!membership || !isOrgAdmin(membership.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = orgInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invite payload" },
        { status: 400 }
      );
    }

    const { email, role } = parsed.data;
    if (role === OrganizationRole.OWNER && membership.role !== OrganizationRole.OWNER) {
      return NextResponse.json(
        { error: "Only an organization owner can invite another owner" },
        { status: 403 }
      );
    }
    const token = crypto.randomBytes(16).toString("hex");

    const invite = await prisma.organizationInvite.upsert({
      where: {
        organizationId_email: {
          organizationId: id,
          email,
        },
      },
      update: {
        role,
        status: "PENDING",
        invitedById: user.id,
      },
      create: {
        organizationId: id,
        email,
        role,
        token,
        status: "PENDING",
        invitedById: user.id,
      },
    });

    const org = await prisma.organization.findUnique({
      where: { id },
      select: { name: true },
    });

    const inviteUrl = `${getCanonicalOrigin(req)}/invites?token=${encodeURIComponent(invite.token)}`;
    const emailResult = await sendOrgInviteEmail({
      to: invite.email,
      orgName: org?.name || "Organization",
      role: invite.role,
      inviterName: user.name,
      inviteUrl,
    });

    return NextResponse.json({ invite, emailSent: emailResult.ok }, { status: 201 });
  } catch (error) {
    console.error("POST /api/organizations/[id]/invites error:", error);
    return NextResponse.json({ error: "Failed to invite organization admin" }, { status: 500 });
  }
}
