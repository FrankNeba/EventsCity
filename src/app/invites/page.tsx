import { InvitesClient } from "@/components/InvitesClient";

export const dynamic = "force-dynamic";

export default async function InvitesPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const sp = await searchParams;
  return <InvitesClient token={sp.token} />;
}
