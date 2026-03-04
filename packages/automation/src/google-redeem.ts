import type { Page } from "playwright";
import { AutomationError } from "@clawfi/types";
import { SELECTORS } from "./selectors.js";

const REDEEM_URL = "https://play.google.com/redeem";

export async function redeemPlayCode(page: Page, code: string): Promise<void> {
  try {
    await page.goto(REDEEM_URL, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForTimeout(2000);

    // Enter the gift card code
    const codeInput = page.locator(SELECTORS.redeem.codeInput);
    await codeInput.waitFor({ timeout: 15_000 });
    await codeInput.fill(code);
    await page.waitForTimeout(500);

    // Click Redeem button
    const redeemButton = page.locator(SELECTORS.redeem.redeemButton);
    await redeemButton.click();
    await page.waitForTimeout(2000);

    // Confirm redemption if confirmation dialog appears
    const confirmButton = page.locator(SELECTORS.redeem.confirmButton);
    if (await confirmButton.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await confirmButton.click();
    }

    // Wait for success indication
    await page.waitForTimeout(3000);

    // Check for success message or balance update
    const successIndicator = page.locator(SELECTORS.redeem.successMessage);
    await successIndicator.waitFor({ timeout: 15_000 });

    console.log("[Google Play] Gift card redeemed successfully");
  } catch (err) {
    try {
      await page.screenshot({ path: "screenshots/google_redeem_error.png", fullPage: true });
      console.error("Debug screenshot saved to screenshots/google_redeem_error.png");
    } catch { /* ignore */ }
    throw new AutomationError("Failed to redeem gift card on Google Play", "google_redeem", err);
  }
}
