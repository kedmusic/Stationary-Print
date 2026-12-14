import { redirect } from "next/navigation";
import { getShopSession } from "@/lib/auth/session";

export default async function DashboardRedirectPage() {
  const session = await getShopSession();
  if (!session) {
    redirect("/auth");
  }

  redirect(`/dashboard/${session.shopId}`);
}
