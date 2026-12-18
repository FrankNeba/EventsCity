import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { FieldType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageEvent, getEventWithAccess, recordAuditLog } from "@/lib/permissions";
import { optionalMediaUrlSchema, optionalSafeUrlSchema } from "@/lib/security";

const addContentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("speaker"),
    name: z.string().trim().min(2).max(100),
    role: z.string().trim().max(100).optional().nullable(),
    organization: z.string().trim().max(100).optional().nullable(),
    topic: z.string().trim().max(160).optional().nullable(),
    bio: z.string().trim().max(600).optional().nullable(),
    photoUrl: optionalMediaUrlSchema,
  }),
  z.object({
    kind: z.literal("sponsor"),
    name: z.string().trim().min(2).max(100),
    tier: z.string().trim().max(40).default("Partner"),
    logoUrl: optionalMediaUrlSchema,
    websiteUrl: optionalSafeUrlSchema,
  }),
  z.object({
    kind: z.literal("session"),
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().max(600).optional().nullable(),
    startTime: z.string().trim().min(1).max(40),
    endTime: z.string().trim().max(40).optional().nullable(),
    room: z.string().trim().max(80).optional().nullable(),
    speakerName: z.string().trim().max(100).optional().nullable(),
    imageUrl: optionalMediaUrlSchema,
  }),
  z.object({
    kind: z.literal("announcement"),
    title: z.string().trim().min(2).max(140),
    body: z.string().trim().min(4).max(1000),
  }),
  z.object({
    kind: z.literal("field"),
    label: z.string().trim().min(2).max(100),
    type: z.nativeEnum(FieldType).default(FieldType.SHORT_TEXT),
    required: z.boolean().default(false),
    options: z.array(z.string().trim()).default([]),
    helpText: z.string().trim().max(200).optional().nullable(),
  }),
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const event = await prisma.eventFlyer.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        speakers: { orderBy: { sortOrder: "asc" } },
        sponsors: { orderBy: { sortOrder: "asc" } },
        sessions: { orderBy: { sortOrder: "asc" } },
        announcements: { orderBy: { createdAt: "desc" } },
        registrationFields: { orderBy: { sortOrder: "asc" } },
        campaigns: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.status === "DRAFT" || event.visibility === "PRIVATE") {
      const user = await getSessionUser();
      const { access } = await getEventWithAccess(event.id, user?.id, user?.role);
      if (!access) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
      }
    }

    return NextResponse.json({
      speakers: event.speakers,
      sponsors: event.sponsors,
      sessions: event.sessions,
      announcements: event.announcements,
      registrationFields: event.registrationFields,
      campaigns: event.campaigns,
    });
  } catch (error) {
    console.error("GET /api/events/[id]/content error:", error);
    return NextResponse.json({ error: "Failed to load event content" }, { status: 500 });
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

    const { event, access } = await getEventWithAccess(id, user.id, user.role);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.status === "DRAFT" || event.visibility === "PRIVATE") {
      const user = await getSessionUser();
      const { access } = await getEventWithAccess(event.id, user?.id, user?.role);
      if (!access) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
      }
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = addContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid content payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let item: unknown = null;

    if (data.kind === "speaker") {
      item = await prisma.speaker.create({
        data: {
          eventId: event.id,
          name: data.name,
          role: data.role || null,
          organization: data.organization || null,
          topic: data.topic || null,
          bio: data.bio || null,
          photoUrl: data.photoUrl || null,
        },
      });
    } else if (data.kind === "sponsor") {
      item = await prisma.sponsor.create({
        data: {
          eventId: event.id,
          name: data.name,
          tier: data.tier,
          logoUrl: data.logoUrl || null,
          websiteUrl: data.websiteUrl || null,
        },
      });
    } else if (data.kind === "session") {
      item = await prisma.session.create({
        data: {
          eventId: event.id,
          title: data.title,
          description: data.description || null,
          startTime: data.startTime,
          endTime: data.endTime || null,
          room: data.room || null,
          speakerName: data.speakerName || null,
          imageUrl: data.imageUrl || null,
        },
      });
    } else if (data.kind === "announcement") {
      item = await prisma.announcement.create({
        data: {
          eventId: event.id,
          title: data.title,
          body: data.body,
        },
      });
    } else if (data.kind === "field") {
      const fieldKey =
        data.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 32) +
        "_" +
        Math.random().toString(36).slice(2, 5);
      item = await prisma.registrationField.create({
        data: {
          eventId: event.id,
          label: data.label,
          fieldKey,
          type: data.type,
          required: data.required,
          options: data.options,
          helpText: data.helpText || null,
        },
      });
    }

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: `CONTENT_ADDED_${data.kind.toUpperCase()}`,
      target: event.id,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events/[id]/content error:", error);
    return NextResponse.json({ error: "Failed to add content" }, { status: 500 });
  }
}

