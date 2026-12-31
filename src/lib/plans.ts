import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export interface PlanDefinition {
  code: string;
  name: string;
  rank: number;
  amount: number;
  currency: string;
  interval: "ONE_TIME" | "MONTHLY";
  scope: "EVENT" | "ORGANIZATION";
  enablesProFeatures: boolean;
  enablesSubdomain: boolean;
  enablesFeatured: boolean;
}

export const PLAN_CATALOG: Record<string, PlanDefinition> = {
  FREE_LAUNCH: {
    code: "FREE_LAUNCH",
    name: "Free Forever",
    rank: 0,
    amount: 0,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: false,
    enablesSubdomain: false,
    enablesFeatured: false,
  },
  // Legacy alias kept for backwards compatibility with existing DB records
  STARTER_1K: {
    code: "STARTER_1K",
    name: "Starter Event (Legacy)",
    rank: 1,
    amount: 1000,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: true,
    enablesSubdomain: false,
    enablesFeatured: false,
  },
  // Legacy alias kept for backwards compatibility with existing DB records
  GROWTH_2K: {
    code: "GROWTH_2K",
    name: "Growth Event (Legacy)",
    rank: 2,
    amount: 2000,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: true,
    enablesSubdomain: true,
    enablesFeatured: false,
  },
  EVENT_PRO: {
    code: "EVENT_PRO",
    name: "Event Pro Pass",
    rank: 2,
    amount: 3000,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: true,
    enablesSubdomain: false,
    enablesFeatured: false,
  },
  PRO_PROMOTE: {
    code: "PRO_PROMOTE",
    name: "City Spotlight Boost",
    rank: 3,
    amount: 5000,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: true,
    enablesSubdomain: true,
    enablesFeatured: true,
  },
  ORG_PRO_MONTHLY: {
    code: "ORG_PRO_MONTHLY",
    name: "Organization Pro",
    rank: 4,
    amount: 10000,
    currency: "XAF",
    interval: "MONTHLY",
    scope: "ORGANIZATION",
    enablesProFeatures: true,
    enablesSubdomain: true,
    enablesFeatured: false,
  },
  FEATURED_BOOST: {
    code: "FEATURED_BOOST",
    name: "Hero Spotlight Boost",
    rank: 5,
    amount: 15000,
    currency: "XAF",
    interval: "ONE_TIME",
    scope: "EVENT",
    enablesProFeatures: true,
    enablesSubdomain: true,
    enablesFeatured: true,
  },
};

export const ACTIVE_PLAN_CODES = [
  "FREE_LAUNCH",
  "EVENT_PRO",
  "PRO_PROMOTE",
  "ORG_PRO_MONTHLY",
  "FEATURED_BOOST",
];

export const PRO_FEATURE_PLANS = [
  "STARTER_1K",
  "GROWTH_2K",
  "EVENT_PRO",
  "PRO_PROMOTE",
  "ORG_PRO_MONTHLY",
  "FEATURED_BOOST",
];

export const SUBDOMAIN_ELIGIBLE_PLANS = [
  "GROWTH_2K",
  "PRO_PROMOTE",
  "ORG_PRO_MONTHLY",
  "FEATURED_BOOST",
];

export const FEATURED_ELIGIBLE_PLANS = ["PRO_PROMOTE", "FEATURED_BOOST"];

export const PAID_PLAN_CODES = [
  "STARTER_1K",
  "GROWTH_2K",
  "EVENT_PRO",
  "PRO_PROMOTE",
  "ORG_PRO_MONTHLY",
  "FEATURED_BOOST",
];

export function getPlanDefinition(code: string | null | undefined): PlanDefinition {
  if (!code) return PLAN_CATALOG.FREE_LAUNCH;
  return (
    PLAN_CATALOG[code] || {
      code,
      name: code,
      rank: 1,
      amount: 0,
      currency: "XAF",
      interval: "ONE_TIME",
      scope: "EVENT",
      enablesProFeatures: false,
      enablesSubdomain: false,
      enablesFeatured: false,
    }
  );
}

export function getPlanRank(code: string | null | undefined): number {
  return getPlanDefinition(code).rank;
}

export function planEnablesProFeatures(code: string | null | undefined): boolean {
  return getPlanDefinition(code).enablesProFeatures;
}

export function planEnablesSubdomain(code: string | null | undefined): boolean {
  return getPlanDefinition(code).enablesSubdomain;
}

export function planEnablesFeatured(code: string | null | undefined): boolean {
  return getPlanDefinition(code).enablesFeatured;
}

export function isOrganizationProActive(
  org: { proExpiresAt?: Date | string | null; subdomainActive?: boolean } | null | undefined
): boolean {
  if (!org) return false;
  if (org.proExpiresAt) {
    const exp = typeof org.proExpiresAt === "string" ? new Date(org.proExpiresAt) : org.proExpiresAt;
    if (!Number.isNaN(exp.getTime()) && exp.getTime() > Date.now()) {
      return true;
    }
  }
  return false;
}

/**
 * Recompute an organization's subdomainActive state after a plan change.
 * Keeps subdomain active if Organization Pro is active, if ANY remaining event
 * in the org has a subdomain-eligible plan, or if an admin owns the organization.
 */
export async function reconcileOrganizationSubdomain(
  organizationId: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
  const org = await tx.organization.findUnique({
    where: { id: organizationId },
    select: { proExpiresAt: true },
  });

  if (org?.proExpiresAt && org.proExpiresAt.getTime() > Date.now()) {
    await tx.organization.update({
      where: { id: organizationId },
      data: { subdomainActive: true },
    });
    return true;
  }

  const qualifyingEvents = await tx.eventFlyer.count({
    where: {
      organizationId,
      planCode: { in: SUBDOMAIN_ELIGIBLE_PLANS },
    },
  });

  if (qualifyingEvents > 0) {
    await tx.organization.update({
      where: { id: organizationId },
      data: { subdomainActive: true },
    });
    return true;
  }

  const adminOwner = await tx.organizationMember.findFirst({
    where: {
      organizationId,
      role: "OWNER",
      user: { role: "ADMIN" },
    },
    select: { id: true },
  });

  const active = Boolean(adminOwner);
  await tx.organization.update({
    where: { id: organizationId },
    data: { subdomainActive: active },
  });
  return active;
}
