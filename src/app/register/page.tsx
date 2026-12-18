"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, UserPlus, Loader2, CheckCircle2, Eye, EyeOff } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifyMessage, setVerifyMessage] = useState("");
  const [nextUrl, setNextUrl] = useState("/dashboard");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const emailParam = sp.get("email");
    const nextParam = sp.get("next");
    if (emailParam) setEmail(emailParam);
    if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
      setNextUrl(nextParam);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, organization, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account");
        return;
      }
      if (data.requiresVerification) {
        setVerifyMessage(
          data.message ||
            "Account created! Please check your email and click the verification link before signing in."
        );
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 rounded-3xl bg-sage-600 text-white p-8 sm:p-12 flex flex-col justify-between shadow-lg">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.svg"
                alt="EventsCity"
                className="h-11 w-11 rounded-xl object-contain bg-white p-1 shadow-sm"
              />
              <span className="inline-flex items-center gap-2 rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5" />
                Free Launch Plan Included
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Launch your first event flyer in under 60 seconds.
            </h1>
            <p className="text-sage-50 text-base max-w-xl leading-relaxed">
              Every organizer account starts with full access to our Flyer Studio, I Will Be There
              campaigns, QR check-in, and CSV attendee exports.
            </p>
          </div>

          <ul className="mt-8 space-y-3 text-sm font-semibold text-white">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
              Unlimited bright solid themes &amp; PNG exports
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
              Browser-only I Will Be There participant flyers
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
              Attendee registration forms &amp; door QR check-in
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 rounded-3xl bg-white border border-orange-200 p-8 sm:p-12 shadow-sm flex flex-col justify-center">
          <div className="w-full space-y-6">
            <div>
              <h2 className="text-2xl font-black text-slate-900">Create Organizer Account</h2>
              <p className="text-sm text-slate-500 mt-1">
                Already have an account?{" "}
                <Link href="/login" className="text-sage-800 font-bold hover:underline">
                  Sign in
                </Link>
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                {error}
              </div>
            )}

            {verifyMessage && (
              <div className="rounded-xl bg-sage-50 border border-sage-300 px-4 py-4 text-sm font-bold text-sage-900 space-y-2">
                <div>{verifyMessage}</div>
                <Link
                  href="/login"
                  className="inline-block text-xs font-black text-sage-800 underline"
                >
                  Go to Sign In
                </Link>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@studio.org"
                  className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Organization / Brand (Optional)
                </label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Cobalt Creative Studio"
                  className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Password (min 6 characters) *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full pl-4 pr-11 py-3 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Create Free Account
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
