"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, LayoutDashboard, QrCode } from "lucide-react";

interface NavbarProps {
  shopName?: string;
  shopId?: string;
  showDashboardActions?: boolean;
}

export function Navbar({
  shopName,
  shopId,
  showDashboardActions = false,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/shops/logout", { method: "POST" });
    router.push("/auth");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <img
            src="/assets/brand-logo.svg"
            alt="PrintDesk QR Brand Logo"
            className="h-10 w-auto object-contain transition-transform group-hover:scale-[1.02]"
          />
          <div className="hidden sm:block border-l border-slate-200 pl-3">
            <p className="text-sm font-bold tracking-tight text-slate-900 leading-none">
              PrintDesk QR
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 leading-none">
              Stationery Print Queue
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {shopName && shopId ? (
            <>
              <div className="hidden md:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="font-semibold text-slate-800">{shopName}</span>
                <span className="font-mono-code text-slate-400">
                  /{shopId}
                </span>
              </div>

              {showDashboardActions ? (
                <>
                  <Link
                    href={`/upload/${shopId}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <QrCode className="h-3.5 w-3.5 text-blue-600" />
                    <span className="hidden sm:inline">Upload Page</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <Link
                  href={`/dashboard/${shopId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Shop Dashboard</span>
                </Link>
              )}
            </>
          ) : (
            <>
              {pathname !== "/auth" && (
                <Link
                  href="/auth"
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-800 transition-colors"
                >
                  Shopkeeper Portal
                </Link>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
