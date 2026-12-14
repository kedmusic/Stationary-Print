"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Crop,
  Download,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";

interface LandingPageClientProps {
  sessionShopId?: string;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay, ease: EASE_OUT },
  }),
};

const workflowSteps = [
  {
    step: "01",
    title: "Scan QR",
    subtitle: "Permanent Counter Standee",
    description:
      "Customers point their phone camera at your laminated counter QR card. No app install, no WhatsApp number sharing, and the link never expires.",
    icon: QrCode,
    accent: "bg-blue-700 text-white",
    pill: "Permanent /upload/[shopId]",
  },
  {
    step: "02",
    title: "Edit & Upload",
    subtitle: "Crop, Rotate & Set Copies",
    description:
      "Inside the Print Prep Modal, customers crop & rotate photos, toggle High-Contrast B&W on Canvas, or pick PDF page ranges and copy counts.",
    icon: Crop,
    accent: "bg-slate-900 text-white",
    pill: "Daily #01 Index Token",
  },
  {
    step: "03",
    title: "Instant Print",
    subtitle: "Direct Print — Zero Downloads",
    description:
      "Jobs chime into your live dashboard. Click Print Now to open the system print dialog directly without cluttering your Downloads folder.",
    icon: Printer,
    accent: "bg-emerald-600 text-white",
    pill: "24h Auto-Delete Privacy",
  },
];

export function LandingPageClient({ sessionShopId }: LandingPageClientProps) {
  const primaryHref = sessionShopId
    ? `/dashboard/${sessionShopId}`
    : "/register";

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0}
              className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-3.5 py-1.5 text-xs font-bold text-blue-800 shadow-2xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-700" />
              <span>Scan QR → Edit &amp; Upload → Instant Print</span>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.08}
              className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-900 leading-[1.08]"
            >
              Turn your print counter into a{" "}
              <span className="text-blue-700">zero-friction queue.</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.16}
              className="max-w-xl text-base sm:text-lg text-slate-600 leading-relaxed"
            >
              Give walk-in customers one permanent QR standee. Receive
              pre-cropped, print-ready PDFs and high-contrast B&amp;W scans
              straight on your shopkeeper dashboard—with automatic 24-hour file
              cleanup.
            </motion.p>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.24}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 transition-colors"
              >
                <span>
                  {sessionShopId
                    ? "Open Shop Dashboard"
                    : "Create Shop & QR Standee"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              {!sessionShopId && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  Shopkeeper Sign In
                </Link>
              )}
            </motion.div>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.32}
              className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-slate-500"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Permanent Counter QR
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Direct Print (No Downloads)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                24h Auto-Delete Privacy
              </span>
            </motion.div>
          </div>

          {/* Right Hero Visual (/assets/hero-demo.webp) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: EASE_OUT }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-3xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/5">
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
                <img
                  src="/assets/hero-demo.webp"
                  alt="Stationery shop counter QR standee, smartphone document editor, and instant printer"
                  className="w-full h-auto object-cover aspect-video"
                />
              </div>

              {/* Floating Live Queue Pill */}
              <motion.div
                initial={{ opacity: 0, x: -16, y: 10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.5, delay: 0.42, ease: EASE_OUT }}
                className="mt-3 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-6 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-lg"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 font-mono-code text-xs font-extrabold text-white">
                  #01
                </span>
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    Assignment_Notes.pdf
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700">
                    2x • B&amp;W • Double-Sided • Ready
                  </p>
                </div>
              </motion.div>

              {/* Floating Privacy Pill */}
              <motion.div
                initial={{ opacity: 0, x: 16, y: -10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.5, delay: 0.52, ease: EASE_OUT }}
                className="hidden sm:flex absolute -top-4 right-5 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 shadow-md"
              >
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                <span>Auto-deletes in 24h</span>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Workflow Section: Scan QR -> Edit & Upload -> Instant Print */}
      <section className="border-t border-slate-200/80 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            className="text-center max-w-2xl mx-auto"
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-blue-700">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Scan QR → Edit &amp; Upload → Instant Print
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Built for busy campus stationery counters and xerox shops—zero
              login friction for customers, zero file mess for shopkeepers.
            </p>
          </motion.div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {workflowSteps.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.25 }}
                  custom={idx * 0.1}
                  className="group relative flex flex-col justify-between rounded-3xl border border-slate-200 bg-[#fbfbf8] p-6 sm:p-7 hover:border-blue-300 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.accent} shadow-xs`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="font-mono-code text-2xl font-extrabold text-slate-200 group-hover:text-blue-200 transition-colors">
                        {item.step}
                      </span>
                    </div>

                    <p className="mt-5 text-xs font-bold uppercase tracking-wider text-blue-700">
                      {item.subtitle}
                    </p>
                    <h3 className="mt-1 text-xl font-extrabold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200/70">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-mono-code text-[11px] font-semibold text-slate-700 border border-slate-200">
                      {item.pill}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mascot & Shopkeeper Feature Spotlight */}
      <section className="border-t border-slate-200/80 bg-[#fbfbf8] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 items-center rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-slate-50 border border-slate-100 p-6 sm:p-8"
            >
              <motion.img
                src="/assets/upload-mascot.png"
                alt="Friendly PrintDesk QR mascot"
                initial={{ y: 8 }}
                animate={{ y: [0, -6, 0] }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="h-52 w-52 sm:h-60 sm:w-60 object-contain"
              />
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 border border-blue-200">
                <UploadCloud className="h-3.5 w-3.5" />
                Mobile-First Customer Flow
              </span>
            </motion.div>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              custom={0.12}
              className="lg:col-span-7 space-y-5"
            >
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Clean prints for customers. Zero clutter for your counter PC.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every detail is built for real stationery counters—from crooked
                ID card photos to 50-page lecture PDFs.
              </p>

              <div className="grid gap-4 sm:grid-cols-2 pt-2">
                <div className="rounded-2xl border border-slate-200/80 bg-[#fbfbf8] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Crop className="h-4 w-4 text-blue-700" />
                    <span>Canvas Crop &amp; High-Contrast B&amp;W</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Customers rotate 90°, crop out desk edges, and convert phone
                    photos into crisp white-background B&amp;W prints before
                    uploading.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-[#fbfbf8] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Printer className="h-4 w-4 text-emerald-600" />
                    <span>Direct Print Without Downloading</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Click Print Now on your dashboard to open the system print
                    dialog directly via an in-memory Blob frame.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-[#fbfbf8] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Download className="h-4 w-4 text-indigo-600" />
                    <span>Printable QR Standee Card</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Export a ready-to-print standee featuring your shop name,
                    brand logo, and permanent QR code.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-[#fbfbf8] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-slate-800" />
                    <span>Automatic 24h File Cleanup</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Customer documents automatically expire from view after 24
                    hours and are purged from Storage &amp; Firestore via cron.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href={primaryHref}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
                >
                  <span>
                    {sessionShopId
                      ? "Go to Your Print Queue"
                      : "Register Your Shop Now"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/assets/brand-logo.svg"
              alt="PrintDesk QR"
              className="h-8 w-auto object-contain"
            />
            <span className="text-xs font-medium text-slate-500">
              Permanent QR Print Queues for Stationery &amp; Copy Shops
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <Link href="/register" className="hover:text-blue-700">
              Create Shop
            </Link>
            <Link href="/login" className="hover:text-blue-700">
              Shopkeeper Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
