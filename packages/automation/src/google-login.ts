import type { Page } from "playwright";
import type { GoogleConfig } from "@clawfi/types";
import { AutomationError } from "@clawfi/types";

const GOOGLE_LOGIN_URL = "https://accounts.google.com/ServiceLogin";
const GOOGLE_MYACCOUNT_URL = "https://myaccount.google.com/";

export async function isLoggedIn(page: Page): Promise<boolean> {
  await page.goto(GOOGLE_MYACCOUNT_URL, { waitUntil: "networkidle", timeout: 30_000 });
  // If we're still on myaccount and not redirected to login, we're logged in
  return page.url().includes("myaccount.google.com");
}

export async function loginToGoogle(page: Page, config: GoogleConfig): Promise<void> {
  if (await isLoggedIn(page)) return;

  try {
    await page.goto(GOOGLE_LOGIN_URL, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForTimeout(2000);

    // Step 1: Enter email
    const emailInput = page.locator('input[type="email"]');
    await emailInput.waitFor({ timeout: 15_000 });
    await emailInput.fill(config.email);
    await page.waitForTimeout(500);

    // Click Next
    const nextButton = page.locator('#identifierNext button, #identifierNext');
    await nextButton.click();
    await page.waitForTimeout(3000);

    // Step 2: Enter password
    const passwordInput = page.locator('input[type="password"]');
    await passwordInput.waitFor({ timeout: 15_000 });
    await passwordInput.fill(config.password);
    await page.waitForTimeout(500);

    // Click Next
    const passwordNext = page.locator('#passwordNext button, #passwordNext');
    await passwordNext.click();

    // Step 3: Wait for login to complete
    await page.waitForTimeout(5000);

    // Verify login success - check URL or page content
    const currentUrl = page.url();
    if (currentUrl.includes("accounts.google.com/signin/rejected") ||
        currentUrl.includes("accounts.google.com/signin/challenge")) {
      throw new Error("Google login blocked or requires additional verification");
    }

    // Try navigating to myaccount to confirm
    await page.goto(GOOGLE_MYACCOUNT_URL, { waitUntil: "networkidle", timeout: 30_000 });
    if (!page.url().includes("myaccount.google.com")) {
      throw new Error("Google login verification failed - not redirected to myaccount");
    }

    console.log("[Google] Login successful");
  } catch (err) {
    try {
      await page.screenshot({ path: "screenshots/google_login_error.png", fullPage: true });
      console.error("Debug screenshot saved to screenshots/google_login_error.png");
      console.error("Page URL:", page.url());
    } catch { /* ignore */ }
    throw new AutomationError("Google login failed", "google_login", err);
  }
}
