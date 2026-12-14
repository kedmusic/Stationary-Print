import { NextResponse } from "next/server";
import { clearShopSessionCookie } from "@/lib/auth/session";

export async function POST() {
  await clearShopSessionCookie();
  return NextResponse.json({ ok: true });
}
