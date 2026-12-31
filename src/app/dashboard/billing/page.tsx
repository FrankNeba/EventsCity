import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPayunitConfig } from "@/lib/payunit";
import { BillingLedgerClient } from "@/components/BillingLedgerClient";

export const dynamic = "force-dynamic";

export default async function DashboardBillingPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/dashboard/billing");
  }

  const payunit = getPayunitConfig();
  const transactions = await prisma.paymentTransaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      event: { select: { id: true, title: true, slug: true } },
    },
  });

  return (
    <BillingLedgerClient
      initialTransactions={transactions.map((t) => ({
        id: t.id,
        transactionId: t.transactionId,
        planCode: t.planCode,
        amount: t.amount,
        gatewayFee: t.gatewayFee,
        platformFee: t.platformFee,
        netOrganizerAmount: t.netOrganizerAmount,
        currency: t.currency,
        provider: t.provider,
        paymentChannel: t.paymentChannel,
        status: t.status,
        paidAt: t.paidAt ? t.paidAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        event: t.event,
      }))}
      gatewayMode={payunit.mode}
      gatewayConfigured={payunit.isConfigured}
    />
  );
}
