"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Zap,
  Calendar,
  PlusCircle,
  LayoutDashboard,
  Mail,
  CreditCard,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  User as UserIcon,
} from "lucide-react";

export interface NavUser {
  id: string;
  name: string;
  email: string;
  organization?: string | null;
  role: string;
}

export function Navbar({
  initialUser,
  isSubdomain = false,
}: {
  initialUser: NavUser | null;
  isSubdomain?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(initialUser);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const navLinks = [
    { href: "/dashboard", label: "My Studio", icon: LayoutDashboard },
    { href: "/create", label: "Create Event", icon: PlusCircle },
    { href: "/events", label: "Upcoming Events", icon: Calendar },
    { href: "/invites", label: "Invites", icon: Mail },
    { href: "/pricing", label: "Plans & Billing", icon: CreditCard },
    ...(user?.role === "ADMIN"
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : []),
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMobileOpen(false);
    router.push("/login");
    router.refresh();
  }

  if (
    isSubdomain ||
    (pathname.startsWith("/events/") && pathname !== "/events") ||
    pathname.startsWith("/org/") ||
    pathname.startsWith("/c/")
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-orange-200 bg-white">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 lg:gap-8">
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2.5 group shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="EventsCity"
              className="h-9 w-9 rounded-xl object-contain bg-white border border-orange-200 p-0.5 shadow-sm"
            />
            <div className="flex flex-col leading-none">
              <span className="text-lg font-black tracking-tight text-slate-900">
                EventsCity
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sage-700">
                Events Management
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              if (
    isSubdomain ||
    (pathname.startsWith("/events/") && pathname !== "/events") ||
    pathname.startsWith("/org/") ||
    pathname.startsWith("/c/")
  ) {
    return null;
  }

  return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? "bg-orange-100 text-sage-900 border border-orange-300"
                      : "text-slate-600 hover:text-sage-800 hover:bg-orange-50"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/create"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-sage-700 hover:bg-sage-800 shadow-sm transition-colors active:scale-[0.98]"
          >
            <PlusCircle className="w-4 h-4 text-orange-200" />
            Create Event
          </Link>

          {user ? (
            <div className="flex items-center gap-2 pl-3 border-l border-orange-200">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-sm font-semibold text-slate-900 hover:bg-orange-100 transition-colors"
              >
                <UserIcon className="w-4 h-4 text-sage-700" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-3 border-l border-orange-200">
              <Link
                href="/login"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-sage-800 hover:bg-orange-50 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold text-sage-950 bg-orange-200 border border-orange-300 hover:bg-orange-300 transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        <div className="flex md:hidden items-center gap-2">
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-sage-700"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Create
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Toggle navigation menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-slate-700 hover:bg-orange-100 active:bg-orange-200 cursor-pointer touch-manipulation select-none"
          >
            {mobileOpen ? (
              <X className="w-5 h-5 pointer-events-none" />
            ) : (
              <Menu className="w-5 h-5 pointer-events-none" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-40 bg-slate-900/25 md:hidden"
          />
          <div
            id="mobile-nav-drawer"
            className="fixed inset-x-0 top-16 z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto md:hidden border-t border-orange-200 bg-white px-4 py-4 space-y-2 shadow-xl"
          >
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            if (
    isSubdomain ||
    (pathname.startsWith("/events/") && pathname !== "/events") ||
    pathname.startsWith("/org/") ||
    pathname.startsWith("/c/")
  ) {
    return null;
  }

  return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold ${
                  active
                    ? "bg-orange-100 text-sage-900 border border-orange-300"
                    : "text-slate-700 hover:bg-orange-50"
                }`}
              >
                <Icon className="w-4 h-4 text-sage-700" />
                {item.label}
              </Link>
            );
          })}

          <div className="pt-2 border-t border-orange-200 flex flex-col gap-2">
            {user ? (
              <>
                <div className="px-4 py-2 text-xs font-medium text-slate-500">
                  Signed in as <span className="font-bold text-slate-800">{user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl text-sm font-semibold border border-orange-200 text-sage-900 bg-white"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl text-sm font-semibold bg-sage-700 text-white"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
          </div>
        </>
      )}
    </header>
  );
}
