import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/permissions";

const patchOrgSchema = z.object({
  organizationId: z.string().min(1),
  subdomainActive: z.boolean(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const subdomainFilter = searchParams.get("subdomain") || "ALL";
    const rawPage = Number(searchParams.get("page") || 1);
    const rawPageSize = Number(searchParams.get("pageSize") || 20);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const pageSize = Number.isFinite(rawPageSize)
      ? Math.max(1, Math.min(Math.floor(rawPageSize), 50))
      : 20;

    const where: Prisma.OrganizationWhereInput = {};
    if (subdomainFilter === "ACTIVE") where.subdomainActive = true;
    else if (subdomainFilter === "PENDING") where.subdomainActive = false;

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, organizations] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          members: {
            orderBy: { createdAt: "asc" },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  role: true,
                },
              },
            },
          },
          events: {
            orderBy: { createdAt: "desc" },
            take: 25,
            select: {
              id: true,
              slug: true,
              title: true,
              status: true,
              planCode: true,
              isFeatured: true,
              startDate: true,
              viewsCount: true,
              _count: { select: { rsvps: true, campaigns: true } },
            },
          },
          _count: {
            select: { members: true, events: true, invites: true },
          },
        },
      }),
    ]);

    return NextResponse.json({
      organizations: organizations.map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        description: org.description,
        logoUrl: org.logoUrl,
        brandColor: org.brandColor,
        secondaryColor: org.secondaryColor,
        websiteUrl: org.websiteUrl,
        subdomainActive: org.subdomainActive,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
        counts: org._count,
        members: org.members.map((m) => ({
          id: m.id,
          role: m.role,
          joinedAt: m.createdAt,
          user: m.user,
        })),
        events: org.events.map((ev) => ({
          ...ev,
          rsvpsCount: ev._count.rsvps,
          campaignsCount: ev._count.campaigns,
        })),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/organizations error:", error);
    return NextResponse.json({ error: "Failed to load organizations" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const adminUser = auth.user!;

    const body = await req.json();
    const parsed = patchOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid organization update" }, { status: 400 });
    }

    const existing = await prisma.organization.findUnique({
      where: { id: parsed.data.organizationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const updated = await prisma.organization.update({
      where: { id: existing.id },
      data: { subdomainActive: parsed.data.subdomainActive },
    });

    await recordAuditLog({
      actorId: adminUser.id,
      action: parsed.data.subdomainActive
        ? "ADMIN_SUBDOMAIN_ACTIVATED"
        : "ADMIN_SUBDOMAIN_DEACTIVATED",
      target: existing.slug,
      metadata: { organizationId: existing.id, name: existing.name },
    });

    return NextResponse.json({ organization: updated });
  } catch (error) {
    console.error("PATCH /api/admin/organizations error:", error);
    return NextResponse.json({ error: "Failed to update organization" }, { status: 500 });
  }
}
