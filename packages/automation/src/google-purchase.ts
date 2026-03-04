import type { Page } from "playwright";
import { AutomationError } from "@clawfi/types";
import { SELECTORS } from "./selectors.js";

const PLAY_SEARCH_URL = "https://play.google.com/store/search";

export async function purchaseApp(page: Page, appName: string): Promise<string> {
  try {
    // Step 1: Search for the app
    await page.goto(`${PLAY_SEARCH_URL}?q=${encodeURIComponent(appName)}&c=apps`, {
      waitUntil: "networkidle",
      timeout: 30_000,
    });
    await page.waitForTimeout(2000);

    // Step 2: Click first result
    const firstResult = page.locator(SELECTORS.purchase.searchResult).first();
    await firstResult.waitFor({ timeout: 10_000 });
    await firstResult.click();
    await page.waitForTimeout(2000);

    // Step 3: Click the buy/price button
    const buyButton = page.locator(SELECTORS.purchase.buyButton);
    await buyButton.waitFor({ timeout: 10_000 });
    await buyButton.click();
    await page.waitForTimeout(2000);

    // Step 4: Select Google Play balance as payment method (if payment picker shows)
    const balanceOption = page.locator(SELECTORS.purchase.balancePayment);
    if (await balanceOption.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await balanceOption.click();
      await page.waitForTimeout(1000);
    }

    // Step 5: Confirm purchase
    const confirmButton = page.locator(SELECTORS.purchase.confirmButton);
    await confirmButton.waitFor({ timeout: 10_000 });
    await confirmButton.click();

    // Step 6: Wait for purchase completion
    await page.waitForTimeout(5000);

    // Check for success
    const successIndicator = page.locator(SELECTORS.purchase.successMessage);
    await successIndicator.waitFor({ timeout: 30_000 });

    const title = await page.locator(SELECTORS.purchase.appTitle).textContent();
    console.log(`[Google Play] Successfully purchased: ${title?.trim() ?? appName}`);
    return title?.trim() ?? appName;
  } catch (err) {
    try {
      await page.screenshot({ path: "screenshots/google_purchase_error.png", fullPage: true });
      console.error("Debug screenshot saved to screenshots/google_purchase_error.png");
    } catch { /* ignore */ }
    throw new AutomationError("Failed to purchase app on Google Play", "google_purchase", err);
  }
}
