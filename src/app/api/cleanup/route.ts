import crypto from "crypto";
import { NextResponse } from "next/server";
import { Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  deleteSupabaseUpload,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const BATCH_LIMIT = 250;

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret || secret.startsWith("replace-with-")) {
    return false;
  }

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (timingSafeEquals(token, secret)) return true;
  }

  const cronHeader = (request.headers.get("x-cron-secret") || "").trim();
  if (cronHeader && timingSafeEquals(cronHeader, secret)) {
    return true;
  }

  return false;
}

async function queryExpiredJobsAcrossShops(cutoffTimestamp: Timestamp) {
  const db = getAdminDb();

  try {
    const cgSnap = await db
      .collectionGroup("jobs")
      .where("createdAt", "<=", cutoffTimestamp)
      .limit(BATCH_LIMIT)
      .get();
    return cgSnap.docs;
  } catch (err) {
    // Fallback if collectionGroup single-field index is not yet enabled in Firestore
    console.warn(
      "collectionGroup('jobs') query fell back to per-shop scan:",
      err instanceof Error ? err.message : err
    );

    const shopsSnap = await db.collection("shops").select().get();
    const expiredDocs: QueryDocumentSnapshot[] = [];

    for (const shopDoc of shopsSnap.docs) {
      if (expiredDocs.length >= BATCH_LIMIT) break;
      const remaining = BATCH_LIMIT - expiredDocs.length;
      const jobsSnap = await shopDoc.ref
        .collection("jobs")
        .where("createdAt", "<=", cutoffTimestamp)
        .limit(remaining)
        .get();
      expiredDocs.push(...jobsSnap.docs);
    }

    return expiredDocs;
  }
}

async function runCleanup(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { error: "Unauthorized cron invocation." },
      { status: 401 }
    );
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error: "Firebase Admin SDK is not configured.",
        code: "FIREBASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured." },
      { status: 503 }
    );
  }

  try {
    const cutoffDate = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);
    const cutoffTimestamp = Timestamp.fromDate(cutoffDate);
    const expiredDocs = await queryExpiredJobsAcrossShops(cutoffTimestamp);

    let deletedJobs = 0;
    let deletedFiles = 0;
    const errors: Array<{ jobId: string; message: string }> = [];

    for (const jobDoc of expiredDocs) {
      const data = jobDoc.data();
      const storagePath = data.storagePath as string | undefined;

      try {
        if (storagePath) {
          await deleteSupabaseUpload(storagePath);
          deletedFiles += 1;
        }
        await jobDoc.ref.delete();
        deletedJobs += 1;
      } catch (err) {
        errors.push({
          jobId: jobDoc.id,
          message: err instanceof Error ? err.message : "Cleanup failed",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      cutoffIso: cutoffDate.toISOString(),
      scannedExpired: expiredDocs.length,
      deletedJobs,
      deletedFiles,
      errors,
    });
  } catch (error) {
    console.error("Error executing 24h cleanup:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Cleanup job failed.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return runCleanup(request);
}

export async function POST(request: Request) {
  return runCleanup(request);
}
