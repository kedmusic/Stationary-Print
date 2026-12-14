import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrintDesk QR — Stationery Shop Print Queue",
  description:
    "Permanent QR standees and real-time print queues for stationery and copy shops. Customers scan, upload, and pick up without sharing personal numbers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fbfbf8] text-slate-900 selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
