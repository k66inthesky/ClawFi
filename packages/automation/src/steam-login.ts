import type { Page } from "playwright";
import * as OTPAuth from "otpauth";
import type { SteamConfig } from "@clawfi/types";
import { AutomationError } from "@clawfi/types";
import { SELECTORS } from "./selectors.js";

const STEAM_LOGIN_URL = "https://store.steampowered.com/login/";
const STEAM_STORE_URL = "https://store.steampowered.com/";

export async function isLoggedIn(page: Page): Promise<boolean> {
  await page.goto(STEAM_STORE_URL, { waitUntil: "networkidle", timeout: 30_000 });
  return page.locator('#account_pulldown, .playerAvatar, [class*="accountName"]').isVisible();
}

export async function loginToSteam(page: Page, config: SteamConfig): Promise<void> {
  if (await isLoggedIn(page)) return;

  try {
    await page.goto(STEAM_LOGIN_URL, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForTimeout(3000);

    // Password input is unique on Steam login page — use it as anchor
    const passwordInput = page.locator('input[type="password"]').first();
    await passwordInput.waitFor({ timeout: 15_000 });

    // Tag the username input via evaluate so we can use Playwright's native fill()
    // Walk up from password input to find the sibling text input in the same form container
    const tagged = await page.evaluate(() => {
      const pwInput = document.querySelector('input[type="password"]');
      if (!pwInput) return false;

      // Walk up from password to find the nearest container with a text input sibling
      let container = pwInput.parentElement;
      for (let i = 0; i < 10 && container; i++) {
        const textInputs = container.querySelectorAll('input[type="text"]');
        for (const el of textInputs) {
          // Skip the search bar (has "search" placeholder or is in the nav header)
          const placeholder = (el as HTMLInputElement).placeholder.toLowerCase();
          if (placeholder.includes("search")) continue;
          if (el.id === "store_nav_search_term") continue;
          if (el.id === "authcode" || el.id === "friendlyname" || el.id === "twofactorcode_entry") continue;
          // Found the login username input — tag it
          el.setAttribute("data-clawfi-username", "1");
          return true;
        }
        container = container.parentElement;
      }
      return false;
    });

    if (tagged) {
      // Use Playwright's native fill() which properly triggers React events
      const usernameInput = page.locator('[data-clawfi-username="1"]');
      await usernameInput.fill(config.username);
      await passwordInput.fill(config.password);
      console.log("[Steam] Filled username and password via tagged selector");
    } else {
      // Fallback: keyboard navigation from password field
      console.log("[Steam] Fallback: keyboard navigation from password field");
      await passwordInput.click();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.type(config.username, { delay: 50 });
      await passwordInput.click();
      await passwordInput.type(config.password, { delay: 50 });
    }

    await page.waitForTimeout(500);

    // Tag the login submit button (in the same container as the password input)
    await page.evaluate(() => {
      const pwInput = document.querySelector('input[type="password"]');
      if (!pwInput) return;
      let container = pwInput.parentElement;
      for (let i = 0; i < 10 && container; i++) {
        const btn = container.querySelector('button[type="submit"]');
        if (btn) {
          btn.setAttribute("data-clawfi-login-submit", "1");
          return;
        }
        container = container.parentElement;
      }
    });

    const loginBtn = page.locator('[data-clawfi-login-submit="1"]');
    if (await loginBtn.isVisible()) {
      await loginBtn.click();
      console.log("[Steam] Clicked login submit button");
    } else {
      // Fallback: press Enter on the password field
      await passwordInput.press("Enter");
      console.log("[Steam] Pressed Enter on password field");
    }

    // Handle TOTP / Steam Guard
    if (config.totpSecret) {
      // Wait for TOTP input to appear
      const totpInput = page.locator('input[type="text"], input[type="tel"]').nth(0);
      await totpInput.waitFor({ timeout: 15_000 });
      await page.waitForTimeout(1000);

      const totp = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(config.totpSecret),
        digits: 5,
        period: 30,
        algorithm: "SHA1",
      });

      const code = totp.generate();

      // Steam Guard code input might be multiple single-char inputs
      const charInputs = page.locator('input[type="text"][maxlength="1"]');
      const charCount = await charInputs.count();
      if (charCount >= 5) {
        for (let i = 0; i < code.length; i++) {
          await charInputs.nth(i).fill(code[i]);
        }
      } else {
        await totpInput.fill(code);
      }

      // Submit might be auto or via button
      const submitBtn = page.locator('button[type="submit"]');
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
      }
    }

    // Wait a moment for form submission to process
    await page.waitForTimeout(3000);
    console.log("[Steam] After submit, URL:", page.url());

    // Debug screenshot after submit
    try {
      await page.screenshot({ path: "screenshots/steam_after_submit.png", fullPage: true });
    } catch { /* ignore */ }

    // Wait for successful login - check for account indicators or URL change
    await page.waitForFunction(
      () => {
        const body = document.body?.innerHTML ?? "";
        return body.includes("account_pulldown") ||
               body.includes("playerAvatar") ||
               body.includes("account_name") ||
               document.querySelector("#account_pulldown") !== null;
      },
      { timeout: 60_000 },
    );
  } catch (err) {
    // Save debug screenshot
    try {
      await page.screenshot({ path: "screenshots/steam_login_error.png", fullPage: true });
      console.error("Debug screenshot saved to screenshots/steam_login_error.png");
      console.error("Page URL:", page.url());
      console.error("Error detail:", err instanceof Error ? err.message : err);
    } catch { /* ignore screenshot errors */ }
    throw new AutomationError("Steam login failed", "steam_login", err);
  }
}
