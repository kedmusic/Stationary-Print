import Link from "next/link";
import { AlertTriangle, Store } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CustomerUploadClient } from "@/components/CustomerUploadClient";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { ShopDocument } from "@/types/print-queue";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export default async function UploadShopPage(props: {
  params: Promise<{ shopId: string }>;
}) {
  const { shopId } = await props.params;

  if (!isFirebaseAdminConfigured()) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
            <h1 className="mt-3 text-xl font-extrabold text-slate-900">
              Firebase Setup Required
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Configure your Firebase keys in{" "}
              <code className="font-mono-code bg-slate-100 px-1.5 py-0.5 rounded">
                .env.local
              </code>{" "}
              to load shop{" "}
              <code className="font-mono-code font-bold">{shopId}</code>.
            </p>
          </div>
        </main>
      </div>
    );
  }

  let shop: ShopDocument | null = null;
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
        createdAt: toIso(d.createdAt),
        updatedAt: toIso(d.updatedAt),
      };
    }
  } catch (err) {
    console.error("Error loading upload shop:", err);
  }

  if (!shop) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <Store className="mx-auto h-10 w-10 text-slate-400" />
            <h1 className="mt-3 text-xl font-extrabold text-slate-900">
              Print Shop Not Found
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              We couldn&apos;t find an active stationery shop at{" "}
              <code className="font-mono-code text-slate-800">
                /upload/{shopId}
              </code>
              .
            </p>
            <Link
              href="/auth"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Register This Shop
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fbfbf8]">
      <Navbar shopName={shop.name} shopId={shop.shopId} />
      <main className="flex-1">
        <CustomerUploadClient shop={shop} />
      </main>
    </div>
  );
}
