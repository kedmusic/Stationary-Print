import type { Area } from "react-easy-crop";
import type { ImagePrepColorMode } from "@/types/print-queue";

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function getRotatedBoundingSize(
  width: number,
  height: number,
  rotationDeg: number
): { width: number; height: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height),
    height:
      Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height),
  };
}

function applyHighContrastBw(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // High-contrast document scan curve: whitens paper shadows & sharpens dark ink
    const stretched = Math.max(
      0,
      Math.min(255, Math.round((gray - 128) * 1.9 + 138))
    );
    data[i] = stretched;
    data[i + 1] = stretched;
    data[i + 2] = stretched;
  }

  ctx.putImageData(imgData, 0, 0);
}

export interface ProcessImageOptions {
  imageUrl: string;
  originalFile: File;
  rotationDeg: number;
  croppedAreaPixels: Area | null;
  colorFilter: ImagePrepColorMode;
}

/**
 * Renders rotation, crop (from react-easy-crop), and optional High-Contrast B&W
 * onto an HTML5 Canvas and exports a ready-to-upload File.
 */
export async function processImageOnCanvas({
  imageUrl,
  originalFile,
  rotationDeg,
  croppedAreaPixels,
  colorFilter,
}: ProcessImageOptions): Promise<File> {
  const image = await loadImageElement(imageUrl);

  const rotRad = (rotationDeg * Math.PI) / 180;
  const { width: bBoxWidth, height: bBoxHeight } = getRotatedBoundingSize(
    image.naturalWidth || image.width,
    image.naturalHeight || image.height,
    rotationDeg
  );

  // Step 1: Render rotated source onto intermediate canvas
  const rotatedCanvas = document.createElement("canvas");
  rotatedCanvas.width = Math.max(1, Math.round(bBoxWidth));
  rotatedCanvas.height = Math.max(1, Math.round(bBoxHeight));
  const rotCtx = rotatedCanvas.getContext("2d");
  if (!rotCtx) {
    throw new Error("Could not initialize HTML5 Canvas context.");
  }

  rotCtx.fillStyle = "#ffffff";
  rotCtx.fillRect(0, 0, rotatedCanvas.width, rotatedCanvas.height);
  rotCtx.translate(rotatedCanvas.width / 2, rotatedCanvas.height / 2);
  rotCtx.rotate(rotRad);
  rotCtx.drawImage(
    image,
    -(image.naturalWidth || image.width) / 2,
    -(image.naturalHeight || image.height) / 2
  );

  // Step 2: Extract cropped region onto output canvas
  const cropX = croppedAreaPixels ? Math.max(0, Math.round(croppedAreaPixels.x)) : 0;
  const cropY = croppedAreaPixels ? Math.max(0, Math.round(croppedAreaPixels.y)) : 0;
  const cropW = croppedAreaPixels
    ? Math.max(1, Math.round(croppedAreaPixels.width))
    : rotatedCanvas.width;
  const cropH = croppedAreaPixels
    ? Math.max(1, Math.round(croppedAreaPixels.height))
    : rotatedCanvas.height;

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = cropW;
  outputCanvas.height = cropH;
  const outCtx = outputCanvas.getContext("2d");
  if (!outCtx) {
    throw new Error("Could not initialize output Canvas context.");
  }

  outCtx.fillStyle = "#ffffff";
  outCtx.fillRect(0, 0, cropW, cropH);
  outCtx.drawImage(rotatedCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  // Step 3: Apply High-Contrast B&W pixel filter on Canvas if enabled
  if (colorFilter === "bw-contrast") {
    applyHighContrastBw(outputCanvas);
  }

  const outputMime =
    originalFile.type === "image/png" || originalFile.type === "image/webp"
      ? originalFile.type
      : "image/jpeg";

  const blob = await new Promise<Blob>((resolve, reject) => {
    outputCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed."))),
      outputMime,
      0.92
    );
  });

  return new File([blob], originalFile.name, {
    type: outputMime,
    lastModified: Date.now(),
  });
}
