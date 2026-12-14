import { NextResponse } from "next/server";
import { getShopSession } from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { SUPABASE_STORAGE_BUCKET } from "@/lib/supabase/constants";

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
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
    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Supabase Storage is not configured." },
        { status: 503 }
      );
    }

    const db = getAdminDb();
    const snap = await db
      .collection("shops")
      .doc(shopId)
      .collection("jobs")
      .doc(jobId)
      .get();

    if (!snap.exists) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const data = snap.data()!;
    const storagePath = data.storagePath as string | undefined;
    const contentType =
      (data.fileType as string | undefined) || "application/octet-stream";

    if (!storagePath) {
      return NextResponse.json(
        { error: "File could not be retrieved." },
        { status: 404 }
      );
    }

    const { data: fileBlob, error: downloadError } = await getSupabaseAdmin()
      .storage.from(SUPABASE_STORAGE_BUCKET)
      .download(storagePath);
    if (downloadError) {
      throw new Error(`Could not download file from Supabase: ${downloadError.message}`);
    }
    const fileBuffer = Buffer.from(await fileBlob.arrayBuffer());

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Error streaming job file for direct print:", error);
    return NextResponse.json(
      { error: "Failed to load file for printing." },
      { status: 500 }
    );
  }
}
