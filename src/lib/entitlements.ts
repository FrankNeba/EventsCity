import { isOrganizationProActive, planEnablesProFeatures } from "./plans";

export type ProFeatureKey =
  | "CUSTOM_CERTIFICATES"
  | "TEAM_INVITES"
  | "AMBASSADORS"
  | "WHITE_LABEL"
  | "CHECKED_IN_CSV"
  | "ADVANCED_ANALYTICS";

export interface EventEntitlementInput {
  planCode?: string | null;
  organization?: {
    proExpiresAt?: Date | string | null;
    subdomainActive?: boolean;
  } | null;
}

/**
 * Determine whether an event has Event Pro superpowers unlocked — either via
 * its own paid plan (Event Pro 3K / Boost 5K / Hero 15K / legacy paid plan),
 * via an active Organization Pro subscription (10K/month), or via System Admin.
 */
export function hasEventProEntitlement(
  event: EventEntitlementInput,
  userRole?: string | null
): boolean {
  if (userRole === "ADMIN") return true;
  if (planEnablesProFeatures(event.planCode)) return true;
  if (isOrganizationProActive(event.organization)) return true;
  return false;
}

export function canUseProFeature(
  event: EventEntitlementInput,
  _feature: ProFeatureKey,
  userRole?: string | null
): boolean {
  return hasEventProEntitlement(event, userRole);
}

/**
 * Check if an event's ticket proceeds are out of the 24-hour anti-fraud escrow window.
 * Funds unlock 24h after event startDate (or immediately for System Admin testing/overrides).
 */
export function isEscrowReleased(event: { startDate: Date | string }): {
  released: boolean;
  releaseAt: Date;
} {
  const start =
    typeof event.startDate === "string" ? new Date(event.startDate) : event.startDate;
  const releaseAt = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return {
    released: Date.now() >= releaseAt.getTime(),
    releaseAt,
  };
}
