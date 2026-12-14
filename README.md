# PrintDesk QR — Stationery Shop Print Queue

A full-stack stationery & copy shop print queue application built with **Next.js (App Router)**, **Tailwind CSS**, **Cloud Firestore**, **Supabase Storage**, and **qrcode**.

## Features

- **Shopkeeper Registration & Login (`/auth`, `/register`, `/login`)**: Create a shop with a Shop Name and 4–6 digit PIN. Generates a permanent, URL-friendly `shopId` slug under `shops/{shopId}` in Firestore.
- **Permanent QR Code & Printable Standee (`/dashboard`)**: Uses the `qrcode` package to generate a static QR code pointing to `/upload/[shopId]`, plus a **Download Printable QR Standee** button that exports a high-resolution printable card featuring `/public/assets/brand-logo.svg`, the shop's name, and the permanent QR code.
- **Live Print Queue Dashboard (`/dashboard`)**: Real-time Firestore `onSnapshot` print queue (with API fallback) displaying daily index numbers, file previews, copies, B&W/Color, Single/Double-Sided, paper size, status controls, and automatic file cleanup on delete.
- **Zero-Login Customer Upload (`/upload/[shopId]`)**: Mobile-friendly upload page with local draft recovery in IndexedDB, crop/rotate/filter editing, undo/redo, print settings, and live queue tracking. Draft edits stay in the browser until Upload is clicked.
- **File retention**: Uploaded PDFs and images are saved in the private `print-jobs` Supabase bucket. Firestore job documents store the storage path and a 24-hour signed download URL; `/api/cleanup` removes both the Supabase object and Firestore job after 24 hours.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your Firebase Web App/Admin credentials and Supabase URL, anon key, and service-role key. Firebase backs shop accounts, print jobs/settings, daily indexes, and live dashboard snapshots. Create a **private** Supabase Storage bucket named `print-jobs` with a 25 MB file-size limit:

   ```bash
   cp .env.example .env.local
   ```

2. Deploy or apply the included Firestore rules in your Firebase Console.

3. Install dependencies and start the development server:

   ```bash
   npm install
   npm run dev
   ```

