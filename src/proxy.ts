import { NextRequest, NextResponse } from "next/server";

const RESERVED_SUBDOMAINS = new Set(["www", "api", "app", "admin", "mail"]);

function extractSubdomain(hostHeader: string): string | null {
  const host = hostHeader.split(":")[0].toLowerCase().trim();
  if (!host || host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return null;
  }

  if (host.endsWith(".localhost")) {
    const sub = host.slice(0, -".localhost".length);
    return sub && !RESERVED_SUBDOMAINS.has(sub) ? sub : null;
  }

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "")
    .split(":")[0]
    .toLowerCase()
    .trim();

  if (rootDomain) {
    if (host === rootDomain || host === `www.${rootDomain}`) return null;
    if (host.endsWith(`.${rootDomain}`)) {
      const sub = host.slice(0, -(rootDomain.length + 1));
      return sub && !sub.includes(".") && !RESERVED_SUBDOMAINS.has(sub) ? sub : null;
    }
    return null;
  }

  // Fallback for custom multi-part domains (skip *.vercel.app preview URLs)
  if (host.endsWith(".vercel.app")) return null;
  const parts = host.split(".");
  if (parts.length >= 3) {
    const sub = parts[0];
    return sub && !RESERVED_SUBDOMAINS.has(sub) ? sub : null;
  }
  return null;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/org/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.svg"
  ) {
    return NextResponse.next();
  }

  const subdomain = extractSubdomain(request.headers.get("host") || "");
  if (!subdomain) {
    return NextResponse.next();
  }

  if (pathname === "/") {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-eventscity-subdomain", subdomain);
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/org/${subdomain}`;
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-eventscity-subdomain", subdomain);
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