export async function DELETE(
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

    if (event.status === "DRAFT" || event.visibility === "PRIVATE") {
      const user = await getSessionUser();
      const { access } = await getEventWithAccess(event.id, user?.id, user?.role);
      if (!access) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
      }
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const kind = searchParams.get("kind");
    const itemId = searchParams.get("itemId");

    if (!kind || !itemId) {
      return NextResponse.json({ error: "kind and itemId are required" }, { status: 400 });
    }

    if (kind === "speaker") {
      await prisma.speaker.deleteMany({ where: { id: itemId, eventId: event.id } });
    } else if (kind === "sponsor") {
      await prisma.sponsor.deleteMany({ where: { id: itemId, eventId: event.id } });
    } else if (kind === "session") {
      await prisma.session.deleteMany({ where: { id: itemId, eventId: event.id } });
    } else if (kind === "announcement") {
      await prisma.announcement.deleteMany({ where: { id: itemId, eventId: event.id } });
    } else if (kind === "field") {
      await prisma.registrationField.deleteMany({ where: { id: itemId, eventId: event.id } });
    } else {
      return NextResponse.json({ error: "Unknown content kind" }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/events/[id]/content error:", error);
    return NextResponse.json({ error: "Failed to delete content item" }, { status: 500 });
  }
}

const updateContentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("speaker"),
    id: z.string().min(1),
    name: z.string().trim().min(2).max(100),
    role: z.string().trim().max(100).optional().nullable(),
    organization: z.string().trim().max(100).optional().nullable(),
    topic: z.string().trim().max(160).optional().nullable(),
    bio: z.string().trim().max(600).optional().nullable(),
    photoUrl: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    kind: z.literal("sponsor"),
    id: z.string().min(1),
    name: z.string().trim().min(2).max(100),
    tier: z.string().trim().max(40).default("Partner"),
    logoUrl: z.string().trim().max(300).optional().nullable(),
    websiteUrl: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    kind: z.literal("session"),
    id: z.string().min(1),
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().max(600).optional().nullable(),
    startTime: z.string().trim().min(1).max(40),
    endTime: z.string().trim().max(40).optional().nullable(),
    room: z.string().trim().max(80).optional().nullable(),
    speakerName: z.string().trim().max(100).optional().nullable(),
    imageUrl: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    kind: z.literal("announcement"),
    id: z.string().min(1),
    title: z.string().trim().min(2).max(140),
    body: z.string().trim().min(4).max(1000),
  }),
  z.object({
    kind: z.literal("field"),
    id: z.string().min(1),
    label: z.string().trim().min(2).max(100),
    type: z.nativeEnum(FieldType).default(FieldType.SHORT_TEXT),
    required: z.boolean().default(false),
    options: z.array(z.string().trim()).default([]),
    helpText: z.string().trim().max(200).optional().nullable(),
  }),
]);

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

    if (event.status === "DRAFT" || event.visibility === "PRIVATE") {
      const user = await getSessionUser();
      const { access } = await getEventWithAccess(event.id, user?.id, user?.role);
      if (!access) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
      }
    }
    if (!canManageEvent(access)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let item: unknown = null;

    if (data.kind === "speaker") {
      const existing = await prisma.speaker.findFirst({ where: { id: data.id, eventId: event.id } });
      if (!existing) return NextResponse.json({ error: "Speaker not found" }, { status: 404 });
      item = await prisma.speaker.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          role: data.role || null,
          organization: data.organization || null,
          topic: data.topic || null,
          bio: data.bio || null,
          photoUrl: data.photoUrl || null,
        },
      });
    } else if (data.kind === "sponsor") {
      const existing = await prisma.sponsor.findFirst({ where: { id: data.id, eventId: event.id } });
      if (!existing) return NextResponse.json({ error: "Sponsor not found" }, { status: 404 });
      item = await prisma.sponsor.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          tier: data.tier,
          logoUrl: data.logoUrl || null,
          websiteUrl: data.websiteUrl || null,
        },
      });
    } else if (data.kind === "session") {
      const existing = await prisma.session.findFirst({ where: { id: data.id, eventId: event.id } });
      if (!existing) return NextResponse.json({ error: "Session not found" }, { status: 404 });
      item = await prisma.session.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          description: data.description || null,
          startTime: data.startTime,
          endTime: data.endTime || null,
          room: data.room || null,
          speakerName: data.speakerName || null,
          imageUrl: data.imageUrl || null,
        },
      });
    } else if (data.kind === "announcement") {
      const existing = await prisma.announcement.findFirst({ where: { id: data.id, eventId: event.id } });
      if (!existing) return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
      item = await prisma.announcement.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          body: data.body,
        },
      });
    } else if (data.kind === "field") {
      const existing = await prisma.registrationField.findFirst({ where: { id: data.id, eventId: event.id } });
      if (!existing) return NextResponse.json({ error: "Registration field not found" }, { status: 404 });
      item = await prisma.registrationField.update({
        where: { id: existing.id },
        data: {
          label: data.label,
          type: data.type,
          required: data.required,
          options: data.options,
          helpText: data.helpText || null,
        },
      });
    }

    await recordAuditLog({
      actorId: user.id,
      eventId: event.id,
      action: `CONTENT_UPDATED_${data.kind.toUpperCase()}`,
      target: event.id,
    });

    return NextResponse.json({ item });
  } catch (error) {
    console.error("PATCH /api/events/[id]/content error:", error);
    return NextResponse.json({ error: "Failed to update content item" }, { status: 500 });
  }
}
