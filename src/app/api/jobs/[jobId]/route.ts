import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import {
  getAdminDb,
  isFirebaseAdminConfigured,
} from "@/lib/firebase/admin";
import { getShopSession } from "@/lib/auth/session";
import {
  deleteSupabaseUpload,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import type { PrintJobStatus } from "@/types/print-queue";

const ALLOWED_STATUSES: PrintJobStatus[] = [
  "pending",
  "queued",
  "printing",
  "printed",
  "completed",
  "cancelled",
];

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const { searchParams } = new URL(request.url);
    const shopId = searchParams.get("shopId");

    if (!shopId) {
      return NextResponse.json(
        { error: "shopId query parameter is required." },
        { status: 400 }
      );
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured." },
        { status: 503 }
      );
    }

    const db = getAdminDb();
    const doc = await db
      .collection("shops")
      .doc(shopId)
      .collection("jobs")
      .doc(jobId)
      .get();

    if (!doc.exists) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const d = doc.data()!;
    const ps = d.printSettings || {};
    const indexNumber = d.indexNumber ?? d.tokenNumber ?? 1;
    const indexCode = d.indexCode || d.tokenCode || `#${String(indexNumber).padStart(2, "0")}`;
    return NextResponse.json({
      job: {
        jobId: doc.id,
        shopId,
        indexNumber,
        indexCode,
        tokenNumber: indexNumber,
        tokenCode: indexCode,
        customerName: d.customerName,
        fileName: d.fileName,
        printSettings: ps,
        copies: ps.copies ?? d.copies ?? 1,
        colorMode: ps.colorMode ?? d.colorMode ?? "bw",
        sideMode: ps.sideMode ?? d.sideMode ?? "single",
        paperSize: ps.paperSize ?? d.paperSize ?? "A4",
        pageRange: ps.pageRange ?? d.pageRange ?? "All",
        status: d.status || "pending",
        createdAt: toIso(d.createdAt),
        updatedAt: toIso(d.updatedAt),
      },
    });
  } catch (error) {
    console.error("Error fetching job status:", error);
    return NextResponse.json(
      { error: "Failed to fetch job status." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const session = await getShopSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      shopId?: string;
      status?: PrintJobStatus;
    };

    const shopId = body.shopId || session.shopId;
    if (shopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!body.status || !ALLOWED_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "Invalid print job status." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const jobRef = db
      .collection("shops")
      .doc(shopId)
      .collection("jobs")
      .doc(jobId);

    const snap = await jobRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    await jobRef.update({
      status: body.status,
      updatedAt: Timestamp.now(),
    });

    return NextResponse.json({ ok: true, status: body.status });
  } catch (error) {
    console.error("Error updating print job:", error);
    return NextResponse.json(
      { error: "Failed to update print job." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const session = await getShopSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured." },
        { status: 503 }
      );
    }
    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Supabase Storage is not configured." },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const shopId = searchParams.get("shopId") || session.shopId;
    if (shopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const db = getAdminDb();
    const jobRef = db
      .collection("shops")
      .doc(shopId)
      .collection("jobs")
      .doc(jobId);

    const snap = await jobRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const storagePath = snap.data()?.storagePath as string | undefined;
    if (storagePath) {
      await deleteSupabaseUpload(storagePath);
    }

    await jobRef.delete();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error deleting print job:", error);
    return NextResponse.json(
      { error: "Failed to delete print job." },
      { status: 500 }
    );
  }
}
