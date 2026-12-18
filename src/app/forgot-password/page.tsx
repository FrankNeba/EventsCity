"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send reset email");
        return;
      }
      setMessage(data.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-12">
      <div className="max-w-lg mx-auto rounded-3xl bg-white border border-orange-200 p-8 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Forgot Password</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter your account email and we&apos;ll send you a secure 1-hour password reset link.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-xl bg-sage-50 border border-sage-300 px-4 py-3 text-sm font-bold text-sage-900">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@organization.org"
              className="w-full px-4 py-3 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            Send Reset Link
          </button>
        </form>

        <div className="text-center text-xs font-bold text-slate-500">
          <Link href="/login" className="text-sage-800 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
