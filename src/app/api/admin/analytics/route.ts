import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

type RangeKey = "24h" | "7d" | "30d" | "90d";

const RANGE_CONFIG: Record<
  RangeKey,
  { ms: number; unit: "hour" | "day"; buckets: number }
> = {
  "24h": { ms: 24 * 60 * 60 * 1000, unit: "hour", buckets: 24 },
  "7d": { ms: 7 * 24 * 60 * 60 * 1000, unit: "day", buckets: 7 },
  "30d": { ms: 30 * 24 * 60 * 60 * 1000, unit: "day", buckets: 30 },
  "90d": { ms: 90 * 24 * 60 * 60 * 1000, unit: "day", buckets: 90 },
};

function floorBucket(date: Date, unit: "hour" | "day"): Date {
  const d = new Date(date);
  if (unit === "hour") {
    d.setUTCMinutes(0, 0, 0);
  } else {
    d.setUTCHours(0, 0, 0, 0);
  }
  return d;
}

function formatBucketKey(date: Date, unit: "hour" | "day"): string {
  const iso = date.toISOString();
  return unit === "hour" ? iso.slice(0, 13) : iso.slice(0, 10);
}

function formatBucketLabel(date: Date, unit: "hour" | "day"): string {
  if (unit === "hour") {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const rawRange = (searchParams.get("range") || "30d") as RangeKey;
    const range: RangeKey = rawRange in RANGE_CONFIG ? rawRange : "30d";
    const cfg = RANGE_CONFIG[range];

    const now = new Date();
    const since = new Date(now.getTime() - cfg.ms);
    const prevSince = new Date(since.getTime() - cfg.ms);

    const [
      summaryRows,
      prevCount,
      allTimeVisits,
      seriesRows,
      countryRows,
      pageRows,
      deviceRows,
      browserRows,
      referrerRows,
      recentVisits,
      eventViewsAgg,
      rsvpPeriodCount,
      paidTxPeriodCount,
    ] = await Promise.all([
      prisma.$queryRaw<Array<{ total: bigint; unique_visitors: bigint; countries: bigint }>>`
        SELECT
          COUNT(*)::bigint AS total,
          COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors,
          COUNT(DISTINCT "countryCode")::bigint AS countries
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
      `,
      prisma.webVisit.count({
        where: { createdAt: { gte: prevSince, lt: since } },
      }),
      prisma.webVisit.count(),
      cfg.unit === "hour"
        ? prisma.$queryRaw<Array<{ bucket: Date; visits: bigint; unique_visitors: bigint }>>`
            SELECT
              date_trunc('hour', "createdAt") AS bucket,
              COUNT(*)::bigint AS visits,
              COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors
            FROM "WebVisit"
            WHERE "createdAt" >= ${since}
            GROUP BY 1
            ORDER BY 1 ASC
          `
        : prisma.$queryRaw<Array<{ bucket: Date; visits: bigint; unique_visitors: bigint }>>`
            SELECT
              date_trunc('day', "createdAt") AS bucket,
              COUNT(*)::bigint AS visits,
              COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors
            FROM "WebVisit"
            WHERE "createdAt" >= ${since}
            GROUP BY 1
            ORDER BY 1 ASC
          `,
      prisma.$queryRaw<
        Array<{
          country_code: string;
          country_name: string;
          visits: bigint;
          unique_visitors: bigint;
        }>
      >`
        SELECT
          "countryCode" AS country_code,
          MAX("countryName") AS country_name,
          COUNT(*)::bigint AS visits,
          COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
        GROUP BY "countryCode"
        ORDER BY visits DESC
        LIMIT 50
      `,
      prisma.$queryRaw<
        Array<{ path: string; visits: bigint; unique_visitors: bigint }>
      >`
        SELECT
          "path",
          COUNT(*)::bigint AS visits,
          COUNT(DISTINCT "visitorHash")::bigint AS unique_visitors
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
        GROUP BY "path"
        ORDER BY visits DESC
        LIMIT 15
      `,
      prisma.$queryRaw<Array<{ device_type: string; visits: bigint }>>`
        SELECT "deviceType" AS device_type, COUNT(*)::bigint AS visits
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
        GROUP BY "deviceType"
        ORDER BY visits DESC
      `,
      prisma.$queryRaw<Array<{ browser: string; visits: bigint }>>`
        SELECT "browser", COUNT(*)::bigint AS visits
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
        GROUP BY "browser"
        ORDER BY visits DESC
        LIMIT 8
      `,
      prisma.$queryRaw<Array<{ referrer_host: string; visits: bigint }>>`
        SELECT
          COALESCE("referrerHost", 'Direct / None') AS referrer_host,
          COUNT(*)::bigint AS visits
        FROM "WebVisit"
        WHERE "createdAt" >= ${since}
        GROUP BY 1
        ORDER BY visits DESC
        LIMIT 10
      `,
      prisma.webVisit.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          path: true,
          countryCode: true,
          countryName: true,
          city: true,
          deviceType: true,
          browser: true,
          referrerHost: true,
          createdAt: true,
        },
      }),
      prisma.eventFlyer.aggregate({
        _sum: { viewsCount: true, sharesCount: true },
      }),
      prisma.rsvp.count({ where: { createdAt: { gte: since } } }),
      prisma.paymentTransaction.count({
        where: { status: PaymentStatus.SUCCESS, createdAt: { gte: since } },
      }),
    ]);

    const totalVisits = Number(summaryRows[0]?.total || 0);
    const uniqueVisitors = Number(summaryRows[0]?.unique_visitors || 0);
    const countriesCount = Number(summaryRows[0]?.countries || 0);

    const growthPercent =
      prevCount > 0
        ? Math.round(((totalVisits - prevCount) / prevCount) * 100)
        : totalVisits > 0
        ? 100
        : 0;

    // Zero-fill time series so chart displays continuous timeline without gaps
    const seriesMap = new Map<string, { visits: number; uniqueVisitors: number }>();
    for (const row of seriesRows) {
      const key = formatBucketKey(new Date(row.bucket), cfg.unit);
      seriesMap.set(key, {
        visits: Number(row.visits),
        uniqueVisitors: Number(row.unique_visitors),
      });
    }

    const stepMs = cfg.unit === "hour" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const endBucket = floorBucket(now, cfg.unit);
    const startBucket = new Date(endBucket.getTime() - (cfg.buckets - 1) * stepMs);

    const timeSeries: Array<{
      bucket: string;
      label: string;
      visits: number;
      uniqueVisitors: number;
    }> = [];

    for (let i = 0; i < cfg.buckets; i++) {
      const current = new Date(startBucket.getTime() + i * stepMs);
      const key = formatBucketKey(current, cfg.unit);
      const entry = seriesMap.get(key);
      timeSeries.push({
        bucket: current.toISOString(),
        label: formatBucketLabel(current, cfg.unit),
        visits: entry?.visits || 0,
        uniqueVisitors: entry?.uniqueVisitors || 0,
      });
    }

    const countries = countryRows.map((c) => {
      const visits = Number(c.visits);
      return {
        countryCode: c.country_code,
        countryName: c.country_name,
        visits,
        uniqueVisitors: Number(c.unique_visitors),
        sharePercent: totalVisits > 0 ? Math.round((visits / totalVisits) * 1000) / 10 : 0,
      };
    });

    const topPages = pageRows.map((p) => ({
      path: p.path,
      visits: Number(p.visits),
      uniqueVisitors: Number(p.unique_visitors),
    }));

    const devices = deviceRows.map((d) => {
      const visits = Number(d.visits);
      return {
        deviceType: d.device_type,
        visits,
        sharePercent: totalVisits > 0 ? Math.round((visits / totalVisits) * 1000) / 10 : 0,
      };
    });

    const browsers = browserRows.map((b) => {
      const visits = Number(b.visits);
      return {
        browser: b.browser,
        visits,
        sharePercent: totalVisits > 0 ? Math.round((visits / totalVisits) * 1000) / 10 : 0,
      };
    });

    const referrers = referrerRows.map((r) => ({
      host: r.referrer_host,
      visits: Number(r.visits),
    }));

    const daysInRange = cfg.unit === "hour" ? 1 : cfg.buckets;

    return NextResponse.json({
      range,
      summary: {
        totalVisits,
        uniqueVisitors,
        previousPeriodVisits: prevCount,
        growthPercent,
        countriesCount,
        topCountry: countries[0] || null,
        avgDailyVisits: Math.round((totalVisits / daysInRange) * 10) / 10,
        allTimeVisits,
        platformEventViews: eventViewsAgg._sum.viewsCount || 0,
        platformEventShares: eventViewsAgg._sum.sharesCount || 0,
        periodRegistrations: rsvpPeriodCount,
        periodPaidCheckouts: paidTxPeriodCount,
      },
      timeSeries,
      countries,
      topPages,
      devices,
      browsers,
      referrers,
      recentVisits,
    });
  } catch (error) {
    console.error("GET /api/admin/analytics error:", error);
    return NextResponse.json({ error: "Failed to load web analytics" }, { status: 500 });
  }
}
