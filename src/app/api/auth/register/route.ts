import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { getCanonicalOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  organization: z.string().trim().max(100).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`auth:register:${ip}`, {
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return rateLimitResponse(limit, "Too many registration attempts. Please try again later.");
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password, organization } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const rawVerifyToken = crypto.randomBytes(32).toString("hex");
    const verifyTokenHash = crypto.createHash("sha256").update(rawVerifyToken).digest("hex");

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        organization: organization || null,
        emailVerified: false,
        verificationTokenHash: verifyTokenHash,
        verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      select: {
        id: true,
        name: true,
        email: true,
        organization: true,
        role: true,
        createdAt: true,
      },
    });

    const origin = getCanonicalOrigin(req);
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verifyUrl: `${origin}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`,
    });

    return NextResponse.json(
      {
        user,
        requiresVerification: true,
        message: "Account created! Please check your email to verify your address before signing in.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
