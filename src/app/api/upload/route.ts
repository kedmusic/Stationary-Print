import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { isSupabaseClientConfigured } from "@/lib/supabase/client";
import { SUPABASE_STORAGE_BUCKET } from "@/lib/supabase/constants";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function POST(request: Request) {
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
    if (!isSupabaseClientConfigured()) {
      return NextResponse.json(
        { error: "Supabase browser configuration is missing." },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      shopId?: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
    };
    const shopId = (body.shopId || "").trim();

    if (!/^[a-z0-9-]{1,60}$/i.test(shopId)) {
      return NextResponse.json(
        { error: "A valid shopId is required." },
        { status: 400 }
      );
    }

    const fileName = (body.fileName || "").trim();
    const fileSize = Number(body.fileSize);
    if (!fileName) {
      return NextResponse.json(
        { error: "fileName is required." },
        { status: 400 }
      );
    }
    const fileType = (body.fileType || "").toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(fileType)) {
      return NextResponse.json(
        { error: "Unsupported file type." },
        { status: 400 }
      );
    }
    if (
      !Number.isFinite(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_FILE_SIZE_BYTES
    ) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 25 MB." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const shopSnap = await db.collection("shops").doc(shopId).get();
    if (!shopSnap.exists) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }
    if (shopSnap.data()?.isAcceptingJobs === false) {
      return NextResponse.json(
        { error: "Shop is currently paused for new print jobs." },
        { status: 409 }
      );
    }

    const safeFileName =
      fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "upload";
    const timestamp = Date.now();
    const storagePath = `shops/${shopId}/uploads/${timestamp}-${crypto.randomUUID()}-${safeFileName}`;

    const { data, error } = await getSupabaseAdmin()
      .storage.from(SUPABASE_STORAGE_BUCKET)
      .createSignedUploadUrl(storagePath);
    if (error) {
      throw new Error(`Could not create secure upload URL: ${error.message}`);
    }

    return NextResponse.json({
      storagePath,
      uploadToken: data.token,
      fileName,
      fileType,
      fileSize,
    });
  } catch (error) {
    console.error("Error creating Supabase upload token:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to upload file.",
      },
      { status: 500 }
    );
  }
}
