"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getPlanDefinition } from "@/lib/plans";

interface BillingTx {
  id: string;
  transactionId: string;
  planCode: string | null;
  amount: number;
  gatewayFee: number | null;
  platformFee: number | null;
  netOrganizerAmount: number | null;
  currency: string;
  provider: string;
  paymentChannel: string | null;
  status: string;
  paidAt: string | null;
  createdAt: string;
  event?: { id: string; title: string; slug: string } | null;
}

export function BillingLedgerClient({
  initialTransactions,
  gatewayMode,
  gatewayConfigured,
}: {
  initialTransactions: BillingTx[];
  gatewayMode: string;
  gatewayConfigured: boolean;
}) {
  const [transactions, setTransactions] = useState<BillingTx[]>(initialTransactions);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const txParam = new URLSearchParams(window.location.search).get("tx");
    if (txParam) {
      handleVerify(txParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshHistory() {
    const res = await fetch("/api/payments/history");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    }
  }

  async function handleVerify(transactionId: string) {
    setVerifyingId(transactionId);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/payments/verify?transactionId=${encodeURIComponent(transactionId)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || "Could not verify transaction" });
      } else {
        const status = data.transaction?.status || "PENDING";
        setBanner({
          ok: status === "SUCCESS",
          text:
            status === "SUCCESS"
              ? `Payment ${transactionId} confirmed! Your plan/tickets are now active.`
              : `Transaction ${transactionId} status: ${status}.`,
        });
        await refreshHistory();
      }
    } finally {
      setVerifyingId(null);
    }
  }

  function statusBadge(status: string) {
    switch (status) {
      case "SUCCESS":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "PENDING":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "REFUNDED":
        return "bg-sky-100 text-sky-800 border-sky-200";
      default:
        return "bg-rose-100 text-rose-800 border-rose-200";
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-3xl bg-sage-700 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider">
            <CreditCard className="w-3.5 h-3.5" />
            Billing &amp; Transaction Ledger
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">Your Payments &amp; Plans</h1>
          <p className="text-sm text-orange-50">
            Verify Mobile Money payments, view receipts, and manage upgrades for your events and organizations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-300 hover:bg-orange-200 text-slate-950 text-sm font-black transition-colors"
          >
            Upgrade a Plan
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-sage-800 border border-sage-400 text-white text-sm font-bold hover:bg-sage-900 transition-colors"
          >
            Back to Studio
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-orange-200 px-3 py-1.5">
          <ShieldCheck className="w-4 h-4 text-sage-700" />
          PayUnit Gateway: {gatewayMode.toUpperCase()} ({gatewayConfigured ? "Live Keys Active" : "Sandbox Mode"})
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-orange-200 px-3 py-1.5">
          {transactions.length} Recorded Transactions
        </span>
      </div>

      {banner && (
        <div
          className={`rounded-2xl border px-5 py-4 text-sm font-bold flex items-center gap-2.5 ${
            banner.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          {banner.ok ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="w-5 h-5 shrink-0 text-amber-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="rounded-3xl bg-white border border-orange-200 shadow-sm overflow-hidden">
        {transactions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-base font-bold text-slate-800">No payment transactions yet</p>
            <p className="text-sm text-slate-500">
              Free events are 100% free forever with unlimited registrations. Upgrade any event to Event Pro (3,000 XAF) or Organization Pro (10,000 XAF/mo) anytime.
            </p>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 text-white text-sm font-bold hover:bg-sage-800"
            >
              View Plans
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-orange-50/70 border-b border-orange-200 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3.5 font-extrabold">Date</th>
                  <th className="px-5 py-3.5 font-extrabold">Item / Plan</th>
                  <th className="px-5 py-3.5 font-extrabold">Reference</th>
                  <th className="px-5 py-3.5 font-extrabold">Amount</th>
                  <th className="px-5 py-3.5 font-extrabold">Status</th>
                  <th className="px-5 py-3.5 font-extrabold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-100">
                {transactions.map((tx) => {
                  const planLabel =
                    tx.planCode === "EVENT_TICKET"
                      ? "Event Ticket"
                      : getPlanDefinition(tx.planCode).name;
                  return (
                    <tr key={tx.id} className="hover:bg-orange-50/30">
                      <td className="px-5 py-4 text-xs text-slate-600 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900">{planLabel}</div>
                        {tx.event && (
                          <Link
                            href={`/dashboard/events/${tx.event.id}`}
                            className="text-xs text-sage-700 hover:underline font-semibold"
                          >
                            {tx.event.title}
                          </Link>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-600">
                        {tx.transactionId}
                      </td>
                      <td className="px-5 py-4 font-black text-slate-900 whitespace-nowrap">
                        {tx.amount.toLocaleString()} {tx.currency}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusBadge(
                            tx.status
                          )}`}
                        >
                          {tx.status === "PENDING" && <Clock className="w-3 h-3" />}
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {tx.status === "PENDING" ? (
                          <button
                            type="button"
                            disabled={verifyingId === tx.transactionId}
                            onClick={() => handleVerify(tx.transactionId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                verifyingId === tx.transactionId ? "animate-spin" : ""
                              }`}
                            />
                            Verify Now
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            {tx.paymentChannel || tx.provider}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
