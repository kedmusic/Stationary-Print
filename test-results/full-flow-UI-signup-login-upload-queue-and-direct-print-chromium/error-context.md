# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: full-flow.spec.ts >> UI, signup, login, upload, queue, and direct print
- Location: tests\e2e\full-flow.spec.ts:8:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/register$/
Received string:  "http://127.0.0.1:3000/"
Timeout: 15000ms

Call log:
  - Expect "toHaveURL" with timeout 15000ms
    33 × locator resolved to <html lang="en">…</html>
       - unexpected value "http://127.0.0.1:3000/"

```

```yaml
- banner:
  - link "PrintDesk QR Brand Logo PrintDesk QR Stationery Print Queue":
    - /url: /
    - img "PrintDesk QR Brand Logo"
    - paragraph: PrintDesk QR
    - paragraph: Stationery Print Queue
  - navigation:
    - link "Shopkeeper Portal":
      - /url: /auth
- main:
  - text: Scan QR → Edit & Upload → Instant Print
  - heading "Turn your print counter into a zero-friction queue." [level=1]
  - paragraph: Give walk-in customers one permanent QR standee. Receive pre-cropped, print-ready PDFs and high-contrast B&W scans straight on your shopkeeper dashboard—with automatic 24-hour file cleanup.
  - link "Create Shop & QR Standee":
    - /url: /register
  - link "Shopkeeper Sign In":
    - /url: /login
  - text: Permanent Counter QR Direct Print (No Downloads) 24h Auto-Delete Privacy
  - img "Stationery shop counter QR standee, smartphone document editor, and instant printer"
  - text: "#01"
  - paragraph: Assignment_Notes.pdf
  - paragraph: 2x • B&W • Double-Sided • Ready
  - text: Auto-deletes in 24h
  - paragraph: How It Works
  - heading "Scan QR → Edit & Upload → Instant Print" [level=2]
  - paragraph: Built for busy campus stationery counters and xerox shops—zero login friction for customers, zero file mess for shopkeepers.
  - text: "01"
  - paragraph: Permanent Counter Standee
  - heading "Scan QR" [level=3]
  - paragraph: Customers point their phone camera at your laminated counter QR card. No app install, no WhatsApp number sharing, and the link never expires.
  - text: Permanent /upload/[shopId] 02
  - paragraph: Crop, Rotate & Set Copies
  - heading "Edit & Upload" [level=3]
  - paragraph: Inside the Print Prep Modal, customers crop & rotate photos, toggle High-Contrast B&W on Canvas, or pick PDF page ranges and copy counts.
  - text: "Daily #01 Index Token 03"
  - paragraph: Direct Print — Zero Downloads
  - heading "Instant Print" [level=3]
  - paragraph: Jobs chime into your live dashboard. Click Print Now to open the system print dialog directly without cluttering your Downloads folder.
  - text: 24h Auto-Delete Privacy
  - img "Friendly PrintDesk QR mascot"
  - text: Mobile-First Customer Flow
  - heading "Clean prints for customers. Zero clutter for your counter PC." [level=2]
  - paragraph: Every detail is built for real stationery counters—from crooked ID card photos to 50-page lecture PDFs.
  - text: Canvas Crop & High-Contrast B&W
  - paragraph: Customers rotate 90°, crop out desk edges, and convert phone photos into crisp white-background B&W prints before uploading.
  - text: Direct Print Without Downloading
  - paragraph: Click Print Now on your dashboard to open the system print dialog directly via an in-memory Blob frame.
  - text: Printable QR Standee Card
  - paragraph: Export a ready-to-print standee featuring your shop name, brand logo, and permanent QR code.
  - text: Automatic 24h File Cleanup
  - paragraph: Customer documents automatically expire from view after 24 hours and are purged from Storage & Firestore via cron.
  - link "Register Your Shop Now":
    - /url: /register
  - img "PrintDesk QR"
  - text: Permanent QR Print Queues for Stationery & Copy Shops
  - link "Create Shop":
    - /url: /register
  - link "Shopkeeper Sign In":
    - /url: /login
