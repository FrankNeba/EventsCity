import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendOnlineOtpEmail } from "@/lib/email";
import { recordAnalyticsEvent, recordAuditLog } from "@/lib/permissions";
import { getClientIp, maskEmail } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("REQUEST_OTP") }),
  z.object({
    action: z.literal("CHECK_IN"),
    otpCode: z.string().trim().max(12).optional(),
    forceTakeover: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("VERIFY_ATTENDANCE_CODE"),
    code: z.string().trim().min(2).max(24),
  }),
  z.object({ action: z.literal("HEARTBEAT") }),
]);

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function cookieNameForTicket(ticketId: string): string {
  return `ef_online_${ticketId.slice(-12)}`;
}

function evaluateDoorWindow(event: {
  startDate: Date;
  endDate: Date | null;
  onlineDoorsOpen: boolean;
  status: string;
}) {
  if (event.status === "CANCELLED") {
    return { state: "CANCELLED" as const, isOpen: false };
  }
  if (event.onlineDoorsOpen) {
    return { state: "OPEN" as const, isOpen: true };
  }
  const now = Date.now();
  const opensAt = event.startDate.getTime() - 15 * 60 * 1000; // 15 min before start
  const closesAt = event.endDate
    ? event.endDate.getTime() + 60 * 60 * 1000
    : event.startDate.getTime() + 6 * 60 * 60 * 1000;

  if (now < opensAt) {
    return {
      state: "TOO_EARLY" as const,
      isOpen: false,
      opensAt: new Date(opensAt).toISOString(),
    };
  }
  if (now > closesAt || event.status === "COMPLETED") {
    return { state: "ENDED" as const, isOpen: false };
  }
  return { state: "OPEN" as const, isOpen: true };
}

