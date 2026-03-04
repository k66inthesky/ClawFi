import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { AutomationError } from "@clawfi/types";

let _browser: Browser | null = null;

export async function launchBrowser(): Promise<Browser> {
  if (!_browser || !_browser.isConnected()) {
    _browser = await chromium.launch({
      headless: false,
      args: ["--disable-blink-features=AutomationControlled"],
    });
  }
  return _browser;
}

export async function createContext(browser: Browser, cookiesPath?: string): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  });

  if (cookiesPath) {
    try {
      const { readFile } = await import("node:fs/promises");
      const raw = await readFile(cookiesPath, "utf-8");
      const cookies = JSON.parse(raw);
      await context.addCookies(cookies);
    } catch {
      // No saved cookies – will do full login
    }
  }

  return context;
}

export async function closeBrowser(): Promise<void> {
  if (_browser) {
    await _browser.close();
    _browser = null;
  }
}

export async function newPage(context: BrowserContext): Promise<Page> {
  return context.newPage();
}
