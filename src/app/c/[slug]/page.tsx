import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { IWillBeThereClient } from "@/components/IWillBeThereClient";
import { CampaignLandingClient } from "@/components/CampaignLandingClient";

export const dynamic = "force-dynamic";

export default async function CampaignPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const campaign = await prisma.campaign.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      event: {
        select: {
          id: true,
          slug: true,
          title: true,
          tagline: true,
          category: true,
          startDate: true,
          timezone: true,
          isOnline: true,
          venueName: true,
          city: true,
          country: true,
          organizerName: true,
          theme: true,
        },
      },
    },
  });

  if (!campaign || campaign.status === "DRAFT" || campaign.status === "ARCHIVED") {
    notFound();
  }

  if (campaign.type === "I_WILL_BE_THERE") {
    return (
      <IWillBeThereClient
        campaign={{
          id: campaign.id,
          slug: campaign.slug,
          title: campaign.title,
          headline: campaign.headline,
          subheadline: campaign.subheadline,
          instructions: campaign.instructions,
          consentText: campaign.consentText,
          accentColor: campaign.accentColor,
          theme: campaign.theme,
          templateDesignJson: campaign.templateDesignJson,
          viewsCount: campaign.viewsCount,
          generationsCount: campaign.generationsCount,
          downloadsCount: campaign.downloadsCount,
        }}
        event={{
          ...campaign.event,
          startDate: campaign.event.startDate.toISOString(),
        }}
      />
    );
  }

  return (
    <CampaignLandingClient
      campaign={{
        id: campaign.id,
        slug: campaign.slug,
        title: campaign.title,
        type: campaign.type,
        objective: campaign.objective,
        description: campaign.description,
        headline: campaign.headline,
        subheadline: campaign.subheadline,
        ctaLabel: campaign.ctaLabel,
        ctaUrl: campaign.ctaUrl,
        fields: campaign.fields,
      }}
      event={{
        slug: campaign.event.slug,
        title: campaign.event.title,
        startDate: campaign.event.startDate.toISOString(),
        isOnline: campaign.event.isOnline,
        venueName: campaign.event.venueName,
        city: campaign.event.city,
        organizerName: campaign.event.organizerName,
      }}
    />
  );
}
