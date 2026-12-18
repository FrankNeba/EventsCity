import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { CreateEventClient } from "@/components/CreateEventClient";

export const dynamic = "force-dynamic";

export default async function CreateEventPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/create");
  }
  return <CreateEventClient />;
}
