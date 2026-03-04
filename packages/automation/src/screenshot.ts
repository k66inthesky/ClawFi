import { createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright";
import type { ScreenshotArtifact } from "@clawfi/types";

export async function takeScreenshot(
  page: Page,
  dir: string,
  step: string,
): Promise<ScreenshotArtifact> {
  await mkdir(dir, { recursive: true });
  const filename = `${step}_${Date.now()}.png`;
  const path = join(dir, filename);
  await page.screenshot({ path, fullPage: true });

  const buf = await readFile(path);
  const sha256 = createHash("sha256").update(buf).digest("hex");

  return { step, path, sha256, timestamp: Date.now() };
}
