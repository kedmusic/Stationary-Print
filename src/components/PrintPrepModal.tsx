"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import {
  Contrast,
  FileText,
  Minus,
  Plus,
  RotateCw,
  Sparkles,
  Redo2,
  Undo2,
  UploadCloud,
  X,
  ZoomIn,
} from "lucide-react";
import { processImageOnCanvas } from "@/lib/utils/image-prep";
import { formatFileSize } from "@/lib/utils/slug";
import type {
  EditorDraftState,
  EditorSnapshot,
  AspectPreset,
} from "@/types/upload-draft";
import type {
  ImagePrepColorMode,
  PaperSize,
  PrintColorMode,
  PrintSettings,
  PrintSideMode,
} from "@/types/print-queue";

export interface PreparedPrintJobPayload {
  processedFile: File;
  customerName: string;
  customerPhone: string;
  printSettings: PrintSettings;
}

interface PrintPrepModalProps {
  file: File;
  queuePositionLabel?: string;
  defaultCustomerName: string;
  defaultCustomerPhone: string;
  submitting: boolean;
  uploadProgress: number;
  error: string | null;
  initialEditorState: EditorDraftState | null;
  onClose: () => void;
  onEditorStateChange: (state: EditorDraftState) => void;
  onConfirmUpload: (payload: PreparedPrintJobPayload) => Promise<void>;
}

