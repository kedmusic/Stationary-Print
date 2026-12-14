import crypto from "crypto";

/**
 * Converts a Shop Name into a clean, permanent, URL-friendly slug.
 */
export function slugifyShopName(shopName: string): string {
  const base = shopName
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42)
    .replace(/-+$/g, "");

  return base || "print-shop";
}

/**
 * Appends a short random suffix when a base slug is taken.
 */
export function buildUniqueSlugCandidate(baseSlug: string, attempt: number): string {
  if (attempt === 0) {
    return baseSlug;
  }
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${baseSlug}-${suffix}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const val = bytes / Math.pow(1024, idx);
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function formatIndexCode(indexNumber: number): string {
  return `#${String(Math.max(1, indexNumber)).padStart(2, "0")}`;
}

export function formatTokenCode(tokenNumber: number): string {
  return formatIndexCode(tokenNumber);
}

export function getTodayDateKey(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
}
