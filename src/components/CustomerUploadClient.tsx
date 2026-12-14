"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  PlusCircle,
  Printer,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import {
  PrintPrepModal,
  type PreparedPrintJobPayload,
} from "@/components/PrintPrepModal";
import {
  getFirebaseDb,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import {
  clearUploadDraft,
  loadUploadDraft,
  saveUploadDraft,
} from "@/lib/drafts/upload-drafts";
import { getSupabaseClient } from "@/lib/supabase/client";
import { SUPABASE_STORAGE_BUCKET } from "@/lib/supabase/constants";
import { formatFileSize } from "@/lib/utils/slug";
import type { EditorDraftState, UploadDraft } from "@/types/upload-draft";
import type {
  PrintJobDocument,
  PrintJobStatus,
  ShopDocument,
} from "@/types/print-queue";

interface CustomerUploadClientProps {
  shop: ShopDocument;
}

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function getSupportedMimeType(file: File): string | null {
  const declaredType = file.type.toLowerCase();
  if (ALLOWED_MIME_TYPES.has(declaredType)) return declaredType;

  const extension = file.name.toLowerCase();
  if (extension.endsWith(".pdf")) return "application/pdf";
  if (extension.endsWith(".jpg") || extension.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (extension.endsWith(".png")) return "image/png";
  if (extension.endsWith(".webp")) return "image/webp";
  return null;
}

export function CustomerUploadClient({ shop }: CustomerUploadClientProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  // Queue of files awaiting Basic Correction & Print Prep Modal
  const [pendingQueue, setPendingQueue] = useState<File[]>([]);
  const [totalSelectedCount, setTotalSelectedCount] = useState(0);
  const [currentIndexInBatch, setCurrentIndexInBatch] = useState(0);
  const [editorDraft, setEditorDraft] = useState<EditorDraftState | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  // Remember customer name/phone across multiple files in the same visit
  const [savedCustomerName, setSavedCustomerName] = useState("");
  const [savedCustomerPhone, setSavedCustomerPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Submitted confirmation jobs
  const [submittedJobs, setSubmittedJobs] = useState<PrintJobDocument[]>([]);
  const [liveStatuses, setLiveStatuses] = useState<
    Record<string, PrintJobStatus>
  >({});

  const latestJob = submittedJobs[0] || null;

  useEffect(() => {
    let active = true;
    loadUploadDraft(shop.shopId)
      .then((draft) => {
        if (!active) return;
        if (draft) {
          setPendingQueue(draft.pendingQueue);
          setTotalSelectedCount(draft.totalSelectedCount);
          setCurrentIndexInBatch(draft.currentIndexInBatch);
          setSavedCustomerName(draft.savedCustomerName);
          setSavedCustomerPhone(draft.savedCustomerPhone);
          setEditorDraft(draft.editorState);
        }
        setDraftReady(true);
      })
      .catch((error: unknown) => {
        console.error("Could not restore upload draft:", error);
        if (active) {
          setDraftError("Draft recovery is unavailable in this browser.");
          setDraftReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, [shop.shopId]);

  useEffect(() => {
    if (!draftReady) return;

    const timer = setTimeout(() => {
      const draft: UploadDraft = {
        shopId: shop.shopId,
        pendingQueue,
        totalSelectedCount,
        currentIndexInBatch,
        savedCustomerName,
        savedCustomerPhone,
        editorState: editorDraft,
        updatedAt: Date.now(),
      };

      const persist = pendingQueue.length
        ? saveUploadDraft(draft)
        : clearUploadDraft(shop.shopId);
      persist.catch((error: unknown) => {
        console.error("Could not save upload draft:", error);
        setDraftError("Could not save your draft for recovery.");
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [
    draftReady,
    shop.shopId,
    pendingQueue,
    totalSelectedCount,
    currentIndexInBatch,
    savedCustomerName,
    savedCustomerPhone,
    editorDraft,
  ]);

  // Live Firestore status listener for submitted confirmation cards
  useEffect(() => {
    if (submittedJobs.length === 0) return;

    const db = getFirebaseDb();
    const unsubscribes: Array<() => void> = [];
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const pollStatuses = async () => {
      await Promise.all(
        submittedJobs.map(async (job) => {
          try {
            const res = await fetch(
              `/api/jobs/${encodeURIComponent(
                job.jobId
              )}?shopId=${encodeURIComponent(shop.shopId)}`
            );
            if (res.ok) {
              const data = await res.json();
              if (data.job?.status) {
                setLiveStatuses((prev) => ({
                  ...prev,
                  [job.jobId]: data.job.status,
                }));
              }
            }
          } catch {
            // ignore transient polling failure
          }
        })
      );
    };

    if (db && isFirebaseClientConfigured()) {
      submittedJobs.forEach((job) => {
        const jobRef = doc(db, "shops", shop.shopId, "jobs", job.jobId);
        const unsub = onSnapshot(
          jobRef,
          (snap) => {
            const st = snap.data()?.status as PrintJobStatus | undefined;
            if (st) {
              setLiveStatuses((prev) => ({ ...prev, [job.jobId]: st }));
            }
          },
          () => {
            if (!pollTimer) {
              pollTimer = setInterval(pollStatuses, 4000);
            }
          }
        );
        unsubscribes.push(unsub);
      });
    } else {
      pollTimer = setInterval(pollStatuses, 4000);
    }

    return () => {
      unsubscribes.forEach((u) => u());
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [submittedJobs, shop.shopId]);

  function isSupportedFile(file: File): boolean {
    return getSupportedMimeType(file) !== null;
  }

  function handleFilesSelected(fileList: FileList | null) {
    if (!draftReady) return;
    setSelectionError(null);
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    const validFiles: File[] = [];
    for (const file of Array.from(fileList)) {
      if (!isSupportedFile(file)) {
        setSelectionError(
          `Unsupported file "${file.name}". Please select a PDF or image (JPG, PNG, WebP).`
        );
        continue;
      }
      if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
        setSelectionError(
          `"${file.name}" exceeds the 25 MB upload limit.`
        );
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      setPendingQueue(validFiles);
      setTotalSelectedCount(validFiles.length);
      setCurrentIndexInBatch(1);
      setEditorDraft(null);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function uploadToSupabaseStorage(file: File): Promise<{
    storagePath: string;
  }> {
    const fileType = getSupportedMimeType(file);
    if (!fileType) {
      throw new Error("Please select a PDF or supported image file.");
    }

    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: shop.shopId,
        fileName: file.name,
        fileType,
        fileSize: file.size,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      storagePath?: string;
      uploadToken?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Could not prepare the file upload.");
    }
    if (!data.storagePath || !data.uploadToken) {
      throw new Error("The upload server returned incomplete upload details.");
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error(
        "Supabase browser configuration is missing. Set the public URL and anon key."
      );
    }

    setUploadProgress(20);
    const uploadFile =
      file.type.toLowerCase() === fileType
        ? file
        : new File([file], file.name, {
            type: fileType,
            lastModified: file.lastModified,
          });
    const { error } = await supabase.storage
      .from(SUPABASE_STORAGE_BUCKET)
      .uploadToSignedUrl(data.storagePath, data.uploadToken, uploadFile, {
        contentType: fileType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Could not upload file to Supabase Storage: ${error.message}`);
    }
    setUploadProgress(100);
    return { storagePath: data.storagePath };
  }

  async function handleConfirmUpload(payload: PreparedPrintJobPayload) {
    setUploadError(null);
    setSubmitting(true);
    setUploadProgress(8);
    setSavedCustomerName(payload.customerName);
    setSavedCustomerPhone(payload.customerPhone);

    try {
      const uploadResult = await uploadToSupabaseStorage(payload.processedFile);

      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: shop.shopId,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          fileName: payload.processedFile.name,
          fileType:
            getSupportedMimeType(payload.processedFile) ||
            "application/octet-stream",
          fileSize: payload.processedFile.size,
          storagePath: uploadResult.storagePath,
          printSettings: payload.printSettings,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not add print job to queue.");
      }

      const created = data.job as PrintJobDocument;
      setSubmittedJobs((prev) => [created, ...prev]);
      setLiveStatuses((prev) => ({
        ...prev,
        [created.jobId]: created.status,
      }));

      const remainingQueue = pendingQueue.slice(1);
      try {
        if (remainingQueue.length > 0) {
          await saveUploadDraft({
            shopId: shop.shopId,
            pendingQueue: remainingQueue,
            totalSelectedCount,
            currentIndexInBatch: currentIndexInBatch + 1,
            savedCustomerName: payload.customerName,
            savedCustomerPhone: payload.customerPhone,
            editorState: null,
            updatedAt: Date.now(),
          });
        } else {
          await clearUploadDraft(shop.shopId);
        }
      } catch (draftStorageError) {
        console.error("Could not clear uploaded file draft:", draftStorageError);
        setDraftError("Your upload was saved, but its local draft could not be cleared.");
      }

      // Advance to next file in batch or close modal
      setPendingQueue(remainingQueue);
      setEditorDraft(null);
      setCurrentIndexInBatch((prev) => prev + 1);
      setUploadProgress(0);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload print job."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleCloseModal() {
    if (submitting) return;
    setPendingQueue([]);
    setTotalSelectedCount(0);
    setCurrentIndexInBatch(0);
    setEditorDraft(null);
    setUploadError(null);
  }

  const handleEditorStateChange = useCallback((state: EditorDraftState) => {
    setEditorDraft(state);
  }, []);

  function handleUploadMoreClick() {
    fileInputRef.current?.click();
  }

  const activeFile = draftReady ? pendingQueue[0] || null : null;

  if (!shop.isAcceptingJobs && submittedJobs.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm">
          <AlertCircle className="mx-auto h-11 w-11 text-amber-500" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">
            {shop.name} is Currently Paused
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            The shopkeeper has temporarily paused new print uploads. Please
            check at the counter.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-8 space-y-5">
      {/* Hidden shared file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
        onChange={(e) => handleFilesSelected(e.target.files)}
        className="hidden"
        disabled={!draftReady}
      />

      {draftError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          {draftError}
        </div>
      )}
      {!draftReady && (
        <p className="text-center text-xs font-medium text-slate-500">
          Restoring your saved draft…
        </p>
      )}

      {/* Shop Info Strip */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Accepting Prints
            </span>
          </div>
          <h1 className="mt-1 truncate text-lg sm:text-xl font-extrabold text-slate-900">
            {shop.name}
          </h1>
          {(shop.address || shop.pricingNote) && (
            <p className="truncate text-xs text-slate-500">
              {[shop.address, shop.pricingNote].filter(Boolean).join(" • ")}
            </p>
          )}
        </div>
        <ShieldCheck className="h-6 w-6 shrink-0 text-blue-700" />
      </div>

      {/* Confirmation Card (shown after at least 1 upload) */}
      {latestJob && (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-slate-900 to-blue-900 px-6 py-6 text-center text-white">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
              Today&apos;s Print Index Number
            </p>
            <p className="mt-1.5 font-mono-code text-5xl sm:text-6xl font-extrabold tracking-tight">
              {latestJob.indexCode}
            </p>
            <p className="mt-2 text-xs sm:text-sm font-medium text-blue-100 truncate">
              {latestJob.fileName}
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {(() => {
              const status = liveStatuses[latestJob.jobId] || latestJob.status;
              return (
                <div
                  className={`flex items-center gap-3 rounded-2xl border p-4 ${
                    status === "completed"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : status === "printing"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-blue-200 bg-blue-50 text-blue-900"
                  }`}
                >
                  {status === "completed" ? (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                  ) : status === "printing" ? (
                    <Printer className="h-6 w-6 shrink-0 text-amber-600 animate-pulse" />
                  ) : (
                    <Clock className="h-6 w-6 shrink-0 text-blue-600" />
                  )}
                  <div>
                    <p className="text-sm font-bold">
                      {status === "completed"
                        ? "Ready for Pickup at Counter!"
                        : status === "printing"
                        ? "Printing in Progress..."
                        : "Sent to Queue (Pending)"}
                    </p>
                    <p className="text-xs opacity-85">
                      Call out Index <strong>{latestJob.indexCode}</strong> at{" "}
                      {shop.name}.
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs space-y-2">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">File Name</span>
                <span className="font-bold text-slate-900 truncate">
                  {latestJob.fileName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Print Settings</span>
                <span className="font-semibold text-slate-900 text-right">
                  {latestJob.printSettings.copies}x •{" "}
                  {latestJob.printSettings.colorMode === "color"
                    ? "Color"
                    : "B&W"}{" "}
                  •{" "}
                  {latestJob.printSettings.sideMode === "double"
                    ? "Double-Sided"
                    : "Single-Sided"}{" "}
                  • {latestJob.printSettings.paperSize}
                  {latestJob.printSettings.pageRange !== "All"
                    ? ` • Pages ${latestJob.printSettings.pageRange}`
                    : ""}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleUploadMoreClick}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Upload More Files</span>
            </button>

            {submittedJobs.length > 1 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Uploaded This Session ({submittedJobs.length})
                </p>
                {submittedJobs.slice(1).map((job) => (
                  <div
                    key={job.jobId}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs border border-slate-200/70"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-code font-bold text-slate-900">
                        {job.indexCode}
                      </span>
                      <span className="truncate text-slate-700 font-medium">
                        {job.fileName}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 border border-slate-200">
                      {liveStatuses[job.jobId] || job.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Dropzone Hero Card (prominent before first upload, or compact trigger below confirmation) */}
      {!latestJob && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`group cursor-pointer rounded-3xl border-2 border-dashed p-6 sm:p-8 text-center transition-all shadow-sm ${
            dragActive
              ? "border-blue-600 bg-blue-50/70 scale-[1.01]"
              : "border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50/20"
          }`}
        >
          <div className="mx-auto flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-3xl bg-slate-50 border border-slate-100 p-3">
            <img
              src="/assets/upload-mascot.png"
              alt="Friendly print upload mascot"
              className="h-full w-full object-contain transition-transform group-hover:scale-105"
            />
          </div>

          <h2 className="mt-5 text-xl font-extrabold text-slate-900">
            Select PDFs or Images to Print
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            Tap here to pick <strong>PDF</strong>, <strong>JPG</strong>,{" "}
            <strong>PNG</strong>, or <strong>WebP</strong> files. You can crop,
            rotate, switch to crisp B&amp;W, and set copies before sending.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-sm group-hover:bg-blue-800 transition-colors">
            <UploadCloud className="h-4 w-4" />
            <span>Choose Files from Phone</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
              <FileText className="h-3.5 w-3.5 text-rose-600" />
              PDF Page Range &amp; Copies
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
              <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
              Image Crop, Rotate &amp; B&amp;W
            </span>
          </div>
        </div>
      )}

      {selectionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-800">
          {selectionError}
        </div>
      )}

      {/* Basic Correction & Print Prep Modal */}
      {activeFile && (
        <PrintPrepModal
          key={`${activeFile.name}-${activeFile.size}-${currentIndexInBatch}`}
          file={activeFile}
          queuePositionLabel={
            totalSelectedCount > 1
              ? `File ${currentIndexInBatch} of ${totalSelectedCount}`
              : undefined
          }
          defaultCustomerName={savedCustomerName}
          defaultCustomerPhone={savedCustomerPhone}
          submitting={submitting}
          uploadProgress={uploadProgress}
          error={uploadError}
          initialEditorState={editorDraft}
          onClose={handleCloseModal}
          onEditorStateChange={handleEditorStateChange}
          onConfirmUpload={handleConfirmUpload}
        />
      )}
    </div>
  );
}
