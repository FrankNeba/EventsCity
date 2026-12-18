"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setStatus("error");
          setMessage(d.error || "Verification failed.");
          return;
        }
        setStatus("ok");
        setMessage("Email verified! You are now signed in.");
        router.refresh();
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error verifying email.");
      });
  }, [router]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-12">
      <div className="max-w-lg mx-auto rounded-3xl bg-white border border-orange-200 p-8 text-center shadow-sm space-y-4">
        {status === "loading" && (
          <Loader2 className="w-10 h-10 text-sage-700 animate-spin mx-auto" />
        )}
        {status === "ok" && <CheckCircle2 className="w-10 h-10 text-sage-700 mx-auto" />}
        {status === "error" && <XCircle className="w-10 h-10 text-rose-600 mx-auto" />}
        <h1 className="text-2xl font-black text-slate-900">
          {status === "ok"
            ? "Email Verified"
            : status === "error"
            ? "Verification Error"
            : "Verifying Email"}
        </h1>
        <p className="text-sm text-slate-600 font-medium">{message}</p>
        <div className="pt-2">
          <Link
            href={status === "ok" ? "/dashboard" : "/login"}
            className="inline-block px-6 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
          >
            {status === "ok" ? "Open My Studio" : "Go to Sign In"}
          </Link>
        </div>
      </div>
    </div>
  );
}
