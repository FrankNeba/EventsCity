import { NextRequest, NextResponse } from "next/server";
import { OrganizationRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isOrgAdmin } from "@/lib/permissions";
import { isSafeUrl } from "@/lib/security";

async function getMembership(organizationId: string, userId: string) {
  return prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
  });
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const membership = await getMembership(id, user.id);
    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        members: {
          orderBy: { createdAt: "asc" },
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
        invites: {
          orderBy: { createdAt: "desc" },
        },
        events: {
          orderBy: { startDate: "desc" },
          include: {
            _count: {
              select: { rsvps: true, campaigns: true },
            },
          },
        },
      },
    });

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    return NextResponse.json({
      organization,
      currentRole: membership.role,
    });
  } catch (error) {
    console.error("GET /api/organizations/[id] error:", error);
    return NextResponse.json({ error: "Failed to load organization" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const membership = await getMembership(id, user.id);
    if (!membership || !isOrgAdmin(membership.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();

    if (body.action === "update_member_role") {
      const { memberId, role } = body as { memberId?: string; role?: OrganizationRole };
      if (!memberId || !role || !Object.values(OrganizationRole).includes(role)) {
        return NextResponse.json({ error: "Invalid member or role" }, { status: 400 });
      }
      const target = await prisma.organizationMember.findFirst({
        where: { id: memberId, organizationId: id },
      });
      if (!target) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }
      if ((target.role === "OWNER" || role === "OWNER") && membership.role !== "OWNER") {
        return NextResponse.json(
          { error: "Only an organization owner can assign or change an owner role" },
          { status: 403 }
        );
      }
      if (target.role === "OWNER" && role !== "OWNER") {
        const ownerCount = await prisma.organizationMember.count({
          where: { organizationId: id, role: "OWNER" },
        });
        if (ownerCount <= 1) {
          return NextResponse.json({ error: "Organization must keep at least one owner" }, { status: 400 });
        }
      }
      const updatedMember = await prisma.organizationMember.update({
        where: { id: memberId },
        data: { role },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      });
      return NextResponse.json({ member: updatedMember });
    }

    if (body.action === "remove_member") {
      const { memberId } = body as { memberId?: string };
      if (!memberId) {
        return NextResponse.json({ error: "memberId is required" }, { status: 400 });
      }
      const target = await prisma.organizationMember.findFirst({
        where: { id: memberId, organizationId: id },
      });
      if (!target) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }
      if (target.role === "OWNER") {
        const ownerCount = await prisma.organizationMember.count({
          where: { organizationId: id, role: "OWNER" },
        });
        if (ownerCount <= 1) {
          return NextResponse.json({ error: "Cannot remove the only owner" }, { status: 400 });
        }
        if (membership.role !== "OWNER") {
          return NextResponse.json({ error: "Only an owner can remove an owner" }, { status: 403 });
        }
      }
      await prisma.organizationMember.delete({ where: { id: memberId } });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "revoke_invite") {
      const { inviteId } = body as { inviteId?: string };
      if (!inviteId) {
        return NextResponse.json({ error: "inviteId is required" }, { status: 400 });
      }
      await prisma.organizationInvite.deleteMany({
        where: { id: inviteId, organizationId: id },
      });
      return NextResponse.json({ ok: true });
    }

    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    const description =
      typeof body.description === "string" ? body.description.trim() || null : undefined;
    const brandColor =
      typeof body.brandColor === "string" && /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(body.brandColor.trim())
        ? body.brandColor.trim()
        : undefined;
    const secondaryColor =
      typeof body.secondaryColor === "string" &&
      /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(body.secondaryColor.trim())
        ? body.secondaryColor.trim()
        : undefined;
    const websiteUrlRaw =
      typeof body.websiteUrl === "string" ? body.websiteUrl.trim() || null : undefined;
    const logoUrlRaw =
      typeof body.logoUrl === "string" ? body.logoUrl.trim() || null : undefined;

    if (websiteUrlRaw && !isSafeUrl(websiteUrlRaw)) {
      return NextResponse.json(
        { error: "Website URL must start with http:// or https://" },
        { status: 400 }
      );
    }
    if (logoUrlRaw && !isSafeUrl(logoUrlRaw, { allowRelativeFiles: true })) {
      return NextResponse.json(
        { error: "Logo URL must be a valid https://, http://, or uploaded image path" },
        { status: 400 }
      );
    }
    const websiteUrl = websiteUrlRaw;
    const logoUrl = logoUrlRaw;

    if (name !== undefined && name.length < 2) {
      return NextResponse.json(
        { error: "Organization name must be at least 2 characters" },
        { status: 400 }
      );
    }

    const updated = await prisma.organization.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(brandColor !== undefined ? { brandColor } : {}),
        ...(secondaryColor !== undefined ? { secondaryColor } : {}),
        ...(websiteUrl !== undefined ? { websiteUrl } : {}),
        ...(logoUrl !== undefined ? { logoUrl } : {}),
      },
    });

    return NextResponse.json({ organization: updated });
  } catch (error) {
    console.error("PATCH /api/organizations/[id] error:", error);
    return NextResponse.json({ error: "Failed to update organization" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const membership = await getMembership(id, user.id);
    if (!membership || membership.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only the organization owner can delete this organization" },
        { status: 403 }
      );
    }

    await prisma.organization.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/organizations/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete organization" }, { status: 500 });
  }
}