async function resolveTicketByToken(token: string) {
  let ticket = await prisma.ticket.findUnique({
    where: { ticketToken: token },
    include: {
      rsvp: true,
      event: {
        select: {
          id: true,
          slug: true,
          title: true,
          tagline: true,
          coverImageUrl: true,
          accentColor: true,
          secondaryColor: true,
          startDate: true,
          endDate: true,
          timezone: true,
          status: true,
          isOnline: true,
          format: true,
          onlineUrl: true,
          onlineCheckInMode: true,
          onlineDoorsOpen: true,
          attendanceCode: true,
          attendanceCodeExpiresAt: true,
          certificateEnabled: true,
          organizerName: true,
        },
      },
    },
  });

  // Backwards compatibility for legacy RSVPs created before Ticket table
  if (!ticket) {
    const rsvp = await prisma.rsvp.findUnique({
      where: { ticketToken: token },
    });
    if (rsvp) {
      await prisma.ticket.create({
        data: {
          rsvpId: rsvp.id,
          eventId: rsvp.eventId,
          ticketTierId: rsvp.ticketTierId,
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
        where: { ticketToken: token },
        include: {
          rsvp: true,
          event: {
            select: {
              id: true,
              slug: true,
              title: true,
              tagline: true,
              coverImageUrl: true,
              accentColor: true,
              secondaryColor: true,
              startDate: true,
              endDate: true,
              timezone: true,
              status: true,
              isOnline: true,
              format: true,
              onlineUrl: true,
              onlineCheckInMode: true,
              onlineDoorsOpen: true,
              attendanceCode: true,
              attendanceCodeExpiresAt: true,
              certificateEnabled: true,
              organizerName: true,
            },
          },
        },
      });
    }
  }

  return ticket;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const ticket = await resolveTicketByToken(token.trim());
    if (!ticket) {
      return NextResponse.json({ error: "Invalid or unknown ticket link" }, { status: 404 });
    }

    const cookieStore = await cookies();
    const sessionSecret = cookieStore.get(cookieNameForTicket(ticket.id))?.value || "";
    const isCurrentDeviceSession = Boolean(
      sessionSecret &&
        ticket.activeSessionHash &&
        sha256(sessionSecret) === ticket.activeSessionHash
    );

    const doorWindow = evaluateDoorWindow(ticket.event);
    const hasRealEmail = Boolean(
      ticket.holderEmail && !ticket.holderEmail.endsWith("@phone.eventscity.local")
    );
    const hasActiveAttendanceCode = Boolean(
      ticket.event.attendanceCode &&
        ticket.event.attendanceCodeExpiresAt &&
        ticket.event.attendanceCodeExpiresAt.getTime() > Date.now()
    );

    const isEligibleStatus =
      ticket.rsvp.status === "CONFIRMED" || ticket.rsvp.status === "APPROVED";

    return NextResponse.json({
      ticket: {
        id: ticket.id,
        ticketNumber: ticket.ticketNumber,
        referenceCode: ticket.referenceCode,
        holderName: ticket.holderName,
        maskedEmail: hasRealEmail && ticket.holderEmail ? maskEmail(ticket.holderEmail) : null,
        hasRealEmail,
        rsvpStatus: ticket.rsvp.status,
        isEligibleStatus,
        checkedInAt: ticket.checkedInAt,
        checkInGate: ticket.checkInGate,
        isCurrentDeviceSession,
        hasOtherActiveDevice: Boolean(ticket.activeSessionHash && !isCurrentDeviceSession),
        attendanceVerifiedAt: ticket.attendanceVerifiedAt,
        certificateCode: ticket.certificateCode,
      },
      event: {
        id: ticket.event.id,
        slug: ticket.event.slug,
        title: ticket.event.title,
        tagline: ticket.event.tagline,
        coverImageUrl: ticket.event.coverImageUrl,
        accentColor: ticket.event.accentColor,
        secondaryColor: ticket.event.secondaryColor,
        startDate: ticket.event.startDate,
        endDate: ticket.event.endDate,
        timezone: ticket.event.timezone,
        organizerName: ticket.event.organizerName,
        onlineCheckInMode: ticket.event.onlineCheckInMode,
        hasOnlineLink: Boolean(ticket.event.onlineUrl),
        certificateEnabled: ticket.event.certificateEnabled,
        hasActiveAttendanceCode,
      },
      doorWindow,
    });
  } catch (error) {
    console.error("GET /api/join/[token] error:", error);
    return NextResponse.json({ error: "Failed to load check-in gate" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`join:action:${ip}`, {
      limit: 40,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) {
      return rateLimitResponse(rate, "Too many check-in attempts. Please wait a moment.");
    }

    const { token } = await context.params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid check-in request" },
        { status: 400 }
      );
    }

    const ticket = await resolveTicketByToken(token.trim());
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (ticket.rsvp.status !== "CONFIRMED" && ticket.rsvp.status !== "APPROVED") {
      return NextResponse.json(
        {
          error: `This ticket cannot check in yet because its status is ${ticket.rsvp.status}.`,
        },
        { status: 403 }
      );
    }

    const data = parsed.data;
    const cookieStore = await cookies();
    const cName = cookieNameForTicket(ticket.id);

    if (data.action === "REQUEST_OTP") {
      const otpRate = checkRateLimit(`join:otp:${ticket.id}`, {
        limit: 4,
        windowMs: 10 * 60 * 1000,
      });
      if (!otpRate.allowed) {
        return rateLimitResponse(otpRate, "Verification code already sent. Please wait a few minutes.");
      }

      const otpCode = String(crypto.randomInt(100000, 999999));
      const otpHash = sha256(otpCode);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await prisma.ticket.update({
        where: { id: ticket.id },
        data: {
          onlineOtpHash: otpHash,
          onlineOtpExpiresAt: expiresAt,
        },
      });

      const hasRealEmail = Boolean(
        ticket.holderEmail && !ticket.holderEmail.endsWith("@phone.eventscity.local")
      );
      let emailSent = false;
      if (hasRealEmail && ticket.holderEmail) {
        const res = await sendOnlineOtpEmail({
          to: ticket.holderEmail,
          guestName: ticket.holderName,
          eventTitle: ticket.event.title,
          otpCode,
        });
        emailSent = res.ok;
      }

      return NextResponse.json({
        ok: true,
        emailSent,
        maskedEmail: hasRealEmail && ticket.holderEmail ? maskEmail(ticket.holderEmail) : null,
        // In non-production dev without Resend configured, return hint so devs can test easily
        ...(process.env.NODE_ENV !== "production" && !emailSent ? { devOtpCode: otpCode } : {}),
        message: emailSent
          ? "A 6-digit check-in code has been sent to your registered email."
          : "Verification code generated. If you did not register with an email, use your reference code or ask the organizer.",
      });
    }

    if (data.action === "CHECK_IN") {
      const doorWindow = evaluateDoorWindow(ticket.event);
      if (!doorWindow.isOpen) {
        return NextResponse.json(
          {
            error:
              doorWindow.state === "TOO_EARLY"
                ? "Online check-in opens 15 minutes before the event starts."
                : "This online event session has ended or been cancelled.",
          },
          { status: 403 }
        );
      }

      const currentCookie = cookieStore.get(cName)?.value || "";
      const isSameDevice = Boolean(
        currentCookie &&
          ticket.activeSessionHash &&
          sha256(currentCookie) === ticket.activeSessionHash
      );

      // Require OTP (or reference code fallback if phone-only registration) when mode is OTP_REQUIRED
      const needsOtp =
        ticket.event.onlineCheckInMode === "OTP_REQUIRED" && !isSameDevice;

      if (needsOtp) {
        const submitted = (data.otpCode || "").trim();
        const hasRealEmail = Boolean(
          ticket.holderEmail && !ticket.holderEmail.endsWith("@phone.eventscity.local")
        );

        let verified = false;
        if (
          ticket.onlineOtpHash &&
          ticket.onlineOtpExpiresAt &&
          ticket.onlineOtpExpiresAt.getTime() > Date.now() &&
          sha256(submitted) === ticket.onlineOtpHash
        ) {
          verified = true;
        } else if (
          !hasRealEmail &&
          ticket.holderPhone &&
          submitted.replace(/\D/g, "").slice(-4) ===
            ticket.holderPhone.replace(/\D/g, "").slice(-4) &&
          submitted.replace(/\D/g, "").length >= 4
        ) {
          // Phone-only registrant verification using last 4+ digits of registered phone
          verified = true;
        }

        if (!verified) {
          return NextResponse.json(
            {
              error: hasRealEmail
                ? "Invalid or expired 6-digit verification code. Request a fresh code above."
                : "Enter the last 4 digits of the phone number you registered with.",
            },
            { status: 401 }
          );
        }
      }

      // Single active device lock: block casual link-sharing unless verified owner takes over
      if (ticket.activeSessionHash && !isSameDevice && !data.forceTakeover && !needsOtp) {
        return NextResponse.json(
          {
            error:
              "This ticket is already checked in on another device. Only 1 active device per ticket is allowed.",
            deviceConflict: true,
          },
          { status: 409 }
        );
      }

      const rawSessionSecret = crypto.randomBytes(32).toString("hex");
      const sessionHash = sha256(rawSessionSecret);
      const now = new Date();

      await prisma.$transaction(async (db) => {
        await db.ticket.update({
          where: { id: ticket.id },
          data: {
            checkedInAt: ticket.checkedInAt || now,
            checkedInBy: ticket.checkedInBy || "ONLINE_VERIFIED",
            checkInGate: ticket.checkInGate || "ONLINE_GATE",
            activeSessionHash: sessionHash,
            lastOnlinePingAt: now,
            onlineOtpHash: null,
            onlineOtpExpiresAt: null,
          },
        });

        if (!ticket.rsvp.checkedInAt) {
          await db.rsvp.update({
            where: { id: ticket.rsvp.id },
            data: {
              checkedInAt: now,
              checkedInBy: "ONLINE_VERIFIED",
              checkInGate: "ONLINE_GATE",
            },
          });
        }
      });

      const isProd = process.env.NODE_ENV === "production";
      cookieStore.set(cName, rawSessionSecret, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
        maxAge: 60 * 60 * 12, // 12 hours
      });

      await Promise.all([
        recordAnalyticsEvent({
          eventId: ticket.event.id,
          eventType: "ONLINE_CHECK_IN",
          source: "ONLINE_GATE",
        }),
        recordAuditLog({
          eventId: ticket.event.id,
          action: "ONLINE_ATTENDEE_CHECKED_IN",
          target: ticket.id,
          metadata: { holderName: ticket.holderName, gate: "ONLINE_GATE" },
        }),
      ]);

      return NextResponse.json({
        ok: true,
        checkedIn: true,
        canEnterRoom: Boolean(ticket.event.onlineUrl),
        accessUrl: ticket.event.onlineUrl
          ? `/api/join/${encodeURIComponent(ticket.ticketToken)}/access`
          : null,
      });
    }

    if (data.action === "VERIFY_ATTENDANCE_CODE") {
      if (!ticket.checkedInAt) {
        return NextResponse.json(
          { error: "Please check in to the event first before entering the attendance code." },
          { status: 400 }
        );
      }
      if (
        !ticket.event.attendanceCode ||
        !ticket.event.attendanceCodeExpiresAt ||
        ticket.event.attendanceCodeExpiresAt.getTime() < Date.now()
      ) {
        return NextResponse.json(
          {
            error:
              "No live attendance code is currently active. Wait for the organizer to announce it during the session.",
          },
          { status: 400 }
        );
      }

      if (
        data.code.trim().toUpperCase() !==
        ticket.event.attendanceCode.trim().toUpperCase()
      ) {
        return NextResponse.json(
          { error: "Incorrect attendance code. Double-check the code announced by the host." },
          { status: 400 }
        );
      }

      const certCode =
        ticket.certificateCode ||
        `CERT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

      const updated = await prisma.ticket.update({
        where: { id: ticket.id },
        data: {
          attendanceVerifiedAt: new Date(),
          ...(ticket.event.certificateEnabled
            ? {
                certificateCode: certCode,
                certificateIssuedAt: ticket.certificateIssuedAt || new Date(),
              }
            : {}),
        },
      });

      return NextResponse.json({
        ok: true,
        attendanceVerifiedAt: updated.attendanceVerifiedAt,
        certificateCode: updated.certificateCode,
        message: ticket.event.certificateEnabled
          ? "Attendance verified! Your official Certificate of Attendance is now unlocked."
          : "Live attendance verified successfully!",
      });
    }

    if (data.action === "HEARTBEAT") {
      const currentCookie = cookieStore.get(cName)?.value || "";
      if (
        !currentCookie ||
        !ticket.activeSessionHash ||
        sha256(currentCookie) !== ticket.activeSessionHash
      ) {
        return NextResponse.json(
          { ok: false, kicked: true, error: "Session replaced by another device." },
          { status: 401 }
        );
      }
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { lastOnlinePingAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/join/[token] error:", error);
    return NextResponse.json({ error: "Online check-in failed" }, { status: 500 });
  }
}
