"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownCircle,
  ArrowUpCircle,
  Ban,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Eye,
  Globe,
  Layers,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  AdminVisitsChart,
  countryCodeToFlag,
  type TimeSeriesPoint,
} from "./AdminVisitsChart";
import { CopyLinkButton } from "../CopyLinkButton";
import {
  DeleteUserWarningModal,
  EventDetailModal,
  EventPlanModal,
  OrgDetailModal,
  planBadgeStyle,
  planLabel,
  UserDetailModal,
  UserFormModal,
  type AdminEventItem,
  type AdminOrgItem,
  type AdminUserDetail,
  type PricingPlanItem,
} from "./AdminModals";

export interface AdminOverviewStats {
  usersCount: number;
  verifiedUsersCount: number;
  adminsCount: number;
  organizationsCount: number;
  activeSubdomainsCount: number;
  eventsCount: number;
  paidEventsCount: number;
  rsvpsCount: number;
  campaignsCount: number;
  totalRevenueXaf: number;
  paidTransactionsCount: number;
  visits30dCount: number;
  visitsAllTimeCount: number;
  uniqueVisitors30d: number;
  countries30d: number;
  pendingWithdrawalsCount?: number;
}

export interface AuditLogItem {
  id: string;
  action: string;
  target: string;
  metadata: unknown;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
  event: { id: string; title: string; slug: string } | null;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  bio: string | null;
  role: "USER" | "ADMIN";
  emailVerified: boolean;
  createdAt: string;
  counts: {
    events: number;
    paidEvents: number;
    organizations: number;
    rsvps: number;
    payments: number;
  };
  totalSpentXaf: number;
  organizations: Array<{ id: string; name: string; slug: string; role: string }>;
}

interface AnalyticsPayload {
  range: "24h" | "7d" | "30d" | "90d";
  summary: {
    totalVisits: number;
    uniqueVisitors: number;
    previousPeriodVisits: number;
    growthPercent: number;
    countriesCount: number;
    topCountry: {
      countryCode: string;
      countryName: string;
      visits: number;
      sharePercent: number;
    } | null;
    avgDailyVisits: number;
    allTimeVisits: number;
    platformEventViews: number;
    platformEventShares: number;
    periodRegistrations: number;
    periodPaidCheckouts: number;
  };
  timeSeries: TimeSeriesPoint[];
  countries: Array<{
    countryCode: string;
    countryName: string;
    visits: number;
    uniqueVisitors: number;
    sharePercent: number;
  }>;
  topPages: Array<{ path: string; visits: number; uniqueVisitors: number }>;
  devices: Array<{ deviceType: string; visits: number; sharePercent: number }>;
  browsers: Array<{ browser: string; visits: number; sharePercent: number }>;
  referrers: Array<{ host: string; visits: number }>;
  recentVisits: Array<{
    id: string;
    path: string;
    countryCode: string;
    countryName: string;
    city: string | null;
    deviceType: string;
    browser: string;
    referrerHost: string | null;
    createdAt: string;
  }>;
}

interface AdminTransactionRow {
  id: string;
  transactionId: string;
  planCode: string | null;
  amount: number;
  currency: string;
  provider: string;
  paymentChannel: string | null;
  status: string;
  paidAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
  event: { id: string; title: string; slug: string; planCode: string } | null;
}

interface AdminWithdrawalRow {
  id: string;
  eventId: string;
  amount: number;
  currency: string;
  momoNumber: string;
  momoName: string;
  provider: string;
  status: string;
  requestedById: string | null;
  requestedByName: string | null;
  requestedByEmail: string | null;
  adminNote: string | null;
  processedById: string | null;
  processedAt: string | null;
  createdAt: string;
  event: {
    id: string;
    title: string;
    slug: string;
    currency: string;
    isFree: boolean;
    ticketPrice: number | null;
    organizerEmail: string | null;
    author: { id: string; name: string; email: string } | null;
    organization: { id: string; name: string } | null;
  };
}

type AdminTab = "analytics" | "users" | "organizations" | "events" | "plans" | "withdrawals" | "audit";

