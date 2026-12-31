import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCanonicalOrigin } from "@/lib/security";
import { DEFAULT_CERTIFICATE_CONFIG } from "@/lib/pdf-certificate";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = token.trim();

    let ticket = await prisma.ticket.findUnique({
      where: { ticketToken: cleanToken },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            startDate: true,
            organizerName: true,
            accentColor: true,
            secondaryColor: true,
            certificateEnabled: true,
            certificateTemplateUrl: true,
            certificateConfigJson: true,
            attendanceCode: true,
            attendanceCodeExpiresAt: true,
          },
        },
      },
    });

    if (!ticket) {
      const rsvp = await prisma.rsvp.findUnique({
        where: { ticketToken: cleanToken },
      });
      if (rsvp) {
        await prisma.ticket.create({
          data: {
            rsvpId: rsvp.id,
            eventId: rsvp.eventId,
            ticketNumber: 1,
            ticketToken: rsvp.ticketToken,
            referenceCode: rsvp.referenceCode,
            holderName: rsvp.guestName,
            holderEmail: rsvp.guestEmail,
            holderPhone: rsvp.guestPhone,
            checkedInAt: rsvp.checkedInAt,
            checkedInBy: rsvp.checkedInBy,
            checkInGate: rsvp.checkInGate,
          },
        });
        ticket = await prisma.ticket.findUnique({
          where: { ticketToken: cleanToken },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                startDate: true,
                organizerName: true,
                accentColor: true,
                secondaryColor: true,
                certificateEnabled: true,
                certificateTemplateUrl: true,
                certificateConfigJson: true,
                attendanceCode: true,
                attendanceCodeExpiresAt: true,
              },
            },
          },
        });
      }
    }

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (!ticket.event.certificateEnabled) {
      return NextResponse.json(
        { error: "Certificates are not enabled for this event." },
        { status: 403 }
      );
    }

    if (!ticket.checkedInAt) {
      return NextResponse.json(
        {
          error:
            "Certificate is only issued to attendees who checked in to the event.",
        },
        { status: 403 }
      );
    }

    const hasActiveCode = Boolean(
      ticket.event.attendanceCode &&
        ticket.event.attendanceCodeExpiresAt &&
        ticket.event.attendanceCodeExpiresAt.getTime() > Date.now()
    );
    if (hasActiveCode && !ticket.attendanceVerifiedAt) {
      return NextResponse.json(
        {
          error:
            "Please enter the organizer's live attendance verification code first to unlock your certificate.",
        },
        { status: 403 }
      );
    }

    let certCode = ticket.certificateCode;
    if (!certCode) {
      certCode = `CERT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: {
          certificateCode: certCode,
          certificateIssuedAt: new Date(),
        },
      });
    }

    const origin = getCanonicalOrigin(req);
    const verifyUrl = `${origin}/verify-certificate/${encodeURIComponent(certCode)}`;

    return NextResponse.json({
      certificate: {
        attendeeName: ticket.holderName,
        eventTitle: ticket.event.title,
        eventDate: ticket.event.startDate.toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        organizerName: ticket.event.organizerName,
        certificateCode: certCode,
        verifyUrl,
        accentColor: ticket.event.accentColor,
        secondaryColor: ticket.event.secondaryColor,
        templateUrl: ticket.event.certificateTemplateUrl,
        config: ticket.event.certificateConfigJson || DEFAULT_CERTIFICATE_CONFIG,
      },
    });
  } catch (error) {
    console.error("GET /api/tickets/[token]/certificate error:", error);
    return NextResponse.json(
      { error: "Failed to load certificate data" },
      { status: 500 }
    );
  }
}
