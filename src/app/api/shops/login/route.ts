import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { setShopSessionCookie, verifyPin } from "@/lib/auth/session";
import { slugifyShopName } from "@/lib/utils/slug";
import type { ShopDocument } from "@/types/print-queue";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          error:
            "Firebase Admin SDK is not configured. Please fill in your credentials in .env.local.",
          code: "FIREBASE_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      shopIdentifier?: string;
      pin?: string;
    };

    const identifier = (body.shopIdentifier || "").trim();
    const pin = (body.pin || "").trim();

    if (!identifier) {
      return NextResponse.json(
        { error: "Please enter your Shop ID or Shop Name." },
        { status: 400 }
      );
    }

    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "Please enter your 4 to 6 digit Shopkeeper PIN." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const slugCandidate = slugifyShopName(identifier);
    let shopDoc = await db.collection("shops").doc(identifier).get();

    if (!shopDoc.exists && slugCandidate !== identifier) {
      shopDoc = await db.collection("shops").doc(slugCandidate).get();
    }

    if (!shopDoc.exists) {
      const byName = await db
        .collection("shops")
        .where("name", "==", identifier)
        .limit(1)
        .get();
      if (!byName.empty) {
        shopDoc = byName.docs[0];
      }
    }

    if (!shopDoc.exists) {
      return NextResponse.json(
        { error: "No shop found with that Shop ID or Shop Name." },
        { status: 404 }
      );
    }

    const data = shopDoc.data();
    if (!data || typeof data.pinHash !== "string") {
      return NextResponse.json(
        { error: "Shop authentication record is invalid." },
        { status: 500 }
      );
    }

    if (!verifyPin(pin, data.pinHash)) {
      return NextResponse.json(
        { error: "Incorrect Shopkeeper PIN." },
        { status: 401 }
      );
    }

    const shop: ShopDocument = {
      shopId: data.shopId || shopDoc.id,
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

    await setShopSessionCookie(shop.shopId, shop.name);

    return NextResponse.json({ shop });
  } catch (error) {
    console.error("Error logging into shop:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to sign in.",
      },
      { status: 500 }
    );
  }
}
