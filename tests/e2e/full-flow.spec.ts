import { expect, test } from "@playwright/test";

const PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

test("UI, signup, login, upload, queue, and direct print", async ({ page }) => {
  const stamp = Date.now();
  const shopName = `Playwright Shop ${stamp}`;
  const pin = "2468";
  const uploadFileName = "playwright-upload.png";

  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Turn your print counter into a zero-friction queue/i,
    })
  ).toBeVisible();
  await page.getByRole("link", { name: "Create Shop & QR Standee" }).click();
  await expect(page).toHaveURL(/\/register$/);

  await page.locator("#shopName").fill(shopName);
  await page.locator("#regPin").fill(pin);
  await page.locator("#ownerName").fill("Playwright Owner");
  await page.locator("#address").fill("Test Counter");
  await page.locator("#pricingNote").fill("Test printing rates");
  await page
    .getByRole("button", { name: "Create Shop & Generate Permanent QR" })
    .click();

  await expect(page).toHaveURL(/\/dashboard\/[^/]+$/);
  const shopId = new URL(page.url()).pathname.split("/").pop();
  expect(shopId).toBeTruthy();
  await expect(page.getByRole("heading", { name: shopName })).toBeVisible();

  await page.getByTitle("Sign Out").click();
  await expect(page).toHaveURL(/\/auth$/);

  await page.goto("/login");
  await page.locator("#shopIdentifier").fill(shopName);
  await page.locator("#loginPin").fill("9999");
  await page
    .getByRole("button", { name: "Open Print Queue Dashboard" })
    .click();
  await expect(page.getByText("Incorrect Shopkeeper PIN.")).toBeVisible();

  await page.locator("#loginPin").fill(pin);
  await page
    .getByRole("button", { name: "Open Print Queue Dashboard" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/${shopId}$`));
  await expect(page.getByRole("heading", { name: shopName })).toBeVisible();

  await page.goto(`/upload/${shopId}`);
  await expect(
    page.getByRole("heading", { name: "Select PDFs or Images to Print" })
  ).toBeVisible();

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: "unsupported.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a supported upload"),
  });
  await expect(
    page.getByText(/Unsupported file "unsupported\.txt"/)
  ).toBeVisible();

  await fileInput.setInputFiles({
    name: uploadFileName,
    mimeType: "image/png",
    buffer: PNG_BUFFER,
  });
  await expect(
    page.getByRole("heading", { name: "Basic Correction & Print Prep" })
  ).toBeVisible();

  await page.locator("#prep-customer-name").fill("Playwright Customer");
  await page.getByRole("button", { name: "High-Contrast B&W" }).click();
  await page.getByRole("button", { name: "Increase copies" }).click();
  await page.locator("#prep-paper-size").selectOption("Letter");
  await page.getByRole("button", { name: "Double-Sided" }).click();
  await page.locator("#prep-notes").fill("Playwright upload test");
  await page
    .getByRole("button", { name: "Upload & Send to Print Queue" })
    .click();

  await expect(page.getByText("Sent to Queue (Pending)")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText(uploadFileName, { exact: true })).toBeVisible();

  await page.addInitScript(() => {
    window.print = () => {
      const topWindow = window.top ?? window;
      (
        topWindow as unknown as {
          __playwrightPrintCalled?: boolean;
        }
      ).__playwrightPrintCalled = true;
    };
  });

  await page.goto(`/dashboard/${shopId}`);
  await expect(page.getByText(uploadFileName, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Print Now" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __playwrightPrintCalled?: boolean;
            }
          ).__playwrightPrintCalled ?? false
      )
    )
    .toBe(true);

  await page.getByTitle("Click to toggle Pending / Printed").click();
  await expect(page.getByText("Printed", { exact: true })).toBeVisible();

  await page.getByTitle("Delete job & storage file").click();
  await expect(page.getByText(uploadFileName, { exact: true })).toHaveCount(0);
});
