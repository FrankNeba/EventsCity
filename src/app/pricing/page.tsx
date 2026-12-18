import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";
import { PayunitPlansClient } from "@/components/PayunitPlansClient";

export const dynamic = "force-dynamic";

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const payunit = getPayunitConfig();

  const plans = await prisma.pricingPlan.findMany({
    where: { isActive: true },
    orderBy: { amount: "asc" },
  });

  let userEvents: Array<{ id: string; title: string; slug: string; planCode: string }> = [];
  if (user) {
    const [memberships, adminInvites] = await Promise.all([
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
    ]);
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
      select: { id: true, title: true, slug: true, planCode: true },
      take: 50,
    });
  }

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
    />
  );
}
