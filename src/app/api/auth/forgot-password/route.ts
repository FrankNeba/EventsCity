import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const forgotSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`auth:forgot:ip:${ip}`, {
      limit: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit, "Too many reset requests. Please try again later.");
    }

    const body = await req.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Valid email is required" },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const emailLimit = checkRateLimit(`auth:forgot:email:${email}`, {
      limit: 3,
      windowMs: 15 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: tokenHash,
          resetExpires: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      const origin = getCanonicalOrigin(req);
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Failed to process password reset request" }, { status: 500 });
  }
}
