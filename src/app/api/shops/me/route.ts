import { NextResponse } from "next/server";
import { getShopSession } from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";
import type { ShopDocument } from "@/types/print-queue";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export async function GET() {
  const firebaseConfigured = {
    client: isFirebaseClientConfigured(),
    admin: isFirebaseAdminConfigured(),
  };

  try {
    const session = await getShopSession();
    if (!session) {
      return NextResponse.json({
        authenticated: false,
        shop: null,
        firebaseConfigured,
      });
    }

    if (!firebaseConfigured.admin) {
      return NextResponse.json({
        authenticated: false,
        shop: null,
        firebaseConfigured,
      });
    }

    const db = getAdminDb();
    const doc = await db.collection("shops").doc(session.shopId).get();
    if (!doc.exists) {
      return NextResponse.json({
        authenticated: false,
        shop: null,
        firebaseConfigured,
      });
    }

    const data = doc.data()!;
    const shop: ShopDocument = {
      shopId: data.shopId || doc.id,
      name: data.name,
      ownerName: data.ownerName || undefined,
      address: data.address || undefined,
      phone: data.phone || undefined,
      pricingNote: data.pricingNote || undefined,
      isAcceptingJobs: data.isAcceptingJobs ?? true,
      nextTokenNumber: data.nextTokenNumber ?? 1,
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
    };

    return NextResponse.json({
      authenticated: true,
      shop,
      firebaseConfigured,
    });
  } catch (error) {
    console.error("Error fetching session shop:", error);
    return NextResponse.json(
      {
        authenticated: false,
        shop: null,
        firebaseConfigured,
      },
      { status: 200 }
    );
  }
}
