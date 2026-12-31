import Link from "next/link";
import { Award, Calendar, CheckCircle2, ShieldAlert, UserCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = code.trim().toUpperCase();

  const ticket = await prisma.ticket.findUnique({
    where: { certificateCode: cleanCode },
    include: {
      event: {
        select: {
          title: true,
          slug: true,
          startDate: true,
          organizerName: true,
        },
      },
    },
  });

  if (!ticket || !ticket.checkedInAt) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-black text-slate-900">Certificate Not Found</h1>
        <p className="text-sm text-slate-600">
          No verified certificate matches code <span className="font-mono font-bold">{cleanCode}</span>.
        </p>
        <Link
          href="/events"
          className="inline-flex px-5 py-2.5 rounded-xl bg-sage-700 text-white text-sm font-bold"
        >
          Browse EventsCity
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="rounded-3xl bg-white border-2 border-emerald-300 shadow-md overflow-hidden">
        <div className="bg-emerald-700 text-white p-6 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-200" />
          <div className="text-xs font-black uppercase tracking-wider text-emerald-200">
            Verified Attendance Certificate
          </div>
          <h1 className="text-2xl font-black">{ticket.holderName}</h1>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
            <div className="flex items-start gap-2.5">
              <Award className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">Event</div>
                <div className="font-extrabold text-slate-900">{ticket.event.title}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">Event Date</div>
                <div className="font-bold text-slate-800">
                  {ticket.event.startDate.toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Verified Check-In
                </div>
                <div className="font-bold text-slate-800">
                  {ticket.checkedInAt.toLocaleString()} ({ticket.checkInGate || "Verified Gate"})
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>
              Organized by <strong className="text-slate-800">{ticket.event.organizerName}</strong>
            </span>
            <span className="font-mono font-bold text-emerald-800">{ticket.certificateCode}</span>
          </div>

          <Link
            href={`/events/${ticket.event.slug}`}
            className="block w-full text-center py-3 rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-sm font-black"
          >
            View Event Page
          </Link>
        </div>
      </div>
    </div>
  );
}
