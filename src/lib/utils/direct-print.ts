import type { PrintJobDocument } from "@/types/print-queue";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function isJobExpired24h(
  createdAtIso: string,
  nowMs: number = Date.now()
): boolean {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs >= TWENTY_FOUR_HOURS_MS;
}

export function getAutoDeleteCountdown(
  createdAtIso: string,
  nowMs: number = Date.now()
): { label: string; isUrgent: boolean; isExpired: boolean } {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) {
    return { label: "24h 00m", isUrgent: false, isExpired: false };
  }

  const remainingMs = createdMs + TWENTY_FOUR_HOURS_MS - nowMs;
  if (remainingMs <= 0) {
    return { label: "Expired (24h+)", isUrgent: true, isExpired: true };
  }

  const totalMinutes = Math.floor(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return {
    label: `${hours}h ${String(minutes).padStart(2, "0")}m`,
    isUrgent: hours < 2,
    isExpired: false,
  };
}

export function getReadableFileType(fileType: string, fileName: string): string {
  const lowerType = (fileType || "").toLowerCase();
  const lowerName = (fileName || "").toLowerCase();
  if (lowerType.includes("pdf") || lowerName.endsWith(".pdf")) return "PDF";
  if (lowerType.includes("png") || lowerName.endsWith(".png")) return "PNG";
  if (lowerType.includes("webp") || lowerName.endsWith(".webp")) return "WEBP";
  if (
    lowerType.includes("jpeg") ||
    lowerType.includes("jpg") ||
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg")
  ) {
    return "JPG";
  }
  return "DOC";
}

async function fetchFileBlobForPrint(job: PrintJobDocument): Promise<Blob> {
  try {
    const directRes = await fetch(job.downloadUrl, { mode: "cors" });
    if (directRes.ok) {
      return await directRes.blob();
    }
  } catch {
    // Fall through to the authenticated same-origin file stream.
  }

  const proxyRes = await fetch(
    `/api/jobs/${encodeURIComponent(job.jobId)}/file?shopId=${encodeURIComponent(
      job.shopId
    )}`
  );
  if (!proxyRes.ok) {
    throw new Error("Could not fetch file for direct printing.");
  }
  return await proxyRes.blob();
}

/**
 * Fetches the stored file into a Blob URL and loads it inside a hidden <iframe>
 * to open the system print dialog directly (no file download).
 */
export async function directPrintJobFile(job: PrintJobDocument): Promise<void> {
  const rawBlob = await fetchFileBlobForPrint(job);
  const isPdf =
    job.fileType.toLowerCase().includes("pdf") ||
    job.fileName.toLowerCase().endsWith(".pdf") ||
    rawBlob.type.toLowerCase().includes("pdf");

  const typedBlob = isPdf
    ? new Blob([rawBlob], { type: "application/pdf" })
    : rawBlob;

  const blobUrl = URL.createObjectURL(typedBlob);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  iframe.setAttribute("aria-hidden", "true");

  const cleanup = () => {
    setTimeout(() => {
      try {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      } catch {
        // ignore cleanup error
      }
      URL.revokeObjectURL(blobUrl);
    }, 60_000);
  };

  await new Promise<void>((resolve, reject) => {
    document.body.appendChild(iframe);

    if (isPdf) {
      iframe.onload = () => {
        setTimeout(() => {
          try {
            const win = iframe.contentWindow;
            if (!win) {
              throw new Error("Print frame unavailable.");
            }
            win.focus();
            win.print();
            cleanup();
            resolve();
          } catch (err) {
            cleanup();
            reject(err);
          }
        }, 300);
      };
      iframe.onerror = () => {
        cleanup();
        reject(new Error("Failed to load PDF into hidden print frame."));
      };
      iframe.src = blobUrl;
    } else {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) {
        cleanup();
        reject(new Error("Print frame document unavailable."));
        return;
      }

      doc.open();
      doc.write(`<!DOCTYPE html>
<html>
  <head>
    <title>${job.fileName.replace(/</g, "&lt;")}</title>
    <style>
      @page { margin: 8mm; }
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #ffffff;
      }
      img {
        max-width: 100%;
        max-height: 100vh;
        object-fit: contain;
        display: block;
      }
    </style>
  </head>
  <body>
    <img id="print-target" src="${blobUrl}" alt="Print Document" />
  </body>
</html>`);
      doc.close();

      const img = doc.getElementById("print-target") as HTMLImageElement | null;
      if (!img) {
        cleanup();
        reject(new Error("Image element missing in print frame."));
        return;
      }

      const triggerPrint = () => {
        setTimeout(() => {
          try {
            const win = iframe.contentWindow;
            if (!win) throw new Error("Print frame unavailable.");
            win.focus();
            win.print();
            cleanup();
            resolve();
          } catch (err) {
            cleanup();
            reject(err);
          }
        }, 120);
      };

      if (img.complete) {
        triggerPrint();
      } else {
        img.onload = triggerPrint;
        img.onerror = () => {
          cleanup();
          reject(new Error("Failed to load image into hidden print frame."));
        };
      }
    }
  });
}
