import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";
import { PayunitPlansClient } from "@/components/PayunitPlansClient";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getSessionUser();
  const payunit = getPayunitConfig();

  const plans = await prisma.pricingPlan.findMany({
    where: { isActive: true },
    orderBy: { amount: "asc" },
  });

  return (
    <PayunitPlansClient
      plans={plans}
      paymentsEnabled={payunit.paymentsEnabled}
      payunitConfigured={payunit.isConfigured}
      payunitMode={payunit.mode}
      isAuthenticated={Boolean(user)}
      isAdmin={user?.role === "ADMIN"}
    />
  );
}
