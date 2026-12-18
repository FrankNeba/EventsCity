import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ShieldCheck, ExternalLink, Users, Calendar, Megaphone, Layers } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const [usersCount, orgsCount, eventsCount, rsvpsCount, campaignsCount, recentEvents, recentLogs] =
    await Promise.all([
      prisma.user.count(),
      prisma.organization.count(),
      prisma.eventFlyer.count(),
      prisma.rsvp.count(),
      prisma.campaign.count(),
      prisma.eventFlyer.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { _count: { select: { rsvps: true, campaigns: true } } },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          actor: { select: { name: true, email: true } },
          event: { select: { title: true } },
        },
      }),
    ]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 text-slate-950 px-3 py-1 text-xs font-black uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            Platform Administration
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black">
            EventsCity System Overview &amp; Audit Console
          </h1>
        </div>
        <Link
          href="/dashboard"
          className="px-4 py-2.5 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-bold"
        >
          Back to Workspace
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sage-700" /> Users
          </div>
          <div className="mt-1 text-3xl font-black text-slate-900">{usersCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-sage-700" /> Organizations
          </div>
          <div className="mt-1 text-3xl font-black text-sage-700">{orgsCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-sage-700" /> Events
          </div>
          <div className="mt-1 text-3xl font-black text-sage-800">{eventsCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500">Registrations</div>
          <div className="mt-1 text-3xl font-black text-sage-600">{rsvpsCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-orange-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-orange-600" /> Campaigns
          </div>
          <div className="mt-1 text-3xl font-black text-orange-600">{campaignsCount}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">Recent Events Across Platform</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-orange-200 text-xs font-bold uppercase text-slate-500">
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">RSVPs</th>
                  <th className="py-2">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-100">
                {recentEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{ev.title}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-full bg-orange-100 text-sage-950 px-2 py-0.5 text-[11px] font-bold">
                        {ev.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-bold">{ev._count.rsvps}</td>
                    <td className="py-2.5">
                      <Link
                        href={`/events/${ev.slug}`}
                        className="inline-flex items-center gap-1 text-sage-800 font-bold hover:underline"
                      >
                        View <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-orange-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900">Platform Audit Trail</h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-orange-100 bg-orange-50/40 px-3 py-2 text-xs"
              >
                <div className="font-mono font-bold text-sage-900">{log.action}</div>
                <div className="text-slate-600 mt-0.5">
                  {log.actor?.name || "System"} • {log.event?.title || log.target}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
