import { redirect } from "next/navigation";
import { getShopSession } from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { ShopDashboardClient } from "@/components/ShopDashboardClient";
import type { ShopDocument } from "@/types/print-queue";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export default async function ShopDashboardByIdPage(props: {
  params: Promise<{ shopId: string }>;
}) {
  const { shopId } = await props.params;
  const session = await getShopSession();

  if (!session) {
    redirect("/auth");
  }

  if (session.shopId !== shopId) {
    redirect(`/dashboard/${session.shopId}`);
  }

  let shop: ShopDocument | null = null;

  if (isFirebaseAdminConfigured()) {
    try {
      const db = getAdminDb();
      const doc = await db.collection("shops").doc(shopId).get();
      if (doc.exists) {
        const d = doc.data()!;
        shop = {
          shopId: d.shopId || doc.id,
          name: d.name,
          ownerName: d.ownerName || undefined,
          address: d.address || undefined,
          phone: d.phone || undefined,
          pricingNote: d.pricingNote || undefined,
          isAcceptingJobs: d.isAcceptingJobs ?? true,
          nextTokenNumber: d.nextTokenNumber ?? 1,
          dailyCounterDate: d.dailyCounterDate || undefined,
          dailyCounterValue: d.dailyCounterValue ?? undefined,
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
        };
      }
    } catch (err) {
      console.error("Failed to fetch shop on dashboard/[shopId]:", err);
    }
  }

  if (!shop) {
    redirect("/auth");
  }

  return <ShopDashboardClient initialShop={shop} />;
}
