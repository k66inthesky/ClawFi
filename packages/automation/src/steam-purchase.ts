import type { Page } from "playwright";
import { AutomationError } from "@clawfi/types";
import { SELECTORS } from "./selectors.js";

const STEAM_SEARCH_URL = "https://store.steampowered.com/search/";

export async function purchaseGame(page: Page, gameTitle: string): Promise<string> {
  try {
    // Step 1: Search for game
    await page.goto(`${STEAM_SEARCH_URL}?term=${encodeURIComponent(gameTitle)}`, {
      waitUntil: "networkidle",
    });

    // Click first search result
    const firstResult = page.locator(SELECTORS.purchase.searchResult).first();
    await firstResult.waitFor({ timeout: 10_000 });
    await firstResult.click();

    // Step 2: Add to cart
    await page.waitForSelector(SELECTORS.purchase.addToCartButton, { timeout: 10_000 });
    await page.click(SELECTORS.purchase.addToCartButton);

    // Step 3: Go to cart
    await page.waitForTimeout(2_000);
    await page.click(SELECTORS.purchase.cartLink);

    // Step 4: Purchase for myself
    await page.waitForSelector(SELECTORS.purchase.purchaseForSelf, { timeout: 10_000 });
    await page.click(SELECTORS.purchase.purchaseForSelf);

    // Step 5: Select wallet payment
    await page.waitForSelector(SELECTORS.purchase.walletPayment, { timeout: 10_000 });
    await page.click(SELECTORS.purchase.walletPayment);

    // Step 6: Agree to SSA and purchase
    await page.click(SELECTORS.purchase.agreeCheckbox);
    await page.click(SELECTORS.purchase.purchaseButton);

    // Step 7: Wait for receipt
    await page.waitForSelector(SELECTORS.purchase.receiptArea, { timeout: 30_000 });

    const title = await page.textContent(SELECTORS.purchase.gameTitle);
    return title?.trim() ?? gameTitle;
  } catch (err) {
    throw new AutomationError("Failed to purchase game on Steam", "steam_purchase", err);
  }
}
