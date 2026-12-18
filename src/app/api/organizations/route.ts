import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OrganizationRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { optionalSafeUrlSchema } from "@/lib/security";

const RESERVED_SLUGS = new Set(["www", "api", "app", "admin", "mail"]);

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, "Subdomain slug must use lowercase letters, numbers, and hyphens")
    .optional(),
  description: z.string().trim().max(500).optional().nullable(),
  brandColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid primary hex color")
    .default("#3d5c3d"),
  secondaryColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid secondary hex color")
    .default("#fed7aa"),
  websiteUrl: optionalSafeUrlSchema,
});

function slugifyOrg(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "org"}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const memberships = await prisma.organizationMember.findMany({
      where: { userId: user.id },
      include: {
        organization: {
          include: {
            _count: { select: { members: true, events: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      organizations: memberships.map((m) => ({
        ...m.organization,
        myRole: m.role,
      })),
    });
  } catch (error) {
    console.error("GET /api/organizations error:", error);
    return NextResponse.json({ error: "Failed to load organizations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid organization data" },
        { status: 400 }
      );
    }

    const desiredSlug = parsed.data.slug || slugifyOrg(parsed.data.name);
    if (RESERVED_SLUGS.has(desiredSlug)) {
      return NextResponse.json(
        { error: "This subdomain is reserved. Please choose another." },
        { status: 400 }
      );
    }

    const existingSlug = await prisma.organization.findUnique({
      where: { slug: desiredSlug },
    });
    if (existingSlug) {
      return NextResponse.json(
        { error: "That organization subdomain is already taken." },
        { status: 409 }
      );
    }

    const org = await prisma.organization.create({
      data: {
        name: parsed.data.name,
        slug: desiredSlug,
        description: parsed.data.description || null,
        brandColor: parsed.data.brandColor,
        secondaryColor: parsed.data.secondaryColor,
        websiteUrl: parsed.data.websiteUrl || null,
        subdomainActive: user.role === "ADMIN",
        members: {
          create: {
            userId: user.id,
            role: OrganizationRole.OWNER,
          },
        },
      },
      include: {
        _count: { select: { members: true, events: true } },
      },
    });

    return NextResponse.json({ organization: { ...org, myRole: OrganizationRole.OWNER } }, { status: 201 });
  } catch (error) {
    console.error("POST /api/organizations error:", error);
    return NextResponse.json({ error: "Failed to create organization" }, { status: 500 });
  }
}
