import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export interface PlanDefinition {
  code: string;
  name: string;
  rank: number;
  amount: number;
  currency: string;
  enablesSubdomain: boolean;
  enablesFeatured: boolean;
}

export const PLAN_CATALOG: Record<string, PlanDefinition> = {
  FREE_LAUNCH: {
    code: "FREE_LAUNCH",
    name: "Free Event",
    rank: 0,
    amount: 0,
    currency: "XAF",
    enablesSubdomain: false,
    enablesFeatured: false,
  },
  STARTER_1K: {
    code: "STARTER_1K",
    name: "Starter Event",
    rank: 1,
    amount: 1000,
    currency: "XAF",
    enablesSubdomain: false,
    enablesFeatured: false,
  },
  GROWTH_2K: {
    code: "GROWTH_2K",
    name: "Growth Event",
    rank: 2,
    amount: 2000,
    currency: "XAF",
    enablesSubdomain: true,
    enablesFeatured: false,
  },
  PRO_PROMOTE: {
    code: "PRO_PROMOTE",
    name: "Pro Boost",
    rank: 3,
    amount: 5000,
    currency: "XAF",
    enablesSubdomain: true,
    enablesFeatured: true,
  },
  FEATURED_BOOST: {
    code: "FEATURED_BOOST",
    name: "Hero Spotlight",
    rank: 4,
    amount: 15000,
    currency: "XAF",
    enablesSubdomain: true,
    enablesFeatured: true,
  },
};

export const SUBDOMAIN_ELIGIBLE_PLANS = ["GROWTH_2K", "PRO_PROMOTE", "FEATURED_BOOST"];
export const FEATURED_ELIGIBLE_PLANS = ["PRO_PROMOTE", "FEATURED_BOOST"];
export const PAID_PLAN_CODES = ["STARTER_1K", "GROWTH_2K", "PRO_PROMOTE", "FEATURED_BOOST"];

export function getPlanDefinition(code: string | null | undefined): PlanDefinition {
  if (!code) return PLAN_CATALOG.FREE_LAUNCH;
  return (
    PLAN_CATALOG[code] || {
      code,
      name: code,
      rank: 1,
      amount: 0,
      currency: "XAF",
      enablesSubdomain: false,
      enablesFeatured: false,
    }
  );
}

export function getPlanRank(code: string | null | undefined): number {
  return getPlanDefinition(code).rank;
}

export function planEnablesSubdomain(code: string | null | undefined): boolean {
  return getPlanDefinition(code).enablesSubdomain;
}

export function planEnablesFeatured(code: string | null | undefined): boolean {
  return getPlanDefinition(code).enablesFeatured;
}

/**
 * Recompute an organization's subdomainActive state after a plan downgrade/cancellation.
 * Keeps subdomain active if ANY remaining event in the org has a Growth+ plan,
 * or if an admin owns the organization.
 */
export async function reconcileOrganizationSubdomain(
  organizationId: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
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

  // Check if org has an ADMIN owner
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
