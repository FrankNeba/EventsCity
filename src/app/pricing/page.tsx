import { EventStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";
import { PayunitPlansClient } from "@/components/PayunitPlansClient";

export const dynamic = "force-dynamic";

async function loadPricingData(
  user: { id: string; email: string; role: string } | null,
  focusEventId?: string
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
  let activeFreeEventsCount = 0;

  if (user) {
    const now = new Date();
    const [memberships, adminInvites, otherActiveFree] = await Promise.all([
      prisma.organizationMember.findMany({
        where: { userId: user.id, role: { in: ["OWNER", "ADMIN", "MANAGER"] } },
        select: { organizationId: true },
      }),
      prisma.eventInvite.findMany({
        where: {
          status: "ACCEPTED",
          role: "ADMIN",
          OR: [{ acceptedById: user.id }, { email: user.email.toLowerCase() }],
        },
        select: { eventId: true },
      }),
      prisma.eventFlyer.count({
        where: {
          authorId: user.id,
          ...(focusEventId ? { id: { not: focusEventId } } : {}),
          planCode: "FREE_LAUNCH",
          status: {
            notIn: [
              EventStatus.CANCELLED,
              EventStatus.COMPLETED,
              EventStatus.ARCHIVED,
            ],
          },
          OR: [
            { endDate: { gte: now } },
            { AND: [{ endDate: null }, { startDate: { gte: now } }] },
          ],
        },
      }),
    ]);

    activeFreeEventsCount = otherActiveFree;
    const orgIds = memberships.map((m) => m.organizationId);
    const invitedIds = adminInvites.map((i) => i.eventId);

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

  return { plans, userEvents, activeFreeEventsCount };
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; created?: string }>;
}) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const payunit = getPayunitConfig();

  const { plans, userEvents, activeFreeEventsCount } = await loadPricingData(
    user,
    sp.eventId
  );

  const canContinueFree = !user || user.role === "ADMIN" || activeFreeEventsCount < 3;

  return (
    <PayunitPlansClient
      plans={plans}
      paymentsEnabled={payunit.paymentsEnabled}
      payunitConfigured={payunit.isConfigured}
      payunitMode={payunit.mode}
      isAuthenticated={Boolean(user)}
      isAdmin={user?.role === "ADMIN"}
      userEvents={userEvents}
      initialEventId={sp.eventId}
      justCreated={sp.created === "1"}
      canContinueFree={canContinueFree}
      activeFreeEventsCount={activeFreeEventsCount}
    />
  );
}
