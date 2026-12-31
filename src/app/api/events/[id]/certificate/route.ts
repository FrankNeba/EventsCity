import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { hasEventProEntitlement } from "@/lib/entitlements";
import { optionalMediaUrlSchema } from "@/lib/security";
import { DEFAULT_CERTIFICATE_CONFIG } from "@/lib/pdf-certificate";

const certConfigSchema = z.object({
  nameYPercent: z.number().min(10).max(90).default(DEFAULT_CERTIFICATE_CONFIG.nameYPercent),
  nameXPercent: z.number().min(10).max(90).default(DEFAULT_CERTIFICATE_CONFIG.nameXPercent),
  nameColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color")
    .default(DEFAULT_CERTIFICATE_CONFIG.nameColor),
  nameFontSize: z.number().int().min(28).max(120).default(DEFAULT_CERTIFICATE_CONFIG.nameFontSize),
  showDate: z.boolean().default(DEFAULT_CERTIFICATE_CONFIG.showDate),
  dateYPercent: z.number().min(15).max(95).default(DEFAULT_CERTIFICATE_CONFIG.dateYPercent),
  dateColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color")
    .default(DEFAULT_CERTIFICATE_CONFIG.dateColor),
  showQr: z.boolean().default(DEFAULT_CERTIFICATE_CONFIG.showQr),
  qrPosition: z.enum(["bottom-right", "bottom-left", "top-right"]).default("bottom-right"),
  subtitleText: z.string().trim().max(80).optional(),
});

const patchCertSchema = z.object({
  certificateEnabled: z.boolean().optional(),
  certificateTemplateUrl: optionalMediaUrlSchema,
  certificateConfigJson: certConfigSchema.optional(),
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
    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const org = event.organizationId
      ? await prisma.organization.findUnique({
          where: { id: event.organizationId },
          select: { proExpiresAt: true, subdomainActive: true },
        })
      : null;

    const hasPro = hasEventProEntitlement(
      { planCode: event.planCode, organization: org },
      user.role
    );

    return NextResponse.json({
      hasPro,
      certificateEnabled: event.certificateEnabled,
      certificateTemplateUrl: event.certificateTemplateUrl,
      certificateConfigJson: event.certificateConfigJson || DEFAULT_CERTIFICATE_CONFIG,
    });
  } catch (error) {
    console.error("GET /api/events/[id]/certificate error:", error);
    return NextResponse.json({ error: "Failed to load certificate settings" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const org = event.organizationId
      ? await prisma.organization.findUnique({
          where: { id: event.organizationId },
          select: { proExpiresAt: true, subdomainActive: true },
        })
      : null;

    const hasPro = hasEventProEntitlement(
      { planCode: event.planCode, organization: org },
      user.role
    );

    if (!hasPro) {
      return NextResponse.json(
        {
          error:
            "Custom Attendance Certificates require Event Pro Pass (3,000 XAF) or Organization Pro (10,000 XAF/month).",
          upgradeRequired: true,
        },
        { status: 402 }
      );
    }

    const body = await req.json();
    const parsed = patchCertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid certificate settings" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updated = await prisma.eventFlyer.update({
      where: { id: event.id },
      data: {
        ...(data.certificateEnabled !== undefined
          ? { certificateEnabled: data.certificateEnabled }
          : {}),
        ...(data.certificateTemplateUrl !== undefined
          ? { certificateTemplateUrl: data.certificateTemplateUrl || null }
          : {}),
        ...(data.certificateConfigJson !== undefined
          ? {
              certificateConfigJson:
                data.certificateConfigJson as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
      select: {
        certificateEnabled: true,
        certificateTemplateUrl: true,
        certificateConfigJson: true,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: "CERTIFICATE_SETTINGS_UPDATED",
      target: event.id,
      metadata: {
        certificateEnabled: updated.certificateEnabled,
        hasCustomTemplate: Boolean(updated.certificateTemplateUrl),
      },
    });

    return NextResponse.json({
      ok: true,
      ...updated,
    });
  } catch (error) {
    console.error("PATCH /api/events/[id]/certificate error:", error);
    return NextResponse.json({ error: "Failed to save certificate settings" }, { status: 500 });
  }
}
