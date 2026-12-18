import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayunitConfig } from "@/lib/payunit";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const payunit = getPayunitConfig();
    return NextResponse.json({
      ok: true,
      database: "connected",
      storage: "local",
      paymentGateway: {
        provider: "payunit",
        mode: payunit.mode,
        paymentsEnabled: payunit.paymentsEnabled,
        configured: payunit.isConfigured,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Healthcheck failed:", error);
    return NextResponse.json(
      { ok: false, database: "error" },
      { status: 500 }
    );
  }
}
