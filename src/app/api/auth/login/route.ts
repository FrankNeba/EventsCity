import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, signSessionToken, verifyPassword } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required").max(200),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`auth:login:ip:${ip}`, {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit, "Too many login attempts. Please wait 15 minutes.");
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    const accountLimit = checkRateLimit(`auth:login:acct:${ip}:${email}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!accountLimit.allowed) {
      return rateLimitResponse(
        accountLimit,
        "Too many failed attempts for this account. Please try again shortly."
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (!user.emailVerified) {
      // Rate-limit verification email resends (5 min cooldown per email) to prevent inbox bombing
      const resendLimit = checkRateLimit(`auth:verify-resend:${user.id}`, {
        limit: 1,
        windowMs: 5 * 60 * 1000,
      });

      if (resendLimit.allowed) {
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        await prisma.user.update({
          where: { id: user.id },
          data: {
            verificationTokenHash: tokenHash,
            verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        const origin = getCanonicalOrigin(req);
        await sendVerificationEmail({
          to: user.email,
          name: user.name,
          verifyUrl: `${origin}/verify-email?token=${encodeURIComponent(rawToken)}`,
        });
      }

      return NextResponse.json(
        {
          error:
            "Please verify your email address before signing in. A verification link has been sent to your email.",
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        organization: user.organization,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
