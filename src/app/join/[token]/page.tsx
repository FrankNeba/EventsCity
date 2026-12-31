import { OnlineJoinClient } from "@/components/OnlineJoinClient";

export const dynamic = "force-dynamic";

export default async function OnlineJoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <OnlineJoinClient token={token} />;
}
