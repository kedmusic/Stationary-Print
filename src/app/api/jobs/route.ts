import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getShopSession } from "@/lib/auth/session";
import {
  deleteSupabaseUpload,
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  SIGNED_DOWNLOAD_TTL_SECONDS,
  SUPABASE_STORAGE_BUCKET,
} from "@/lib/supabase/constants";
import { formatIndexCode, getTodayDateKey } from "@/lib/utils/slug";
import type {
  ImagePrepColorMode,
  PaperSize,
  PrintColorMode,
  PrintJobDocument,
  PrintSettings,
  PrintSideMode,
} from "@/types/print-queue";

function toIso(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export async function GET(request: Request) {
  try {
    const session = await getShopSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const shopId = searchParams.get("shopId") || session.shopId;
    if (shopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured." },
        { status: 503 }
      );
    }

    const cutoffTimestamp = Timestamp.fromDate(
      new Date(Date.now() - 24 * 60 * 60 * 1000)
    );
    const db = getAdminDb();
    const snapshot = await db
      .collection("shops")
      .doc(shopId)
      .collection("jobs")
      .where("createdAt", ">", cutoffTimestamp)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const jobs: PrintJobDocument[] = snapshot.docs.map((doc) => {
      const d = doc.data();
      const ps = (d.printSettings || {}) as Partial<PrintSettings>;
      const indexNumber = Number(d.indexNumber ?? d.tokenNumber ?? 1);
      const indexCode = d.indexCode || d.tokenCode || formatIndexCode(indexNumber);
      const copies = Number(ps.copies ?? d.copies ?? 1);
      const colorMode = (ps.colorMode ?? d.colorMode ?? "bw") as PrintColorMode;
      const sideMode = (ps.sideMode ?? d.sideMode ?? "single") as PrintSideMode;
      const paperSize = (ps.paperSize ?? d.paperSize ?? "A4") as PaperSize;
      const pageRange = ps.pageRange || d.pageRange || "All";
      const notes = ps.notes || d.notes || undefined;

      return {
        jobId: doc.id,
        shopId,
        indexNumber,
        indexCode,
        dailyDate: d.dailyDate || undefined,
        tokenNumber: indexNumber,
        tokenCode: indexCode,
        customerName: d.customerName || "Walk-in Customer",
        customerPhone: d.customerPhone || undefined,
        fileName: d.fileName,
        fileType: d.fileType || "application/octet-stream",
        fileSize: d.fileSize || 0,
        storagePath: d.storagePath,
        downloadUrl: d.downloadUrl,
        printSettings: {
          copies,
          colorMode,
          sideMode,
          paperSize,
          pageRange,
          notes,
          imagePrep: ps.imagePrep,
        },
        copies,
        colorMode,
        sideMode,
        paperSize,
        pageRange,
        notes,
        status: d.status || "pending",
        createdAt: toIso(d.createdAt),
        updatedAt: toIso(d.updatedAt),
      };
    });

    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Error listing print jobs:", error);
    return NextResponse.json(
      { error: "Failed to fetch print jobs." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let pendingStoragePath: string | null = null;

  try {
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

    const body = (await request.json()) as {
      shopId?: string;
      customerName?: string;
      customerPhone?: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
      storagePath?: string;
      printSettings?: Partial<PrintSettings>;
      copies?: number;
      colorMode?: PrintColorMode;
      sideMode?: PrintSideMode;
      paperSize?: PaperSize;
      pageRange?: string;
      notes?: string;
    };

    const shopId = (body.shopId || "").trim();
    const customerName = (body.customerName || "").trim() || "Walk-in Customer";
    const fileName = (body.fileName || "").trim();
    const storagePath = (body.storagePath || "").trim();

    if (!/^[a-z0-9-]{1,60}$/i.test(shopId)) {
      return NextResponse.json({ error: "Invalid shopId." }, { status: 400 });
    }

    if (!fileName || !storagePath) {
      return NextResponse.json(
        { error: "Missing required print job fields." },
        { status: 400 }
      );
    }

    const expectedStoragePrefix = `shops/${shopId}/uploads/`;
    const storedFileName = storagePath.startsWith(expectedStoragePrefix)
      ? storagePath.slice(expectedStoragePrefix.length)
      : "";
    if (
      !/^[a-zA-Z0-9._-]{1,200}$/.test(storedFileName) ||
      storedFileName === "." ||
      storedFileName === ".."
    ) {
      return NextResponse.json(
        { error: "The uploaded file path does not match the shop." },
        { status: 400 }
      );
    }

    pendingStoragePath = storagePath;
    const { data: signedUrlData, error: signedUrlError } =
      await getSupabaseAdmin()
        .storage.from(SUPABASE_STORAGE_BUCKET)
        .createSignedUrl(storagePath, SIGNED_DOWNLOAD_TTL_SECONDS);
    if (signedUrlError) {
      throw new Error(
        `Could not create a signed download URL: ${signedUrlError.message}`
      );
    }
    const downloadUrl = signedUrlData.signedUrl;

    const psInput = body.printSettings || {};
    const copies = Math.min(
      Math.max(Number(psInput.copies ?? body.copies) || 1, 1),
      99
    );
    const rawColor = psInput.colorMode ?? body.colorMode;
    const colorMode: PrintColorMode = rawColor === "color" ? "color" : "bw";
    const rawSide = psInput.sideMode ?? body.sideMode;
    const sideMode: PrintSideMode = rawSide === "double" ? "double" : "single";
    const allowedPaperSizes: PaperSize[] = ["A4", "Letter", "Legal", "A3"];
    const rawPaper = psInput.paperSize ?? body.paperSize;
    const paperSize: PaperSize = allowedPaperSizes.includes(
      rawPaper as PaperSize
    )
      ? (rawPaper as PaperSize)
      : "A4";
    const pageRange =
      (psInput.pageRange ?? body.pageRange ?? "All").trim().slice(0, 40) ||
      "All";
    const notes =
      (psInput.notes ?? body.notes ?? "").trim().slice(0, 300) || undefined;

    const imagePrep = psInput.imagePrep
      ? {
          rotationDeg: Number(psInput.imagePrep.rotationDeg) || 0,
          wasCropped: Boolean(psInput.imagePrep.wasCropped),
          colorFilter: (psInput.imagePrep.colorFilter === "bw-contrast"
            ? "bw-contrast"
            : "original") as ImagePrepColorMode,
        }
      : undefined;

    const printSettings: PrintSettings = {
      copies,
      colorMode,
      sideMode,
      paperSize,
      pageRange,
      ...(notes ? { notes } : {}),
      ...(imagePrep ? { imagePrep } : {}),
    };

    const db = getAdminDb();
    const shopRef = db.collection("shops").doc(shopId);
    const jobCollectionRef = shopRef.collection("jobs");
    const jobRef = jobCollectionRef.doc();

    const todayKey = getTodayDateKey();

    const createdJob = await db.runTransaction(async (tx) => {
      const shopSnap = await tx.get(shopRef);
      if (!shopSnap.exists) {
        throw new Error("SHOP_NOT_FOUND");
      }

      const shopData = shopSnap.data()!;
      if (shopData.isAcceptingJobs === false) {
        throw new Error("SHOP_PAUSED");
      }

      // Daily Index Number starting at #01, resetting each day
      const lastDate = shopData.dailyCounterDate as string | undefined;
      const lastValue = Number(shopData.dailyCounterValue || 0);
      const indexNumber = lastDate === todayKey ? lastValue + 1 : 1;
      const indexCode = formatIndexCode(indexNumber);

      const now = Timestamp.now();
      const isoNow = now.toDate().toISOString();

      tx.update(shopRef, {
        dailyCounterDate: todayKey,
        dailyCounterValue: indexNumber,
        nextTokenNumber: indexNumber + 1,
        updatedAt: now,
      });

      const jobPayload = {
        jobId: jobRef.id,
        shopId,
        indexNumber,
        indexCode,
        dailyDate: todayKey,
        tokenNumber: indexNumber,
        tokenCode: indexCode,
        customerName: customerName.slice(0, 60),
        customerPhone: (body.customerPhone || "").trim().slice(0, 24) || null,
        fileName: fileName.slice(0, 180),
        fileType: (body.fileType || "application/octet-stream").slice(0, 120),
        fileSize: Number(body.fileSize) || 0,
        storagePath,
        downloadUrl,
        printSettings,
        copies,
        colorMode,
        sideMode,
        paperSize,
        pageRange,
        notes: notes || null,
        status: "pending" as const,
        createdAt: now,
        updatedAt: now,
      };

      tx.set(jobRef, jobPayload);

      const responseJob: PrintJobDocument = {
        ...jobPayload,
        customerPhone: jobPayload.customerPhone || undefined,
        notes,
        createdAt: isoNow,
        updatedAt: isoNow,
      };

      return responseJob;
    });

    pendingStoragePath = null;
    return NextResponse.json({ job: createdJob }, { status: 201 });
  } catch (error) {
    if (pendingStoragePath) {
      try {
        await deleteSupabaseUpload(pendingStoragePath);
      } catch (cleanupError) {
        console.error("Could not remove unrecorded upload:", cleanupError);
      }
    }
    if (error instanceof Error && error.message === "SHOP_NOT_FOUND") {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "SHOP_PAUSED") {
      return NextResponse.json(
        { error: "This shop has temporarily paused new print uploads." },
        { status: 409 }
      );
    }
    console.error("Error creating print job:", error);
    return NextResponse.json(
      { error: "Failed to submit print job." },
      { status: 500 }
    );
  }
}
