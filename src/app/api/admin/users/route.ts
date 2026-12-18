import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PaymentStatus, Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin-auth";
import { recordAuditLog } from "@/lib/permissions";
import { PAID_PLAN_CODES } from "@/lib/plans";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  role: z.nativeEnum(UserRole).default(UserRole.USER),
  organization: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  emailVerified: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const roleFilter = searchParams.get("role") || "ALL";
    const verifiedFilter = searchParams.get("verified") || "ALL";
    const rawPage = Number(searchParams.get("page") || 1);
    const rawPageSize = Number(searchParams.get("pageSize") || 20);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const pageSize = Number.isFinite(rawPageSize)
      ? Math.max(1, Math.min(Math.floor(rawPageSize), 50))
      : 20;

    const where: Prisma.UserWhereInput = {};
    if (roleFilter === "ADMIN" || roleFilter === "USER") {
      where.role = roleFilter;
    }
    if (verifiedFilter === "VERIFIED") {
      where.emailVerified = true;
    } else if (verifiedFilter === "UNVERIFIED") {
      where.emailVerified = false;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { organization: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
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
          _count: {
            select: {
              events: true,
              orgMemberships: true,
              rsvps: true,
              payments: true,
            },
          },
          events: {
            where: { planCode: { in: PAID_PLAN_CODES } },
            select: { id: true, planCode: true },
          },
          payments: {
            where: { status: PaymentStatus.SUCCESS },
            select: { amount: true, currency: true, provider: true },
          },
          orgMemberships: {
            select: {
              role: true,
              organization: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      }),
    ]);

    const enriched = users.map((u) => {
      const totalSpentXaf = u.payments
        .filter((p) => p.provider !== "ADMIN_BYPASS" && p.provider !== "ADMIN_ADJUSTMENT")
        .reduce((sum, p) => sum + p.amount, 0);

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        organization: u.organization,
        role: u.role,
        emailVerified: u.emailVerified,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        counts: {
          events: u._count.events,
          paidEvents: u.events.length,
          organizations: u._count.orgMemberships,
          rsvps: u._count.rsvps,
          payments: u._count.payments,
        },
        totalSpentXaf,
        organizations: u.orgMemberships.map((m) => ({
          id: m.organization.id,
          name: m.organization.name,
          slug: m.organization.slug,
          role: m.role,
        })),
      };
    });

    return NextResponse.json({
      users: enriched,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to load users" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const adminUser = auth.user!;

    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid user payload" },
        { status: 400 }
      );
    }

    const { name, email, password, role, organization, bio, emailVerified } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email address already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        organization: organization || null,
        bio: bio || null,
        emailVerified,
      },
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
      action: "ADMIN_USER_CREATED",
      target: created.id,
      metadata: {
        email: created.email,
        role: created.role,
        emailVerified: created.emailVerified,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
