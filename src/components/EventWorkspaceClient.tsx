"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Layers,
  Loader2,
  Mail,
  Megaphone,
  Palette,
  Pencil,
  Plus,
  QrCode,
  Save,
  Search,
  Settings,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { EVENT_CATEGORIES } from "@/lib/themes";
import { QrTicketScanner } from "./QrTicketScanner";
import { CopyLinkButton, resolveEventPublicUrl } from "./CopyLinkButton";
import {
  FlyerDesignDocument,
  PROMOTION_CALENDAR_MILESTONES,
  TemplateEventInfo,
  createDefaultIWillBeThereTemplate,
  createStarterDesign,
  flyerDesignSchema,
  iWillBeThereTemplateSchema,
} from "@/lib/design-schema";
import { CanvaFlyerEditor } from "./CanvaFlyerEditor";
import { CampaignDesigner } from "./CampaignDesigner";
import { CertificateStudioPanel } from "./CertificateStudioPanel";
import { OnlineCheckInConsolePanel } from "./OnlineCheckInConsolePanel";

interface RsvpRow {
  id: string;
  referenceCode: string;
  ticketToken: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string | null;
  ticketCount: number;
  status: string;
  notes?: string | null;
  customAnswers?: unknown;
  consentGiven?: boolean;
  referralCode?: string | null;
  checkedInAt?: string | null;
  checkedInBy?: string | null;
  checkInGate?: string | null;
  createdAt: string;
}

interface CampaignRow {
  id: string;
  slug: string;
  title: string;
  type: string;
  status: string;
  headline: string;
  templateDesignJson?: unknown;
  viewsCount: number;
  generationsCount: number;
  downloadsCount: number;
}

interface AmbassadorRow {
  id: string;
  name: string;
  email: string;
  referralCode: string;
  clicksCount: number;
  registrationsCount: number;
}

interface SpeakerRow {
  id: string;
  name: string;
  role?: string | null;
  organization?: string | null;
  topic?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
}

interface SponsorRow {
  id: string;
  name: string;
  tier: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
}

interface SessionRow {
  id: string;
  title: string;
  description?: string | null;
  startTime: string;
  endTime?: string | null;
  room?: string | null;
  speakerName?: string | null;
  imageUrl?: string | null;
}

interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

interface FieldRow {
  id: string;
  label: string;
  fieldKey: string;
  type: string;
  required: boolean;
  options?: string[];
  helpText?: string | null;
}

interface AuditRow {
  id: string;
  action: string;
  target: string;
  actorName: string;
  createdAt: string;
}

