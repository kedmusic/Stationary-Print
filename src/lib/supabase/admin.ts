import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_STORAGE_BUCKET } from "@/lib/supabase/constants";

let client: ReturnType<typeof createClient> | null = null;

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getSupabaseAdmin(): ReturnType<typeof createClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  if (!client) {
    client = createClient(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return client;
}

export async function deleteSupabaseUpload(storagePath: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .storage.from(SUPABASE_STORAGE_BUCKET)
    .remove([storagePath]);
  if (error) {
    throw new Error(`Could not delete uploaded file: ${error.message}`);
  }
}
