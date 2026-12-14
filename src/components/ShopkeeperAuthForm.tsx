"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  QrCode,
  Store,
} from "lucide-react";

interface ShopkeeperAuthFormProps {
  defaultMode?: "register" | "login";
}

function previewSlug(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42)
    .replace(/-+$/g, "");
  return base || "your-shop-name";
}

export function ShopkeeperAuthForm({
  defaultMode = "register",
}: ShopkeeperAuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "login">(defaultMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firebaseStatus, setFirebaseStatus] = useState<{
    client: boolean;
    admin: boolean;
  } | null>(null);

  // Register fields
  const [shopName, setShopName] = useState("");
  const [regPin, setRegPin] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [address, setAddress] = useState("");
  const [pricingNote, setPricingNote] = useState("");

  // Login fields
  const [shopIdentifier, setShopIdentifier] = useState("");
  const [loginPin, setLoginPin] = useState("");

  useEffect(() => {
    fetch("/api/shops/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.firebaseConfigured) {
          setFirebaseStatus(data.firebaseConfigured);
        }
        if (data.authenticated && data.shop) {
          router.replace(`/dashboard/${data.shop.shopId}`);
        }
      })
      .catch(() => {});
  }, [router]);

  const liveSlug = useMemo(() => previewSlug(shopName), [shopName]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/shops/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName,
          pin: regPin,
          ownerName,
          address,
          pricingNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create shop.");
        return;
      }
      router.push(`/dashboard/${data.shop.shopId}`);
      router.refresh();
    } catch {
      setError("Network error while registering shop.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/shops/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopIdentifier,
          pin: loginPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        return;
      }
      router.push(`/dashboard/${data.shop.shopId}`);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      {firebaseStatus && (!firebaseStatus.admin || !firebaseStatus.client) && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Firebase environment setup needed</p>
              <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                Add your Firebase Web App and Service Account credentials to{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono-code">
                  .env.local
                </code>{" "}
                (see{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono-code">
                  .env.example
                </code>
                ) and restart the Next.js server so shops and print jobs can be
                persisted to Firestore. Uploaded files are stored in Supabase
                Storage.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left column: Value prop */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <img
              src="/assets/brand-logo.svg"
              alt="PrintDesk QR"
              className="h-12 w-auto object-contain mb-4"
            />
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Your Permanent Print Counter QR in 15 Seconds
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Register your stationery or xerox shop once to get a permanent{" "}
              <span className="font-mono-code text-blue-700">
                /upload/[shopId]
              </span>{" "}
              QR standee that never expires.
            </p>

            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Unique, URL-friendly permanent{" "}
                  <code className="font-mono-code text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                    shops/&#123;shopId&#125;
                  </code>{" "}
                  slug
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  One-click <strong>Download Printable QR Standee</strong> card
                  with your shop name &amp; brand logo
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                <span>
                  Protected by your private 4–6 digit Shopkeeper PIN
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right column: Register / Login Card */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 py-4 text-sm font-bold transition-colors cursor-pointer ${
                  mode === "register"
                    ? "bg-white text-blue-700 border-b-2 border-blue-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Store className="h-4 w-4" />
                <span>Create New Shop</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 py-4 text-sm font-bold transition-colors cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-blue-700 border-b-2 border-blue-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <KeyRound className="h-4 w-4" />
                <span>Shopkeeper Sign In</span>
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {error && (
                <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                  {error}
                </div>
              )}

              {mode === "register" ? (
                <form onSubmit={handleRegister} className="space-y-5">
                  <div>
                    <label
                      htmlFor="shopName"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Shop Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="shopName"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      placeholder="e.g. Sharma Stationery & Xerox"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      Permanent Upload Link:{" "}
                      <span className="font-mono-code font-medium text-blue-700">
                        /upload/{liveSlug}
                      </span>
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="regPin"
                        className="block text-sm font-semibold text-slate-800"
                      >
                        Shopkeeper PIN (4–6 digits){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="regPin"
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4,6}"
                        required
                        maxLength={6}
                        placeholder="e.g. 2468"
                        value={regPin}
                        onChange={(e) =>
                          setRegPin(e.target.value.replace(/\D/g, ""))
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono-code text-sm tracking-widest text-slate-900 placeholder:text-slate-400 placeholder:tracking-normal focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ownerName"
                        className="block text-sm font-semibold text-slate-800"
                      >
                        Owner / Counter Name{" "}
                        <span className="text-slate-400 font-normal">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="ownerName"
                        type="text"
                        maxLength={60}
                        placeholder="e.g. Rajesh Sharma"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="address"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Shop Address / Campus Landmark{" "}
                      <span className="text-slate-400 font-normal">
                        (optional, printed on QR standee)
                      </span>
                    </label>
                    <input
                      id="address"
                      type="text"
                      maxLength={100}
                      placeholder="e.g. Near Engineering Gate 2, Ground Floor"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pricingNote"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Customer Rate Note{" "}
                      <span className="text-slate-400 font-normal">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="pricingNote"
                      type="text"
                      maxLength={120}
                      placeholder="e.g. B&W ₹2/page • Color ₹10/page • Spiral Binding ₹30"
                      value={pricingNote}
                      onChange={(e) => setPricingNote(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <span>
                      {loading
                        ? "Creating Permanent Shop & QR..."
                        : "Create Shop & Generate Permanent QR"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-5">
                  <div>
                    <label
                      htmlFor="shopIdentifier"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Shop ID or Shop Name{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="shopIdentifier"
                      type="text"
                      required
                      placeholder="e.g. sharma-stationery-xerox or Sharma Stationery & Xerox"
                      value={shopIdentifier}
                      onChange={(e) => setShopIdentifier(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="loginPin"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Shopkeeper PIN <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="loginPin"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4,6}"
                      required
                      maxLength={6}
                      placeholder="Enter 4–6 digit PIN"
                      value={loginPin}
                      onChange={(e) =>
                        setLoginPin(e.target.value.replace(/\D/g, ""))
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono-code text-sm tracking-widest text-slate-900 placeholder:text-slate-400 placeholder:tracking-normal focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <span>
                      {loading ? "Signing In..." : "Open Print Queue Dashboard"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