- alert
```

# Test source

```ts
  1   | import { expect, test } from "@playwright/test";
  2   | 
  3   | const PNG_BUFFER = Buffer.from(
  4   |   "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  5   |   "base64"
  6   | );
  7   | 
  8   | test("UI, signup, login, upload, queue, and direct print", async ({ page }) => {
  9   |   const stamp = Date.now();
  10  |   const shopName = `Playwright Shop ${stamp}`;
  11  |   const pin = "2468";
  12  |   const uploadFileName = "playwright-upload.png";
  13  | 
  14  |   await page.goto("/");
  15  |   await expect(
  16  |     page.getByRole("heading", {
  17  |       name: /Turn your print counter into a zero-friction queue/i,
  18  |     })
  19  |   ).toBeVisible();
  20  |   await page.getByRole("link", { name: "Create Shop & QR Standee" }).click();
> 21  |   await expect(page).toHaveURL(/\/register$/);
      |                      ^ Error: expect(page).toHaveURL(expected) failed
  22  | 
  23  |   await page.locator("#shopName").fill(shopName);
  24  |   await page.locator("#regPin").fill(pin);
  25  |   await page.locator("#ownerName").fill("Playwright Owner");
  26  |   await page.locator("#address").fill("Test Counter");
  27  |   await page.locator("#pricingNote").fill("Test printing rates");
  28  |   await page
  29  |     .getByRole("button", { name: "Create Shop & Generate Permanent QR" })
  30  |     .click();
  31  | 
  32  |   await expect(page).toHaveURL(/\/dashboard\/[^/]+$/);
  33  |   const shopId = new URL(page.url()).pathname.split("/").pop();
  34  |   expect(shopId).toBeTruthy();
  35  |   await expect(page.getByRole("heading", { name: shopName })).toBeVisible();
  36  | 
  37  |   await page.getByTitle("Sign Out").click();
  38  |   await expect(page).toHaveURL(/\/auth$/);
  39  | 
  40  |   await page.goto("/login");
  41  |   await page.locator("#shopIdentifier").fill(shopName);
  42  |   await page.locator("#loginPin").fill("9999");
  43  |   await page
  44  |     .getByRole("button", { name: "Open Print Queue Dashboard" })
  45  |     .click();
  46  |   await expect(page.getByText("Incorrect Shopkeeper PIN.")).toBeVisible();
  47  | 
  48  |   await page.locator("#loginPin").fill(pin);
  49  |   await page
  50  |     .getByRole("button", { name: "Open Print Queue Dashboard" })
  51  |     .click();
  52  |   await expect(page).toHaveURL(new RegExp(`/dashboard/${shopId}$`));
  53  |   await expect(page.getByRole("heading", { name: shopName })).toBeVisible();
  54  | 
  55  |   await page.goto(`/upload/${shopId}`);
  56  |   await expect(
  57  |     page.getByRole("heading", { name: "Select PDFs or Images to Print" })
  58  |   ).toBeVisible();
  59  | 
  60  |   const fileInput = page.locator('input[type="file"]');
  61  |   await fileInput.setInputFiles({
  62  |     name: "unsupported.txt",
  63  |     mimeType: "text/plain",
  64  |     buffer: Buffer.from("not a supported upload"),
  65  |   });
  66  |   await expect(
  67  |     page.getByText(/Unsupported file "unsupported\.txt"/)
  68  |   ).toBeVisible();
  69  | 
  70  |   await fileInput.setInputFiles({
  71  |     name: uploadFileName,
  72  |     mimeType: "image/png",
  73  |     buffer: PNG_BUFFER,
  74  |   });
  75  |   await expect(
  76  |     page.getByRole("heading", { name: "Basic Correction & Print Prep" })
  77  |   ).toBeVisible();
  78  | 
  79  |   await page.locator("#prep-customer-name").fill("Playwright Customer");
  80  |   await page.getByRole("button", { name: "High-Contrast B&W" }).click();
  81  |   await page.getByRole("button", { name: "Increase copies" }).click();
  82  |   await page.locator("#prep-paper-size").selectOption("Letter");
  83  |   await page.getByRole("button", { name: "Double-Sided" }).click();
  84  |   await page.locator("#prep-notes").fill("Playwright upload test");
  85  |   await page
  86  |     .getByRole("button", { name: "Upload & Send to Print Queue" })
  87  |     .click();
  88  | 
  89  |   await expect(page.getByText("Sent to Queue (Pending)")).toBeVisible({
  90  |     timeout: 60_000,
  91  |   });
  92  |   await expect(page.getByText(uploadFileName, { exact: true })).toBeVisible();
  93  | 
  94  |   await page.addInitScript(() => {
  95  |     window.print = () => {
  96  |       const topWindow = window.top ?? window;
  97  |       (
  98  |         topWindow as unknown as {
  99  |           __playwrightPrintCalled?: boolean;
  100 |         }
  101 |       ).__playwrightPrintCalled = true;
  102 |     };
  103 |   });
  104 | 
  105 |   await page.goto(`/dashboard/${shopId}`);
  106 |   await expect(page.getByText(uploadFileName, { exact: true })).toBeVisible({
  107 |     timeout: 30_000,
  108 |   });
  109 |   await page.getByRole("button", { name: "Print Now" }).click();
  110 |   await expect
  111 |     .poll(() =>
  112 |       page.evaluate(
  113 |         () =>
  114 |           (
  115 |             window as unknown as {
  116 |               __playwrightPrintCalled?: boolean;
  117 |             }
  118 |           ).__playwrightPrintCalled ?? false
  119 |       )
  120 |     )
  121 |     .toBe(true);
```