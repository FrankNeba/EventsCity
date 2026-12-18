import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online").split(":")[0].trim();
  const baseUrl = `https://${root}`;

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/events", "/events/", "/org/", "/pricing", "/about", "/contact", "/privacy", "/terms"],
        disallow: ["/api/", "/dashboard/", "/admin/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
