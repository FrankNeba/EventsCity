import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canManageCampaigns, getEventWithAccess } from "@/lib/permissions";
import { CampaignDashboardClient } from "@/components/CampaignDashboardClient";

export const dynamic = "force-dynamic";

export default async function CampaignDashboardPage({
  params,
}: {
  params: Promise<{ id: string; campaignId: string }>;
}) {
  const { id, campaignId } = await params;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=/dashboard/events/${id}/campaigns/${campaignId}`);
  }

  const { event, access } = await getEventWithAccess(id, user.id, user.role);
  if (!event) notFound();
  if (!canManageCampaigns(access)) redirect("/dashboard");

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, eventId: event.id },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      submissions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!campaign) notFound();

  const ambassadors = await prisma.ambassador.findMany({
    where: { eventId: event.id },
    orderBy: { registrationsCount: "desc" },
  });

  return (
    <CampaignDashboardClient
      event={{
        id: event.id,
        slug: event.slug,
        title: event.title,
      }}
      campaign={{
        id: campaign.id,
        slug: campaign.slug,
        title: campaign.title,
        type: campaign.type,
        status: campaign.status,
        visibility: campaign.visibility,
        objective: campaign.objective,
        description: campaign.description,
        headline: campaign.headline,
        subheadline: campaign.subheadline,
        ctaLabel: campaign.ctaLabel,
        ctaUrl: campaign.ctaUrl,
        participationLimit: campaign.participationLimit,
        generationLimit: campaign.generationLimit,
        approvalRequired: campaign.approvalRequired,
        templateDesignJson: campaign.templateDesignJson,
        viewsCount: campaign.viewsCount,
        generationsCount: campaign.generationsCount,
        downloadsCount: campaign.downloadsCount,
        sharesCount: campaign.sharesCount,
      }}
      initialSubmissions={campaign.submissions.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        answers: (s.answers as Record<string, unknown> | null) ?? null,
        status: s.status,
        createdAt: s.createdAt.toISOString(),
      }))}
      ambassadors={ambassadors.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        referralCode: a.referralCode,
        clicksCount: a.clicksCount,
        registrationsCount: a.registrationsCount,
      }))}
    />
  );
}
