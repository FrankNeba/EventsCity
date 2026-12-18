export const DEFAULT_BRAND_PRIMARY = "#3d5c3d";
export const DEFAULT_BRAND_SECONDARY = "#fed7aa";

/**
 * Resolves effective brand colors for an event page:
 * 1. Explicit non-default event color wins.
 * 2. Otherwise inherits the organization's brand color (if set).
 * 3. Otherwise falls back to website default colors (#3d5c3d / #fed7aa).
 */
export function resolveEventBrandColors(params: {
  eventAccentColor?: string | null;
  eventSecondaryColor?: string | null;
  orgAccentColor?: string | null;
  orgSecondaryColor?: string | null;
}) {
  const evPrimary = params.eventAccentColor?.trim() || "";
  const evSecondary = params.eventSecondaryColor?.trim() || "";
  const hasExplicitPrimary =
    Boolean(evPrimary) && evPrimary.toLowerCase() !== DEFAULT_BRAND_PRIMARY;
  const hasExplicitSecondary =
    Boolean(evSecondary) && evSecondary.toLowerCase() !== DEFAULT_BRAND_SECONDARY;

  return {
    primary: hasExplicitPrimary
      ? evPrimary
      : params.orgAccentColor?.trim() || evPrimary || DEFAULT_BRAND_PRIMARY,
    secondary: hasExplicitSecondary
      ? evSecondary
      : params.orgSecondaryColor?.trim() || evSecondary || DEFAULT_BRAND_SECONDARY,
  };
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = (hex || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

/**
 * Returns crisp accessible foreground text color (#ffffff or #0f172a)
 * for any background hex color so text never blends into the background.
 */
export function getContrastTextColor(bgHex: string): "#ffffff" | "#0f172a" {
  const rgb = parseHexRgb(bgHex);
  if (!rgb) return "#ffffff";
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.42 ? "#0f172a" : "#ffffff";
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return `rgba(61, 92, 61, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}
