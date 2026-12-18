import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/permissions";
import { PAID_PLAN_CODES } from "@/lib/plans";

const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
  email: z.string().trim().email("Valid email is required").toLowerCase().optional(),
  role: z.nativeEnum(UserRole).optional(),
  organization: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  emailVerified: z.boolean().optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(100)
    .optional()
    .or(z.literal("")),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        bio: true,
        organization: true,
        role: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        orgMemberships: {
          orderBy: { createdAt: "desc" },
          include: {
            organization: {
              include: {
                _count: { select: { members: true, events: true, invites: true } },
                members: {
                  where: { role: "OWNER" },
                  select: { userId: true },
                },
              },
            },
          },
        },
        events: {
          orderBy: { createdAt: "desc" },
          include: {
            organization: { select: { id: true, name: true, slug: true, subdomainActive: true } },
            _count: { select: { rsvps: true, campaigns: true, bookmarks: true } },
            payments: {
              orderBy: { createdAt: "desc" },
              take: 5,
              select: {
                id: true,
                transactionId: true,
                planCode: true,
                amount: true,
                currency: true,
                status: true,
                provider: true,
                paidAt: true,
                createdAt: true,
              },
            },
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            transactionId: true,
            eventId: true,
            planCode: true,
            amount: true,
            currency: true,
            provider: true,
            paymentChannel: true,
            status: true,
            paidAt: true,
            createdAt: true,
            event: {
              select: { id: true, title: true, slug: true, planCode: true },
            },
          },
        },
        _count: {
          select: {
            rsvps: true,
            bookmarks: true,
            auditLogs: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const soleOwnerOrgs = user.orgMemberships
      .filter(
        (m) =>
          m.role === "OWNER" &&
          m.organization.members.length === 1 &&
          m.organization.members[0]?.userId === user.id
      )
      .map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
      }));

    const paidEvents = user.events.filter((e) => PAID_PLAN_CODES.includes(e.planCode));

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        organization: user.organization,
        role: user.role,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        organizations: user.orgMemberships.map((m) => ({
          membershipId: m.id,
          role: m.role,
          joinedAt: m.createdAt,
          id: m.organization.id,
          name: m.organization.name,
          slug: m.organization.slug,
          description: m.organization.description,
          brandColor: m.organization.brandColor,
          secondaryColor: m.organization.secondaryColor,
          websiteUrl: m.organization.websiteUrl,
          subdomainActive: m.organization.subdomainActive,
          membersCount: m.organization._count.members,
          eventsCount: m.organization._count.events,
          isSoleOwner: soleOwnerOrgs.some((o) => o.id === m.organization.id),
        })),
        events: user.events.map((ev) => ({
          id: ev.id,
          slug: ev.slug,
          title: ev.title,
          category: ev.category,
          format: ev.format,
          visibility: ev.visibility,
          status: ev.status,
          planCode: ev.planCode,
          isFeatured: ev.isFeatured,
          isFree: ev.isFree,
          ticketPrice: ev.ticketPrice,
          currency: ev.currency,
          startDate: ev.startDate,
          city: ev.city,
          country: ev.country,
          viewsCount: ev.viewsCount,
          sharesCount: ev.sharesCount,
          rsvpsCount: ev._count.rsvps,
          campaignsCount: ev._count.campaigns,
          organization: ev.organization,
          payments: ev.payments,
          createdAt: ev.createdAt,
        })),
        payments: user.payments,
        counts: {
          events: user.events.length,
          paidEvents: paidEvents.length,
          organizations: user.orgMemberships.length,
          rsvps: user._count.rsvps,
          bookmarks: user._count.bookmarks,
          payments: user.payments.length,
        },
        deletionImpact: {
          eventsOrphaned: user.events.length,
          paidEventsAffected: paidEvents.length,
          orgMembershipsRemoved: user.orgMemberships.length,
          soleOwnerOrganizations: soleOwnerOrgs,
          rsvpsUnlinked: user._count.rsvps,
          paymentsUnlinked: user.payments.length,
        },
      },
    });
  } catch (error) {
    console.error("GET /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "Failed to load user details" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const adminUser = auth.user!;

    const { id } = await context.params;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Security guard: prevent admin from demoting themselves
    if (existing.id === adminUser.id && data.role && data.role !== UserRole.ADMIN) {
      return NextResponse.json(
        { error: "You cannot demote your own administrator account." },
        { status: 400 }
      );
    }

    // Security guard: prevent removing the last remaining platform ADMIN
    if (existing.role === UserRole.ADMIN && data.role === UserRole.USER) {
      const adminCount = await prisma.user.count({ where: { role: UserRole.ADMIN } });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Platform must retain at least one administrator account." },
          { status: 400 }
        );
      }
    }

    if (data.email && data.email !== existing.email) {
      const clash = await prisma.user.findUnique({ where: { email: data.email } });
      if (clash) {
        return NextResponse.json(
          { error: "Another account already uses this email address." },
          { status: 409 }
        );
      }
    }

    const updatePayload: Record<string, unknown> = {};
    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.email !== undefined) updatePayload.email = data.email;
    if (data.role !== undefined) updatePayload.role = data.role;
    if (data.organization !== undefined) updatePayload.organization = data.organization || null;
    if (data.bio !== undefined) updatePayload.bio = data.bio || null;
    if (data.emailVerified !== undefined) updatePayload.emailVerified = data.emailVerified;
    if (data.newPassword) {
      updatePayload.passwordHash = await hashPassword(data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: updatePayload,
      select: {
        id: true,
        name: true,
        email: true,
        organization: true,
        bio: true,
        role: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await recordAuditLog({
      actorId: adminUser.id,
      action: "ADMIN_USER_UPDATED",
      target: updated.id,
      metadata: {
        email: updated.email,
        previousRole: existing.role,
        newRole: updated.role,
        passwordReset: Boolean(data.newPassword),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const adminUser = auth.user!;

    const { id } = await context.params;
    const existing = await prisma.user.findUnique({
      where: { id },
      include: {
        _count: {
          select: { events: true, orgMemberships: true, payments: true, rsvps: true },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Security guard: cannot delete own account
    if (existing.id === adminUser.id) {
      return NextResponse.json(
        { error: "You cannot delete your own active administrator account." },
        { status: 400 }
      );
    }

    // Security guard: cannot delete last admin
    if (existing.role === UserRole.ADMIN) {
      const adminCount = await prisma.user.count({ where: { role: UserRole.ADMIN } });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot delete the last remaining platform administrator." },
          { status: 400 }
        );
      }
    }

    // Require explicit confirmation email header/body to protect against accidental/CSRF deletion
    const body = (await req.json().catch(() => ({}))) as { confirmEmail?: string };
    const confirmHeader = req.headers.get("x-confirm-delete-email");
    const providedConfirm = (body.confirmEmail || confirmHeader || "").trim().toLowerCase();
    if (providedConfirm !== existing.email.toLowerCase()) {
      return NextResponse.json(
        {
          error:
            "Deletion confirmation failed: please provide the exact user email to confirm permanent deletion.",
        },
        { status: 400 }
      );
    }

    await recordAuditLog({
      actorId: adminUser.id,
      action: "ADMIN_USER_DELETED",
      target: existing.email,
      metadata: {
        deletedUserId: existing.id,
        deletedUserName: existing.name,
        deletedUserRole: existing.role,
        eventsCount: existing._count.events,
        orgMembershipsCount: existing._count.orgMemberships,
      },
    });

    await prisma.user.delete({ where: { id: existing.id } });

    return NextResponse.json({
      ok: true,
      deletedUserId: existing.id,
      message: `User ${existing.email} has been permanently deleted.`,
    });
  } catch (error) {
    console.error("DELETE /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
