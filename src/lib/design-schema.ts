import { z } from "zod";

export const designElementSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string(),
    name: z.string().default("Text"),
    type: z.literal("text"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    rotation: z.number().default(0),
    zIndex: z.number().int().default(1),
    locked: z.boolean().default(false),
    visible: z.boolean().default(true),
    participantEditable: z.boolean().default(false),
    opacity: z.number().min(0).max(1).default(1),
    properties: z.object({
      text: z.string(),
      fontFamily: z.string().default("sans"),
      fontSize: z.number().default(32),
      fontWeight: z.enum(["normal", "semibold", "bold", "black"]).default("bold"),
      fontStyle: z.enum(["normal", "italic"]).default("normal"),
      textTransform: z.enum(["none", "uppercase"]).default("none"),
      letterSpacing: z.number().default(0),
      lineHeight: z.number().default(1.15),
      color: z.string().default("#FFFFFF"),
      backgroundColor: z.string().default("transparent"),
      padding: z.number().default(4),
      borderRadius: z.number().default(8),
      align: z.enum(["left", "center", "right"]).default("left"),
    }),
  }),
  z.object({
    id: z.string(),
    name: z.string().default("Image"),
    type: z.literal("image"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    rotation: z.number().default(0),
    zIndex: z.number().int().default(0),
    locked: z.boolean().default(false),
    visible: z.boolean().default(true),
    participantEditable: z.boolean().default(false),
    opacity: z.number().min(0).max(1).default(1),
    properties: z.object({
      assetUrl: z.string().optional(),
      objectFit: z.enum(["cover", "contain"]).default("cover"),
      borderRadius: z.number().default(16),
      borderWidth: z.number().default(0),
      borderColor: z.string().default("#FFFFFF"),
    }),
  }),
  z.object({
    id: z.string(),
    name: z.string().default("Shape"),
    type: z.literal("shape"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    rotation: z.number().default(0),
    zIndex: z.number().int().default(0),
    locked: z.boolean().default(false),
    visible: z.boolean().default(true),
    participantEditable: z.boolean().default(false),
    opacity: z.number().min(0).max(1).default(1),
    properties: z.object({
      shape: z.enum(["rectangle", "circle", "pill", "line"]).default("rectangle"),
      fill: z.string().default("#0284C7"),
      borderWidth: z.number().default(0),
      borderColor: z.string().default("#FFFFFF"),
      borderRadius: z.number().default(16),
    }),
  }),
  z.object({
    id: z.string(),
    name: z.string().default("Icon"),
    type: z.literal("icon"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    rotation: z.number().default(0),
    zIndex: z.number().int().default(3),
    locked: z.boolean().default(false),
    visible: z.boolean().default(true),
    participantEditable: z.boolean().default(false),
    opacity: z.number().min(0).max(1).default(1),
    properties: z.object({
      iconName: z.string().default("Calendar"),
      color: z.string().default("#FFFFFF"),
      backgroundColor: z.string().default("transparent"),
      borderRadius: z.number().default(16),
      padding: z.number().default(4),
      borderWidth: z.number().default(0),
      borderColor: z.string().default("#FFFFFF"),
    }),
  }),
]);

export const flyerDesignSchema = z.object({
  schemaVersion: z.number().int().default(2),
  aspectRatio: z.enum(["4:5", "1:1", "9:16", "16:9"]).default("4:5"),
  width: z.number().int().default(1080),
  height: z.number().int().default(1350),
  backgroundColor: z.string().default("#0EA5E9"),
  backgroundGradient: z.string().optional(),
  backgroundImageUrl: z.string().optional(),
  backgroundOverlayColor: z.string().default("#0F172A"),
  backgroundOverlayOpacity: z.number().min(0).max(0.95).default(0.45),
  themeId: z.string().default("ocean-pulse"),
  layoutId: z.string().default("poster"),
  elements: z.array(designElementSchema).default([]),
});

export type FlyerDesignDocument = z.infer<typeof flyerDesignSchema>;
export type DesignElement = z.infer<typeof designElementSchema>;

export const ASPECT_RATIOS = [
  { id: "4:5", label: "Poster (4:5)", width: 1080, height: 1350, cssClass: "aspect-[4/5]" },
  { id: "1:1", label: "Square (1:1)", width: 1080, height: 1080, cssClass: "aspect-square" },
  { id: "9:16", label: "Story (9:16)", width: 1080, height: 1920, cssClass: "aspect-[9/16]" },
  { id: "16:9", label: "Banner (16:9)", width: 1920, height: 1080, cssClass: "aspect-video" },
] as const;

export const PROMOTION_CALENDAR_MILESTONES = [
  { daysBefore: 30, timing: "30 days before", activity: "Main announcement and public event page launch", channel: "Event Page & Email" },
  { daysBefore: 25, timing: "25 days before", activity: "Speaker or headline guest announcement", channel: "Social & Flyer Studio" },
  { daysBefore: 21, timing: "21 days before", activity: "Launch I Will Be There participant flyer campaign", channel: "Campaign URL & WhatsApp" },
  { daysBefore: 14, timing: "14 days before", activity: "Programme, sponsors, and partner spotlight", channel: "Event Page & LinkedIn" },
  { daysBefore: 10, timing: "10 days before", activity: "Registration reminder and attendee FAQ", channel: "Email & Social" },
  { daysBefore: 7, timing: "7 days before", activity: "Countdown push and ambassador referral boost", channel: "Ambassadors & Telegram" },
  { daysBefore: 3, timing: "3 days before", activity: "Final registration reminder and venue/access details", channel: "Email & WhatsApp" },
  { daysBefore: 1, timing: "1 day before", activity: "Tomorrow reminder and QR check-in instructions", channel: "Email & SMS" },
  { daysBefore: 0, timing: "Event day", activity: "Doors open / live access and check-in operations", channel: "Check-In Console" },
  { daysBefore: -2, timing: "After event", activity: "Thank-you message, highlights, and attendance summary", channel: "Email & Analytics" },
] as const;

export const GRADIENT_PRESETS = [
  { id: "ocean-wave", name: "Ocean Wave", css: "linear-gradient(135deg, #06B6D4 0%, #2563EB 100%)" },
  { id: "emerald-sky", name: "Emerald Sky", css: "linear-gradient(135deg, #10B981 0%, #0EA5E9 100%)" },
  { id: "indigo-rose", name: "Indigo Coral", css: "linear-gradient(135deg, #4F46E5 0%, #F43F5E 100%)" },
  { id: "solar-coral", name: "Solar Coral", css: "linear-gradient(135deg, #FACC15 0%, #F43F5E 100%)" },
  { id: "cyan-indigo", name: "Cyan Indigo", css: "linear-gradient(135deg, #22D3EE 0%, #4F46E5 100%)" },
  { id: "teal-lime", name: "Teal Mint", css: "linear-gradient(135deg, #14B8A6 0%, #84CC16 100%)" },
  { id: "midnight-blue", name: "Midnight Blue", css: "linear-gradient(135deg, #0F172A 0%, #1D4ED8 100%)" },
  { id: "violet-pink", name: "Violet Pink", css: "linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)" },
] as const;

export const iWillBeThereTemplateSchema = z.object({
  width: z.number().int().default(1080),
  height: z.number().int().default(1350),
  backgroundColor: z.string().default("#0EA5E9"),
  backgroundGradient: z.string().optional(),
  readyMadeImageUrl: z.string().optional(),
  headlineText: z.string().default("I WILL BE THERE"),
  showEventFooter: z.boolean().default(true),
  photoSlot: z.object({
    x: z.number().default(300),
    y: z.number().default(270),
    width: z.number().default(480),
    height: z.number().default(480),
    borderRadius: z.number().default(240),
    borderWidth: z.number().default(10),
    borderColor: z.string().default("#FFFFFF"),
  }),
  nameSlot: z.object({
    enabled: z.boolean().default(true),
    x: z.number().default(140),
    y: z.number().default(790),
    width: z.number().default(800),
    height: z.number().default(110),
    fontSize: z.number().default(52),
    color: z.string().default("#FFFFFF"),
    backgroundColor: z.string().default("transparent"),
    borderRadius: z.number().default(16),
    align: z.enum(["left", "center", "right"]).default("center"),
  }),
});

export type IWillBeThereTemplate = z.infer<typeof iWillBeThereTemplateSchema>;

export function createDefaultIWillBeThereTemplate(
  headlineText = "I WILL BE THERE"
): IWillBeThereTemplate {
  return {
    width: 1080,
    height: 1350,
    backgroundColor: "#0EA5E9",
    backgroundGradient: "linear-gradient(135deg, #06B6D4 0%, #2563EB 100%)",
    headlineText,
    showEventFooter: true,
    photoSlot: {
      x: 300,
      y: 260,
      width: 480,
      height: 480,
      borderRadius: 240,
      borderWidth: 10,
      borderColor: "#FFFFFF",
    },
    nameSlot: {
      enabled: true,
      x: 140,
      y: 780,
      width: 800,
      height: 110,
      fontSize: 52,
      color: "#FFFFFF",
      backgroundColor: "transparent",
      borderRadius: 16,
      align: "center",
    },
  };
}

export const BRIGHT_SOLID_PALETTE = [
  "#0EA5E9",
  "#06B6D4",
  "#2563EB",
  "#4F46E5",
  "#10B981",
  "#F59E0B",
  "#F43F5E",
  "#FFFFFF",
  "#0F172A",
  "#FACC15",
  "#14B8A6",
  "#EC4899",
] as const;

export interface FlyerTemplatePreset {
  id: string;
  name: string;
  category: string;
  bg: string;
  accent: string;
  pillBg: string;
  pillInk: string;
  title: string;
  tagline: string;
  badge: string;
  footerLine1: string;
  footerLine2: string;
  footerLine3: string;
  style: "modern" | "framed" | "swiss" | "nightlife" | "blank";
}

export const FLYER_TEMPLATE_PRESETS: FlyerTemplatePreset[] = [
  {
    id: "tech-summit",
    name: "Tech & AI Summit",
    category: "TECH & AI",
    bg: "#0EA5E9",
    accent: "#FFFFFF",
    pillBg: "#67E8F9",
    pillInk: "#0F172A",
    title: "CYAN WAVE TECH & AI SUMMIT",
    tagline: "Live product demos, cloud architecture & founder panels",
    badge: "FREE ENTRY",
    footerLine1: "SAT, DEC 26 • 09:00 AM - 06:00 PM",
    footerLine2: "Krystal Palace Hall • Douala",
    footerLine3: "Hosted by Cobalt Creative Studio",
    style: "modern",
  },
  {
    id: "music-night",
    name: "Afro-House & DJ Night",
    category: "MUSIC & CONCERTS",
    bg: "#4F46E5",
    accent: "#22D3EE",
    pillBg: "#FCD34D",
    pillInk: "#0F172A",
    title: "AURORA ELECTRIC NIGHTS",
    tagline: "FEATURING DJ KORA • SYNTHWAVE • LASER SHOW",
    badge: "DOORS 9PM",
    footerLine1: "FRI, DEC 25 • 09:00 PM TILL LATE",
    footerLine2: "Marina Waterfront Pavilion • Bonanjo",
    footerLine3: "Presented by Aurora Live",
    style: "nightlife",
  },
  {
    id: "church-conference",
    name: "Church & Faith Convention",
    category: "COMMUNITY",
    bg: "#2563EB",
    accent: "#FCD34D",
    pillBg: "#FCD34D",
    pillInk: "#0F172A",
    title: "GRACE & RENEWAL CONVENTION 2026",
    tagline: "3 Days of Worship, Word & Community Impact",
    badge: "ALL WELCOME",
    footerLine1: "JAN 15 - 17 • 05:30 PM DAILY",
    footerLine2: "Main Sanctuary Auditorium • Yaounde",
    footerLine3: "Hosted by Living Hope Assembly",
    style: "framed",
  },
  {
    id: "founders-mixer",
    name: "Startup Pitch & Mixer",
    category: "BUSINESS",
    bg: "#F43F5E",
    accent: "#FFFFFF",
    pillBg: "#FFFFFF",
    pillInk: "#0F172A",
    title: "FOUNDERS & INVESTORS MIXER",
    tagline: "5-Minute Rapid Demos + Curated Networking",
    badge: "LIMITED SEATS",
    footerLine1: "THU, JAN 8 • 06:00 PM - 09:30 PM",
    footerLine2: "Hilton Sky Lounge • Yaounde",
    footerLine3: "Hosted by Venture Circle",
    style: "modern",
  },
  {
    id: "design-workshop",
    name: "Swiss Design Sprint",
    category: "ART & DESIGN",
    bg: "#FFFFFF",
    accent: "#0284C7",
    pillBg: "#0284C7",
    pillInk: "#FFFFFF",
    title: "ARCTIC PRISM UI/UX SPRINT",
    tagline: "Build a production design system in 4 focused hours",
    badge: "HANDS-ON",
    footerLine1: "SAT, JAN 10 • 02:00 PM UTC",
    footerLine2: "Live Online Workshop + Q&A",
    footerLine3: "Hosted by Cobalt Design Lab",
    style: "swiss",
  },
  {
    id: "community-run",
    name: "5K Sunrise Run",
    category: "SPORTS & FITNESS",
    bg: "#10B981",
    accent: "#FDE047",
    pillBg: "#FDE047",
    pillInk: "#0F172A",
    title: "MINT BREEZE 5K SUNRISE RUN",
    tagline: "All paces welcome • Hydration bar & acoustic cooldown",
    badge: "FREE RUN",
    footerLine1: "SUN, JAN 4 • 06:00 AM START",
    footerLine2: "Atlantic Corniche • Limbe",
    footerLine3: "Organized by Coastal Runners",
    style: "modern",
  },
  {
    id: "food-fest",
    name: "Street Food & Makers",
    category: "FOOD & CULTURE",
    bg: "#FACC15",
    accent: "#0F172A",
    pillBg: "#0F172A",
    pillInk: "#FFFFFF",
    title: "SOLAR STREET FOOD & MAKERS FEST",
    tagline: "35+ Artisan Kitchens, Craft Drinks & Live Vinyl DJs",
    badge: "WEEKEND FEST",
    footerLine1: "SAT & SUN • 11:00 AM - 10:00 PM",
    footerLine2: "Akwa Heritage Courtyard • Douala",
    footerLine3: "Hosted by Makers Collective",
    style: "swiss",
  },
  {
    id: "gala-awards",
    name: "Awards & Gala Dinner",
    category: "GALA & AWARDS",
    bg: "#0F172A",
    accent: "#F59E0B",
    pillBg: "#F59E0B",
    pillInk: "#0F172A",
    title: "ANNUAL EXCELLENCE GALA & AWARDS",
    tagline: "Celebrating Builders, Educators & Community Leaders",
    badge: "BLACK TIE",
    footerLine1: "SAT, JAN 24 • 07:00 PM",
    footerLine2: "Grand Ballroom • Douala",
    footerLine3: "Presented by Civic Foundation",
    style: "framed",
  },
  {
    id: "campus-hack",
    name: "Campus Hackathon",
    category: "HACKATHON",
    bg: "#06B6D4",
    accent: "#0F172A",
    pillBg: "#FFFFFF",
    pillInk: "#0F172A",
    title: "48H BUILDERS HACKATHON",
    tagline: "Form a team, ship a working prototype, win prizes",
    badge: "48 HOURS",
    footerLine1: "FRI - SUN • STARTS 05:00 PM",
    footerLine2: "University Innovation Hub",
    footerLine3: "Hosted by DevCommunity",
    style: "nightlife",
  },
  {
    id: "blank-canvas",
    name: "Blank Canvas",
    category: "EVENT",
    bg: "#FFFFFF",
    accent: "#0284C7",
    pillBg: "#0284C7",
    pillInk: "#FFFFFF",
    title: "YOUR EVENT TITLE",
    tagline: "Add your own text, logo, shapes, and photos",
    badge: "OPEN",
    footerLine1: "DATE & TIME",
    footerLine2: "VENUE OR ONLINE LINK",
    footerLine3: "HOSTED BY YOUR NAME",
    style: "blank",
  },
];

export interface TemplateEventInfo {
  title?: string;
  tagline?: string;
  category?: string;
  badge?: string;
  dateText?: string;
  locationText?: string;
  organizerName?: string;
}

export function buildTemplateDesign(
  preset: FlyerTemplatePreset,
  aspectRatio: "4:5" | "1:1" | "9:16" | "16:9" = "4:5",
  eventInfo?: TemplateEventInfo
): FlyerDesignDocument {
  const ratio = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];
  const isLight = preset.bg === "#FFFFFF" || preset.bg === "#FACC15";
  const ink = isLight ? "#0F172A" : "#FFFFFF";

  const resolvedTitle = eventInfo?.title?.trim() || preset.title;
  const resolvedTagline = eventInfo?.tagline?.trim() || preset.tagline;
  const resolvedCategory = eventInfo?.category?.trim() || preset.category;
  const resolvedBadge = eventInfo?.badge?.trim() || preset.badge;
  const resolvedFooter1 = eventInfo?.dateText?.trim() || preset.footerLine1;
  const resolvedFooter2 = eventInfo?.locationText?.trim() || preset.footerLine2;
  const resolvedFooter3 = eventInfo?.organizerName?.trim()
    ? `Hosted by ${eventInfo.organizerName.trim()}`
    : preset.footerLine3;

  if (preset.style === "blank") {
    return {
      schemaVersion: 2,
      aspectRatio: ratio.id,
      width: ratio.width,
      height: ratio.height,
      backgroundColor: preset.bg,
      backgroundOverlayColor: "#0F172A",
      backgroundOverlayOpacity: 0.45,
      themeId: "arctic-prism",
      layoutId: "poster",
      elements: [
        {
          id: "el-title",
          name: "Headline",
          type: "text",
          x: 72,
          y: Math.round(ratio.height * 0.35),
          width: ratio.width - 144,
          height: 180,
          rotation: 0,
          zIndex: 2,
          locked: false,
          visible: true,
          participantEditable: false,
          opacity: 1,
          properties: {
            text: resolvedTitle,
            fontFamily: "sans",
            fontSize: 68,
            fontWeight: "black",
            fontStyle: "normal",
            textTransform: "none",
            letterSpacing: -1,
            lineHeight: 1.08,
            color: "#0F172A",
            backgroundColor: "transparent",
            padding: 4,
            borderRadius: 8,
            align: "center",
          },
        },
      ],
    };
  }

  const elements: DesignElement[] = [];

  if (preset.style === "framed") {
    elements.push({
      id: "el-frame-border",
      name: "Outer Frame",
      type: "shape",
      x: 36,
      y: 36,
      width: ratio.width - 72,
      height: ratio.height - 72,
      rotation: 0,
      zIndex: 1,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        shape: "rectangle",
        fill: "transparent",
        borderWidth: 6,
        borderColor: preset.accent,
        borderRadius: 28,
      },
    });
  } else if (preset.style === "nightlife") {
    elements.push({
      id: "el-accent-bar-top",
      name: "Top Accent Strip",
      type: "shape",
      x: 0,
      y: 0,
      width: ratio.width,
      height: 24,
      rotation: 0,
      zIndex: 1,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        shape: "rectangle",
        fill: preset.accent,
        borderWidth: 0,
        borderColor: "#FFFFFF",
        borderRadius: 0,
      },
    });
  } else {
    elements.push({
      id: "el-decor-1",
      name: "Top Accent Circle",
      type: "shape",
      x: ratio.width - 240,
      y: -120,
      width: 340,
      height: 340,
      rotation: 0,
      zIndex: 1,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 0.2,
      properties: {
        shape: "circle",
        fill: isLight ? "#0284C7" : "#FFFFFF",
        borderWidth: 0,
        borderColor: "#FFFFFF",
        borderRadius: 999,
      },
    });
  }

  elements.push(
    {
      id: "el-badge",
      name: "Category Pill",
      type: "text",
      x: 64,
      y: 68,
      width: 330,
      height: 54,
      rotation: 0,
      zIndex: 4,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        text: resolvedCategory,
        fontFamily: "sans",
        fontSize: 20,
        fontWeight: "black",
        fontStyle: "normal",
        textTransform: "uppercase",
        letterSpacing: 2,
        lineHeight: 1.1,
        color: preset.pillInk,
        backgroundColor: preset.pillBg,
        padding: 12,
        borderRadius: 999,
        align: "center",
      },
    },
    {
      id: "el-entry-pill",
      name: "Status Pill",
      type: "text",
      x: ratio.width - 304,
      y: 68,
      width: 240,
      height: 54,
      rotation: 0,
      zIndex: 4,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        text: resolvedBadge,
        fontFamily: "sans",
        fontSize: 20,
        fontWeight: "black",
        fontStyle: "normal",
        textTransform: "uppercase",
        letterSpacing: 1,
        lineHeight: 1.1,
        color: "#0F172A",
        backgroundColor: "#FCD34D",
        padding: 12,
        borderRadius: 999,
        align: "center",
      },
    },
    {
      id: "el-title",
      name: "Event Headline",
      type: "text",
      x: 64,
      y: Math.round(ratio.height * 0.27),
      width: ratio.width - 128,
      height: 250,
      rotation: 0,
      zIndex: 5,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        text: resolvedTitle,
        fontFamily: preset.style === "nightlife" ? "impact" : "sans",
        fontSize: 70,
        fontWeight: "black",
        fontStyle: "normal",
        textTransform: "none",
        letterSpacing: -1,
        lineHeight: 1.05,
        color: ink,
        backgroundColor: "transparent",
        padding: 4,
        borderRadius: 8,
        align: preset.style === "framed" ? "center" : "left",
      },
    },
    {
      id: "el-tagline",
      name: "Tagline",
      type: "text",
      x: 64,
      y: Math.round(ratio.height * 0.50),
      width: ratio.width - 128,
      height: 110,
      rotation: 0,
      zIndex: 5,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 0.95,
      properties: {
        text: resolvedTagline,
        fontFamily: "sans",
        fontSize: 30,
        fontWeight: "semibold",
        fontStyle: "normal",
        textTransform: "none",
        letterSpacing: 0,
        lineHeight: 1.25,
        color: ink,
        backgroundColor: "transparent",
        padding: 4,
        borderRadius: 8,
        align: preset.style === "framed" ? "center" : "left",
      },
    },
    {
      id: "el-footer-box",
      name: "Footer Card",
      type: "shape",
      x: 64,
      y: ratio.height - 256,
      width: ratio.width - 128,
      height: 192,
      rotation: 0,
      zIndex: 2,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 0.95,
      properties: {
        shape: "rectangle",
        fill: "#0F172A",
        borderWidth: 2,
        borderColor: preset.accent,
        borderRadius: 24,
      },
    },
    {
      id: "el-meta",
      name: "Date & Venue Info",
      type: "text",
      x: 96,
      y: ratio.height - 232,
      width: ratio.width - 192,
      height: 148,
      rotation: 0,
      zIndex: 6,
      locked: false,
      visible: true,
      participantEditable: false,
      opacity: 1,
      properties: {
        text: `${resolvedFooter1}\n${resolvedFooter2}\n${resolvedFooter3}`,
        fontFamily: "sans",
        fontSize: 27,
        fontWeight: "bold",
        fontStyle: "normal",
        textTransform: "none",
        letterSpacing: 0,
        lineHeight: 1.45,
        color: "#FFFFFF",
        backgroundColor: "transparent",
        padding: 4,
        borderRadius: 8,
        align: "left",
      },
    }
  );

  return {
    schemaVersion: 2,
    aspectRatio: ratio.id,
    width: ratio.width,
    height: ratio.height,
    backgroundColor: preset.bg,
    backgroundOverlayColor: "#0F172A",
    backgroundOverlayOpacity: 0.45,
    themeId: "ocean-pulse",
    layoutId: "poster",
    elements,
  };
}

