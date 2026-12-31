import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";
import { PayunitPlansClient } from "@/components/PayunitPlansClient";

export const dynamic = "force-dynamic";

async function loadPricingData(
  user: { id: string; email: string; role: string } | null
) {
  const plans = await prisma.pricingPlan.findMany({
    where: { isActive: true },
    orderBy: { amount: "asc" },
  });

  let userEvents: Array<{
    id: string;
    title: string;
    slug: string;
    planCode: string;
    status: string;
  }> = [];

  let userOrgs: Array<{
    id: string;
    name: string;
    slug: string;
    subdomainActive: boolean;
    proExpiresAt: string | null;
  }> = [];

  if (user) {
    const [memberships, adminInvites] = await Promise.all([
      prisma.organizationMember.findMany({
        where: { userId: user.id, role: { in: ["OWNER", "ADMIN", "MANAGER"] } },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
              subdomainActive: true,
              proExpiresAt: true,
            },
          },
        },
      }),
      prisma.eventInvite.findMany({
        where: {
          status: "ACCEPTED",
          role: "ADMIN",
          OR: [{ acceptedById: user.id }, { email: user.email.toLowerCase() }],
        },
        select: { eventId: true },
      }),
    ]);

    const orgIds = memberships.map((m) => m.organizationId);
    const invitedIds = adminInvites.map((i) => i.eventId);

    userOrgs = memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      subdomainActive: m.organization.subdomainActive,
      proExpiresAt: m.organization.proExpiresAt
        ? m.organization.proExpiresAt.toISOString()
        : null,
    }));

    userEvents = await prisma.eventFlyer.findMany({
      where:
        user.role === "ADMIN"
          ? {}
          : {
              OR: [
                { authorId: user.id },
                ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
                ...(invitedIds.length > 0 ? [{ id: { in: invitedIds } }] : []),
              ],
            },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, slug: true, planCode: true, status: true },
      take: 50,
    });
  }

  return { plans, userEvents, userOrgs };
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; orgId?: string; created?: string }>;
}) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const payunit = getPayunitConfig();

  const { plans, userEvents, userOrgs } = await loadPricingData(user);

  return (
    <PayunitPlansClient
      plans={plans}
      paymentsEnabled={payunit.paymentsEnabled}
      payunitConfigured={payunit.isConfigured}
      payunitMode={payunit.mode}
      isAuthenticated={Boolean(user)}
      isAdmin={user?.role === "ADMIN"}
      userEvents={userEvents}
      userOrgs={userOrgs}
      initialEventId={sp.eventId}
      initialOrgId={sp.orgId}
      justCreated={sp.created === "1"}
    />
  );
}
