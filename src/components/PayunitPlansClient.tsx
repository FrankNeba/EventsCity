"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Zap,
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
  userOrgs = [],
  initialEventId,
  initialOrgId,
  justCreated = false,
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
  userOrgs?: Array<{
    id: string;
    name: string;
    slug: string;
    subdomainActive: boolean;
    proExpiresAt: string | null;
  }>;
  initialEventId?: string;
  initialOrgId?: string;
  justCreated?: boolean;
}) {
  const router = useRouter();
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialEventId && userEvents.some((e) => e.id === initialEventId)
      ? initialEventId
      : userEvents[0]?.id || ""
  );
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    initialOrgId && userOrgs.some((o) => o.id === initialOrgId)
      ? initialOrgId
      : userOrgs[0]?.id || ""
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

  async function handleCheckout(planCode: string) {
    setError("");
    setSimResult(null);

    if (!isAuthenticated) {
      router.push("/login?next=/pricing");
      return;
    }

    const isOrgPlan = planCode === "ORG_PRO_MONTHLY";

    if (isOrgPlan) {
      if (!selectedOrgId) {
        setError(
          "Create an organization in your Studio first to activate Organization Pro (10,000 XAF/month)."
        );
        return;
      }
    } else if (!selectedEventId) {
      if (userEvents.length === 0) {
        router.push("/create");
        return;
      }
      setError("Please select which event you want to upgrade.");
      return;
    }

    setLoadingCode(planCode);
    const idemKey =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey,
        },
        body: JSON.stringify(
          isOrgPlan
            ? { planCode, organizationId: selectedOrgId }
            : { planCode, eventId: selectedEventId }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to initialize checkout");
        return;
      }

      if (data.adminBypass) {
        setSimResult({
          transactionId: data.transaction.transactionId,
          status: "SUCCESS",
          checkoutUrl: "",
          message: data.message,
        });
        router.refresh();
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
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 pb-14 space-y-8">
      {/* Header */}
      <section className="rounded-3xl bg-sage-700 text-white p-8 sm:p-10 shadow-lg space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-300 text-slate-950 px-3.5 py-1 text-xs font-black uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5" />
          {isAdmin
            ? "Admin Unlimited Access"
            : "Free Forever for Unlimited Events — Upgrade Only When You Want Pro Tools"}
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
          As Generous as Google Forms — Built for Cameroon Events
        </h1>
        <p className="text-orange-50 max-w-4xl text-sm sm:text-base leading-relaxed">
          Run <strong>unlimited free events &amp; unlimited registrations</strong> with custom forms,
          speakers, QR passes &amp; paid ticketing at <strong>0 XAF upfront</strong>. On paid
          tickets, buyers cover the <strong>8% MoMo &amp; ticketing fee</strong> by default so you
          keep <strong>100%</strong> of your ticket price (or 6.5% with Organization Pro).
        </p>

        <div className="flex flex-wrap gap-3 pt-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sage-800 border border-sage-400 px-3 py-1.5">
            <ShieldCheck className="w-4 h-4 text-orange-300" />
            Gateway Mode: {payunitMode.toUpperCase()} ({payunitConfigured ? "Live" : "Sandbox Ready"})
          </span>
          {isAuthenticated && (
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-300 text-slate-950 px-3.5 py-1.5 font-black hover:bg-orange-200"
            >
              <CreditCard className="w-4 h-4" />
              View Billing Ledger
            </Link>
          )}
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
              Payment Transaction Recorded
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
              Verify Status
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
        <div className="rounded-2xl p-5 sm:p-6 border-2 bg-emerald-50 border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="text-sm sm:text-base font-black text-slate-900">
              Your event is live! Continue Free Forever or add Pro superpowers below.
            </div>
            <p className="text-xs sm:text-sm text-slate-700">
              Upload your event flyer in Event Studio right now, or unlock Custom Attendance
              Certificates, Team Check-In Staff &amp; Featured Promotion below.
            </p>
          </div>
          <Link
            href={`/dashboard/events/${selectedEventId}?tab=flyer`}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs sm:text-sm font-black shadow-sm transition-colors"
          >
            Continue Free to Event Studio
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Event & Organization Target Selectors */}
      {isAuthenticated && (userEvents.length > 0 || userOrgs.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {userEvents.length > 0 && (
            <div className="rounded-2xl bg-white border border-orange-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-sage-800">
                  Target Event (Per-Event Plans)
                </div>
                <p className="text-xs text-slate-500">
                  Applies to Event Pro (3K), City Spotlight (5K) &amp; Hero Boost (15K)
                </p>
              </div>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="sm:w-64 px-3.5 py-2.5 rounded-xl border border-orange-300 bg-orange-50 text-sm font-bold text-slate-900"
              >
                {userEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.planCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-orange-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-sage-800 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                Target Organization (Org Pro — 10K/mo)
              </div>
              <p className="text-xs text-slate-500">
                Unlocks Event Pro on ALL org events, custom subdomain &amp; 6.5% ticket fee
              </p>
            </div>
            {userOrgs.length > 0 ? (
              <select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="sm:w-64 px-3.5 py-2.5 rounded-xl border border-orange-300 bg-orange-50 text-sm font-bold text-slate-900"
              >
                {userOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.slug})
                  </option>
                ))}
              </select>
            ) : (
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded-xl bg-orange-100 hover:bg-orange-200 text-sage-950 text-xs font-black shrink-0"
              >
                Create Organization →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {plans.map((plan) => {
          const isFreePlan = plan.amount === 0;
          const isOrgPro = plan.code === "ORG_PRO_MONTHLY";
          const isEventPro = plan.code === "EVENT_PRO";
          return (
            <div
              key={plan.id}
              className={`rounded-3xl bg-white p-6 flex flex-col justify-between shadow-sm ${
                isOrgPro
                  ? "border-2 border-sage-700 shadow-md ring-2 ring-orange-200"
                  : isEventPro || isFreePlan
                  ? "border-2 border-sage-500"
                  : "border border-orange-200"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-sage-800">
                    {isOrgPro ? "ORGANIZATION" : isFreePlan ? "UNLIMITED FREE" : "PER EVENT"}
                  </span>
                  {isOrgPro && (
                    <span className="rounded-full bg-sage-700 text-white px-2.5 py-0.5 text-[10px] font-black uppercase">
                      Best Value
                    </span>
                  )}
                  {isFreePlan && (
                    <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-black uppercase">
                      0 FCFA Forever
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-black text-slate-900">{plan.name}</h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{plan.description}</p>
                </div>

                <div className="pt-1">
                  <span className="text-3xl font-black text-slate-900">
                    {plan.amount === 0 ? "0" : plan.amount.toLocaleString()} {plan.currency}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 ml-1">
                    / {plan.interval === "MONTHLY" ? "month" : isFreePlan ? "forever" : "event"}
                  </span>
                </div>

                <ul className="space-y-2 pt-2 border-t border-orange-100">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-slate-700 font-medium leading-snug"
                    >
                      <CheckCircle2 className="w-4 h-4 text-sage-700 shrink-0 mt-0.5" />
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                {isFreePlan ? (
                  <Link
                    href={
                      isAuthenticated && selectedEventId
                        ? `/dashboard/events/${selectedEventId}?tab=flyer`
                        : "/create"
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm transition-colors"
                  >
                    {isAuthenticated && selectedEventId ? "Continue Free" : "Start Free Now"}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    onClick={() => handleCheckout(plan.code)}
                    disabled={loadingCode === plan.code}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-black text-sm transition-colors cursor-pointer disabled:opacity-60 ${
                      isOrgPro
                        ? "bg-sage-700 hover:bg-sage-800 text-white shadow-sm"
                        : "bg-orange-100 hover:bg-orange-200 border border-orange-300 text-sage-950"
                    }`}
                  >
                    {loadingCode === plan.code ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Initializing...
                      </>
                    ) : isAdmin ? (
                      <>Activate (Admin)</>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        {isOrgPro ? "Activate Org Pro" : "Upgrade Now"}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
