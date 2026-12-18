import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { getSessionUser } from "@/lib/auth";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "eventscity.online")
  .split(":")[0]
  .trim();

export const metadata: Metadata = {
  metadataBase: new URL(`https://${rootDomain}`),
  title: {
    default: "EventsCity — Create Events, Design Flyers, Sell Tickets & Run QR Check-In",
    template: "%s | EventsCity",
  },
  description:
    "EventsCity is the all-in-one events management platform: design high-impact flyers, sell tickets with MTN MoMo & Orange Money, launch I Will Be There campaigns, and run instant door QR check-in.",
  keywords: [
    "EventsCity",
    "events management platform",
    "event ticketing",
    "MTN Mobile Money event tickets",
    "Orange Money event tickets",
    "event flyer maker",
    "I Will Be There flyer",
    "QR ticket check-in",
    "event registration software",
    "organization event subdomains",
  ],
  openGraph: {
    type: "website",
    siteName: "EventsCity",
    title: "EventsCity — Create Events, Design Flyers, Sell Tickets & Run QR Check-In",
    description:
      "Design event flyers, launch viral I Will Be There campaigns, accept MTN MoMo & Orange Money ticket payments, and scan QR passes at the gate.",
    url: `https://${rootDomain}`,
  },
  twitter: {
    card: "summary_large_image",
    title: "EventsCity — Events Management, Flyers & MoMo Ticketing",
    description:
      "Create events, design flyers, collect MTN MoMo & Orange Money ticket sales, and check in guests with QR passes.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/logo.svg",
    shortcut: "/logo.svg",
    apple: "/logo.jpg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();
  const headerStore = await headers();
  const isSubdomain = Boolean(headerStore.get("x-eventscity-subdomain"));

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#fff6f0] text-slate-900">
        <AnalyticsTracker />
        <Navbar initialUser={user} isSubdomain={isSubdomain} />
        <main className="flex-1 w-full">{children}</main>
        <SiteFooter isSubdomain={isSubdomain} />
      </body>
    </html>
  );
}