export function PrintPrepModal({
  file,
  queuePositionLabel,
  defaultCustomerName,
  defaultCustomerPhone,
  submitting,
  uploadProgress,
  error,
  initialEditorState,
  onClose,
  onEditorStateChange,
  onConfirmUpload,
}: PrintPrepModalProps) {
  const isImage = file.type.startsWith("image/");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalAspect, setNaturalAspect] = useState<number>(3 / 4);

  const [editorState, setEditorState] = useState<EditorDraftState>(() => {
    if (initialEditorState) return initialEditorState;
    return {
      crop: { x: 0, y: 0 },
      zoom: 1,
      rotationDeg: 0,
      aspectPreset: "original",
      croppedAreaPixels: null,
      imageColorFilter: "original",
      masks: [],
      pageRangeMode: "all",
      customPageRange: "",
      copies: 1,
      pdfColorMode: "bw",
      sideMode: "single",
      paperSize: "A4",
      customerName: defaultCustomerName,
      customerPhone: defaultCustomerPhone,
      notes: "",
      undoStack: [],
      redoStack: [],
    };
  });
  const editorStateRef = useRef(editorState);
  const hasInitialCropRef = useRef(false);
  const {
    crop,
    zoom,
    rotationDeg,
    aspectPreset,
    croppedAreaPixels,
    imageColorFilter,
    pageRangeMode,
    customPageRange,
    copies,
    pdfColorMode,
    sideMode,
    paperSize,
    customerName,
    customerPhone,
    notes,
  } = editorState;
  const [processingCanvas, setProcessingCanvas] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preferencesReady, setPreferencesReady] = useState(false);

  const updateEditor = useCallback(
    <K extends keyof EditorSnapshot,>(key: K, value: EditorSnapshot[K]) => {
      const current = editorStateRef.current;
      const snapshot: EditorSnapshot = {
        crop: current.crop,
        zoom: current.zoom,
        rotationDeg: current.rotationDeg,
        aspectPreset: current.aspectPreset,
        croppedAreaPixels: current.croppedAreaPixels,
        imageColorFilter: current.imageColorFilter,
        masks: current.masks,
        pageRangeMode: current.pageRangeMode,
        customPageRange: current.customPageRange,
        copies: current.copies,
        pdfColorMode: current.pdfColorMode,
        sideMode: current.sideMode,
        paperSize: current.paperSize,
        customerName: current.customerName,
        customerPhone: current.customerPhone,
        notes: current.notes,
      };
      const nextState: EditorDraftState = {
        ...current,
        [key]: value,
        undoStack: [...current.undoStack, snapshot].slice(-15),
        redoStack: [],
      };
      editorStateRef.current = nextState;
      setEditorState(nextState);
    },
    []
  );

  const undo = useCallback(() => {
    const current = editorStateRef.current;
    if (current.undoStack.length === 0) return;
    const previous = current.undoStack[current.undoStack.length - 1];
    const currentSnapshot: EditorSnapshot = {
      crop: current.crop,
      zoom: current.zoom,
      rotationDeg: current.rotationDeg,
      aspectPreset: current.aspectPreset,
      croppedAreaPixels: current.croppedAreaPixels,
      imageColorFilter: current.imageColorFilter,
      masks: current.masks,
      pageRangeMode: current.pageRangeMode,
      customPageRange: current.customPageRange,
      copies: current.copies,
      pdfColorMode: current.pdfColorMode,
      sideMode: current.sideMode,
      paperSize: current.paperSize,
      customerName: current.customerName,
      customerPhone: current.customerPhone,
      notes: current.notes,
    };
    const nextState: EditorDraftState = {
      ...previous,
      undoStack: current.undoStack.slice(0, -1),
      redoStack: [...current.redoStack, currentSnapshot].slice(-15),
    };
    editorStateRef.current = nextState;
    setEditorState(nextState);
  }, []);

  const redo = useCallback(() => {
    const current = editorStateRef.current;
    if (current.redoStack.length === 0) return;
    const next = current.redoStack[current.redoStack.length - 1];
    const currentSnapshot: EditorSnapshot = {
      crop: current.crop,
      zoom: current.zoom,
      rotationDeg: current.rotationDeg,
      aspectPreset: current.aspectPreset,
      croppedAreaPixels: current.croppedAreaPixels,
      imageColorFilter: current.imageColorFilter,
      masks: current.masks,
      pageRangeMode: current.pageRangeMode,
      customPageRange: current.customPageRange,
      copies: current.copies,
      pdfColorMode: current.pdfColorMode,
      sideMode: current.sideMode,
      paperSize: current.paperSize,
      customerName: current.customerName,
      customerPhone: current.customerPhone,
      notes: current.notes,
    };
    const nextState: EditorDraftState = {
      ...next,
      undoStack: [...current.undoStack, currentSnapshot].slice(-15),
      redoStack: current.redoStack.slice(0, -1),
    };
    editorStateRef.current = nextState;
    setEditorState(nextState);
  }, []);

  useEffect(() => {
    onEditorStateChange(editorState);
  }, [editorState, onEditorStateChange]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (initialEditorState) {
      setPreferencesReady(true);
      return;
    }
    try {
      const saved = window.localStorage.getItem("printdesk-editor-preferences");
      if (saved) {
        const preferences = JSON.parse(saved) as {
          aspectPreset?: AspectPreset;
          imageColorFilter?: ImagePrepColorMode;
        };
        const nextState = {
          ...editorStateRef.current,
          ...(preferences.aspectPreset
            ? { aspectPreset: preferences.aspectPreset }
            : {}),
          ...(preferences.imageColorFilter
            ? { imageColorFilter: preferences.imageColorFilter }
            : {}),
        };
        editorStateRef.current = nextState;
        setEditorState(nextState);
      }
    } catch (preferenceError) {
      console.error("Could not restore editor preferences:", preferenceError);
      setLocalError("Could not restore saved editor preferences.");
    } finally {
      setPreferencesReady(true);
    }
  }, [initialEditorState]);

  useEffect(() => {
    if (!preferencesReady) return;
    try {
      window.localStorage.setItem(
        "printdesk-editor-preferences",
        JSON.stringify({
          aspectPreset: editorState.aspectPreset,
          imageColorFilter: editorState.imageColorFilter,
        })
      );
    } catch (preferenceError) {
      console.error("Could not save editor preferences:", preferenceError);
      setLocalError("Could not save editor preferences.");
    }
  }, [editorState.aspectPreset, editorState.imageColorFilter, preferencesReady]);

  useEffect(() => {
    if (!isImage) {
      setImageUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImageUrl(url);

    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth && probe.naturalHeight) {
        setNaturalAspect(probe.naturalWidth / probe.naturalHeight);
      }
    };
    probe.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, isImage]);

  const activeAspect = useMemo(() => {
    if (aspectPreset === "a4") return 1 / 1.414;
    if (aspectPreset === "square") return 1;
    if (aspectPreset === "landscape") return 4 / 3;
    // Flip original aspect when rotated 90 or 270 deg
    const isQuarterTurn = rotationDeg % 180 !== 0;
    return isQuarterTurn ? 1 / naturalAspect : naturalAspect;
  }, [aspectPreset, naturalAspect, rotationDeg]);

  const onCropComplete = useCallback(
    (_croppedArea: Area, croppedPixels: Area) => {
      if (!hasInitialCropRef.current) {
        hasInitialCropRef.current = true;
        const nextState = {
          ...editorStateRef.current,
          croppedAreaPixels: croppedPixels,
        };
        editorStateRef.current = nextState;
        setEditorState(nextState);
        return;
      }
      updateEditor("croppedAreaPixels", croppedPixels);
    },
    [updateEditor]
  );

  function handleRotate90() {
    updateEditor("rotationDeg", (rotationDeg + 90) % 360);
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!isImage && pageRangeMode === "custom" && !customPageRange.trim()) {
      setLocalError("Please enter a custom page range (e.g. 1-4, 7).");
      return;
    }

    const resolvedName = customerName.trim() || "Walk-in Customer";

    try {
      let processedFile = file;
      let imagePrepMeta: PrintSettings["imagePrep"] | undefined;

      if (isImage && imageUrl) {
        setProcessingCanvas(true);
        processedFile = await processImageOnCanvas({
          imageUrl,
          originalFile: file,
          rotationDeg,
          croppedAreaPixels,
          colorFilter: imageColorFilter,
        });
        imagePrepMeta = {
          rotationDeg,
          wasCropped: zoom > 1 || aspectPreset !== "original" || crop.x !== 0 || crop.y !== 0,
          colorFilter: imageColorFilter,
        };
      }

      const finalColorMode: PrintColorMode = isImage
        ? imageColorFilter === "bw-contrast"
          ? "bw"
          : "color"
        : pdfColorMode;

      const finalPageRange = isImage
        ? "All"
        : pageRangeMode === "custom"
        ? customPageRange.trim()
        : "All";

      await onConfirmUpload({
        processedFile,
        customerName: resolvedName,
        customerPhone: customerPhone.trim(),
        printSettings: {
          copies,
          colorMode: finalColorMode,
          sideMode,
          paperSize,
          pageRange: finalPageRange,
          notes: notes.trim() || undefined,
          imagePrep: imagePrepMeta,
        },
      });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to prepare file."
      );
    } finally {
      setProcessingCanvas(false);
    }
  }

  const busy = processingCanvas || submitting;
  const displayError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-prep-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="print-prep-modal-title"
                className="text-base font-extrabold text-slate-900"
              >
                Basic Correction &amp; Print Prep
              </h2>
              {queuePositionLabel && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200">
                  {queuePositionLabel}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {file.name} ({formatFileSize(file.size)})
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 cursor-pointer"
            aria-label="Cancel file upload"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleConfirm}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
        >
          {displayError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              {displayError}
            </div>
          )}

          {isImage && imageUrl ? (
            <div className="space-y-3.5">
              {/* react-easy-crop Canvas */}
              <div
                className={`relative h-72 sm:h-80 w-full overflow-hidden rounded-2xl bg-slate-900 border border-slate-200 ${
                  imageColorFilter === "bw-contrast"
                    ? "grayscale contrast-[1.75] brightness-[1.06]"
                    : ""
                }`}
              >
                <Cropper
                  image={imageUrl}
                  crop={crop}
                  zoom={zoom}
                  rotation={rotationDeg}
                  aspect={activeAspect}
                  onCropChange={(value) => updateEditor("crop", value)}
                  onZoomChange={(value) => updateEditor("zoom", value)}
                  onCropComplete={onCropComplete}
                  objectFit="contain"
                />
              </div>

              {/* Image Controls: Rotate 90°, Zoom, Aspect, Color Mode */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleRotate90}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5 text-blue-700" />
                  <span>Rotate 90° ({rotationDeg}°)</span>
                </button>

                <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: "original", label: "Original" },
                      { id: "a4", label: "A4" },
                      { id: "square", label: "1:1" },
                      { id: "landscape", label: "4:3" },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateEditor("aspectPreset", preset.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        aspectPreset === preset.id
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Zoom Slider */}
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2 border border-slate-200/80">
                <ZoomIn className="h-4 w-4 text-slate-500 shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => updateEditor("zoom", Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                  aria-label="Crop zoom"
                />
                <span className="font-mono-code text-xs font-semibold text-slate-600 w-10 text-right">
                  {zoom.toFixed(1)}x
                </span>
              </div>

              {/* Color Mode Toggle (HTML5 Canvas rendered before upload) */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1.5">
                  Canvas Color Processing
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateEditor("imageColorFilter", "original")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      imageColorFilter === "original"
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Original Color</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateEditor("imageColorFilter", "bw-contrast")
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      imageColorFilter === "bw-contrast"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Contrast className="h-3.5 w-3.5" />
                    <span>High-Contrast B&amp;W</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* PDF Prep Controls */
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <FileText className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    PDF Document • {formatFileSize(file.size)}
                  </p>
                </div>
              </div>

              {/* PDF Page Range */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1.5">
                  Page Range
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateEditor("pageRangeMode", "all")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      pageRangeMode === "all"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    All Pages
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEditor("pageRangeMode", "custom")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      pageRangeMode === "custom"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Custom Pages
                  </button>
                </div>

                {pageRangeMode === "custom" && (
                  <input
                    type="text"
                    autoFocus
                    maxLength={40}
                    placeholder="e.g. 1-5, 8, 11-12"
                    value={customPageRange}
                    onChange={(e) =>
                      updateEditor("customPageRange", e.target.value)
                    }
                    className="mt-2.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                )}
              </div>

              {/* PDF Color Mode */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1.5">
                  Print Color
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateEditor("pdfColorMode", "bw")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      pdfColorMode === "bw"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Black &amp; White
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEditor("pdfColorMode", "color")}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      pdfColorMode === "color"
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Full Color
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={undo}
              disabled={busy || editorState.undoStack.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={busy || editorState.redoStack.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
              Redo
            </button>
          </div>

          {/* Shared Print Settings: Copies, Paper Size, Sides */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">
                Number of Copies
              </span>
              <div className="flex items-center justify-between rounded-xl border border-slate-300 bg-white px-2 py-1">
                <button
                  type="button"
                  onClick={() => updateEditor("copies", Math.max(1, copies - 1))}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Decrease copies"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-code text-sm font-extrabold text-slate-900">
                  {copies}
                </span>
                <button
                  type="button"
                  onClick={() => updateEditor("copies", Math.min(99, copies + 1))}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Increase copies"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="prep-paper-size"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Paper Size
              </label>
              <select
                id="prep-paper-size"
                value={paperSize}
                onChange={(e) =>
                  updateEditor("paperSize", e.target.value as PaperSize)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
                <option value="Legal">Legal</option>
                <option value="A3">A3</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => updateEditor("sideMode", "single")}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                sideMode === "single"
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Single-Sided
            </button>
            <button
              type="button"
              onClick={() => updateEditor("sideMode", "double")}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                sideMode === "double"
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Double-Sided
            </button>
          </div>

          {/* Customer Name & Note */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prep-customer-name"
                className="block text-xs font-bold text-slate-700"
              >
                Your Name <span className="text-red-500">*</span>
              </label>
              <input
                id="prep-customer-name"
                type="text"
                required
                maxLength={60}
                placeholder="e.g. Ananya"
                value={customerName}
                onChange={(e) => updateEditor("customerName", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="prep-notes"
                className="block text-xs font-bold text-slate-700"
              >
                Notes{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="prep-notes"
                type="text"
                maxLength={200}
                placeholder="e.g. Spiral bind, staple"
                value={notes}
                onChange={(e) => updateEditor("notes", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {submitting && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-blue-700">
                <span>Uploading file...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex items-center gap-2.5 pt-1 pb-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>
                {processingCanvas
                  ? "Processing on Canvas..."
                  : submitting
                  ? "Uploading..."
                  : "Upload & Send to Print Queue"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
