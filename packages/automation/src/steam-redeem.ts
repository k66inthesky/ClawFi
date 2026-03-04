import type { Page } from "playwright";
import { AutomationError } from "@clawfi/types";
import { SELECTORS } from "./selectors.js";

const REDEEM_URL = "https://store.steampowered.com/account/redeemwalletcode";

export async function redeemWalletCode(page: Page, walletCode: string): Promise<void> {
  try {
    await page.goto(REDEEM_URL, { waitUntil: "networkidle" });

    await page.fill(SELECTORS.redeem.walletCodeInput, walletCode);
    await page.click(SELECTORS.redeem.redeemButton);

    // Wait for validation then confirm
    await page.waitForSelector(SELECTORS.redeem.redeemConfirm, { timeout: 10_000 });
    await page.click(SELECTORS.redeem.redeemConfirm);

    // Wait for success
    await page.waitForSelector(SELECTORS.redeem.successMessage, { timeout: 15_000 });
  } catch (err) {
    throw new AutomationError("Failed to redeem wallet code on Steam", "steam_redeem", err);
  }
}
