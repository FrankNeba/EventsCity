import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { OrgWorkspaceClient } from "@/components/OrgWorkspaceClient";
import { ArrowLeft, Building2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OrganizationWorkspacePage(props: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await props.params;

  const membership = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId: id, userId: user.id },
    },
  });

  if (!membership) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-10">
        <div className="w-full rounded-3xl bg-white border border-orange-200 p-8 sm:p-12 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600">
            <Building2 className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Organization Not Found or Access Denied
          </h1>
          <p className="text-sm text-slate-600 max-w-xl">
            You do not have membership access to this organization workspace, or the organization has been deleted.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Studio
          </Link>
        </div>
      </div>
    );
  }

  const organization = await prisma.organization.findUnique({
    where: { id },
    include: {
      members: {
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      },
      invites: {
        orderBy: { createdAt: "desc" },
      },
      events: {
        orderBy: { startDate: "desc" },
        include: {
          _count: {
            select: { rsvps: true, campaigns: true },
          },
        },
      },
    },
  });

  if (!organization) {
    redirect("/dashboard");
  }

  const serializedOrg = {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    description: organization.description,
    logoUrl: organization.logoUrl,
    brandColor: organization.brandColor,
    secondaryColor: organization.secondaryColor,
    websiteUrl: organization.websiteUrl,
    subdomainActive: organization.subdomainActive,
    createdAt: organization.createdAt.toISOString(),
    members: organization.members.map((m) => ({
      id: m.id,
      role: m.role,
      createdAt: m.createdAt.toISOString(),
      user: m.user,
    })),
    invites: organization.invites.map((inv) => ({
      id: inv.id,
      email: inv.email,
      role: inv.role,
      status: inv.status,
      createdAt: inv.createdAt.toISOString(),
    })),
    events: organization.events.map((ev) => ({
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      category: ev.category,
      location: ev.isOnline
        ? "Online Event"
        : [ev.venueName, ev.city, ev.country].filter(Boolean).join(", ") || "Location TBA",
      startDate: ev.startDate.toISOString(),
      endDate: ev.endDate ? ev.endDate.toISOString() : null,
      status: ev.status,
      coverImageUrl: ev.coverImageUrl,
      accentColor: ev.accentColor,
      isFree: ev.isFree,
      ticketPrice: ev.ticketPrice,
      currency: ev.currency,
      planCode: ev.planCode,
      capacity: ev.capacity,
      registrationsCount: ev._count.rsvps,
      campaignsCount: ev._count.campaigns,
    })),
  };

  return (
    <OrgWorkspaceClient
      organization={serializedOrg}
      currentUserId={user.id}
      currentRole={membership.role}
    />
  );
}
