import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "./auth";
import { checkRateLimit, rateLimitResponse } from "./rate-limit";

export async function requireAdmin(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
      user: null,
    };
  }
  if (user.role !== "ADMIN") {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Platform admin access required" },
        { status: 403 }
      ),
      user: null,
    };
  }

  const limit = checkRateLimit(`admin:${user.id}:${req.method}`, {
    limit: req.method === "GET" ? 180 : 60,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) {
    return {
      errorResponse: rateLimitResponse(limit, "Admin rate limit exceeded. Please slow down."),
      user: null,
    };
  }

  return { errorResponse: null, user };
}
