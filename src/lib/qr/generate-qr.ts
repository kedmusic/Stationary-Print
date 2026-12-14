import QRCode from "qrcode";

export function getCanonicalUploadUrl(shopId: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  const normalizedBase = base.replace(/\/+$/, "");
  return `${normalizedBase}/upload/${encodeURIComponent(shopId)}`;
}

export async function generateShopQrDataUrl(
  uploadUrl: string,
  size = 512
): Promise<string> {
  return QRCode.toDataURL(uploadUrl, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

export async function generateShopQrSvg(uploadUrl: string): Promise<string> {
  return QRCode.toString(uploadUrl, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}