export function AdminDashboardClient({
  currentAdminId,
  currentAdminName,
  initialTab = "analytics",
  initialStats,
  initialAuditLogs,
  initialPricingPlans,
}: {
  currentAdminId: string;
  currentAdminName: string;
  initialTab?: AdminTab;
  initialStats: AdminOverviewStats;
  initialAuditLogs: AuditLogItem[];
  initialPricingPlans: PricingPlanItem[];
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [stats, setStats] = useState<AdminOverviewStats>(initialStats);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(initialAuditLogs);
  const [pricingPlans, setPricingPlans] = useState<PricingPlanItem[]>(initialPricingPlans);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Analytics state
  const [analyticsRange, setAnalyticsRange] = useState<"24h" | "7d" | "30d" | "90d">("30d");
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  // Users state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userVerifiedFilter, setUserVerifiedFilter] = useState("ALL");
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [userTotal, setUserTotal] = useState(0);

  // Organizations state
  const [orgs, setOrgs] = useState<AdminOrgItem[]>([]);
  const [orgsLoading, setOrgsLoading] = useState(false);
  const [orgSearch, setOrgSearch] = useState("");
  const [orgSubFilter, setOrgSubFilter] = useState("ALL");
  const [orgPage, setOrgPage] = useState(1);
  const [orgTotalPages, setOrgTotalPages] = useState(1);
  const [togglingOrgId, setTogglingOrgId] = useState<string | null>(null);

  // Events & Paid Plans state
  const [events, setEvents] = useState<AdminEventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventSearch, setEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState("ALL");
  const [eventPlanFilter, setEventPlanFilter] = useState("ALL");
  const [paidOnlyMode, setPaidOnlyMode] = useState(true);
  const [eventPage, setEventPage] = useState(1);
  const [eventTotalPages, setEventTotalPages] = useState(1);
  const [planDist, setPlanDist] = useState<Array<{ planCode: string; count: number }>>([]);
  const [recentTransactions, setRecentTransactions] = useState<AdminTransactionRow[]>([]);

  // Withdrawals state
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState<"ALL" | "PENDING" | "COMPLETED" | "REJECTED">("ALL");
  const [withdrawalSearch, setWithdrawalSearch] = useState("");
  const [withdrawalCounts, setWithdrawalCounts] = useState({
    pending: initialStats.pendingWithdrawalsCount || 0,
    completed: 0,
    rejected: 0,
    total: 0,
  });
  const [processingWithdrawalId, setProcessingWithdrawalId] = useState<string | null>(null);
  const [withdrawalNoteMap, setWithdrawalNoteMap] = useState<Record<string, string>>({});

  // Modals state
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [viewingUserDetail, setViewingUserDetail] = useState<AdminUserDetail | null>(null);
  const [loadingUserDetail, setLoadingUserDetail] = useState(false);
  const [userDetailModalOpen, setUserDetailModalOpen] = useState(false);
  const [deleteWarningOpen, setDeleteWarningOpen] = useState(false);

  const [selectedOrg, setSelectedOrg] = useState<AdminOrgItem | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<AdminEventItem | null>(null);
  const [planModalTarget, setPlanModalTarget] = useState<{
    event: {
      id: string;
      title: string;
      slug: string;
      planCode: string;
      organization?: { name: string; slug: string; subdomainActive: boolean } | null;
    };
    action: "UPGRADE" | "DOWNGRADE" | "CANCEL";
  } | null>(null);

  // Audit search
  const [auditSearch, setAuditSearch] = useState("");

  function showToast(kind: "ok" | "err", text: string) {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }

  const refreshOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) return;
      const data = await res.json();
      if (data.stats) setStats(data.stats);
      if (data.recentAuditLogs) setAuditLogs(data.recentAuditLogs);
    } catch {
      // ignore
    }
  }, []);

  const fetchAnalytics = useCallback(async (range: "24h" | "7d" | "30d" | "90d") => {
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/admin/analytics?range=${range}`);
      const data = await res.json();
      if (res.ok) setAnalytics(data);
    } catch {
      showToast("err", "Failed to load web analytics.");
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(userPage),
        pageSize: "15",
        role: userRoleFilter,
        verified: userVerifiedFilter,
      });
      if (userSearch.trim()) params.set("q", userSearch.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users || []);
        setUserTotalPages(data.pagination?.totalPages || 1);
        setUserTotal(data.pagination?.total || 0);
      }
    } catch {
      showToast("err", "Failed to load users.");
    } finally {
      setUsersLoading(false);
    }
  }, [userPage, userRoleFilter, userVerifiedFilter, userSearch]);

  const fetchOrgs = useCallback(async () => {
    setOrgsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(orgPage),
        pageSize: "15",
        subdomain: orgSubFilter,
      });
      if (orgSearch.trim()) params.set("q", orgSearch.trim());
      const res = await fetch(`/api/admin/organizations?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setOrgs(data.organizations || []);
        setOrgTotalPages(data.pagination?.totalPages || 1);
      }
    } catch {
      showToast("err", "Failed to load organizations.");
    } finally {
      setOrgsLoading(false);
    }
  }, [orgPage, orgSubFilter, orgSearch]);

  const fetchEvents = useCallback(
    async (forcePaidOnly?: boolean) => {
      setEventsLoading(true);
      try {
        const isPaid = forcePaidOnly !== undefined ? forcePaidOnly : activeTab === "plans" && paidOnlyMode;
        const params = new URLSearchParams({
          page: String(eventPage),
          pageSize: "20",
          status: eventStatusFilter,
          planCode: eventPlanFilter,
          paidOnly: isPaid ? "true" : "false",
        });
        if (eventSearch.trim()) params.set("q", eventSearch.trim());
        const res = await fetch(`/api/admin/events?${params.toString()}`);
        const data = await res.json();
        if (res.ok) {
          setEvents(data.events || []);
          setEventTotalPages(data.pagination?.totalPages || 1);
          if (data.pricingPlans?.length) setPricingPlans(data.pricingPlans);
          if (data.planDistribution) setPlanDist(data.planDistribution);
          if (data.recentTransactions) setRecentTransactions(data.recentTransactions);
        }
      } catch {
        showToast("err", "Failed to load events.");
      } finally {
        setEventsLoading(false);
      }
    },
    [activeTab, paidOnlyMode, eventPage, eventStatusFilter, eventPlanFilter, eventSearch]
  );

  // Lazy load active tab data
  useEffect(() => {
    if (activeTab === "analytics") {
      const t = setTimeout(() => {
        void fetchAnalytics(analyticsRange);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [activeTab, analyticsRange, fetchAnalytics]);

  useEffect(() => {
    if (activeTab === "users") {
      const t = setTimeout(() => fetchUsers(), 180);
      return () => clearTimeout(t);
    }
  }, [activeTab, fetchUsers]);

  useEffect(() => {
    if (activeTab === "organizations") {
      const t = setTimeout(() => fetchOrgs(), 180);
      return () => clearTimeout(t);
    }
  }, [activeTab, fetchOrgs]);

  useEffect(() => {
    if (activeTab === "events" || activeTab === "plans") {
      const t = setTimeout(() => fetchEvents(activeTab === "plans" ? paidOnlyMode : false), 180);
      return () => clearTimeout(t);
    }
  }, [activeTab, paidOnlyMode, fetchEvents]);

  const fetchWithdrawals = useCallback(async () => {
    setWithdrawalsLoading(true);
    try {
      const params = new URLSearchParams({
        status: withdrawalStatusFilter,
        q: withdrawalSearch,
      });
      const res = await fetch(`/api/admin/withdrawals?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setWithdrawals(data.withdrawals || []);
        if (data.counts) {
          setWithdrawalCounts(data.counts);
          setStats((prev) => ({ ...prev, pendingWithdrawalsCount: data.counts.pending }));
        }
      } else {
        showToast("err", data.error || "Failed to load withdrawal requests.");
      }
    } catch {
      showToast("err", "Failed to load withdrawal requests.");
    } finally {
      setWithdrawalsLoading(false);
    }
  }, [withdrawalStatusFilter, withdrawalSearch]);

  useEffect(() => {
    if (activeTab === "withdrawals") {
      const t = setTimeout(() => fetchWithdrawals(), 180);
      return () => clearTimeout(t);
    }
  }, [activeTab, fetchWithdrawals]);

  async function handleProcessWithdrawal(id: string, action: "ACCEPT" | "REJECT") {
    setProcessingWithdrawalId(id);
    try {
      const adminNote = (withdrawalNoteMap[id] || "").trim();
      const res = await fetch(`/api/admin/withdrawals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, adminNote: adminNote || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Failed to update withdrawal request.");
        return;
      }
      showToast(
        "ok",
        action === "ACCEPT"
          ? data.emailSent
            ? "Withdrawal accepted and confirmation email sent."
            : "Withdrawal accepted and marked as paid."
          : "Withdrawal request rejected."
      );
      await Promise.all([fetchWithdrawals(), refreshOverview()]);
    } catch {
      showToast("err", "Network error updating withdrawal request.");
    } finally {
      setProcessingWithdrawalId(null);
    }
  }

  async function openUserDetail(userId: string, forDelete = false) {
    setLoadingUserDetail(true);
    setViewingUserDetail(null);
    if (forDelete) {
      setDeleteWarningOpen(true);
    } else {
      setUserDetailModalOpen(true);
    }
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      const data = await res.json();
      if (res.ok && data.user) {
        setViewingUserDetail(data.user);
      } else {
        showToast("err", data.error || "Could not load user details");
        setUserDetailModalOpen(false);
        setDeleteWarningOpen(false);
      }
    } catch {
      showToast("err", "Network error loading user details");
      setUserDetailModalOpen(false);
      setDeleteWarningOpen(false);
    } finally {
      setLoadingUserDetail(false);
    }
  }

  async function handleToggleSubdomain(orgId: string, nextActive: boolean) {
    setTogglingOrgId(orgId);
    try {
      const res = await fetch("/api/admin/organizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: orgId, subdomainActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Failed to toggle subdomain");
        return;
      }
      showToast(
        "ok",
        `Subdomain ${nextActive ? "activated" : "deactivated"} successfully.`
      );
      setOrgs((prev) =>
        prev.map((o) => (o.id === orgId ? { ...o, subdomainActive: nextActive } : o))
      );
      if (selectedOrg?.id === orgId) {
        setSelectedOrg((prev) => (prev ? { ...prev, subdomainActive: nextActive } : null));
      }
      refreshOverview();
    } catch {
      showToast("err", "Network error updating organization");
    } finally {
      setTogglingOrgId(null);
    }
  }

  const filteredCountries = useMemo(() => {
    const list = analytics?.countries || [];
    if (!countrySearch.trim()) return list;
    const q = countrySearch.trim().toLowerCase();
    return list.filter(
      (c) =>
        c.countryName.toLowerCase().includes(q) || c.countryCode.toLowerCase().includes(q)
    );
  }, [analytics, countrySearch]);

  const filteredAuditLogs = useMemo(() => {
    if (!auditSearch.trim()) return auditLogs;
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        (l.actor?.name || "").toLowerCase().includes(q) ||
        (l.actor?.email || "").toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: "analytics", label: "Web Analytics", icon: BarChart3 },
    { id: "users", label: "Users (CRUD)", icon: Users, badge: stats.usersCount },
    { id: "organizations", label: "Organizations", icon: Building2, badge: stats.organizationsCount },
    { id: "events", label: "All Events", icon: Calendar, badge: stats.eventsCount },
    { id: "plans", label: "Paid Events & Plans", icon: CreditCard, badge: stats.paidEventsCount },
    {
      id: "withdrawals",
      label: "Withdrawals",
      icon: Wallet,
      badge: stats.pendingWithdrawalsCount || withdrawalCounts.pending || undefined,
    },
    { id: "audit", label: "Audit Trail", icon: Activity },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-black shadow-xl border flex items-center gap-2 ${
            toast.kind === "ok"
              ? "bg-slate-900 text-white border-sage-600"
              : "bg-rose-700 text-white border-rose-400"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-orange-300 shrink-0" />
          {toast.text}
        </div>
      )}

      {/* Command Center Hero Header */}
      <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-1 text-xs font-black uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            Platform Administration Console
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
            EventsCity Command Center &amp; Web Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Signed in as <strong className="text-orange-200">{currentAdminName}</strong> • Full
            oversight of users, organizations, events, paid plan lifecycles &amp; global traffic.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              refreshOverview();
              if (activeTab === "analytics") fetchAnalytics(analyticsRange);
              if (activeTab === "users") fetchUsers();
              if (activeTab === "organizations") fetchOrgs();
              if (activeTab === "events" || activeTab === "plans") fetchEvents();
              if (activeTab === "withdrawals") fetchWithdrawals();
              showToast("ok", "Dashboard data refreshed.");
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-600 text-white text-xs font-black"
          >
            Back to Studio
          </Link>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sage-700" /> Registered Users
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">
            {stats.usersCount.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
            {stats.verifiedUsersCount} verified • {stats.adminsCount} admin
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-sage-700" /> Organizations
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black text-sage-800">
            {stats.organizationsCount.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
            {stats.activeSubdomainsCount} active subdomains
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-sage-700" /> Total Events
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">
            {stats.eventsCount.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
            {stats.paidEventsCount} on paid plans
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-emerald-700" /> Paid Revenue
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-black text-emerald-800 truncate">
            {stats.totalRevenueXaf.toLocaleString()}{" "}
            <span className="text-xs font-bold">XAF</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
            {stats.paidTransactionsCount} verified payments
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-orange-600" /> Registrations
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">
            {stats.rsvpsCount.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
            {stats.campaignsCount} active campaigns
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-sky-700" /> Web Visits (30d)
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-black text-sky-900">
            {stats.visits30dCount.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
            {stats.uniqueVisitors30d} unique • {stats.countries30d} countries
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black border transition-colors cursor-pointer ${
                isActive
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white text-slate-700 border-orange-200 hover:bg-orange-50"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-orange-300" : "text-sage-700"}`} />
              {tab.label}
              {tab.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    isActive ? "bg-orange-300 text-slate-950" : "bg-orange-100 text-sage-900"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =================================================
       * TAB 1: WEB ANALYTICS
       * ================================================= */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-sage-700" />
                  Website Visits Over Time
                </h2>
                <p className="text-xs text-slate-500">
                  Privacy-safe global traffic tracking (salted daily unique visitor hashes, zero raw
                  IP PII stored).
                </p>
              </div>
              <div className="inline-flex items-center rounded-xl border border-orange-200 bg-orange-50/50 p-1">
                {(["24h", "7d", "30d", "90d"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAnalyticsRange(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase cursor-pointer transition-colors ${
                      analyticsRange === r
                        ? "bg-sage-700 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {loadingAnalytics && !analytics ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
                Loading platform analytics...
              </div>
            ) : analytics ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      Visits ({analytics.range})
                    </div>
                    <div className="mt-1 text-2xl font-black text-slate-900">
                      {analytics.summary.totalVisits.toLocaleString()}
                    </div>
                    <div
                      className={`text-[11px] font-bold ${
                        analytics.summary.growthPercent >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {analytics.summary.growthPercent >= 0 ? "+" : ""}
                      {analytics.summary.growthPercent}% vs prev period
                    </div>
                  </div>
                  <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      Unique Visitors
                    </div>
                    <div className="mt-1 text-2xl font-black text-sage-800">
                      {analytics.summary.uniqueVisitors.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      Avg {analytics.summary.avgDailyVisits}/day
                    </div>
                  </div>
                  <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      Countries Visiting
                    </div>
                    <div className="mt-1 text-2xl font-black text-sky-900">
                      {analytics.summary.countriesCount}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 truncate">
                      Top:{" "}
                      {analytics.summary.topCountry
                        ? `${countryCodeToFlag(analytics.summary.topCountry.countryCode)} ${
                            analytics.summary.topCountry.countryName
                          }`
                        : "—"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      All-Time Visits
                    </div>
                    <div className="mt-1 text-2xl font-black text-slate-900">
                      {analytics.summary.allTimeVisits.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      {analytics.summary.platformEventViews.toLocaleString()} event flyer views
                    </div>
                  </div>
                  <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-3.5">
                    <div className="text-[11px] font-bold uppercase text-slate-500">
                      Period Conversions
                    </div>
                    <div className="mt-1 text-2xl font-black text-emerald-800">
                      {analytics.summary.periodRegistrations}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500">
                      {analytics.summary.periodPaidCheckouts} paid checkouts
                    </div>
                  </div>
                </div>

                <AdminVisitsChart data={analytics.timeSeries} range={analytics.range} />
              </>
            ) : null}
          </div>

          {analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Countries Breakdown */}
              <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Globe className="w-4 h-4 text-sage-700" />
                      Visitors by Country ({analytics.countries.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Geographic distribution of traffic across the selected period.
                    </p>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      placeholder="Filter countries..."
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
                    />
                  </div>
                </div>

                {filteredCountries.length === 0 ? (
                  <div className="rounded-xl bg-orange-50/50 border border-orange-100 p-6 text-center text-xs font-semibold text-slate-500">
                    No country visits recorded in this period yet. Traffic is tracked automatically as
                    visitors browse the site.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {filteredCountries.map((c) => (
                      <div
                        key={c.countryCode}
                        className="rounded-xl border border-orange-100 bg-orange-50/30 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="font-black text-slate-900 flex items-center gap-2">
                            <span className="text-base leading-none">
                              {countryCodeToFlag(c.countryCode)}
                            </span>
                            <span>{c.countryName}</span>
                            <span className="font-mono text-[10px] text-slate-500 bg-white border border-orange-200 px-1.5 py-0.5 rounded">
                              {c.countryCode}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-bold">
                            <span className="text-slate-900">{c.visits.toLocaleString()} visits</span>
                            <span className="text-slate-500">
                              ({c.uniqueVisitors} unique)
                            </span>
                            <span className="text-sage-800 font-black w-12 text-right">
                              {c.sharePercent}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-orange-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sage-700 transition-all"
                            style={{ width: `${Math.max(2, Math.min(100, c.sharePercent))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Top Pages, Devices, Browsers, Referrers */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm space-y-3">
                  <h3 className="text-base font-black text-slate-900">Top Visited Pages</h3>
                  {analytics.topPages.length === 0 ? (
                    <p className="text-xs text-slate-500">No page visits recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-[210px] overflow-y-auto">
                      {analytics.topPages.map((p) => (
                        <div
                          key={p.path}
                          className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-orange-100 last:border-0"
                        >
                          <span className="font-mono font-bold text-slate-800 truncate">
                            {p.path}
                          </span>
                          <span className="shrink-0 font-black text-sage-800">
                            {p.visits.toLocaleString()}{" "}
                            <span className="text-slate-400 font-semibold">
                              ({p.uniqueVisitors}u)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm space-y-2.5">
                    <h4 className="text-xs font-black uppercase text-slate-600">Devices</h4>
                    {analytics.devices.length === 0 ? (
                      <p className="text-xs text-slate-400">No data</p>
                    ) : (
                      analytics.devices.map((d) => (
                        <div key={d.deviceType} className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold capitalize text-slate-800">
                            {d.deviceType === "mobile" ? (
                              <Smartphone className="w-3.5 h-3.5 text-sage-700" />
                            ) : d.deviceType === "tablet" ? (
                              <Tablet className="w-3.5 h-3.5 text-sage-700" />
                            ) : (
                              <Monitor className="w-3.5 h-3.5 text-sage-700" />
                            )}
                            {d.deviceType}
                          </span>
                          <span className="font-black text-slate-900">{d.sharePercent}%</span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm space-y-2.5">
                    <h4 className="text-xs font-black uppercase text-slate-600">Browsers</h4>
                    {analytics.browsers.length === 0 ? (
                      <p className="text-xs text-slate-400">No data</p>
                    ) : (
                      analytics.browsers.slice(0, 5).map((b) => (
                        <div key={b.browser} className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{b.browser}</span>
                          <span className="font-black text-slate-900">{b.sharePercent}%</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm space-y-2.5">
                  <h4 className="text-xs font-black uppercase text-slate-600">Top Referrers</h4>
                  {analytics.referrers.length === 0 ? (
                    <p className="text-xs text-slate-400">No referrer data yet</p>
                  ) : (
                    analytics.referrers.slice(0, 6).map((r) => (
                      <div key={r.host} className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 truncate">{r.host}</span>
                        <span className="font-black text-sage-800">{r.visits}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================
       * TAB 2: USERS DIRECTORY & FULL CRUD
       * ================================================= */}
      {activeTab === "users" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Registered Users Management ({userTotal})
              </h2>
              <p className="text-xs text-slate-500">
                Create, inspect, update, and safely delete users with full visibility into their
                organizations, events &amp; paid plans.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateUserOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer self-start lg:self-auto"
            >
              <Plus className="w-4 h-4" />
              Create User
            </button>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
                placeholder="Search by name, email, or organization..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => {
                setUserRoleFilter(e.target.value);
                setUserPage(1);
              }}
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-orange-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="ALL">All Roles</option>
              <option value="USER">Standard Users</option>
              <option value="ADMIN">Platform Admins</option>
            </select>
            <select
              value={userVerifiedFilter}
              onChange={(e) => {
                setUserVerifiedFilter(e.target.value);
                setUserPage(1);
              }}
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-orange-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="ALL">All Verification States</option>
              <option value="VERIFIED">Email Verified</option>
              <option value="UNVERIFIED">Unverified</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            {usersLoading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
                Loading users...
              </div>
            ) : users.length === 0 ? (
              <div className="py-12 text-center text-sm font-semibold text-slate-500">
                No users match your current filter.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-orange-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 pr-3">User</th>
                    <th className="py-2.5 pr-3">Role / Verified</th>
                    <th className="py-2.5 pr-3">Orgs</th>
                    <th className="py-2.5 pr-3">Events (Paid)</th>
                    <th className="py-2.5 pr-3">Paid Total</th>
                    <th className="py-2.5 pr-3">Joined</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-orange-50/40 transition-colors">
                      <td className="py-3 pr-3">
                        <div className="font-black text-slate-900">{u.name}</div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                        {u.organization && (
                          <div className="text-[10px] font-semibold text-sage-700">
                            {u.organization}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                              u.role === "ADMIN"
                                ? "bg-slate-900 text-orange-300"
                                : "bg-sage-100 text-sage-900"
                            }`}
                          >
                            {u.role}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              u.emailVerified
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {u.emailVerified ? "Verified" : "Unverified"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-bold text-slate-700">
                        {u.counts.organizations}
                      </td>
                      <td className="py-3 pr-3 font-bold text-slate-900">
                        {u.counts.events}{" "}
                        {u.counts.paidEvents > 0 && (
                          <span className="text-amber-700">({u.counts.paidEvents} paid)</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-black text-emerald-800">
                        {u.totalSpentXaf > 0 ? `${u.totalSpentXaf.toLocaleString()} XAF` : "—"}
                      </td>
                      <td className="py-3 pr-3 text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openUserDetail(u.id, false)}
                            title="Inspect user details, orgs, events & payments"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-100 hover:bg-orange-200 text-sage-950 font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUser(u)}
                            title="Edit user"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={u.id === currentAdminId}
                            onClick={() => openUserDetail(u.id, true)}
                            title={
                              u.id === currentAdminId
                                ? "Cannot delete your own admin account"
                                : "Delete user (with impact warning)"
                            }
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {userTotalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-orange-100 text-xs font-bold text-slate-600">
              <span>
                Page {userPage} of {userTotalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={userPage <= 1}
                  onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button
                  disabled={userPage >= userTotalPages}
                  onClick={() => setUserPage((p) => Math.min(userTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================
       * TAB 3: ORGANIZATIONS
       * ================================================= */}
      {activeTab === "organizations" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Organizations &amp; Subdomains
              </h2>
              <p className="text-xs text-slate-500">
                Inspect organization members, linked events, and manage subdomain activation.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orgSearch}
                  onChange={(e) => {
                    setOrgSearch(e.target.value);
                    setOrgPage(1);
                  }}
                  placeholder="Search org name or slug..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>
              <select
                value={orgSubFilter}
                onChange={(e) => {
                  setOrgSubFilter(e.target.value);
                  setOrgPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Subdomains</option>
                <option value="ACTIVE">Subdomain Active</option>
                <option value="PENDING">Subdomain Pending</option>
              </select>
            </div>
          </div>

          {orgsLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
              Loading organizations...
            </div>
          ) : orgs.length === 0 ? (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              No organizations found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-orange-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Organization</th>
                    <th className="py-2.5 pr-3">Subdomain</th>
                    <th className="py-2.5 pr-3">Owner / Members</th>
                    <th className="py-2.5 pr-3">Events</th>
                    <th className="py-2.5 pr-3">Created</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-100">
                  {orgs.map((org) => {
                    const owner = org.members.find((m) => m.role === "OWNER");
                    return (
                      <tr key={org.id} className="hover:bg-orange-50/40">
                        <td className="py-3 pr-3">
                          <div className="font-black text-slate-900 flex items-center gap-2">
                            <span className="inline-flex items-center -space-x-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-full border border-white"
                                style={{ backgroundColor: org.brandColor }}
                                title={`Primary: ${org.brandColor}`}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-white"
                                style={{ backgroundColor: org.secondaryColor || "#fed7aa" }}
                                title={`Secondary: ${org.secondaryColor || "#fed7aa"}`}
                              />
                            </span>
                            {org.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {org.slug}.eventscity.online
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                              org.subdomainActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {org.subdomainActive ? "ACTIVE" : "PENDING"}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-800">
                            {owner?.user.name || "—"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {org.counts.members} member(s) • {org.counts.invites} invite(s)
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-black text-slate-900">
                          {org.counts.events}
                        </td>
                        <td className="py-3 pr-3 text-slate-500">
                          {new Date(org.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <CopyLinkButton
                              kind="org"
                              slug={org.slug}
                              subdomainActive={org.subdomainActive}
                              label="Copy Link"
                              compact
                              onCopied={(u) => showToast("ok", `Copied organization link: ${u}`)}
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedOrg(org)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-100 hover:bg-orange-200 text-sage-950 font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Details
                            </button>
                            <button
                              type="button"
                              disabled={togglingOrgId === org.id}
                              onClick={() => handleToggleSubdomain(org.id, !org.subdomainActive)}
                              className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer disabled:opacity-50 ${
                                org.subdomainActive
                                  ? "bg-rose-50 hover:bg-rose-100 text-rose-700"
                                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {org.subdomainActive ? "Disable" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {orgTotalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-orange-100 text-xs font-bold text-slate-600">
              <span>
                Page {orgPage} of {orgTotalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={orgPage <= 1}
                  onClick={() => setOrgPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  disabled={orgPage >= orgTotalPages}
                  onClick={() => setOrgPage((p) => Math.min(orgTotalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================
       * TAB 4 & TAB 5: ALL EVENTS / PAID EVENTS & PLANS
       * ================================================= */}
      {(activeTab === "events" || activeTab === "plans") && (
        <div className="space-y-6">
          {activeTab === "plans" && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {["FREE_LAUNCH", "STARTER_1K", "GROWTH_2K", "PRO_PROMOTE", "FEATURED_BOOST"].map(
                (code) => {
                  const found = planDist.find((d) => d.planCode === code);
                  return (
                    <div
                      key={code}
                      className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm"
                    >
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-black ${planBadgeStyle(
                          code
                        )}`}
                      >
                        {code}
                      </span>
                      <div className="mt-2 text-2xl font-black text-slate-900">
                        {found?.count ?? 0}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        {planLabel(code)}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}

          <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {activeTab === "plans"
                    ? "Paid Events & Plan Lifecycle Control"
                    : "All Platform Events"}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeTab === "plans"
                    ? "Inspect paid events & plans, and instantly upgrade, downgrade, or cancel event plans."
                    : "View every event across EventsCity, inspect details, and manage plans."}
                </p>
              </div>

              {activeTab === "plans" && (
                <label className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/50 px-3.5 py-2 text-xs font-bold text-slate-800 cursor-pointer self-start">
                  <input
                    type="checkbox"
                    checked={paidOnlyMode}
                    onChange={(e) => {
                      setPaidOnlyMode(e.target.checked);
                      setEventPage(1);
                    }}
                    className="accent-sage-700"
                  />
                  Show paid plan events only
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={eventSearch}
                  onChange={(e) => {
                    setEventSearch(e.target.value);
                    setEventPage(1);
                  }}
                  placeholder="Search event title, organizer, city, or owner email..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/30 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>
              <select
                value={eventStatusFilter}
                onChange={(e) => {
                  setEventStatusFilter(e.target.value);
                  setEventPage(1);
                }}
                className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-orange-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ONGOING">ONGOING</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
              <select
                value={eventPlanFilter}
                onChange={(e) => {
                  setEventPlanFilter(e.target.value);
                  setEventPage(1);
                }}
                className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-orange-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">All Plans</option>
                <option value="FREE_LAUNCH">Free Event (0 XAF)</option>
                <option value="STARTER_1K">Starter Event (1,000 XAF)</option>
                <option value="GROWTH_2K">Growth Event (2,000 XAF)</option>
                <option value="PRO_PROMOTE">Pro Boost (5,000 XAF)</option>
                <option value="FEATURED_BOOST">Hero Spotlight (15,000 XAF)</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              {eventsLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-sage-700" />
                  Loading events...
                </div>
              ) : events.length === 0 ? (
                <div className="py-12 text-center text-sm font-semibold text-slate-500">
                  No events match your current filters.
                  {activeTab === "plans" && paidOnlyMode && (
                    <button
                      type="button"
                      onClick={() => setPaidOnlyMode(false)}
                      className="ml-2 text-sage-800 underline font-black cursor-pointer"
                    >
                      Show all events to upgrade one
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-orange-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Event</th>
                      <th className="py-2.5 pr-3">Owner / Org</th>
                      <th className="py-2.5 pr-3">Current Plan</th>
                      <th className="py-2.5 pr-3">Status &amp; Metrics</th>
                      <th className="py-2.5 text-right">Actions &amp; Plan Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100">
                    {events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-orange-50/40">
                        <td className="py-3 pr-3">
                          <div className="font-black text-slate-900">{ev.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(ev.startDate).toLocaleDateString()} •{" "}
                            {ev.isOnline ? "Online" : ev.city || "TBA"} •{" "}
                            {ev.isFree ? "Free" : `${ev.ticketPrice.toLocaleString()} ${ev.currency}`}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-800">
                            {ev.author?.name || ev.organizerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.author?.email || ev.organizerEmail || "—"}
                          </div>
                          {ev.organization && (
                            <div className="text-[10px] font-bold text-sage-700">
                              Org: {ev.organization.name}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-black ${planBadgeStyle(
                              ev.planCode
                            )}`}
                          >
                            {ev.planCode}
                          </span>
                          {ev.isFeatured && (
                            <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                              ★ Featured
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-700">{ev.status}</div>
                          <div className="text-[11px] text-slate-500">
                            {ev.counts.rsvps} RSVPs • {ev.viewsCount} views
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                            <CopyLinkButton
                              kind="event"
                              slug={ev.slug}
                              orgSlug={ev.organization?.slug}
                              subdomainActive={Boolean(ev.organization?.subdomainActive)}
                              label="Copy Link"
                              compact
                              onCopied={(u) => showToast("ok", `Copied event link: ${u}`)}
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedEvent(ev)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-100 hover:bg-orange-200 text-sage-950 font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Details
                            </button>
                            {ev.planCode !== "FEATURED_BOOST" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPlanModalTarget({ event: ev, action: "UPGRADE" })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5" /> Upgrade
                              </button>
                            )}
                            {ev.planCode !== "FREE_LAUNCH" && ev.planCode !== "STARTER_1K" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPlanModalTarget({ event: ev, action: "DOWNGRADE" })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold cursor-pointer"
                              >
                                <ArrowDownCircle className="w-3.5 h-3.5" /> Downgrade
                              </button>
                            )}
                            {ev.planCode !== "FREE_LAUNCH" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPlanModalTarget({ event: ev, action: "CANCEL" })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" /> Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {eventTotalPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-orange-100 text-xs font-bold text-slate-600">
                <span>
                  Page {eventPage} of {eventTotalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={eventPage <= 1}
                    onClick={() => setEventPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    disabled={eventPage >= eventTotalPages}
                    onClick={() => setEventPage((p) => Math.min(eventTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {activeTab === "plans" && (
            <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
              <h3 className="text-base font-black text-slate-900">
                Recent Platform Payment &amp; Plan Transactions ({recentTransactions.length})
              </h3>
              {recentTransactions.length === 0 ? (
                <p className="text-xs text-slate-500">No payment transactions recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-orange-200 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-2 pr-3">Transaction</th>
                        <th className="py-2 pr-3">User</th>
                        <th className="py-2 pr-3">Event &amp; Plan</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-orange-100">
                      {recentTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-3 font-mono text-[11px]">
                            {tx.transactionId}
                            <div className="text-[10px] text-slate-400">
                              {tx.provider} {tx.paymentChannel ? `• ${tx.paymentChannel}` : ""}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-slate-900">{tx.user?.name || "Guest"}</div>
                            <div className="text-[11px] text-slate-500">{tx.user?.email || "—"}</div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-slate-900">
                              {tx.event?.title || "—"}
                            </div>
                            <span
                              className={`inline-block mt-0.5 rounded-full border px-2 py-0.5 text-[10px] font-black ${planBadgeStyle(
                                tx.planCode || "FREE_LAUNCH"
                              )}`}
                            >
                              {tx.planCode || "—"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-black text-slate-900">
                            {tx.amount.toLocaleString()} {tx.currency}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                tx.status === "SUCCESS"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : tx.status === "CANCELLED"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-500">
                            {new Date(tx.paidAt || tx.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================
       * TAB 5B: WITHDRAWAL REQUESTS
       * ================================================= */}
      {activeTab === "withdrawals" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Payout Withdrawal Requests</h2>
              <p className="text-xs text-slate-500">
                Review organizer Mobile Money payout requests, inspect event &amp; requester details, and approve or reject payouts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "PENDING", "COMPLETED", "REJECTED"] as const).map((st) => {
                const label =
                  st === "ALL"
                    ? `All (${withdrawalCounts.total})`
                    : st === "PENDING"
                    ? `Pending (${withdrawalCounts.pending})`
                    : st === "COMPLETED"
                    ? `Accepted (${withdrawalCounts.completed})`
                    : `Rejected (${withdrawalCounts.rejected})`;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setWithdrawalStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      withdrawalStatusFilter === st
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-orange-50/50 text-slate-700 border-orange-200 hover:bg-orange-100/60"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={withdrawalSearch}
                  onChange={(e) => setWithdrawalSearch(e.target.value)}
                  placeholder="Search event, MoMo, requester..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>
            </div>
          </div>

          {withdrawalsLoading ? (
            <div className="py-12 flex items-center justify-center text-slate-500 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading withdrawal requests...
            </div>
          ) : withdrawals.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-orange-200 rounded-2xl">
              No withdrawal requests match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {withdrawals.map((w) => {
                const isPending = w.status === "PENDING";
                const isCompleted = w.status === "COMPLETED";
                const requesterDisplay =
                  w.requestedByName ||
                  w.event.author?.name ||
                  "Organizer";
                const requesterEmail =
                  w.requestedByEmail ||
                  w.event.author?.email ||
                  w.event.organizerEmail ||
                  "—";
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-orange-200 bg-orange-50/30 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${
                            isPending
                              ? "bg-amber-100 text-amber-800 border border-amber-200"
                              : isCompleted
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              : "bg-rose-100 text-rose-800 border border-rose-200"
                          }`}
                        >
                          {isPending ? "PENDING" : isCompleted ? "ACCEPTED / PAID" : "REJECTED"}
                        </span>
                        <span className="text-base font-black text-slate-900">
                          {w.amount.toLocaleString()} {w.currency}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          • {new Date(w.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-slate-900">
                        Event:{" "}
                        <Link
                          href={`/e/${w.event.slug}`}
                          target="_blank"
                          className="text-sage-800 hover:underline"
                        >
                          {w.event.title}
                        </Link>
                        {w.event.organization && (
                          <span className="text-xs font-semibold text-slate-500 ml-2">
                            ({w.event.organization.name})
                          </span>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-slate-700 pt-1">
                        <div>
                          <span className="font-bold text-slate-500">MoMo Account:</span>{" "}
                          <strong>{w.provider}</strong> • {w.momoNumber} ({w.momoName})
                        </div>
                        <div>
                          <span className="font-bold text-slate-500">Requested By:</span>{" "}
                          {requesterDisplay} ({requesterEmail})
                        </div>
                      </div>

                      {w.adminNote && (
                        <div className="text-xs text-slate-600 bg-white border border-orange-100 rounded-xl px-3 py-1.5 mt-1">
                          <strong>Admin Note:</strong> {w.adminNote}
                        </div>
                      )}
                      {w.processedAt && (
                        <div className="text-[11px] text-slate-500">
                          Processed {new Date(w.processedAt).toLocaleString()}
                        </div>
                      )}
                    </div>

                    {isPending && (
                      <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0 lg:w-72">
                        <input
                          type="text"
                          value={withdrawalNoteMap[w.id] || ""}
                          onChange={(e) =>
                            setWithdrawalNoteMap((prev) => ({ ...prev, [w.id]: e.target.value }))
                          }
                          placeholder="Optional note / payout reference..."
                          className="w-full px-3 py-2 rounded-xl border border-orange-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
                        />
                        <div className="flex items-center gap-2 w-full">
                          <button
                            type="button"
                            disabled={processingWithdrawalId === w.id}
                            onClick={() => handleProcessWithdrawal(w.id, "ACCEPT")}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                          >
                            {processingWithdrawalId === w.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            Accept &amp; Pay
                          </button>
                          <button
                            type="button"
                            disabled={processingWithdrawalId === w.id}
                            onClick={() => handleProcessWithdrawal(w.id, "REJECT")}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================
       * TAB 6: AUDIT TRAIL
       * ================================================= */}
      {activeTab === "audit" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Platform Security &amp; Audit Trail</h2>
              <p className="text-xs text-slate-500">
                Immutable activity log covering user CRUD, plan changes, payouts, and event actions.
              </p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter actions or actors..."
                className="pl-9 pr-3 py-2 rounded-xl border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-sage-600"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-[560px] overflow-y-auto">
            {filteredAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No matching audit logs.</p>
            ) : (
              filteredAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-orange-100 bg-orange-50/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-black text-sage-900">{log.action}</div>
                    <div className="text-slate-700 mt-0.5">
                      <strong>{log.actor?.name || "System"}</strong>{" "}
                      {log.actor?.email ? `(${log.actor.email})` : ""} •{" "}
                      <span className="font-semibold">{log.event?.title || log.target}</span>
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =================================================
       * MODALS
       * ================================================= */}
      {createUserOpen && (
        <UserFormModal
          mode="create"
          currentAdminId={currentAdminId}
          onClose={() => setCreateUserOpen(false)}
          onSaved={(msg) => {
            setCreateUserOpen(false);
            showToast("ok", msg);
            fetchUsers();
            refreshOverview();
          }}
        />
      )}

      {editingUser && (
        <UserFormModal
          mode="edit"
          initial={editingUser}
          currentAdminId={currentAdminId}
          onClose={() => setEditingUser(null)}
          onSaved={(msg) => {
            const editedId = editingUser.id;
            setEditingUser(null);
            showToast("ok", msg);
            fetchUsers();
            refreshOverview();
            if (userDetailModalOpen && viewingUserDetail?.id === editedId) {
              openUserDetail(editedId, false);
            }
          }}
        />
      )}

      {userDetailModalOpen && (
        <UserDetailModal
          userDetail={viewingUserDetail}
          loading={loadingUserDetail}
          onClose={() => setUserDetailModalOpen(false)}
          onEdit={() => {
            if (!viewingUserDetail) return;
            setEditingUser({
              id: viewingUserDetail.id,
              name: viewingUserDetail.name,
              email: viewingUserDetail.email,
              organization: viewingUserDetail.organization,
              bio: viewingUserDetail.bio,
              role: viewingUserDetail.role,
              emailVerified: viewingUserDetail.emailVerified,
              createdAt: viewingUserDetail.createdAt,
              counts: {
                events: viewingUserDetail.counts.events,
                paidEvents: viewingUserDetail.counts.paidEvents,
                organizations: viewingUserDetail.counts.organizations,
                rsvps: viewingUserDetail.counts.rsvps,
                payments: viewingUserDetail.counts.payments,
              },
              totalSpentXaf: 0,
              organizations: [],
            });
          }}
          onDelete={() => {
            if (!viewingUserDetail) return;
            setUserDetailModalOpen(false);
            setDeleteWarningOpen(true);
          }}
          onManageEventPlan={(ev, action) => {
            setPlanModalTarget({ event: ev, action });
          }}
        />
      )}

      {deleteWarningOpen && (
        <DeleteUserWarningModal
          userDetail={viewingUserDetail}
          loadingDetail={loadingUserDetail}
          onClose={() => setDeleteWarningOpen(false)}
          onDeleted={(msg) => {
            setDeleteWarningOpen(false);
            setUserDetailModalOpen(false);
            setViewingUserDetail(null);
            showToast("ok", msg);
            fetchUsers();
            refreshOverview();
          }}
        />
      )}

      {selectedOrg && (
        <OrgDetailModal
          org={selectedOrg}
          onClose={() => setSelectedOrg(null)}
          onToggleSubdomain={handleToggleSubdomain}
          toggling={togglingOrgId === selectedOrg.id}
        />
      )}

      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onManagePlan={(action) => {
            setPlanModalTarget({ event: selectedEvent, action });
          }}
        />
      )}

      {planModalTarget && (
        <EventPlanModal
          event={planModalTarget.event}
          plans={pricingPlans}
          initialAction={planModalTarget.action}
          onClose={() => setPlanModalTarget(null)}
          onUpdated={(msg) => {
            const detailUserId = viewingUserDetail?.id;
            setPlanModalTarget(null);
            setSelectedEvent(null);
            showToast("ok", msg);
            refreshOverview();
            if (activeTab === "events" || activeTab === "plans") fetchEvents();
            if (activeTab === "users") fetchUsers();
            if (userDetailModalOpen && detailUserId) openUserDetail(detailUserId, false);
          }}
        />
      )}
    </div>
  );
}
