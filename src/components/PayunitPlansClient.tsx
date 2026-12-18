"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Zap,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

export interface PlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  interval: string;
  features: string[];
}

export function PayunitPlansClient({
  plans,
  paymentsEnabled,
  payunitConfigured,
  payunitMode,
  isAuthenticated,
  isAdmin = false,
  userEvents = [],
  initialEventId,
  justCreated = false,
  canContinueFree = true,
  activeFreeEventsCount = 0,
}: {
  plans: PlanItem[];
  paymentsEnabled: boolean;
  payunitConfigured: boolean;
  payunitMode: string;
  isAuthenticated: boolean;
  isAdmin?: boolean;
  userEvents?: Array<{
    id: string;
    title: string;
    slug: string;
    planCode: string;
    status?: string;
  }>;
  initialEventId?: string;
  justCreated?: boolean;
  canContinueFree?: boolean;
  activeFreeEventsCount?: number;
}) {
  const router = useRouter();
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialEventId && userEvents.some((e) => e.id === initialEventId)
      ? initialEventId
      : userEvents[0]?.id || ""
  );
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<{
    transactionId: string;
    status: string;
    checkoutUrl: string;
    message?: string;
    simulated?: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const txId = new URLSearchParams(window.location.search).get("tx");
    if (txId) {
      handleVerifyTx(txId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleTestCheckout(planCode: string) {
    setError("");
    setSimResult(null);

    if (!isAuthenticated) {
      router.push("/login?next=/pricing");
      return;
    }

    if (!selectedEventId) {
      if (userEvents.length === 0) {
        router.push("/create");
        return;
      }
      setError("Please select which event you want to pay for.");
      return;
    }

    setLoadingCode(planCode);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, eventId: selectedEventId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to initialize checkout");
        return;
      }

      if (paymentsEnabled && !data.simulated && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      setSimResult({
        transactionId: data.transaction.transactionId,
        status: data.transaction.status,
        checkoutUrl: data.checkoutUrl,
        message: data.message,
        simulated: data.simulated,
      });
    } catch {
      setError("Network error initializing payment transaction.");
    } finally {
      setLoadingCode(null);
    }
  }

  async function handleVerifyTx(transactionId: string) {
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/payments/verify?transactionId=${encodeURIComponent(transactionId)}`
      );
      const data = await res.json();
      if (res.ok && data.transaction) {
        setSimResult((prev) =>
          prev
            ? {
                ...prev,
                status: data.transaction.status,
                message: `Verified status: ${data.transaction.status}`,
              }
            : null
        );
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      {/* Header */}
      <section className="rounded-3xl bg-sage-700 text-white p-8 sm:p-10 shadow-lg space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5" />
          {isAdmin
            ? "Admin Unlimited Access — Paid"
            : paymentsEnabled
            ? "Live Checkout Active"
            : "Free Launch Mode Active"}
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
          Simple Per-Event Pricing — Built for Organizers
        </h1>
        <p className="text-orange-50 max-w-4xl text-sm sm:text-base leading-relaxed">
          Pay only per event as you grow. Event ticket payments run securely via{" "}
          <strong>MTN Mobile Money &amp; Orange Money</strong>, with an{" "}
          <strong>8% platform fee</strong> on paid tickets (92% goes directly to your Event Balance).
        </p>

        <div className="flex flex-wrap gap-3 pt-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 border border-sage-400 px-3 py-1.5">
            <ShieldCheck className="w-4 h-4 text-orange-300" />
            Gateway Mode: {payunitMode.toUpperCase()}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 border border-sage-400 px-3 py-1.5">
            <CreditCard className="w-4 h-4 text-orange-300" />
            API Credentials: {payunitConfigured ? "Configured" : "Sandbox Placeholder Ready"}
          </span>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-5 py-4 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      {simResult && (
        <div className="rounded-2xl bg-sage-50 border border-sage-200 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-sage-900 text-base">
              Payment Transaction Initialized in PostgreSQL
            </div>
            <span className="rounded-full bg-sage-600 text-white px-3 py-0.5 text-xs font-bold">
              {simResult.status}
            </span>
          </div>
          <p className="text-sm text-sage-800">{simResult.message}</p>
          <div className="text-xs font-mono bg-white border border-sage-200 rounded-xl p-3 text-slate-700 break-all">
            Transaction ID: {simResult.transactionId}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleVerifyTx(simResult.transactionId)}
              disabled={verifying}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-600 text-white text-xs font-bold hover:bg-sage-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifying ? "animate-spin" : ""}`} />
              Verify Status via API
            </button>
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-sage-300 text-sage-800 text-xs font-bold hover:bg-sage-100"
            >
              View Billing Ledger
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {isAuthenticated && justCreated && selectedEventId && (
        <div
          className={`rounded-2xl p-5 sm:p-6 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
            canContinueFree
              ? "bg-emerald-50 border-emerald-300"
              : "bg-amber-50 border-amber-300"
          }`}
        >
          <div className="space-y-1">
            <div className="text-sm sm:text-base font-black text-slate-900">
              {canContinueFree
                ? "Your event has been created! Choose a plan below or continue free."
                : "Event saved as Draft — 3 Active Free Events Limit Reached"}
            </div>
            <p className="text-xs sm:text-sm text-slate-700">
              {canContinueFree
                ? `You can upgrade this event now to unlock speakers, custom forms, subdomains, and paid ticketing — or continue on the Free plan (${activeFreeEventsCount}/3 other active free events used).`
                : `You already have ${activeFreeEventsCount} active events on the Free plan. Choose and pay for a plan below (starting at 1,000 XAF) to activate and publish this event.`}
            </p>
          </div>
          {canContinueFree && (
            <Link
              href={`/dashboard/events/${selectedEventId}?tab=flyer`}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs sm:text-sm font-black shadow-sm transition-colors"
            >
              Continue Free to Event Studio
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      )}

      {!isAuthenticated ? (
        <div className="rounded-2xl bg-white border-2 border-orange-300 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-sm text-slate-700 font-semibold">
            Sign in and create an event first to pay for and activate an event plan.
          </div>
          <div className="flex gap-2">
            <Link
              href="/login?next=/pricing"
              className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
            >
              Sign In to Pay
            </Link>
            <Link
              href="/register?next=/create"
              className="px-4 py-2 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 text-xs font-bold"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : userEvents.length === 0 ? (
        <div className="rounded-2xl bg-white border-2 border-orange-300 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-sm text-slate-700 font-semibold">
            You haven&apos;t created any events yet. Create an event first, then select a plan to pay for it.
          </div>
          <Link
            href="/create"
            className="px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black"
          >
            Create Your First Event
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-sage-800">
              Select Event to Pay For
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan payments apply per event and activate features like Organization Subdomains (2,000 XAF+).
            </p>
          </div>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            aria-label="Select event to pay for"
            className="sm:w-80 px-4 py-2.5 rounded-xl border border-orange-300 bg-orange-50 text-sm font-bold text-slate-900"
          >
            {userEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.planCode})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {plans.map((plan) => {
          const isFreePlan = plan.amount === 0;
          return (
            <div
              key={plan.id}
              className={`rounded-3xl bg-white p-7 flex flex-col justify-between shadow-sm ${
                isFreePlan ? "border-2 border-sage-500 shadow-md" : "border border-orange-200"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sage-800">
                    {plan.code}
                  </span>
                  {(isFreePlan || isAdmin) && (
                    <span className="rounded-full bg-sage-100 text-sage-800 px-3 py-0.5 text-xs font-bold">
                      {isAdmin ? "Paid (Admin)" : "Active Now"}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-2xl font-black text-slate-900">{plan.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{plan.description}</p>
                </div>

                <div className="pt-2">
                  <span className="text-3xl font-black text-slate-900">
                    {plan.amount === 0 ? "0" : plan.amount.toLocaleString()} {plan.currency}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 ml-1">
                    / {plan.interval === "MONTHLY" ? "month" : "per event"}
                  </span>
                </div>

                <ul className="space-y-2.5 pt-2 border-t border-orange-100">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-sm text-slate-700 font-medium"
                    >
                      <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                {isFreePlan ? (
                  isAuthenticated && selectedEventId ? (
                    canContinueFree ? (
                      <Link
                        href={`/dashboard/events/${selectedEventId}?tab=flyer`}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm transition-colors"
                      >
                        Continue Free
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    ) : (
                      <div className="w-full text-center px-4 py-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-bold text-xs">
                        Free limit reached (3 active events) — select a paid plan
                      </div>
                    )
                  ) : (
                    <Link
                      href="/create"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm transition-colors"
                    >
                      Start Creating Free
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )
                ) : isAdmin ? (
                  <button
                    onClick={() => handleTestCheckout(plan.code)}
                    disabled={loadingCode === plan.code}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loadingCode === plan.code ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Activating...
                      </>
                    ) : (
                      <>
                        Paid (Admin) — Activate Plan
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={() => handleTestCheckout(plan.code)}
                    disabled={loadingCode === plan.code}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-orange-50 border border-orange-300 text-sage-900 hover:bg-orange-100 font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loadingCode === plan.code ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Initializing...
                      </>
                    ) : paymentsEnabled ? (
                      <>
                        <CreditCard className="w-4 h-4" />
                        Pay Now
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        Test Sandbox Checkout
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!isAuthenticated && (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-sm text-slate-700 font-medium">
            Sign in to view your payment transaction ledger and billing history.
          </div>
          <Link
            href="/login"
            className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold"
          >
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
