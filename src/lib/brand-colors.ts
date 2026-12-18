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
