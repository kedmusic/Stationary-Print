import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getShopSession, setShopSessionCookie } from "@/lib/auth/session";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  try {
    const { shopId } = await context.params;
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured.", code: "FIREBASE_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    const db = getAdminDb();
    const snap = await db.collection("shops").doc(shopId).get();

    if (!snap.exists) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    const data = snap.data()!;
    return NextResponse.json({
      shop: {
        shopId: data.shopId || snap.id,
        name: data.name,
        ownerName: data.ownerName || undefined,
        address: data.address || undefined,
        phone: data.phone || undefined,
        pricingNote: data.pricingNote || undefined,
        isAcceptingJobs: data.isAcceptingJobs ?? true,
        nextTokenNumber: data.nextTokenNumber ?? 1,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      },
    });
  } catch (error) {
    console.error("Error reading shop:", error);
    return NextResponse.json(
      { error: "Failed to load shop details." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  try {
    const { shopId } = await context.params;
    const session = await getShopSession();
    if (!session || session.shopId !== shopId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      name?: string;
      ownerName?: string;
      address?: string;
      phone?: string;
      pricingNote?: string;
      isAcceptingJobs?: boolean;
    };

    const updates: Record<string, unknown> = {
      updatedAt: Timestamp.now(),
    };

    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.name = body.name.trim().slice(0, 80);
    }
    if (typeof body.ownerName === "string") {
      updates.ownerName = body.ownerName.trim() || null;
    }
    if (typeof body.address === "string") {
      updates.address = body.address.trim() || null;
    }
    if (typeof body.phone === "string") {
      updates.phone = body.phone.trim() || null;
    }
    if (typeof body.pricingNote === "string") {
      updates.pricingNote = body.pricingNote.trim() || null;
    }
    if (typeof body.isAcceptingJobs === "boolean") {
      updates.isAcceptingJobs = body.isAcceptingJobs;
    }

    const db = getAdminDb();
    const ref = db.collection("shops").doc(shopId);
    await ref.update(updates);
    const updatedSnap = await ref.get();
    const data = updatedSnap.data()!;

    if (typeof updates.name === "string") {
      await setShopSessionCookie(shopId, updates.name);
    }

    return NextResponse.json({
      shop: {
        shopId: data.shopId || shopId,
        name: data.name,
        ownerName: data.ownerName || undefined,
        address: data.address || undefined,
        phone: data.phone || undefined,
        pricingNote: data.pricingNote || undefined,
        isAcceptingJobs: data.isAcceptingJobs ?? true,
        nextTokenNumber: data.nextTokenNumber ?? 1,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      },
    });
  } catch (error) {
    console.error("Error updating shop:", error);
    return NextResponse.json(
      { error: "Failed to update shop settings." },
      { status: 500 }
    );
  }
}
