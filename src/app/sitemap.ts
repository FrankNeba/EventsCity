import type { MetadataRoute } from "next";
import { EventStatus, EventVisibility } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online").split(":")[0].trim();
  const baseUrl = `https://${root}`;

  const [events, orgs] = await Promise.all([
    prisma.eventFlyer.findMany({
      where: {
        status: { in: [EventStatus.PUBLISHED, EventStatus.ONGOING] },
        visibility: EventVisibility.PUBLIC,
      },
      select: { slug: true, updatedAt: true },
      take: 200,
    }),
    prisma.organization.findMany({
      where: { subdomainActive: true },
      select: { slug: true, updatedAt: true },
      take: 100,
    }),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/events`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/pricing`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/privacy`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
  ];

  const eventRoutes: MetadataRoute.Sitemap = events.map((ev) => ({
    url: `${baseUrl}/events/${ev.slug}`,
    lastModified: ev.updatedAt,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const orgRoutes: MetadataRoute.Sitemap = orgs.map((org) => ({
    url: `https://${org.slug}.${root}`,
    lastModified: org.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...eventRoutes, ...orgRoutes];
}
