"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LogOut,
  PauseCircle,
  PlayCircle,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { QrStandeeCard } from "@/components/QrStandeeCard";
import { getFirebaseDb, isFirebaseClientConfigured } from "@/lib/firebase/client";
import {
  directPrintJobFile,
  getAutoDeleteCountdown,
  getReadableFileType,
  isJobExpired24h,
} from "@/lib/utils/direct-print";
import { formatFileSize, formatIndexCode } from "@/lib/utils/slug";
import type {
  PrintJobDocument,
  PrintJobStatus,
  PrintSettings,
  ShopDocument,
} from "@/types/print-queue";

interface ShopDashboardClientProps {
  initialShop: ShopDocument;
}

function toIsoString(val: unknown): string {
  if (val && typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const notes = [880, 1174.66]; // A5 -> D6 subtle chime
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.29);
    });
  } catch {
    // ignore browser audio autoplay restrictions before first interaction
  }
}

function isPrintedStatus(status: PrintJobStatus): boolean {
  return status === "printed" || status === "completed";
}

export function ShopDashboardClient({ initialShop }: ShopDashboardClientProps) {
  const router = useRouter();
  const [shop, setShop] = useState<ShopDocument>(initialShop);
  const [jobs, setJobs] = useState<PrintJobDocument[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [liveMode, setLiveMode] = useState<"realtime" | "polling">("polling");
  const [filter, setFilter] = useState<"pending" | "printed" | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [printingJobId, setPrintingJobId] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [togglingAccept, setTogglingAccept] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const knownJobIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  // Tick 24h auto-delete countdowns every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const applyJobList = useCallback(
    (incoming: PrintJobDocument[]) => {
      if (!firstLoadRef.current && soundEnabled) {
        const hasNewPending = incoming.some(
          (j) => !isPrintedStatus(j.status) && !knownJobIdsRef.current.has(j.jobId)
        );
        if (hasNewPending) {
          playNotificationChime();
        }
      }
      knownJobIdsRef.current = new Set(incoming.map((j) => j.jobId));
      firstLoadRef.current = false;
      setJobs(incoming);
      setLoadingJobs(false);
    },
    [soundEnabled]
  );

  const fetchJobsFallback = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/jobs?shopId=${encodeURIComponent(shop.shopId)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.jobs)) {
        applyJobList(data.jobs);
      }
    } catch (err) {
      console.error("Failed to fetch jobs:", err);
    } finally {
      setLoadingJobs(false);
    }
  }, [shop.shopId, applyJobList]);

  useEffect(() => {
    const db = getFirebaseDb();
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let unsubscribe: (() => void) | null = null;

    if (db && isFirebaseClientConfigured()) {
      const q = query(
        collection(db, "shops", shop.shopId, "jobs"),
        orderBy("createdAt", "desc")
      );
      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          setLiveMode("realtime");
          const mapped: PrintJobDocument[] = snapshot.docs.map((doc) => {
            const d = doc.data();
            const ps = (d.printSettings || {}) as Partial<PrintSettings>;
            const indexNumber = Number(d.indexNumber ?? d.tokenNumber ?? 1);
            const indexCode =
              d.indexCode || d.tokenCode || formatIndexCode(indexNumber);
            const copies = Number(ps.copies ?? d.copies ?? 1);
            const colorMode = ps.colorMode ?? d.colorMode ?? "bw";
            const sideMode = ps.sideMode ?? d.sideMode ?? "single";
            const paperSize = ps.paperSize ?? d.paperSize ?? "A4";
            const pageRange = ps.pageRange || d.pageRange || "All";
            const notes = ps.notes || d.notes || undefined;

            return {
              jobId: doc.id,
              shopId: shop.shopId,
              indexNumber,
              indexCode,
              dailyDate: d.dailyDate || undefined,
              tokenNumber: indexNumber,
              tokenCode: indexCode,
              customerName: d.customerName || "Walk-in Customer",
              customerPhone: d.customerPhone || undefined,
              fileName: d.fileName,
              fileType: d.fileType || "application/octet-stream",
              fileSize: d.fileSize || 0,
              storagePath: d.storagePath,
              downloadUrl: d.downloadUrl,
              printSettings: {
                copies,
                colorMode,
                sideMode,
                paperSize,
                pageRange,
                notes,
                imagePrep: ps.imagePrep,
              },
              copies,
              colorMode,
              sideMode,
              paperSize,
              pageRange,
              notes,
              status: d.status || "pending",
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          applyJobList(mapped);
        },
        () => {
          setLiveMode("polling");
          fetchJobsFallback();
          if (!pollTimer) {
            pollTimer = setInterval(fetchJobsFallback, 5000);
          }
        }
      );
    } else {
      setLiveMode("polling");
      fetchJobsFallback();
      pollTimer = setInterval(fetchJobsFallback, 5000);
    }

    return () => {
      if (unsubscribe) unsubscribe();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [shop.shopId, applyJobList, fetchJobsFallback]);

  async function handleStatusChange(jobId: string, status: PrintJobStatus) {
    setBusyJobId(jobId);
    setActionError(null);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId: shop.shopId, status }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to update status.");
      }
      if (liveMode === "polling") {
        await fetchJobsFallback();
      } else {
        setJobs((prev) =>
          prev.map((j) => (j.jobId === jobId ? { ...j, status } : j))
        );
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update job status."
      );
    } finally {
      setBusyJobId(null);
    }
  }

  async function handleDirectPrint(job: PrintJobDocument) {
    setPrintingJobId(job.jobId);
    setActionError(null);
    try {
      await directPrintJobFile(job);
      await handleStatusChange(job.jobId, "printed");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Direct print failed. Check pop-up/print permissions."
      );
    } finally {
      setPrintingJobId(null);
    }
  }

  async function handleDeleteJob(jobId: string) {
    setBusyJobId(jobId);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/jobs/${encodeURIComponent(jobId)}?shopId=${encodeURIComponent(
          shop.shopId
        )}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to delete job.");
      }
      if (liveMode === "polling") {
        await fetchJobsFallback();
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete print job."
      );
    } finally {
      setBusyJobId(null);
    }
  }

  async function handleToggleAccepting() {
    setTogglingAccept(true);
    try {
      const nextVal = !shop.isAcceptingJobs;
      const res = await fetch(`/api/shops/${encodeURIComponent(shop.shopId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAcceptingJobs: nextVal }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.shop) setShop(data.shop);
      }
    } finally {
      setTogglingAccept(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/shops/logout", { method: "POST" });
    router.push("/auth");
    router.refresh();
  }

  const nonExpiredJobs = useMemo(
    () => jobs.filter((job) => !isJobExpired24h(job.createdAt, nowMs)),
    [jobs, nowMs]
  );

  const stats = useMemo(() => {
    const pending = nonExpiredJobs.filter(
      (j) => !isPrintedStatus(j.status)
    ).length;
    const printed = nonExpiredJobs.filter((j) =>
      isPrintedStatus(j.status)
    ).length;
    const copies = nonExpiredJobs
      .filter((j) => !isPrintedStatus(j.status))
      .reduce((acc, j) => acc + (j.printSettings?.copies ?? j.copies ?? 1), 0);
    return { pending, printed, copies, total: nonExpiredJobs.length };
  }, [nonExpiredJobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nonExpiredJobs.filter((job) => {
      const printed = isPrintedStatus(job.status);
      if (filter === "pending" && printed) return false;
      if (filter === "printed" && !printed) return false;
      if (!q) return true;
      return (
        job.indexCode.toLowerCase().includes(q) ||
        job.fileName.toLowerCase().includes(q) ||
        job.customerName.toLowerCase().includes(q)
      );
    });
  }, [nonExpiredJobs, filter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#fbfbf8] flex flex-col lg:flex-row">
      {/* Persistent Left Sidebar (Brand Logo + Permanent QR Code Preview) */}
      <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white">
        <div className="p-4 sm:p-5 lg:sticky lg:top-0 lg:max-h-screen lg:overflow-y-auto space-y-5">
          {/* Sidebar Brand Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/assets/brand-logo.svg"
                alt="PrintDesk QR Brand Logo"
                className="h-9 w-auto object-contain"
              />
              <div>
                <p className="text-sm font-extrabold text-slate-900 leading-none">
                  PrintDesk QR
                </p>
                <p className="mt-1 text-[11px] font-medium text-slate-500 leading-none">
                  Shopkeeper Console
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="lg:hidden xl:inline">Sign Out</span>
            </button>
          </div>

          {/* Permanent QR Code Preview & Downloadable Standee */}
          <QrStandeeCard
            shopId={shop.shopId}
            shopName={shop.name}
            address={shop.address}
          />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/brand-logo.svg"
                alt="PrintDesk QR"
                className="hidden sm:block lg:hidden h-8 w-auto object-contain"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                    {shop.name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                      liveMode === "realtime"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        liveMode === "realtime"
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-blue-500"
                      }`}
                    />
                    {liveMode === "realtime" ? "Live onSnapshot" : "Auto-Sync"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  Shop ID:{" "}
                  <code className="font-mono-code font-semibold text-slate-700">
                    {shop.shopId}
                  </code>
                  {shop.pricingNote ? ` • ${shop.pricingNote}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/upload/${shop.shopId}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <QrCode className="h-3.5 w-3.5 text-blue-700" />
                <span>Customer Page</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playNotificationChime();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                title="Toggle upload notification chime"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{soundEnabled ? "Chime On" : "Muted"}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleAccepting}
                disabled={togglingAccept}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  shop.isAcceptingJobs
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200"
                }`}
              >
                {shop.isAcceptingJobs ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>Accepting Uploads</span>
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Queue Paused</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-5">
          {/* Metrics Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Pending</p>
              <p className="mt-1 text-2xl font-extrabold text-blue-700">
                {stats.pending}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Printed</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {stats.printed}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Pending Copies
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.copies}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Jobs</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.total}
              </p>
            </div>
          </div>

          {actionError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-semibold text-red-800">
              {actionError}
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: "all", label: `All (${stats.total})` },
                  { id: "pending", label: `Pending (${stats.pending})` },
                  { id: "printed", label: `Printed (${stats.printed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    filter === tab.id
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search #01, filename, customer..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={fetchJobsFallback}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Refresh print queue"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Live Print Queue Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loadingJobs ? (
              <div className="p-12 text-center">
                <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" />
                <p className="mt-3 text-sm font-medium text-slate-500">
                  Listening to live print queue...
                </p>
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="p-12 text-center">
                <Printer className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 text-base font-bold text-slate-800">
                  No print jobs in this view
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  New customer uploads appear here instantaneously with a
                  notification chime.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left">
                  <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Index No.</th>
                      <th className="px-4 py-3.5">Customer File Name</th>
                      <th className="px-4 py-3.5">File Type</th>
                      <th className="px-4 py-3.5">
                        Copies &amp; Color/Page Settings
                      </th>
                      <th className="px-4 py-3.5">24h Auto-Delete</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredJobs.map((job) => {
                      const ps = job.printSettings || {
                        copies: job.copies,
                        colorMode: job.colorMode,
                        sideMode: job.sideMode,
                        paperSize: job.paperSize,
                        pageRange: job.pageRange,
                        notes: job.notes,
                      };
                      const fileTypeLabel = getReadableFileType(
                        job.fileType,
                        job.fileName
                      );
                      const isPdf = fileTypeLabel === "PDF";
                      const printed = isPrintedStatus(job.status);
                      const countdown = getAutoDeleteCountdown(
                        job.createdAt,
                        nowMs
                      );
                      const isPrintingThis = printingJobId === job.jobId;
                      const isBusy = busyJobId === job.jobId || isPrintingThis;

                      return (
                        <tr
                          key={job.jobId}
                          className={`transition-colors ${
                            printed
                              ? "bg-slate-50/40 hover:bg-slate-50"
                              : "bg-white hover:bg-blue-50/25"
                          }`}
                        >
                          {/* Index No. */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center justify-center rounded-xl px-3 py-1.5 font-mono-code text-sm font-extrabold ${
                                printed
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-slate-900 text-white"
                              }`}
                            >
                              {job.indexCode}
                            </span>
                          </td>

                          {/* Customer File Name */}
                          <td className="px-4 py-3.5 max-w-[260px]">
                            <p
                              className="truncate font-bold text-slate-900"
                              title={job.fileName}
                            >
                              {job.fileName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {job.customerName} •{" "}
                              {formatFileSize(job.fileSize)}
                            </p>
                            {ps.notes && (
                              <p className="mt-1 truncate text-[11px] font-medium text-amber-800 bg-amber-50 rounded px-1.5 py-0.5 inline-block max-w-full">
                                Note: {ps.notes}
                              </p>
                            )}
                          </td>

                          {/* File Type */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold border ${
                                isPdf
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
                              }`}
                            >
                              {isPdf ? (
                                <FileText className="h-3.5 w-3.5" />
                              ) : (
                                <ImageIcon className="h-3.5 w-3.5" />
                              )}
                              {fileTypeLabel}
                            </span>
                          </td>

                          {/* Copies & Color/Page Settings */}
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1.5 max-w-[240px]">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold text-slate-900">
                                {ps.copies}{" "}
                                {ps.copies === 1 ? "Copy" : "Copies"}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                  ps.colorMode === "color"
                                    ? "bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {ps.colorMode === "color"
                                  ? "Color"
                                  : "B&W"}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                {ps.sideMode === "double"
                                  ? "Double"
                                  : "Single"}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                {ps.paperSize}
                              </span>
                              {ps.pageRange && ps.pageRange !== "All" && (
                                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200">
                                  Pages: {ps.pageRange}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 24h Auto-Delete Countdown */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono-code text-xs font-semibold ${
                                countdown.isUrgent
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-slate-50 text-slate-600 border border-slate-200"
                              }`}
                            >
                              <Timer className="h-3.5 w-3.5" />
                              {countdown.label}
                            </span>
                          </td>

                          {/* Status (Pending / Printed) */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusChange(
                                  job.jobId,
                                  printed ? "pending" : "printed"
                                )
                              }
                              title="Click to toggle Pending / Printed"
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                printed
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                  : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                              }`}
                            >
                              {printed ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Printed</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3.5 w-3.5" />
                                  <span>Pending</span>
                                </>
                              )}
                            </button>
                          </td>

                          {/* Direct Print (No Download) + Delete */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDirectPrint(job)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>
                                  {isPrintingThis ? "Opening..." : "Print Now"}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteJob(job.jobId)}
                                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 cursor-pointer"
                                title="Delete job & storage file"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