export function createStarterDesign(params: {
  title?: string;
  tagline?: string;
  category?: string;
  badge?: string;
  dateText?: string;
  locationText?: string;
  organizerName?: string;
  backgroundColor?: string;
  themeId?: string;
  aspectRatio?: "4:5" | "1:1" | "9:16" | "16:9";
}): FlyerDesignDocument {
  const base = buildTemplateDesign(FLYER_TEMPLATE_PRESETS[0], params.aspectRatio || "4:5");
  if (!params.title && !params.backgroundColor) return base;
  return {
    ...base,
    backgroundColor: params.backgroundColor || base.backgroundColor,
    themeId: params.themeId || base.themeId,
    elements: base.elements.map((el) => {
      if (el.id === "el-title" && el.type === "text" && params.title) {
        return { ...el, properties: { ...el.properties, text: params.title } };
      }
      if (el.id === "el-tagline" && el.type === "text" && params.tagline) {
        return { ...el, properties: { ...el.properties, text: params.tagline } };
      }
      if (el.id === "el-badge" && el.type === "text" && params.category) {
        return { ...el, properties: { ...el.properties, text: params.category } };
      }
      if (el.id === "el-entry-pill" && el.type === "text" && params.badge) {
        return { ...el, properties: { ...el.properties, text: params.badge } };
      }
      return el;
    }),
  };
}