export function EventWorkspaceClient({
  initialTab,
  event,
  accessRole,
  isSystemAdmin = false,
  initialRsvps,
  initialSpeakers,
  initialSponsors,
  initialSessions,
  initialAnnouncements,
  initialFields,
  initialCampaigns,
  initialAmbassadors,
  initialAuditLogs,
}: {
  initialTab?: string;
  event: {
    id: string;
    slug: string;
    title: string;
    tagline?: string | null;
    description?: string;
    category: string;
    status: string;
    format: string;
    visibility?: string;
    startDate: string;
    endDate?: string | null;
    isOnline?: boolean;
    venueName?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    onlineUrl?: string | null;
    organizerName: string;
    organizerEmail?: string | null;
    organizerPhone?: string | null;
    websiteUrl?: string | null;
    tags?: string[];
    accentColor?: string;
    secondaryColor?: string;
    coverImageUrl?: string | null;
    flyerDesignJson?: unknown;
    viewsCount: number;
    sharesCount: number;
    capacity?: number | null;
    isFree?: boolean;
    ticketPrice?: number;
    currency?: string;
    feeMode?: "BUYER_PAYS" | "ORGANIZER_ABSORBS";
    planCode?: string;
    registrationOpen: boolean;
    approvalRequired?: boolean;
    waitlistEnabled?: boolean;
    organization?: {
      id: string;
      name: string;
      slug?: string | null;
      subdomainActive?: boolean;
      brandColor?: string | null;
      secondaryColor?: string | null;
    } | null;
  };
  accessRole: string;
  isSystemAdmin?: boolean;
  initialRsvps: RsvpRow[];
  initialSpeakers: SpeakerRow[];
  initialSponsors: SponsorRow[];
  initialSessions: SessionRow[];
  initialAnnouncements: AnnouncementRow[];
  initialFields: FieldRow[];
  initialCampaigns: CampaignRow[];
  initialAmbassadors: AmbassadorRow[];
  initialAuditLogs: AuditRow[];
}) {
  const router = useRouter();
  const isOrganizer = accessRole === "OWNER" || accessRole === "ADMIN";
  const isCheckInOnly = accessRole === "CHECKIN_STAFF";
  const isPaidEvent = !event.isFree && Number(event.ticketPrice) > 0;

  type WorkspaceTab =
    | "details"
    | "flyer"
    | "iwbt"
    | "campaigns"
    | "speakers"
    | "schedule"
    | "sponsors"
    | "form"
    | "attendees"
    | "checkin"
    | "certificates"
    | "balance"
    | "analytics"
    | "audit"
    | "team";

  const requestedTab = initialTab as WorkspaceTab | undefined;
  const checkInAllowedTabs: WorkspaceTab[] = ["details", "attendees", "checkin"];
  const allAllowedTabs: WorkspaceTab[] = [
    "details",
    "flyer",
    "iwbt",
    "campaigns",
    "speakers",
    "schedule",
    "sponsors",
    "form",
    "attendees",
    "checkin",
    "certificates",
    ...(isOrganizer && isPaidEvent ? (["balance"] as WorkspaceTab[]) : []),
    "analytics",
    "audit",
    ...(isOrganizer ? (["team"] as WorkspaceTab[]) : []),
  ];

  const validInitialTab: WorkspaceTab = isCheckInOnly
    ? requestedTab && checkInAllowedTabs.includes(requestedTab)
      ? requestedTab
      : "checkin"
    : requestedTab && allAllowedTabs.includes(requestedTab)
    ? requestedTab
    : "details";

  const [tab, setTab] = useState<WorkspaceTab>(validInitialTab);

  // Flyer Studio state (created after creating event)
  const [flyerMode, setFlyerMode] = useState<"editor" | "upload">(
    event.coverImageUrl && !event.flyerDesignJson ? "upload" : "editor"
  );
  const eventInfo: TemplateEventInfo = useMemo(() => {
    const dateObj = new Date(event.startDate);
    const dateText = Number.isNaN(dateObj.getTime())
      ? "DATE TBA"
      : dateObj
          .toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          })
          .toUpperCase();
    const locationText =
      [event.venueName, event.city].filter(Boolean).join(" • ") || "Venue TBA";
    return {
      title: event.title.toUpperCase(),
      tagline: event.tagline || "Join us for this event",
      category: event.category.toUpperCase(),
      dateText,
      locationText,
      organizerName: event.organizerName,
    };
  }, [event]);

  const [flyerDesign, setFlyerDesign] = useState<FlyerDesignDocument>(() => {
    const parsed = flyerDesignSchema.safeParse(event.flyerDesignJson);
    if (parsed.success && parsed.data.elements.length > 0) {
      return parsed.data;
    }
    const dateObj = new Date(event.startDate);
    const dateText = Number.isNaN(dateObj.getTime())
      ? "DATE TBA"
      : dateObj.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        });
    const locText =
      [event.venueName, event.city].filter(Boolean).join(" • ") || "Venue TBA";
    return createStarterDesign({
      title: event.title.toUpperCase(),
      tagline: event.tagline || "Join us for this event",
      category: event.category.toUpperCase(),
      dateText: dateText.toUpperCase(),
      locationText: locText,
      organizerName: event.organizerName,
    });
  });
  const [uploadedGallery, setUploadedGallery] = useState<string[]>(
    event.coverImageUrl ? [event.coverImageUrl] : []
  );
  const [readyFlyerUrl, setReadyFlyerUrl] = useState<string | null>(
    event.coverImageUrl || null
  );
  const [uploadingReady, setUploadingReady] = useState(false);
  const [savingFlyer, setSavingFlyer] = useState(false);
  const [flyerMsg, setFlyerMsg] = useState("");

  const [rsvps, setRsvps] = useState<RsvpRow[]>(initialRsvps);
  const [selectedRsvp, setSelectedRsvp] = useState<RsvpRow | null>(null);
  const [eventStatus, setEventStatus] = useState(event.status);
  const [publishingEvent, setPublishingEvent] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Check-in state
  const [scanInput, setScanInput] = useState("");
  const [gateName, setGateName] = useState("Main Gate");
  const [checkInMsg, setCheckInMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Campaign wizard state
  const [campaigns, setCampaigns] = useState<CampaignRow[]>(initialCampaigns);
  const [campType, setCampType] = useState<
    | "I_WILL_BE_THERE"
    | "SPEAKER_ANNOUNCEMENT"
    | "VOLUNTEER_RECRUITMENT"
    | "AMBASSADOR_RECRUITMENT"
    | "SPONSOR_SPOTLIGHT"
    | "COUNTDOWN"
    | "GENERAL"
  >("I_WILL_BE_THERE");
  const [campTitle, setCampTitle] = useState(`${event.title} — I Will Be There`);
  const [campObjective, setCampObjective] = useState("");
  const [campDescription, setCampDescription] = useState("");
  const [campHeadline, setCampHeadline] = useState("I WILL BE THERE");
  const [campApprovalRequired, setCampApprovalRequired] = useState(false);
  const [campCreating, setCampCreating] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(
    initialCampaigns[0]?.id || null
  );

  // Ambassador state
  const [ambassadors, setAmbassadors] = useState<AmbassadorRow[]>(initialAmbassadors);
  const [ambName, setAmbName] = useState("");
  const [ambEmail, setAmbEmail] = useState("");
  const [ambCode, setAmbCode] = useState("");

  // Content state
  const [speakers, setSpeakers] = useState<SpeakerRow[]>(initialSpeakers);
  const [sponsors, setSponsors] = useState<SponsorRow[]>(initialSponsors);
  const [sessions, setSessions] = useState<SessionRow[]>(initialSessions);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>(initialAnnouncements);
  const [fields, setFields] = useState<FieldRow[]>(initialFields);

  const [spName, setSpName] = useState("");
  const [spRole, setSpRole] = useState("");
  const [spOrg, setSpOrg] = useState("");
  const [spTopic, setSpTopic] = useState("");
  const [spBio, setSpBio] = useState("");
  const [spPhotoUrl, setSpPhotoUrl] = useState("");
  const [editingSpeakerId, setEditingSpeakerId] = useState<string | null>(null);

  const [sessTitle, setSessTitle] = useState("");
  const [sessDesc, setSessDesc] = useState("");
  const [sessStart, setSessStart] = useState("10:00");
  const [sessEnd, setSessEnd] = useState("");
  const [sessRoom, setSessRoom] = useState("");
  const [sessSpeaker, setSessSpeaker] = useState("");
  const [sessImageUrl, setSessImageUrl] = useState("");
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldType, setFieldType] = useState<"SHORT_TEXT" | "LONG_TEXT" | "DROPDOWN" | "CHECKBOX">("SHORT_TEXT");
  const [fieldOptions, setFieldOptions] = useState("");
  const [fieldRequired, setFieldRequired] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);

  const [sponName, setSponName] = useState("");
  const [sponTier, setSponTier] = useState("Gold");
  const [sponLogoUrl, setSponLogoUrl] = useState("");
  const [sponWebsite, setSponWebsite] = useState("");
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState(false);

  // Event Details edit state (works before and after publishing)
  const toLocalDt = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const [evTitle, setEvTitle] = useState(event.title);
  const [evTagline, setEvTagline] = useState(event.tagline || "");
  const [evDesc, setEvDesc] = useState(event.description || "");
  const isBuiltInCategory = (EVENT_CATEGORIES as readonly string[]).includes(event.category);
  const [evCategory, setEvCategory] = useState(isBuiltInCategory ? event.category : "__CUSTOM__");
  const [evCustomCategory, setEvCustomCategory] = useState(isBuiltInCategory ? "" : event.category);
  const [evFormat, setEvFormat] = useState(event.format || "PHYSICAL");
  const [evVisibility, setEvVisibility] = useState(event.visibility || "PUBLIC");
  const [evStartDate, setEvStartDate] = useState(() => toLocalDt(event.startDate));
  const [evEndDate, setEvEndDate] = useState(() => toLocalDt(event.endDate));
  const [evIsOnline, setEvIsOnline] = useState(Boolean(event.isOnline));
  const [evVenueName, setEvVenueName] = useState(event.venueName || "");
  const [evAddress, setEvAddress] = useState(event.address || "");
  const [evCity, setEvCity] = useState(event.city || "");
  const [evCountry, setEvCountry] = useState(event.country || "");
  const [evOnlineUrl, setEvOnlineUrl] = useState(event.onlineUrl || "");
  const [evCapacity, setEvCapacity] = useState(event.capacity ? String(event.capacity) : "");
  const [evIsFree, setEvIsFree] = useState(event.isFree ?? true);
  const [evTicketPrice, setEvTicketPrice] = useState(String(event.ticketPrice ?? 0));
  const [evCurrency, setEvCurrency] = useState(event.currency || "XAF");
  const [evFeeMode, setEvFeeMode] = useState<"BUYER_PAYS" | "ORGANIZER_ABSORBS">(
    event.feeMode || "BUYER_PAYS"
  );
  const [evAccentColor, setEvAccentColor] = useState(event.accentColor || "#3d5c3d");
  const [evSecondaryColor, setEvSecondaryColor] = useState(event.secondaryColor || "#fed7aa");
  const [evRegOpen, setEvRegOpen] = useState(event.registrationOpen);

  // Organizer Balance & MoMo Withdrawal state
  const [balanceData, setBalanceData] = useState<{
    grossCollected?: number;
    gatewayFee?: number;
    platformFee?: number;
    eventsCityFee?: number;
    totalCollected: number;
    totalWithdrawn: number;
    escrowHeld?: number;
    escrowReleased?: boolean;
    escrowReleaseAt?: string;
    availableBalance: number;
    currency: string;
    withdrawals: Array<{
      id: string;
      amount: number;
      currency: string;
      momoNumber: string;
      momoName: string;
      provider: string;
      status: string;
      adminNote?: string | null;
      processedAt?: string | null;
      createdAt: string;
    }>;
  } | null>(null);
  const [upgradePlanCode, setUpgradePlanCode] = useState("EVENT_PRO");
  const [upgradingPlan, setUpgradingPlan] = useState(false);
  const [wdAmount, setWdAmount] = useState("");
  const [wdMomoNumber, setWdMomoNumber] = useState("");
  const [wdMomoName, setWdMomoName] = useState("");
  const [wdProvider, setWdProvider] = useState("MTN MoMo");
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdMsg, setWdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Team Invites state (Admin or Check-In staff)
  const [eventInvites, setEventInvites] = useState<
    Array<{
      id: string;
      email: string;
      role: "ADMIN" | "CHECKIN";
      token: string;
      status: "PENDING" | "ACCEPTED" | "DECLINED";
      createdAt: string;
    }>
  >([]);
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<"ADMIN" | "CHECKIN">("CHECKIN");
  const [invSubmitting, setInvSubmitting] = useState(false);
  const [invMsg, setInvMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOrganizer) return;
    if (isPaidEvent) {
      fetch(`/api/events/${event.id}/withdrawals`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setBalanceData(d);
        })
        .catch(() => {});
    }
    fetch(`/api/events/${event.id}/invites`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.invites) setEventInvites(d.invites);
      })
      .catch(() => {});
  }, [event.id, isOrganizer, isPaidEvent]);
  const [evApprovalReq, setEvApprovalReq] = useState(Boolean(event.approvalRequired));
  const [evWaitlist, setEvWaitlist] = useState(Boolean(event.waitlistEnabled));
  const [evOrgName, setEvOrgName] = useState(event.organizerName);
  const [evOrgEmail, setEvOrgEmail] = useState(event.organizerEmail || "");
  const [evOrgPhone, setEvOrgPhone] = useState(event.organizerPhone || "");
  const [evWebsiteUrl, setEvWebsiteUrl] = useState(event.websiteUrl || "");
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsMsg, setDetailsMsg] = useState("");

  const filteredRsvps = useMemo(() => {
    return rsvps.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (searchQ.trim()) {
        const q = searchQ.toLowerCase();
        const hay = `${r.guestName} ${r.guestEmail} ${r.referenceCode} ${r.ticketToken}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rsvps, searchQ, statusFilter]);

  const checkedInCount = rsvps.filter((r) => Boolean(r.checkedInAt)).length;

  async function handleRsvpStatus(rsvpId: string, status: string) {
    const res = await fetch(`/api/events/${event.id}/rsvp/${rsvpId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setRsvps((prev) => prev.map((r) => (r.id === rsvpId ? { ...r, status } : r)));
    }
  }

  async function submitCheckInCode(code: string) {
    if (!code.trim()) return;
    setCheckingIn(true);
    setCheckInMsg(null);
    try {
      const res = await fetch("/api/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          tokenOrRef: code.trim(),
          gate: gateName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckInMsg({ ok: false, text: data.error || "Check-in rejected" });
        return;
      }
      setCheckInMsg({ ok: true, text: data.message || "Checked in!" });
      setScanInput("");
      if (data.rsvp) {
        setRsvps((prev) =>
          prev.map((r) =>
            r.id === data.rsvp.id
              ? {
                  ...r,
                  checkedInAt: data.rsvp.checkedInAt,
                  checkedInBy: data.rsvp.checkedInBy,
                  checkInGate: data.rsvp.checkInGate,
                }
              : r
          )
        );
      }
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleCheckIn(e: React.FormEvent) {
    e.preventDefault();
    await submitCheckInCode(scanInput);
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setCampCreating(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          title: campTitle,
          type: campType,
          objective: campObjective || null,
          description: campDescription || null,
          headline: campHeadline,
          approvalRequired: campApprovalRequired,
        }),
      });
      const data = await res.json();
      if (res.ok && data.campaign) {
        setCampaigns((prev) => [data.campaign, ...prev]);
        setCampObjective("");
        setCampDescription("");
        router.refresh();
      }
    } finally {
      setCampCreating(false);
    }
  }

  async function handleTogglePublish(nextStatus: "PUBLISHED" | "DRAFT") {
    setPublishingEvent(true);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setEventStatus(nextStatus);
        router.refresh();
      }
    } finally {
      setPublishingEvent(false);
    }
  }

  async function handleAddAmbassador(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ambassadors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: event.id,
        name: ambName,
        email: ambEmail,
        referralCode: ambCode || undefined,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ambassador) {
      setAmbassadors((prev) => [data.ambassador, ...prev.filter((a) => a.id !== data.ambassador.id)]);
      setAmbName("");
      setAmbEmail("");
      setAmbCode("");
    }
  }

  async function uploadAssetFile(file: File): Promise<string | null> {
    setUploadingAsset(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok && data.url) return data.url as string;
      return null;
    } finally {
      setUploadingAsset(false);
    }
  }

  async function addContent(payload: Record<string, unknown>, onSuccess: (item: unknown) => void) {
    const res = await fetch(`/api/events/${event.id}/content`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      onSuccess(data.item);
    }
  }

  async function updateContent(payload: Record<string, unknown>, onSuccess: (item: unknown) => void) {
    const res = await fetch(`/api/events/${event.id}/content`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      onSuccess(data.item);
    }
  }

  async function handleSaveEventDetails(e: React.FormEvent) {
    e.preventDefault();
    setSavingDetails(true);
    setDetailsMsg("");
    const resolvedCategory =
      evCategory === "__CUSTOM__" ? evCustomCategory.trim() : evCategory;
    if (resolvedCategory.length < 2 || resolvedCategory.length > 60) {
      setDetailsMsg("Custom category must be between 2 and 60 characters.");
      setSavingDetails(false);
      return;
    }
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: evTitle,
          tagline: evTagline || null,
          description: evDesc,
          category: resolvedCategory,
          format: evFormat,
          visibility: evVisibility,
          status: eventStatus,
          startDate: evStartDate ? new Date(evStartDate).toISOString() : undefined,
          endDate: evEndDate ? new Date(evEndDate).toISOString() : null,
          isOnline: evIsOnline || evFormat === "VIRTUAL",
          venueName: evVenueName || null,
          address: evAddress || null,
          city: evCity || null,
          country: evCountry || null,
          onlineUrl: evOnlineUrl || null,
          capacity: evCapacity ? Number(evCapacity) : null,
          isFree: evIsFree,
          ticketPrice: evIsFree ? 0 : Number(evTicketPrice || 0),
          currency: evCurrency,
          feeMode: evFeeMode,
          accentColor: evAccentColor,
          secondaryColor: evSecondaryColor,
          registrationOpen: evRegOpen,
          approvalRequired: evApprovalReq,
          waitlistEnabled: evWaitlist,
          organizerName: evOrgName,
          organizerEmail: evOrgEmail || null,
          organizerPhone: evOrgPhone || null,
          websiteUrl: evWebsiteUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDetailsMsg(data.error || "Could not update event details.");
        return;
      }
      setDetailsMsg("Event details updated and saved!");
      router.refresh();
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleWithdrawalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWdSubmitting(true);
    setWdMsg(null);
    try {
      const res = await fetch(`/api/events/${event.id}/withdrawals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(wdAmount),
          momoNumber: wdMomoNumber,
          momoName: wdMomoName,
          provider: wdProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWdMsg({ ok: false, text: data.error || "Could not submit withdrawal" });
        return;
      }
      setBalanceData({
        totalCollected: data.totalCollected,
        totalWithdrawn: data.totalWithdrawn,
        availableBalance: data.availableBalance,
        currency: data.currency,
        withdrawals: data.withdrawals,
      });
      setWdAmount("");
      setWdMsg({ ok: true, text: "Withdrawal request submitted successfully!" });
    } finally {
      setWdSubmitting(false);
    }
  }

  async function handleUpgradeEventPlan() {
    setUpgradingPlan(true);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planCode: upgradePlanCode,
          eventId: event.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.adminBypass) {
        router.refresh();
      } else if (res.ok && data.checkoutUrl && !data.simulated) {
        window.location.href = data.checkoutUrl;
      } else if (!res.ok) {
        alert(data.error || "Could not initialize plan checkout");
      }
    } finally {
      setUpgradingPlan(false);
    }
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!invEmail.trim()) return;
    setInvSubmitting(true);
    setInvMsg(null);
    try {
      const res = await fetch(`/api/events/${event.id}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: invEmail.trim(), role: invRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInvMsg({ ok: false, text: data.error || "Could not send invite" });
        return;
      }
      setEventInvites((prev) => [
        data.invite,
        ...prev.filter((i) => i.id !== data.invite.id),
      ]);
      setInvEmail("");
      setInvMsg({
        ok: true,
        text: `Invite sent to ${data.invite.email} (${data.invite.role}). Share the invite link or let them open Invites after signing up.`,
      });
    } finally {
      setInvSubmitting(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    const res = await fetch(
      `/api/events/${event.id}/invites?inviteId=${encodeURIComponent(inviteId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setEventInvites((prev) => prev.filter((i) => i.id !== inviteId));
    }
  }

  async function deleteContent(kind: string, itemId: string) {
    const res = await fetch(
      `/api/events/${event.id}/content?kind=${encodeURIComponent(kind)}&itemId=${encodeURIComponent(itemId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (kind === "speaker") setSpeakers((p) => p.filter((x) => x.id !== itemId));
      if (kind === "sponsor") setSponsors((p) => p.filter((x) => x.id !== itemId));
      if (kind === "session") setSessions((p) => p.filter((x) => x.id !== itemId));
      if (kind === "announcement") setAnnouncements((p) => p.filter((x) => x.id !== itemId));
      if (kind === "field") setFields((p) => p.filter((x) => x.id !== itemId));
    }
  }

  async function handleReadyFlyerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReady(true);
    setFlyerMsg("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        setReadyFlyerUrl(data.url);
        setFlyerMsg("Ready-made flyer uploaded! Click Save Flyer to Event.");
      }
    } finally {
      setUploadingReady(false);
    }
  }

  async function handleSaveFlyer() {
    setSavingFlyer(true);
    setFlyerMsg("");
    try {
      const firstImageLayer = flyerDesign.elements.find(
        (e): e is Extract<typeof e, { type: "image" }> =>
          e.type === "image" && Boolean(e.properties.assetUrl)
      );
      const coverUrl =
        flyerMode === "upload"
          ? readyFlyerUrl
          : flyerDesign.backgroundImageUrl ||
            firstImageLayer?.properties.assetUrl ||
            readyFlyerUrl ||
            null;

      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flyerDesignJson: flyerMode === "upload" ? null : flyerDesign,
          coverImageUrl: coverUrl,
          accentColor: flyerDesign.backgroundColor,
        }),
      });
      if (res.ok) {
        setFlyerMsg("Flyer saved to your event!");
      } else {
        setFlyerMsg("Could not save flyer.");
      }
    } finally {
      setSavingFlyer(false);
    }
  }

  const tabs: ReadonlyArray<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = isCheckInOnly
    ? [
        { id: "details", label: "Details", icon: Settings },
        { id: "attendees", label: `Registered (${rsvps.length})`, icon: Users },
        { id: "checkin", label: `Check-Ins (${checkedInCount})`, icon: QrCode },
      ]
    : [
        { id: "details", label: "Details", icon: Settings },
        { id: "flyer", label: "Flyer Studio", icon: Palette },
        { id: "iwbt", label: "I'll Be There", icon: Palette },
        { id: "campaigns", label: `Campaigns (${campaigns.length})`, icon: Megaphone },
        { id: "speakers", label: `Speakers (${speakers.length})`, icon: Users },
        { id: "schedule", label: `Schedule (${sessions.length})`, icon: Calendar },
        { id: "sponsors", label: `Sponsors (${sponsors.length})`, icon: Layers },
        { id: "form", label: `Reg Form (${fields.length})`, icon: Layers },
        { id: "attendees", label: `Registered (${rsvps.length})`, icon: Users },
        { id: "checkin", label: `Check-Ins (${checkedInCount})`, icon: QrCode },
        { id: "certificates", label: "Certificates", icon: Award },
        ...(isOrganizer && !evIsFree && Number(evTicketPrice) > 0
          ? [{ id: "balance" as const, label: "Balance", icon: Wallet }]
          : []),
        { id: "analytics", label: "Analytics", icon: BarChart3 },
        { id: "audit", label: "Audit", icon: Settings },
        ...(isOrganizer
          ? [{ id: "team" as const, label: `Team (${eventInvites.length})`, icon: UserPlus }]
          : []),
      ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      {/* Top Bar */}
      <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-800 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Events
            </Link>
            <span className="text-slate-300">/</span>
            <span className="rounded-full bg-orange-100 text-sage-900 px-2.5 py-0.5 text-[11px] font-bold">
              Role: {accessRole}
            </span>
            <span className="rounded-full bg-sage-100 text-sage-800 px-2.5 py-0.5 text-[11px] font-bold">
              {eventStatus}
            </span>
            <span className="rounded-full bg-orange-200 text-sage-950 px-2.5 py-0.5 text-[11px] font-bold">
              Plan: {isSystemAdmin ? `${event.planCode || "FEATURED_BOOST"} (Paid • Admin)` : event.planCode || "FREE_LAUNCH"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {event.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOrganizer && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1">
              <select
                value={upgradePlanCode}
                onChange={(e) => setUpgradePlanCode(e.target.value)}
                aria-label="Event plan tier"
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="EVENT_PRO">Event Pro Pass (3,000 XAF)</option>
                <option value="PRO_PROMOTE">City Spotlight Boost (5,000 XAF)</option>
                <option value="FEATURED_BOOST">Hero Spotlight Boost (15,000 XAF)</option>
              </select>
              <button
                type="button"
                disabled={upgradingPlan}
                onClick={handleUpgradeEventPlan}
                className="px-3 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
              >
                {upgradingPlan ? "..." : "Pay"}
              </button>
            </div>
          )}
          {!isCheckInOnly && (
            <>
              {eventStatus === "DRAFT" ? (
                <button
                  type="button"
                  onClick={() => handleTogglePublish("PUBLISHED")}
                  disabled={publishingEvent}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-300 hover:bg-orange-400 text-slate-950 text-xs font-black shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {publishingEvent ? "Publishing..." : "Publish"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleTogglePublish("DRAFT")}
                  disabled={publishingEvent}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
                >
                  Unpublish
                </button>
              )}
              <a
                href={`/api/events/${event.id}/export`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-sage-700" />
                Export
              </a>
            </>
          )}
          <CopyLinkButton
            kind="event"
            slug={event.slug}
            orgSlug={event.organization?.slug}
            subdomainActive={Boolean(event.organization?.subdomainActive)}
            label="Copy Link"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          />
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm transition-colors"
          >
            {eventStatus === "DRAFT" ? "Preview" : "View Page"}
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-sage-700 text-white shadow-sm"
                  : "bg-white border border-orange-200 text-slate-700 hover:bg-orange-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: FLYER STUDIO (Design or Upload Ready Flyer for this Event) */}
      {tab === "flyer" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-orange-200 bg-orange-50 p-1 gap-1">
              <button
                type="button"
                onClick={() => setFlyerMode("editor")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black cursor-pointer ${
                  flyerMode === "editor"
                    ? "bg-sage-700 text-white"
                    : "text-slate-700 hover:bg-orange-100"
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Design in Studio
              </button>
              <button
                type="button"
                onClick={() => setFlyerMode("upload")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black cursor-pointer ${
                  flyerMode === "upload"
                    ? "bg-sage-700 text-white"
                    : "text-slate-700 hover:bg-orange-100"
                }`}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Upload Ready Flyer
              </button>
            </div>

            <div className="flex items-center gap-3">
              {flyerMsg && (
                <span className="text-xs font-bold text-sage-700">{flyerMsg}</span>
              )}
              <button
                type="button"
                onClick={handleSaveFlyer}
                disabled={savingFlyer}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-60"
              >
                {savingFlyer ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Flyer to Event
              </button>
            </div>
          </div>

          {flyerMode === "editor" ? (
            <CanvaFlyerEditor
              design={flyerDesign}
              onChange={setFlyerDesign}
              uploadedGallery={uploadedGallery}
              onAddUploadedImage={(url) =>
                setUploadedGallery((prev) => (prev.includes(url) ? prev : [url, ...prev]))
              }
              onExportSuccess={() => setFlyerMsg("High-res PNG exported!")}
              eventInfo={eventInfo}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
                <h2 className="text-lg font-black text-slate-900">
                  Upload Ready-Made Event Flyer
                </h2>
                <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/70 p-10 text-center hover:bg-orange-100/60 cursor-pointer">
                  {uploadingReady ? (
                    <Loader2 className="w-9 h-9 text-sage-700 animate-spin" />
                  ) : (
                    <ImagePlus className="w-9 h-9 text-sage-700" />
                  )}
                  <span className="text-sm font-black text-slate-900">
                    {uploadingReady ? "Uploading..." : "Click to upload PNG, JPG, or WebP"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReadyFlyerUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="lg:col-span-6 flex justify-center">
                <div className="w-full max-w-[420px] rounded-2xl bg-white border border-orange-200 p-4 shadow-sm">
                  {readyFlyerUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={readyFlyerUrl}
                      alt="Event flyer"
                      className="w-full rounded-xl object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/5] rounded-xl bg-orange-50 flex items-center justify-center text-xs font-bold text-slate-400">
                      No ready-made flyer uploaded yet
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: ATTENDEES */}
      {tab === "attendees" && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                Registered Users &amp; Details ({rsvps.length})
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                View every registered attendee, their contact info, ticket reference, and custom form answers.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-sage-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search by name, email, reference code, or ticket token..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-sage-600 focus:bg-white"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50 text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="WAITLISTED">Waitlisted</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-orange-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Attendee</th>
                  <th className="py-3 pr-4">Ref / Ticket</th>
                  <th className="py-3 pr-4">Passes</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Check-In</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-100">
                {filteredRsvps.map((r) => (
                  <tr key={r.id} className="hover:bg-orange-50/40">
                    <td className="py-3 pr-4">
                      <div className="font-bold text-slate-900">{r.guestName}</div>
                      <div className="text-xs text-slate-500">{r.guestEmail}</div>
                      {r.guestPhone && (
                        <div className="text-[11px] text-slate-500">{r.guestPhone}</div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        Registered {new Date(r.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      <div className="font-bold text-sage-800">{r.referenceCode}</div>
                      <div className="text-slate-400">{r.ticketToken}</div>
                    </td>
                    <td className="py-3 pr-4 font-bold">{r.ticketCount}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-orange-100 text-sage-950 px-2.5 py-0.5 text-xs font-bold">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {r.checkedInAt ? (
                        <span className="inline-flex items-center gap-1 font-bold text-sage-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Checked In
                        </span>
                      ) : (
                        <span className="text-slate-400">Not yet</span>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        {!isCheckInOnly && (
                          <select
                            value={r.status}
                            onChange={(e) => handleRsvpStatus(r.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-orange-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                          >
                            <option value="CONFIRMED">Confirmed</option>
                            <option value="APPROVED">Approved</option>
                            <option value="PENDING">Pending</option>
                            <option value="WAITLISTED">Waitlisted</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedRsvp(r)}
                          className="px-2.5 py-1.5 rounded-lg bg-orange-100 hover:bg-orange-200 text-sage-950 text-xs font-bold cursor-pointer"
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRsvps.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      No registrations match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {selectedRsvp && (
            <div className="rounded-2xl border-2 border-sage-600 bg-orange-50/70 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900">
                  Attendee Details — {selectedRsvp.guestName}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedRsvp(null)}
                  className="px-3 py-1 rounded-lg bg-white border border-orange-200 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-white p-3 border border-orange-200">
                  <div className="font-bold text-slate-500">Email &amp; Phone</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedRsvp.guestEmail}</div>
                  <div className="text-slate-600">{selectedRsvp.guestPhone || "No phone"}</div>
                </div>
                <div className="rounded-xl bg-white p-3 border border-orange-200">
                  <div className="font-bold text-slate-500">Reference &amp; Ticket</div>
                  <div className="font-mono font-bold text-sage-800 mt-0.5">
                    {selectedRsvp.referenceCode}
                  </div>
                  <div className="font-mono text-slate-600">{selectedRsvp.ticketToken}</div>
                </div>
                <div className="rounded-xl bg-white p-3 border border-orange-200">
                  <div className="font-bold text-slate-500">Check-In &amp; Referral</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedRsvp.checkedInAt
                      ? `Checked in at ${new Date(selectedRsvp.checkedInAt).toLocaleString()} (${selectedRsvp.checkInGate || "Main Gate"})`
                      : "Not checked in yet"}
                  </div>
                  <div className="text-slate-600">
                    Referral: {selectedRsvp.referralCode || "Direct"}
                  </div>
                </div>
              </div>
              {selectedRsvp.notes && (
                <div className="rounded-xl bg-white p-3 border border-orange-200 text-xs">
                  <span className="font-bold text-slate-500">Notes: </span>
                  <span className="text-slate-800">{selectedRsvp.notes}</span>
                </div>
              )}
              {selectedRsvp.customAnswers &&
                typeof selectedRsvp.customAnswers === "object" &&
                Object.keys(selectedRsvp.customAnswers as Record<string, unknown>).length > 0 ? (
                <div className="rounded-xl bg-white p-3 border border-orange-200 text-xs space-y-1">
                  <div className="font-bold text-slate-500">Custom Form Answers</div>
                  {Object.entries(selectedRsvp.customAnswers as Record<string, unknown>).map(
                    ([k, v]) => {
                      const matchedField = fields.find((f) => f.fieldKey === k);
                      return (
                        <div key={k} className="text-slate-800">
                          <span className="font-bold">{matchedField?.label || k}:</span>{" "}
                          {String(v)}
                        </div>
                      );
                    }
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DOOR & SECURE ONLINE CHECK-IN */}
      {tab === "checkin" && (
        <div className="space-y-6">
          {(evIsOnline || evFormat === "VIRTUAL" || evFormat === "HYBRID") && (
            <OnlineCheckInConsolePanel eventId={event.id} />
          )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-sage-700" />
              Atomic Ticket Check-In
            </h2>
            <p className="text-sm text-slate-600">
              Scan an attendee&apos;s QR ticket with your camera or enter their ticket number,
              reference code, or email address below. Duplicate scans are automatically blocked.
            </p>

            <QrTicketScanner
              onDetected={(code) => {
                setScanInput(code);
                submitCheckInCode(code);
              }}
            />

            <form onSubmit={handleCheckIn} className="space-y-4 pt-2 border-t border-orange-100">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Gate / Station Name
                </label>
                <input
                  type="text"
                  value={gateName}
                  onChange={(e) => setGateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Ticket Number / Token / Reference Code / Email *
                </label>
                <input
                  type="text"
                  required
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="e.g. TKT-... or EF-... or guest@eventflyer.io"
                  className="w-full px-3.5 py-3 rounded-xl border-2 border-orange-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              </div>

              {checkInMsg && (
                <div
                  className={`rounded-xl p-4 text-sm font-bold border ${
                    checkInMsg.ok
                      ? "bg-sage-50 border-sage-300 text-sage-900"
                      : "bg-rose-50 border-rose-300 text-rose-800"
                  }`}
                >
                  {checkInMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={checkingIn}
                className="w-full py-3.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white font-black text-sm shadow-sm cursor-pointer disabled:opacity-60"
              >
                {checkingIn ? "Validating..." : "Validate & Check In Attendee"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-slate-900">
                Recent Check-Ins ({checkedInCount} / {rsvps.length})
              </h3>
              <a
                href={`/api/events/${event.id}/export?checkedIn=true`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Checked-In CSV
              </a>
            </div>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {rsvps
                .filter((r) => r.checkedInAt)
                .map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-sage-50 border border-sage-200 p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{r.guestName}</div>
                      <div className="text-xs text-slate-600">
                        {r.referenceCode} • {r.checkInGate || "Main Gate"}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-sage-800">
                      {r.checkedInAt ? new Date(r.checkedInAt).toLocaleTimeString() : ""}
                    </span>
                  </div>
                ))}
              {checkedInCount === 0 && (
                <p className="text-sm text-slate-500">No attendees checked in yet.</p>
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB: I'LL BE THERE FLYER DESIGNER */}
      {tab === "iwbt" && !isCheckInOnly && (() => {
        const iwbtCampaign =
          campaigns.find((c) => c.type === "I_WILL_BE_THERE") || campaigns[0] || null;
        if (!iwbtCampaign) {
          return (
            <div className="rounded-2xl bg-white border border-orange-200 p-8 shadow-sm text-center space-y-4">
              <h2 className="text-xl font-black text-slate-900">I&apos;ll Be There Flyer</h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">
                Let attendees generate their own personalized &ldquo;I Will Be There&rdquo; flyer with their photo and name to share on social media.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/campaigns", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      eventId: event.id,
                      type: "I_WILL_BE_THERE",
                      title: `${event.title} — I Will Be There`,
                      headline: "I WILL BE THERE!",
                    }),
                  });
                  if (res.ok) {
                    const d = await res.json();
                    if (d.campaign) {
                      setCampaigns((prev) => [d.campaign, ...prev]);
                      setEditingCampaignId(d.campaign.id);
                    }
                    router.refresh();
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black cursor-pointer"
              >
                Create &ldquo;I&apos;ll Be There&rdquo; Flyer
              </button>
            </div>
          );
        }
        const parsedTpl = iWillBeThereTemplateSchema.safeParse(iwbtCampaign.templateDesignJson);
        const initialTpl = parsedTpl.success
          ? parsedTpl.data
          : createDefaultIWillBeThereTemplate(iwbtCampaign.headline);
        return (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-orange-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">{iwbtCampaign.title}</h2>
                <p className="text-xs text-slate-500">
                  {iwbtCampaign.generationsCount} attendee flyers generated • Share link{" "}
                  <span className="font-mono text-sage-800">/c/{iwbtCampaign.slug}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(`${window.location.origin}/c/${iwbtCampaign.slug}`)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-slate-800 hover:bg-orange-50 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
                <Link
                  href={`/c/${iwbtCampaign.slug}`}
                  target="_blank"
                  className="px-3.5 py-2 rounded-xl bg-orange-300 text-slate-950 text-xs font-black hover:bg-orange-400"
                >
                  Open Public Page
                </Link>
              </div>
            </div>
            <CampaignDesigner
              key={iwbtCampaign.id}
              campaignId={iwbtCampaign.id}
              eventTitle={event.title}
              initialTemplate={initialTpl}
              onSaved={(savedTpl) => {
                setCampaigns((prev) =>
                  prev.map((x) =>
                    x.id === iwbtCampaign.id ? { ...x, templateDesignJson: savedTpl } : x
                  )
                );
                router.refresh();
              }}
            />
          </div>
        );
      })()}

      {/* TAB 3: CAMPAIGNS & PROMOTION CALENDAR */}
      {tab === "campaigns" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            <form
              onSubmit={handleCreateCampaign}
              className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4"
            >
              <h2 className="text-lg font-black text-slate-900">
                Campaign Creation Wizard
              </h2>
              <p className="text-xs text-slate-600">
                Create a promotional campaign under this event with its own public landing page,
                objective, participation rules, and analytics.
              </p>
              <div className="space-y-3">
                <select
                  value={campType}
                  onChange={(e) => {
                    const t = e.target.value as typeof campType;
                    setCampType(t);
                    const label = t.replace(/_/g, " ");
                    setCampTitle(`${event.title} — ${label}`);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-bold"
                >
                  <option value="I_WILL_BE_THERE">I Will Be There (Photo Flyer)</option>
                  <option value="SPEAKER_ANNOUNCEMENT">Speaker Announcement</option>
                  <option value="VOLUNTEER_RECRUITMENT">Volunteer Recruitment</option>
                  <option value="AMBASSADOR_RECRUITMENT">Ambassador Recruitment</option>
                  <option value="SPONSOR_SPOTLIGHT">Sponsor Appreciation</option>
                  <option value="COUNTDOWN">Countdown Campaign</option>
                  <option value="GENERAL">General Promotion</option>
                </select>
                <input
                  type="text"
                  required
                  value={campTitle}
                  onChange={(e) => setCampTitle(e.target.value)}
                  placeholder="Campaign Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
                <input
                  type="text"
                  value={campObjective}
                  onChange={(e) => setCampObjective(e.target.value)}
                  placeholder="Objective (e.g. Drive 500 attendee shares)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
                <textarea
                  rows={2}
                  value={campDescription}
                  onChange={(e) => setCampDescription(e.target.value)}
                  placeholder="Campaign description (shown on landing page)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
                <input
                  type="text"
                  required
                  value={campHeadline}
                  onChange={(e) => setCampHeadline(e.target.value)}
                  placeholder="Headline (e.g. I WILL BE THERE)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
                {(campType === "VOLUNTEER_RECRUITMENT" ||
                  campType === "AMBASSADOR_RECRUITMENT") && (
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={campApprovalRequired}
                      onChange={(e) => setCampApprovalRequired(e.target.checked)}
                      className="h-4 w-4 accent-sage-600"
                    />
                    Require organizer approval for applications
                  </label>
                )}
                <button
                  type="submit"
                  disabled={campCreating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {campCreating ? "Creating..." : "Launch Campaign"}
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {campaigns.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-extrabold text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-500 font-semibold mt-0.5">
                      {c.viewsCount} views • {c.generationsCount} generated • {c.downloadsCount} downloaded
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/events/${event.id}/campaigns/${c.id}`}
                      className="px-3.5 py-2 rounded-xl bg-sage-700 text-white text-xs font-black hover:bg-sage-800"
                    >
                      Manage Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCampaignId(editingCampaignId === c.id ? null : c.id)
                      }
                      className="px-3.5 py-2 rounded-xl bg-orange-100 text-sage-950 text-xs font-black hover:bg-orange-200 cursor-pointer"
                    >
                      {editingCampaignId === c.id ? "Close Designer" : "Design / Upload Template"}
                    </button>
                    <Link
                      href={`/c/${c.slug}`}
                      className="px-3.5 py-2 rounded-xl bg-orange-300 text-slate-950 text-xs font-black hover:bg-orange-400"
                    >
                      Landing Page
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {editingCampaignId && (() => {
            const activeCamp = campaigns.find((x) => x.id === editingCampaignId);
            if (!activeCamp) return null;
            const parsedTpl = iWillBeThereTemplateSchema.safeParse(
              activeCamp.templateDesignJson
            );
            const initialTpl = parsedTpl.success
              ? parsedTpl.data
              : createDefaultIWillBeThereTemplate(activeCamp.headline);
            return (
              <div className="lg:col-span-12">
                <CampaignDesigner
                  key={activeCamp.id}
                  campaignId={activeCamp.id}
                  eventTitle={event.title}
                  initialTemplate={initialTpl}
                  onSaved={(savedTpl) => {
                    setCampaigns((prev) =>
                      prev.map((x) =>
                        x.id === activeCamp.id
                          ? { ...x, templateDesignJson: savedTpl }
                          : x
                      )
                    );
                    router.refresh();
                  }}
                />
              </div>
            );
          })()}

          <div className="lg:col-span-6 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-black text-slate-900">
              Recommended Promotion Calendar
            </h2>
            <div className="space-y-2.5">
              {PROMOTION_CALENDAR_MILESTONES.map((m) => (
                <div
                  key={m.timing}
                  className="rounded-xl border border-orange-100 bg-orange-50/50 p-3 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-black text-sage-800 uppercase">{m.timing}</div>
                    <div className="text-sm font-bold text-slate-900">{m.activity}</div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white border border-orange-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    {m.channel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <form
            onSubmit={handleAddAmbassador}
            className="lg:col-span-5 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-black text-slate-900">Add Ambassador / Promoter</h2>
            <input
              type="text"
              required
              value={ambName}
              onChange={(e) => setAmbName(e.target.value)}
              placeholder="Ambassador Name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
            />
            <input
              type="email"
              required
              value={ambEmail}
              onChange={(e) => setAmbEmail(e.target.value)}
              placeholder="Ambassador Email"
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
            />
            <input
              type="text"
              value={ambCode}
              onChange={(e) => setAmbCode(e.target.value)}
              placeholder="Custom Referral Code (optional)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-mono"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black cursor-pointer"
            >
              Create Referral Link
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
            <h2 className="text-lg font-black text-slate-900">Ambassador Leaderboard</h2>
            {ambassadors.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-orange-200 bg-orange-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="font-extrabold text-slate-900">{a.name}</div>
                  <div className="text-xs text-slate-500">
                    Code: <span className="font-mono font-bold text-sage-800">{a.referralCode}</span> •{" "}
                    {a.clicksCount} clicks • {a.registrationsCount} attributed registrations
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(
                      `${resolveEventPublicUrl(
                        event.slug,
                        event.organization?.slug,
                        Boolean(event.organization?.subdomainActive)
                      )}?ref=${a.referralCode}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-sage-900 hover:bg-orange-100 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
              </div>
            ))}
            {ambassadors.length === 0 && (
              <p className="text-sm text-slate-500">No ambassadors added yet.</p>
            )}
          </div>
          </div>
        </div>
      )}

      {/* TAB: SPEAKERS */}
      {tab === "speakers" && !isCheckInOnly && (
        <div className="max-w-3xl">
          {/* Speakers CRUD */}
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Speakers ({speakers.length})</h3>
              {editingSpeakerId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSpeakerId(null);
                    setSpName("");
                    setSpRole("");
                    setSpOrg("");
                    setSpTopic("");
                    setSpBio("");
                    setSpPhotoUrl("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={spName}
                onChange={(e) => setSpName(e.target.value)}
                placeholder="Speaker Name *"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={spRole}
                onChange={(e) => setSpRole(e.target.value)}
                placeholder="Who they are (e.g. AI Researcher, Founder)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={spOrg}
                onChange={(e) => setSpOrg(e.target.value)}
                placeholder="Organization (optional)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={spTopic}
                onChange={(e) => setSpTopic(e.target.value)}
                placeholder="Speaking Topic (optional)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={spBio}
              onChange={(e) => setSpBio(e.target.value)}
              placeholder="Speaker description / bio (optional)"
              className="w-full px-3 py-2 rounded-xl border border-orange-200 text-xs"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-xs font-bold text-sage-900 cursor-pointer hover:bg-orange-100">
                <UploadCloud className="w-3.5 h-3.5" />
                {uploadingAsset ? "Uploading..." : "Upload Speaker Photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) setSpPhotoUrl(url);
                  }}
                />
              </label>
              {spPhotoUrl && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={spPhotoUrl}
                    alt="Speaker preview"
                    className="h-9 w-9 rounded-lg object-cover border border-orange-200"
                  />
                  <button
                    type="button"
                    onClick={() => setSpPhotoUrl("")}
                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!spName.trim()) return;
                if (editingSpeakerId) {
                  updateContent(
                    {
                      kind: "speaker",
                      id: editingSpeakerId,
                      name: spName,
                      role: spRole || null,
                      organization: spOrg || null,
                      topic: spTopic || null,
                      bio: spBio || null,
                      photoUrl: spPhotoUrl || null,
                    },
                    (item) => {
                      const updated = item as SpeakerRow;
                      setSpeakers((p) => p.map((x) => (x.id === updated.id ? updated : x)));
                      setEditingSpeakerId(null);
                      setSpName("");
                      setSpRole("");
                      setSpOrg("");
                      setSpTopic("");
                      setSpBio("");
                      setSpPhotoUrl("");
                    }
                  );
                } else {
                  addContent(
                    {
                      kind: "speaker",
                      name: spName,
                      role: spRole || null,
                      organization: spOrg || null,
                      topic: spTopic || null,
                      bio: spBio || null,
                      photoUrl: spPhotoUrl || null,
                    },
                    (item) => {
                      setSpeakers((p) => [...p, item as SpeakerRow]);
                      setSpName("");
                      setSpRole("");
                      setSpOrg("");
                      setSpTopic("");
                      setSpBio("");
                      setSpPhotoUrl("");
                    }
                  );
                }
              }}
              className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold cursor-pointer"
            >
              {editingSpeakerId ? "Save Speaker Changes" : "Add Speaker"}
            </button>
            <div className="space-y-2">
              {speakers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-orange-50 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {s.photoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={s.photoUrl}
                        alt={s.name}
                        className="h-9 w-9 rounded-lg object-cover border border-orange-200 shrink-0"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-lg bg-sage-700 text-white flex items-center justify-center font-black text-[11px] shrink-0">
                        {s.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{s.name}</div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {[s.role, s.organization].filter(Boolean).join(" • ") || "Speaker"}
                      </div>
                      {s.topic && (
                        <div className="text-[11px] font-semibold text-sage-800 truncate">
                          Topic: {s.topic}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSpeakerId(s.id);
                        setSpName(s.name);
                        setSpRole(s.role || "");
                        setSpOrg(s.organization || "");
                        setSpTopic(s.topic || "");
                        setSpBio(s.bio || "");
                        setSpPhotoUrl(s.photoUrl || "");
                      }}
                      title="Edit speaker"
                      className="text-sage-700 hover:text-sage-900 cursor-pointer p-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContent("speaker", s.id)}
                      title="Delete speaker"
                      className="text-rose-600 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SCHEDULE */}
      {tab === "schedule" && !isCheckInOnly && (
        <div className="max-w-3xl">
          {/* Programme Sessions CRUD */}
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">
                Programme Sessions ({sessions.length})
              </h3>
              {editingSessionId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSessionId(null);
                    setSessTitle("");
                    setSessDesc("");
                    setSessStart("10:00");
                    setSessEnd("");
                    setSessRoom("");
                    setSessSpeaker("");
                    setSessImageUrl("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={sessTitle}
                onChange={(e) => setSessTitle(e.target.value)}
                placeholder="Session Title *"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={sessStart}
                onChange={(e) => setSessStart(e.target.value)}
                placeholder="Start (e.g. 10:00)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={sessEnd}
                onChange={(e) => setSessEnd(e.target.value)}
                placeholder="End (e.g. 11:00)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={sessRoom}
                onChange={(e) => setSessRoom(e.target.value)}
                placeholder="Room / Stage"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={sessSpeaker}
                onChange={(e) => setSessSpeaker(e.target.value)}
                placeholder="Speaker Name (optional)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={sessDesc}
              onChange={(e) => setSessDesc(e.target.value)}
              placeholder="Session description (optional)"
              className="w-full px-3 py-2 rounded-xl border border-orange-200 text-xs"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-xs font-bold text-sage-900 cursor-pointer hover:bg-orange-100">
                <UploadCloud className="w-3.5 h-3.5" />
                {uploadingAsset ? "Uploading..." : "Upload Session Image"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) setSessImageUrl(url);
                  }}
                />
              </label>
              {sessImageUrl && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sessImageUrl}
                    alt="Session preview"
                    className="h-9 w-9 rounded-lg object-cover border border-orange-200"
                  />
                  <button
                    type="button"
                    onClick={() => setSessImageUrl("")}
                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!sessTitle.trim()) return;
                if (editingSessionId) {
                  updateContent(
                    {
                      kind: "session",
                      id: editingSessionId,
                      title: sessTitle,
                      description: sessDesc || null,
                      startTime: sessStart,
                      endTime: sessEnd || null,
                      room: sessRoom || null,
                      speakerName: sessSpeaker || null,
                      imageUrl: sessImageUrl || null,
                    },
                    (item) => {
                      const updated = item as SessionRow;
                      setSessions((p) => p.map((x) => (x.id === updated.id ? updated : x)));
                      setEditingSessionId(null);
                      setSessTitle("");
                      setSessDesc("");
                      setSessEnd("");
                      setSessRoom("");
                      setSessSpeaker("");
                      setSessImageUrl("");
                    }
                  );
                } else {
                  addContent(
                    {
                      kind: "session",
                      title: sessTitle,
                      description: sessDesc || null,
                      startTime: sessStart,
                      endTime: sessEnd || null,
                      room: sessRoom || null,
                      speakerName: sessSpeaker || null,
                      imageUrl: sessImageUrl || null,
                    },
                    (item) => {
                      setSessions((p) => [...p, item as SessionRow]);
                      setSessTitle("");
                      setSessDesc("");
                      setSessEnd("");
                      setSessRoom("");
                      setSessSpeaker("");
                      setSessImageUrl("");
                    }
                  );
                }
              }}
              className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold cursor-pointer"
            >
              {editingSessionId ? "Save Session Changes" : "Add Session"}
            </button>
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-orange-50 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {s.imageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={s.imageUrl}
                        alt={s.title}
                        className="h-9 w-9 rounded-lg object-cover border border-orange-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {s.startTime}
                        {s.endTime ? ` - ${s.endTime}` : ""} — {s.title}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {[s.room, s.speakerName].filter(Boolean).join(" • ") || "Session"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSessionId(s.id);
                        setSessTitle(s.title);
                        setSessDesc(s.description || "");
                        setSessStart(s.startTime);
                        setSessEnd(s.endTime || "");
                        setSessRoom(s.room || "");
                        setSessSpeaker(s.speakerName || "");
                        setSessImageUrl(s.imageUrl || "");
                      }}
                      title="Edit session"
                      className="text-sage-700 hover:text-sage-900 cursor-pointer p-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContent("session", s.id)}
                      title="Delete session"
                      className="text-rose-600 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SPONSORS */}
      {tab === "sponsors" && !isCheckInOnly && (
        <div className="max-w-3xl">
          {/* Sponsors CRUD */}
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Sponsors ({sponsors.length})</h3>
              {editingSponsorId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSponsorId(null);
                    setSponName("");
                    setSponTier("Gold");
                    setSponLogoUrl("");
                    setSponWebsite("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={sponName}
                onChange={(e) => setSponName(e.target.value)}
                placeholder="Sponsor Name *"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={sponTier}
                onChange={(e) => setSponTier(e.target.value)}
                placeholder="Tier (Gold, Silver)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="url"
                value={sponWebsite}
                onChange={(e) => setSponWebsite(e.target.value)}
                placeholder="Website URL (optional)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-orange-200 bg-orange-50 text-xs font-bold text-sage-900 cursor-pointer hover:bg-orange-100">
                <UploadCloud className="w-3.5 h-3.5" />
                {uploadingAsset ? "Uploading..." : "Upload Sponsor Logo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadAssetFile(f);
                    if (url) setSponLogoUrl(url);
                  }}
                />
              </label>
              {sponLogoUrl && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sponLogoUrl}
                    alt="Sponsor logo preview"
                    className="h-9 max-w-[90px] rounded-lg object-contain border border-orange-200 bg-white p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setSponLogoUrl("")}
                    className="text-[11px] font-bold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!sponName.trim()) return;
                if (editingSponsorId) {
                  updateContent(
                    {
                      kind: "sponsor",
                      id: editingSponsorId,
                      name: sponName,
                      tier: sponTier || "Partner",
                      logoUrl: sponLogoUrl || null,
                      websiteUrl: sponWebsite || null,
                    },
                    (item) => {
                      const updated = item as SponsorRow;
                      setSponsors((p) => p.map((x) => (x.id === updated.id ? updated : x)));
                      setEditingSponsorId(null);
                      setSponName("");
                      setSponTier("Gold");
                      setSponLogoUrl("");
                      setSponWebsite("");
                    }
                  );
                } else {
                  addContent(
                    {
                      kind: "sponsor",
                      name: sponName,
                      tier: sponTier || "Partner",
                      logoUrl: sponLogoUrl || null,
                      websiteUrl: sponWebsite || null,
                    },
                    (item) => {
                      setSponsors((p) => [...p, item as SponsorRow]);
                      setSponName("");
                      setSponLogoUrl("");
                      setSponWebsite("");
                    }
                  );
                }
              }}
              className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold cursor-pointer"
            >
              {editingSponsorId ? "Save Sponsor Changes" : "Add Sponsor"}
            </button>
            <div className="space-y-2">
              {sponsors.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-orange-50 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {s.logoUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={s.logoUrl}
                        alt={s.name}
                        className="h-8 max-w-[70px] rounded object-contain bg-white p-0.5 border border-orange-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {s.name} ({s.tier})
                      </div>
                      {s.websiteUrl && (
                        <div className="text-[11px] text-slate-500 truncate">{s.websiteUrl}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSponsorId(s.id);
                        setSponName(s.name);
                        setSponTier(s.tier);
                        setSponLogoUrl(s.logoUrl || "");
                        setSponWebsite(s.websiteUrl || "");
                      }}
                      title="Edit sponsor"
                      className="text-sage-700 hover:text-sage-900 cursor-pointer p-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContent("sponsor", s.id)}
                      title="Delete sponsor"
                      className="text-rose-600 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: REGISTRATION FORM & ANNOUNCEMENTS */}
      {tab === "form" && !isCheckInOnly && (
        <div className="max-w-3xl">
          {/* Custom Registration Fields CRUD & Announcements */}
          <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">
                Custom Registration Fields ({fields.length})
              </h3>
              {editingFieldId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFieldId(null);
                    setFieldLabel("");
                    setFieldType("SHORT_TEXT");
                    setFieldOptions("");
                    setFieldRequired(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={fieldLabel}
                onChange={(e) => setFieldLabel(e.target.value)}
                placeholder="Field Label *"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <select
                value={fieldType}
                onChange={(e) =>
                  setFieldType(
                    e.target.value as "SHORT_TEXT" | "LONG_TEXT" | "DROPDOWN" | "CHECKBOX"
                  )
                }
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              >
                <option value="SHORT_TEXT">Short Text</option>
                <option value="LONG_TEXT">Long Text</option>
                <option value="DROPDOWN">Dropdown</option>
                <option value="CHECKBOX">Checkbox</option>
              </select>
              <input
                type="text"
                value={fieldOptions}
                onChange={(e) => setFieldOptions(e.target.value)}
                placeholder="Options (comma-sep)"
                className="px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fieldRequired}
                  onChange={(e) => setFieldRequired(e.target.checked)}
                  className="rounded accent-sage-700"
                />
                Required field
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!fieldLabel.trim()) return;
                  const opts = fieldOptions
                    .split(",")
                    .map((o) => o.trim())
                    .filter(Boolean);
                  if (editingFieldId) {
                    updateContent(
                      {
                        kind: "field",
                        id: editingFieldId,
                        label: fieldLabel,
                        type: fieldType,
                        required: fieldRequired,
                        options: opts,
                      },
                      (item) => {
                        const updated = item as FieldRow;
                        setFields((p) => p.map((x) => (x.id === updated.id ? updated : x)));
                        setEditingFieldId(null);
                        setFieldLabel("");
                        setFieldType("SHORT_TEXT");
                        setFieldOptions("");
                        setFieldRequired(false);
                      }
                    );
                  } else {
                    addContent(
                      {
                        kind: "field",
                        label: fieldLabel,
                        type: fieldType,
                        required: fieldRequired,
                        options: opts,
                      },
                      (item) => {
                        setFields((p) => [...p, item as FieldRow]);
                        setFieldLabel("");
                        setFieldOptions("");
                        setFieldRequired(false);
                      }
                    );
                  }
                }}
                className="px-4 py-2 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-bold cursor-pointer"
              >
                {editingFieldId ? "Save Field Changes" : "Add Custom Field"}
              </button>
            </div>
            <div className="space-y-2">
              {fields.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-xl bg-orange-50 px-3 py-2 text-xs font-bold"
                >
                  <span>
                    {f.label} ({f.type}) {f.required ? "• Required" : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFieldId(f.id);
                        setFieldLabel(f.label);
                        setFieldType(
                          f.type as "SHORT_TEXT" | "LONG_TEXT" | "DROPDOWN" | "CHECKBOX"
                        );
                        setFieldOptions((f.options || []).join(", "));
                        setFieldRequired(Boolean(f.required));
                      }}
                      title="Edit field"
                      className="text-sage-700 hover:text-sage-900 cursor-pointer p-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContent("field", f.id)}
                      title="Delete field"
                      className="text-rose-600 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-orange-100 space-y-2">
              <h4 className="text-sm font-black text-slate-900">
                Post Announcement ({announcements.length})
              </h4>
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Title"
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <input
                type="text"
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Announcement Message"
                className="w-full px-3 py-2 rounded-xl border border-orange-200 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  annTitle.trim() &&
                  annBody.trim() &&
                  addContent(
                    { kind: "announcement", title: annTitle, body: annBody },
                    (item) => {
                      setAnnouncements((p) => [item as AnnouncementRow, ...p]);
                      setAnnTitle("");
                      setAnnBody("");
                    }
                  )
                }
                className="px-4 py-2 rounded-xl bg-orange-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                Publish Announcement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: EVENT DETAILS CRUD */}
      {tab === "details" && (
        <form
          onSubmit={handleSaveEventDetails}
          className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                {isCheckInOnly ? "Event Details (Read-Only)" : "Edit Event Details"}
              </h2>
              <p className="text-xs text-slate-500">
                {isCheckInOnly
                  ? "View-only access: Check-in staff can inspect event details, schedule, and venue but cannot edit them."
                  : "Update event title, schedule, venue, capacity, registration rules, and organizer info even after publishing."}
              </p>
            </div>
          </div>

          <fieldset disabled={isCheckInOnly} className="space-y-6 disabled:opacity-90">

          {detailsMsg && (
            <div className="rounded-xl border border-sage-300 bg-sage-50 px-4 py-3 text-xs font-bold text-sage-900">
              {detailsMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Event Title *
              </label>
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Tagline
              </label>
              <input
                type="text"
                value={evTagline}
                onChange={(e) => setEvTagline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Description *
              </label>
              <textarea
                rows={4}
                required
                value={evDesc}
                onChange={(e) => setEvDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Category
              </label>
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__CUSTOM__">Custom (Enter your own)</option>
              </select>
              {evCategory === "__CUSTOM__" && (
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={evCustomCategory}
                  onChange={(e) => setEvCustomCategory(e.target.value)}
                  placeholder="Enter custom category for this event"
                  className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-sage-400 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sage-600"
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Format
                </label>
                <select
                  value={evFormat}
                  onChange={(e) => setEvFormat(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                >
                  <option value="PHYSICAL">Physical</option>
                  <option value="VIRTUAL">Virtual</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Visibility
                </label>
                <select
                  value={evVisibility === "UNLISTED" ? "PRIVATE" : evVisibility}
                  onChange={(e) => setEvVisibility(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                >
                  <option value="PUBLIC">Public (Listed on platform)</option>
                  <option value="PRIVATE">Private (Link only — not listed on platform)</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  Private events are hidden from discovery feeds &amp; org pages and can only be opened via the event link.
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Start Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={evStartDate}
                onChange={(e) => setEvStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                End Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={evEndDate}
                onChange={(e) => setEvEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Venue Name
              </label>
              <input
                type="text"
                value={evVenueName}
                onChange={(e) => setEvVenueName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Street Address
              </label>
              <input
                type="text"
                value={evAddress}
                onChange={(e) => setEvAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                City
              </label>
              <input
                type="text"
                value={evCity}
                onChange={(e) => setEvCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Country
              </label>
              <input
                type="text"
                value={evCountry}
                onChange={(e) => setEvCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            {(evIsOnline || evFormat === "VIRTUAL" || evFormat === "HYBRID" || Boolean(evOnlineUrl)) && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Online Event Link
                </label>
                <input
                  type="url"
                  value={evOnlineUrl}
                  onChange={(e) => setEvOnlineUrl(e.target.value)}
                  placeholder="https://meet.google.com/... (leave blank if coming soon)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Online Stream / Meeting URL
              </label>
              <input
                type="url"
                value={evOnlineUrl}
                onChange={(e) => setEvOnlineUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Capacity (blank = unlimited)
              </label>
              <input
                type="number"
                min={1}
                value={evCapacity}
                onChange={(e) => setEvCapacity(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Ticket Pricing
              </label>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={evIsFree ? "FREE" : "PAID"}
                  onChange={(e) => setEvIsFree(e.target.value === "FREE")}
                  className="px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-bold"
                >
                  <option value="FREE">Free</option>
                  <option value="PAID">Paid</option>
                </select>
                {!evIsFree && (
                  <>
                    <select
                      value={evCurrency}
                      onChange={(e) => setEvCurrency(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-bold"
                    >
                      <option value="XAF">XAF</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="NGN">NGN</option>
                      <option value="GHS">GHS</option>
                      <option value="KES">KES</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={evTicketPrice}
                      onChange={(e) => setEvTicketPrice(e.target.value)}
                      placeholder="Price"
                      className="px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                    />
                  </>
                )}
              </div>
              {!evIsFree && (
                <select
                  value={evFeeMode}
                  onChange={(e) =>
                    setEvFeeMode(e.target.value as "BUYER_PAYS" | "ORGANIZER_ABSORBS")
                  }
                  className="w-full px-3 py-2 rounded-xl border border-orange-200 bg-white text-xs font-bold text-slate-800"
                >
                  <option value="BUYER_PAYS">
                    Buyer Pays 8% Fee (You Keep 100% of Ticket Price)
                  </option>
                  <option value="ORGANIZER_ABSORBS">
                    Organizer Absorbs 8% Fee (5% MoMo Gateway + 3% EventsCity)
                  </option>
                </select>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Organizer Name *
              </label>
              <input
                type="text"
                required
                value={evOrgName}
                onChange={(e) => setEvOrgName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Organizer Email
              </label>
              <input
                type="email"
                value={evOrgEmail}
                onChange={(e) => setEvOrgEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Organizer Phone
              </label>
              <input
                type="text"
                value={evOrgPhone}
                onChange={(e) => setEvOrgPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Event Website URL
              </label>
              <input
                type="url"
                value={evWebsiteUrl}
                onChange={(e) => setEvWebsiteUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Primary Brand Color (Hex)
                </label>
                {event.organization && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvAccentColor(event.organization?.brandColor || "#3d5c3d");
                      setEvSecondaryColor(event.organization?.secondaryColor || "#fed7aa");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/60"
                      style={{ backgroundColor: event.organization.brandColor || "#3d5c3d" }}
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/60"
                      style={{ backgroundColor: event.organization.secondaryColor || "#fed7aa" }}
                    />
                    Organization Brand
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/40 px-3 py-1.5">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(evAccentColor) ? evAccentColor : "#3d5c3d"}
                  onChange={(e) => setEvAccentColor(e.target.value)}
                  className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={evAccentColor}
                  onChange={(e) => setEvAccentColor(e.target.value)}
                  placeholder="#3d5c3d"
                  className="w-full text-sm font-mono font-bold bg-transparent focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Secondary Brand Color (Hex)
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/40 px-3 py-1.5">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(evSecondaryColor) ? evSecondaryColor : "#fed7aa"}
                  onChange={(e) => setEvSecondaryColor(e.target.value)}
                  className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="text"
                  value={evSecondaryColor}
                  onChange={(e) => setEvSecondaryColor(e.target.value)}
                  placeholder="#fed7aa"
                  className="w-full text-sm font-mono font-bold bg-transparent focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-orange-100 text-xs font-bold text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={evIsOnline}
                onChange={(e) => setEvIsOnline(e.target.checked)}
                className="accent-sage-700"
              />
              Online / Virtual Event
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={evRegOpen}
                onChange={(e) => setEvRegOpen(e.target.checked)}
                className="accent-sage-700"
              />
              Registration Open
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={evApprovalReq}
                onChange={(e) => setEvApprovalReq(e.target.checked)}
                className="accent-sage-700"
              />
              Require Organizer Approval
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={evWaitlist}
                onChange={(e) => setEvWaitlist(e.target.checked)}
                className="accent-sage-700"
              />
              Enable Waitlist
            </label>
          </div>
          </fieldset>

          {!isCheckInOnly && (
            <div className="pt-4 border-t border-orange-100 flex justify-end">
              <button
                type="submit"
                disabled={savingDetails}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingDetails ? "Saving..." : "Save Event Details"}
              </button>
            </div>
          )}
        </form>
      )}

      {/* TAB: CERTIFICATES (CUSTOM DESIGN UPLOAD) */}
      {tab === "certificates" && !isCheckInOnly && (
        <CertificateStudioPanel
          eventId={event.id}
          eventTitle={evTitle}
          eventDate={evStartDate || event.startDate}
          organizerName={evOrgName || event.organizerName}
          accentColor={evAccentColor}
          secondaryColor={evSecondaryColor}
        />
      )}

      {/* TAB: ORGANIZER BALANCE & MOMO WITHDRAWALS (PAID EVENTS + ADMINS ONLY) */}
      {tab === "balance" && isOrganizer && !evIsFree && Number(evTicketPrice) > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Wallet className="w-5 h-5 text-sage-700" />
                Event Balance &amp; MoMo Withdrawal
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Ticket payments run via <strong>MTN MoMo &amp; Orange Money</strong> (5% gateway +
                3% EventsCity; 1.5% for Org Pro). Funds unlock 24h after event start for buyer
                protection.
              </p>
            </div>

            {balanceData && !balanceData.escrowReleased && (balanceData.escrowHeld ?? 0) > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-semibold text-amber-950">
                <strong>Escrow Protection Active:</strong>{" "}
                {(balanceData.escrowHeld ?? 0).toLocaleString()} {balanceData.currency} unlocks for
                withdrawal on{" "}
                <strong>
                  {balanceData.escrowReleaseAt
                    ? new Date(balanceData.escrowReleaseAt).toLocaleString()
                    : "24h after event start"}
                </strong>
                .
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500">Gross Sales</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {(balanceData?.grossCollected ?? balanceData?.totalCollected ?? 0).toLocaleString()}{" "}
                  {balanceData?.currency || evCurrency}
                </div>
              </div>
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500">Gateway + Platform</div>
                <div className="text-sm font-black text-rose-700 mt-0.5">
                  -{(balanceData?.platformFee ?? 0).toLocaleString()}{" "}
                  {balanceData?.currency || evCurrency}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                <div className="text-[10px] font-bold uppercase text-amber-800">Escrow Held</div>
                <div className="text-sm font-black text-amber-950 mt-0.5">
                  {(balanceData?.escrowHeld ?? 0).toLocaleString()}{" "}
                  {balanceData?.currency || evCurrency}
                </div>
              </div>
              <div className="rounded-xl bg-sage-50 border border-sage-300 p-3">
                <div className="text-[10px] font-bold uppercase text-sage-800">Withdrawable</div>
                <div className="text-sm font-black text-sage-900 mt-0.5">
                  {(balanceData?.availableBalance ?? 0).toLocaleString()}{" "}
                  {balanceData?.currency || evCurrency}
                </div>
              </div>
            </div>

            <form onSubmit={handleWithdrawalSubmit} className="space-y-3 pt-2 border-t border-orange-100">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    MoMo Provider *
                  </label>
                  <select
                    value={wdProvider}
                    onChange={(e) => setWdProvider(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-bold"
                  >
                    <option value="MTN MoMo">MTN MoMo</option>
                    <option value="Orange Money">Orange Money</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Amount ({balanceData?.currency || evCurrency}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    required
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value)}
                    placeholder="e.g. 25000"
                    className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  MoMo Number *
                </label>
                <input
                  type="tel"
                  required
                  value={wdMomoNumber}
                  onChange={(e) => setWdMomoNumber(e.target.value)}
                  placeholder="+237 6XX XXX XXX"
                  className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  MoMo Account Name *
                </label>
                <input
                  type="text"
                  required
                  value={wdMomoName}
                  onChange={(e) => setWdMomoName(e.target.value)}
                  placeholder="Full registered MoMo name"
                  className="w-full px-3 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
                />
              </div>

              {wdMsg && (
                <div
                  className={`rounded-xl border p-3 text-xs font-bold ${
                    wdMsg.ok
                      ? "bg-sage-50 border-sage-300 text-sage-900"
                      : "bg-rose-50 border-rose-300 text-rose-800"
                  }`}
                >
                  {wdMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={wdSubmitting || (balanceData?.availableBalance ?? 0) <= 0}
                className="w-full py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
              >
                {wdSubmitting ? "Submitting Withdrawal..." : "Request MoMo Withdrawal"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-black text-slate-900">
              Withdrawal History ({balanceData?.withdrawals.length ?? 0})
            </h3>
            <div className="space-y-2.5">
              {(balanceData?.withdrawals ?? []).map((w) => {
                const isPending = w.status === "PENDING";
                const isAccepted = w.status === "COMPLETED";
                return (
                  <div
                    key={w.id}
                    className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-black text-slate-900">
                        {w.amount.toLocaleString()} {w.currency} • {w.provider}
                      </div>
                      <div className="text-slate-600">
                        {w.momoName} ({w.momoNumber}) • {new Date(w.createdAt).toLocaleString()}
                      </div>
                      {w.adminNote && (
                        <div className="text-[11px] text-slate-700 bg-white border border-orange-100 rounded-lg px-2.5 py-1">
                          <strong>Admin Note:</strong> {w.adminNote}
                        </div>
                      )}
                      {w.processedAt && (
                        <div className="text-[11px] text-slate-500">
                          Processed {new Date(w.processedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 font-bold uppercase ${
                        isPending
                          ? "bg-amber-100 text-amber-800 border border-amber-200"
                          : isAccepted
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-rose-100 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {isPending ? "PENDING" : isAccepted ? "ACCEPTED / PAID" : "REJECTED"}
                    </span>
                  </div>
                );
              })}
              {(balanceData?.withdrawals.length ?? 0) === 0 && (
                <p className="text-sm text-slate-500">No withdrawal requests submitted yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: TEAM & INVITES (ADMIN OR CHECK-IN STAFF) */}
      {tab === "team" && isOrganizer && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendInvite}
            className="lg:col-span-5 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4"
          >
            <div>
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-sage-700" />
                Invite Team Member
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Invite anyone by email as an Event Admin or Door Check-In Staff. If they don&apos;t have an account yet, they will be prompted to create one and accept the invite.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                User Email Address *
              </label>
              <input
                type="email"
                required
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="teammate@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Access Privilege *
              </label>
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as "ADMIN" | "CHECKIN")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-200 bg-orange-50/40 text-sm font-bold"
              >
                <option value="CHECKIN">Check-In Only (Scan &amp; Verify Tickets)</option>
                <option value="ADMIN">Event Admin (Full Event Management)</option>
              </select>
            </div>

            {invMsg && (
              <div
                className={`rounded-xl border p-3 text-xs font-bold ${
                  invMsg.ok
                    ? "bg-sage-50 border-sage-300 text-sage-900"
                    : "bg-rose-50 border-rose-300 text-rose-800"
                }`}
              >
                {invMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={invSubmitting}
              className="w-full py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Mail className="w-4 h-4 inline mr-1.5" />
              {invSubmitting ? "Sending Invite..." : "Send Event Invite"}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-black text-slate-900">
              Sent Invitations ({eventInvites.length})
            </h3>
            <div className="space-y-2.5">
              {eventInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">{inv.email}</div>
                    <div className="text-slate-600 mt-0.5">
                      Role: <strong>{inv.role === "ADMIN" ? "Event Admin" : "Check-In Only"}</strong>{" "}
                      • Status: <strong>{inv.status}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/invites?token=${inv.token}`;
                        navigator.clipboard?.writeText(url);
                        setInvMsg({ ok: true, text: `Copied invite link: ${url}` });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-sage-900 font-bold hover:bg-orange-100 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      title="Revoke invite"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {eventInvites.length === 0 && (
                <p className="text-sm text-slate-500">
                  No team invitations sent yet. Invite an Admin or Check-In Staff member by email.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ANALYTICS */}
      {tab === "analytics" && !isCheckInOnly && (
        <div className="max-w-xl rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">Event Funnel Summary</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between p-3 rounded-xl bg-orange-50 font-bold">
              <span>Event Page Views</span>
              <span className="text-sage-800">{event.viewsCount}</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-orange-50 font-bold">
              <span>Total Registrations</span>
              <span className="text-sage-800">{rsvps.length}</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-sage-50 font-bold">
              <span>Checked-In Attendees</span>
              <span className="text-sage-700">{checkedInCount}</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-orange-50 font-bold">
              <span>Campaign Flyers Generated</span>
              <span className="text-indigo-700">
                {campaigns.reduce((s, c) => s + c.generationsCount, 0)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUDIT */}
      {tab === "audit" && !isCheckInOnly && (
        <div className="rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-black text-slate-900">Security &amp; Operations Audit Log</h2>
          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {initialAuditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-orange-100 bg-orange-50/40 px-4 py-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-sage-900">{log.action}</span>
                  <span className="text-slate-500 ml-2">by {log.actorName}</span>
                </div>
                <span className="text-slate-400">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
            {initialAuditLogs.length === 0 && (
              <p className="text-sm text-slate-500">No audit entries recorded yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
