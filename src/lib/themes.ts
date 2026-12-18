export interface FlyerTheme {
  id: string;
  name: string;
  description: string;
  solidBgClass: string;
  swatchClass: string;
  badgeClass: string;
  accentHex: string;
  secondaryHex: string;
  surfaceClass: string;
  textOnBg: string;
  mutedOnBg: string;
  borderClass: string;
}

export const FLYER_THEMES: FlyerTheme[] = [
  {
    id: "ocean-pulse",
    name: "Electric Sky",
    description: "Bright sky blue with crisp white typography",
    solidBgClass: "bg-sky-500",
    swatchClass: "bg-sky-500",
    badgeClass: "bg-cyan-300 text-slate-950 border-cyan-200",
    accentHex: "#0EA5E9",
    secondaryHex: "#06B6D4",
    surfaceClass: "bg-sky-500",
    textOnBg: "text-white",
    mutedOnBg: "text-sky-50",
    borderClass: "border-sky-300",
  },
  {
    id: "electric-cyan",
    name: "Vivid Cyan",
    description: "High-energy bright cyan & deep navy accents",
    solidBgClass: "bg-cyan-500",
    swatchClass: "bg-cyan-500",
    badgeClass: "bg-white text-cyan-900 border-cyan-200",
    accentHex: "#06B6D4",
    secondaryHex: "#0284C7",
    surfaceClass: "bg-cyan-500",
    textOnBg: "text-white",
    mutedOnBg: "text-cyan-50",
    borderClass: "border-cyan-300",
  },
  {
    id: "aurora-mint",
    name: "Bright Emerald",
    description: "Fresh vibrant emerald green & crisp white",
    solidBgClass: "bg-emerald-500",
    swatchClass: "bg-emerald-500",
    badgeClass: "bg-amber-300 text-slate-950 border-amber-200",
    accentHex: "#10B981",
    secondaryHex: "#059669",
    surfaceClass: "bg-emerald-500",
    textOnBg: "text-white",
    mutedOnBg: "text-emerald-50",
    borderClass: "border-emerald-300",
  },
  {
    id: "cobalt-pop",
    name: "Cobalt Blue",
    description: "Bold royal blue with bright yellow-cyan pop",
    solidBgClass: "bg-blue-600",
    swatchClass: "bg-blue-600",
    badgeClass: "bg-cyan-300 text-slate-950 border-cyan-200",
    accentHex: "#2563EB",
    secondaryHex: "#1D4ED8",
    surfaceClass: "bg-blue-600",
    textOnBg: "text-white",
    mutedOnBg: "text-blue-100",
    borderClass: "border-blue-400",
  },
  {
    id: "arctic-prism",
    name: "Crisp White",
    description: "Clean bright white with vivid sky borders",
    solidBgClass: "bg-white",
    swatchClass: "bg-sky-100 border border-sky-400",
    badgeClass: "bg-sky-600 text-white border-sky-600",
    accentHex: "#0284C7",
    secondaryHex: "#06B6D4",
    surfaceClass: "bg-white border-2 border-sky-300",
    textOnBg: "text-slate-900",
    mutedOnBg: "text-slate-600",
    borderClass: "border-sky-300",
  },
  {
    id: "sky-neon",
    name: "Vivid Indigo",
    description: "Electric indigo with bright cyan highlights",
    solidBgClass: "bg-indigo-600",
    swatchClass: "bg-indigo-600",
    badgeClass: "bg-emerald-300 text-slate-950 border-emerald-200",
    accentHex: "#4F46E5",
    secondaryHex: "#06B6D4",
    surfaceClass: "bg-indigo-600",
    textOnBg: "text-white",
    mutedOnBg: "text-indigo-100",
    borderClass: "border-indigo-400",
  },
  {
    id: "sunny-amber",
    name: "Solar Amber",
    description: "Bright warm amber with bold dark ink",
    solidBgClass: "bg-amber-400",
    swatchClass: "bg-amber-400",
    badgeClass: "bg-slate-900 text-white border-slate-900",
    accentHex: "#F59E0B",
    secondaryHex: "#D97706",
    surfaceClass: "bg-amber-400",
    textOnBg: "text-slate-950",
    mutedOnBg: "text-slate-800",
    borderClass: "border-amber-500",
  },
  {
    id: "coral-pop",
    name: "Bright Coral",
    description: "Vibrant rose-coral with crisp white type",
    solidBgClass: "bg-rose-500",
    swatchClass: "bg-rose-500",
    badgeClass: "bg-amber-300 text-slate-950 border-amber-200",
    accentHex: "#F43F5E",
    secondaryHex: "#E11D48",
    surfaceClass: "bg-rose-500",
    textOnBg: "text-white",
    mutedOnBg: "text-rose-50",
    borderClass: "border-rose-300",
  },
];

export const FLYER_LAYOUTS = [
  { id: "poster", name: "Poster Hero", description: "Full-bleed visual with bold header & footer" },
  { id: "split", name: "Split Studio", description: "Top media frame + crisp structured details" },
  { id: "bold", name: "Bold Type", description: "High-impact typography & geometric accents" },
  { id: "minimal", name: "Clean Frame", description: "Airy card layout with sharp metadata grid" },
] as const;

export const EVENT_CATEGORIES = [
  "Tech & AI",
  "Music & Concerts",
  "Business & Networking",
  "Art & Design",
  "Sports & Fitness",
  "Food & Culture",
  "Community & Charity",
  "Workshops & Education",
  "Nightlife & Parties",
] as const;

export function getFlyerTheme(themeId?: string | null): FlyerTheme {
  return FLYER_THEMES.find((t) => t.id === themeId) ?? FLYER_THEMES[0];
}
