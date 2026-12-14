"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  ShieldCheck,
} from "lucide-react";
import {
  generateShopQrDataUrl,
  getCanonicalUploadUrl,
} from "@/lib/qr/generate-qr";

interface QrStandeeCardProps {
  shopId: string;
  shopName: string;
  address?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = "";
  let y = startY;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, centerX, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

export function QrStandeeCard({
  shopId,
  shopName,
  address,
}: QrStandeeCardProps) {
  const [uploadUrl, setUploadUrl] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const url = getCanonicalUploadUrl(shopId);
    setUploadUrl(url);
    generateShopQrDataUrl(url, 640)
      .then(setQrDataUrl)
      .catch((err) => console.error("Failed to generate QR code:", err));
  }, [shopId]);

  async function handleCopyUrl() {
    if (!uploadUrl) return;
    try {
      await navigator.clipboard.writeText(uploadUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleDownloadStandee() {
    if (!uploadUrl || downloading) return;
    setDownloading(true);
    try {
      const highResQrUrl = await generateShopQrDataUrl(uploadUrl, 900);
      const [logoImg, qrImg] = await Promise.all([
        loadImage("/assets/brand-logo.svg"),
        loadImage(highResQrUrl),
      ]);

      const width = 1200;
      const height = 1680;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Outer print-safe white card background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      // Subtle paper border
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 36);
      ctx.stroke();

      // Top cobalt header band
      ctx.save();
      drawRoundedRect(ctx, 36, 36, width - 72, 270, 36);
      ctx.clip();
      const grad = ctx.createLinearGradient(0, 36, width, 306);
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(1, "#1e3a8a");
      ctx.fillStyle = grad;
      ctx.fillRect(36, 36, width - 72, 270);
      ctx.restore();

      // White pill badge behind brand logo
      ctx.fillStyle = "#ffffff";
      drawRoundedRect(ctx, width / 2 - 190, 74, 380, 145, 22);
      ctx.fill();

      const logoAspect = logoImg.width / logoImg.height || 1672 / 941;
      const targetLogoH = 115;
      const targetLogoW = targetLogoH * logoAspect;
      ctx.drawImage(
        logoImg,
        width / 2 - targetLogoW / 2,
        89,
        targetLogoW,
        targetLogoH
      );

      // Tagline under logo inside header
      ctx.fillStyle = "#bfdbfe";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "INSTANT DOCUMENT UPLOAD & PRINT QUEUE",
        width / 2,
        266
      );

      // Shop Name
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 54px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      const nextY = wrapCenteredText(ctx, shopName, width / 2, 395, 960, 66);

      if (address) {
        ctx.fillStyle = "#64748b";
        ctx.font = "500 28px system-ui, -apple-system, sans-serif";
        ctx.fillText(address.slice(0, 64), width / 2, nextY + 6);
      }

      // Scan prompt pill
      const pillY = address ? nextY + 46 : nextY + 18;
      ctx.fillStyle = "#eff6ff";
      drawRoundedRect(ctx, width / 2 - 250, pillY, 500, 60, 30);
      ctx.fill();
      ctx.strokeStyle = "#bfdbfe";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#1d4ed8";
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.fillText("SCAN TO UPLOAD & PRINT", width / 2, pillY + 40);

      // QR Frame
      const qrSize = 680;
      const qrBoxPad = 36;
      const qrBoxSize = qrSize + qrBoxPad * 2;
      const qrBoxX = width / 2 - qrBoxSize / 2;
      const qrBoxY = pillY + 95;

      ctx.fillStyle = "#ffffff";
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.drawImage(
        qrImg,
        qrBoxX + qrBoxPad,
        qrBoxY + qrBoxPad,
        qrSize,
        qrSize
      );

      // 3-step instructions footer
      const stepsY = qrBoxY + qrBoxSize + 70;
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        "1. Scan QR   •   2. Upload PDF / Photo   •   3. Collect Prints",
        width / 2,
        stepsY
      );

      // Permanent URL box
      const urlBoxY = stepsY + 36;
      ctx.fillStyle = "#f8fafc";
      drawRoundedRect(ctx, 110, urlBoxY, width - 220, 74, 16);
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.font = "600 24px ui-monospace, SFMono-Regular, monospace";
      const displayUrl =
        uploadUrl.length > 58 ? `${uploadUrl.slice(0, 55)}...` : uploadUrl;
      ctx.fillText(displayUrl, width / 2, urlBoxY + 46);

      // Permanent badge footer
      ctx.fillStyle = "#64748b";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Permanent Shop ID: ${shopId}  •  Never Expires`,
        width / 2,
        height - 76
      );

      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `${shopId}-qr-standee.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to generate printable QR standee:", error);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Permanent Counter QR
          </h2>
          <p className="text-xs text-slate-500">
            Static link — never expires, print & laminate once.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          Permanent
        </span>
      </div>

      {/* Live Printable Standee Preview */}
      <div
        id="printable-qr-standee"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-inner"
      >
        <div className="bg-gradient-to-r from-slate-900 to-blue-900 px-4 py-4 text-center">
          <div className="mx-auto inline-flex items-center justify-center rounded-lg bg-white px-3 py-1.5 shadow-sm">
            <img
              src="/assets/brand-logo.svg"
              alt="Brand Logo"
              className="h-8 w-auto object-contain"
            />
          </div>
          <p className="mt-2 text-[10px] font-semibold tracking-widest text-blue-200 uppercase">
            Scan to Upload &amp; Print
          </p>
        </div>

        <div className="px-4 py-5 text-center">
          <p className="text-base font-extrabold text-slate-900 leading-snug">
            {shopName}
          </p>
          {address && (
            <p className="mt-0.5 text-xs text-slate-500">{address}</p>
          )}

          <div className="mx-auto mt-4 inline-flex items-center justify-center rounded-2xl border-2 border-slate-900 bg-white p-3">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${shopName}`}
                className="h-44 w-44 object-contain"
              />
            ) : (
              <div className="h-44 w-44 animate-pulse rounded-lg bg-slate-100" />
            )}
          </div>

          <p className="mt-3 text-[11px] font-medium text-slate-600">
            1. Scan QR &nbsp;•&nbsp; 2. Upload File &nbsp;•&nbsp; 3. Pick Up
          </p>
          <p className="mt-2 truncate rounded-md bg-slate-50 px-2.5 py-1.5 font-mono-code text-[11px] text-slate-600 border border-slate-200/80">
            {uploadUrl || `/upload/${shopId}`}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 space-y-2.5">
        <button
          type="button"
          onClick={handleDownloadStandee}
          disabled={!qrDataUrl || downloading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>
            {downloading
              ? "Generating Standee..."
              : "Download Printable QR Standee"}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Card</span>
          </button>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy URL</span>
              </>
            )}
          </button>
        </div>

        <a
          href={`/upload/${shopId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 pt-1 text-xs font-medium text-blue-700 hover:text-blue-800"
        >
          <span>Open Customer Upload Page</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
