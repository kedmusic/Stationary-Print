import type { Area, Point } from "react-easy-crop";
import type {
  ImagePrepColorMode,
  PaperSize,
  PrintColorMode,
  PrintSideMode,
} from "@/types/print-queue";

export type AspectPreset = "original" | "a4" | "square" | "landscape";

export interface CanvasMask {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  mode: "redact";
}

export interface EditorSnapshot {
  crop: Point;
  zoom: number;
  rotationDeg: number;
  aspectPreset: AspectPreset;
  croppedAreaPixels: Area | null;
  imageColorFilter: ImagePrepColorMode;
  masks: CanvasMask[];
  pageRangeMode: "all" | "custom";
  customPageRange: string;
  copies: number;
  pdfColorMode: PrintColorMode;
  sideMode: PrintSideMode;
  paperSize: PaperSize;
  customerName: string;
  customerPhone: string;
  notes: string;
}

export interface EditorDraftState extends EditorSnapshot {
  undoStack: EditorSnapshot[];
  redoStack: EditorSnapshot[];
}

export interface UploadDraft {
  shopId: string;
  pendingQueue: File[];
  totalSelectedCount: number;
  currentIndexInBatch: number;
  savedCustomerName: string;
  savedCustomerPhone: string;
  editorState: EditorDraftState | null;
  updatedAt: number;
}
