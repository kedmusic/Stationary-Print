import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { hashPin, setShopSessionCookie } from "@/lib/auth/session";
import { buildUniqueSlugCandidate, slugifyShopName } from "@/lib/utils/slug";
import type { ShopDocument } from "@/types/print-queue";

export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          error:
            "Firebase Admin SDK is not configured. Please fill in FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in .env.local.",
          code: "FIREBASE_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      shopName?: string;
      pin?: string;
      ownerName?: string;
      phone?: string;
      address?: string;
      pricingNote?: string;
    };

    const shopName = (body.shopName || "").trim();
    const pin = (body.pin || "").trim();
    const ownerName = (body.ownerName || "").trim();
    const phone = (body.phone || "").trim();
    const address = (body.address || "").trim();
    const pricingNote = (body.pricingNote || "").trim();

    if (shopName.length < 2 || shopName.length > 80) {
      return NextResponse.json(
        { error: "Shop Name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "Shopkeeper PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const baseSlug = slugifyShopName(shopName);
    const pinHash = hashPin(pin);

    let createdShop: ShopDocument | null = null;

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidateId = buildUniqueSlugCandidate(baseSlug, attempt);
      const shopRef = db.collection("shops").doc(candidateId);

      const claimed = await db.runTransaction(async (tx) => {
        const snap = await tx.get(shopRef);
        if (snap.exists) {
          return null;
        }

        const now = Timestamp.now();
        const isoNow = now.toDate().toISOString();

        tx.set(shopRef, {
          shopId: candidateId,
          name: shopName,
          ownerName: ownerName || null,
          phone: phone || null,
          address: address || null,
          pricingNote: pricingNote || null,
          pinHash,
          isAcceptingJobs: true,
          nextTokenNumber: 1,
          createdAt: now,
          updatedAt: now,
        });

        const doc: ShopDocument = {
          shopId: candidateId,
          name: shopName,
          ownerName: ownerName || undefined,
          phone: phone || undefined,
          address: address || undefined,
          pricingNote: pricingNote || undefined,
          isAcceptingJobs: true,
          nextTokenNumber: 1,
          createdAt: isoNow,
          updatedAt: isoNow,
        };
        return doc;
      });

      if (claimed) {
        createdShop = claimed;
        break;
      }
    }

    if (!createdShop) {
      return NextResponse.json(
        { error: "Could not allocate a unique shop ID. Please try again." },
        { status: 409 }
      );
    }

    await setShopSessionCookie(createdShop.shopId, createdShop.name);

    return NextResponse.json(
      {
        shop: createdShop,
        uploadPath: `/upload/${createdShop.shopId}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error registering shop:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to register shop.",
      },
      { status: 500 }
    );
  }
}
