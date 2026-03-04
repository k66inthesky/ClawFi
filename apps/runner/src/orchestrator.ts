import { randomUUID } from "node:crypto";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

import type {
  ClawFiConfig,
  PipelineStep,
  StepResult,
  PipelineContext,
  ScreenshotArtifact,
  VendorQuote,
  VendorPurchaseResult,
  PolicyCheckResult,
  AnchorRecord,
  WalrusUploadResult,
  ProofBundle,
} from "@clawfi/types";

import { fetchPolicy, checkPolicy } from "@clawfi/policy";
import { createPayFn, getAddress, loadKeypair } from "@clawfi/sui";
import { GiftFiVendor } from "@clawfi/vendor";
import {
  launchBrowser,
  createContext,
  newPage,
  closeBrowser,
  loginToGoogle,
  redeemPlayCode,
  purchaseApp,
  takeScreenshot,
} from "@clawfi/automation";
import { assembleBundle, anchorProof, uploadToWalrus } from "@clawfi/proof";

export interface RunOptions {
  appName: string;
  amountUsd: number;
  screenshotDir?: string;
}

async function runStep<T>(
  step: PipelineStep,
  fn: () => Promise<T>,
): Promise<StepResult<T>> {
  const start = Date.now();
  try {
    const data = await fn();
    return { step, success: true, data, durationMs: Date.now() - start };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { step, success: false, error: message, durationMs: Date.now() - start };
  }
}

export async function orchestrate(
  config: ClawFiConfig,
  opts: RunOptions,
): Promise<ProofBundle> {
  const sessionId = randomUUID();
  const startedAt = Date.now();
  const screenshotDir = opts.screenshotDir ?? join("screenshots", sessionId);
  await mkdir(screenshotDir, { recursive: true });

  const screenshots: ScreenshotArtifact[] = [];
  const results: StepResult[] = [];

  let paymentTxDigest: string | undefined;
  let walletCode: string | undefined;
  let anchorRecord: AnchorRecord | undefined;
  let walrusResult: WalrusUploadResult | undefined;

  const fail = async (error: string): Promise<ProofBundle> => {
    const bundle = assembleBundle({
      sessionId,
      startedAt,
      gameTitle: opts.appName,
      amountSui: "0",
      paymentTxDigest,
      screenshots,
      partial: true,
      error,
    });
    const outPath = join(screenshotDir, "proof_bundle_partial.json");
    await writeFile(outPath, JSON.stringify(bundle, null, 2));
    console.error(`Partial proof bundle saved to ${outPath}`);
    return bundle;
  };

  // ── Step 1: Policy Check ──
  console.log("[1/9] Policy check...");
  const keypair = loadKeypair(config.sui);
  const sender = getAddress(keypair);

  const policyResult = await runStep<PolicyCheckResult>("policy_check", async () => {
    const policy = await fetchPolicy(config.sui);
    const check = checkPolicy(policy, 0n, sender);
    if (!check.allowed) throw new Error(check.reason);
    return check;
  });
  results.push(policyResult);
  if (!policyResult.success) return fail(policyResult.error!);

  // ── Step 2: Vendor Quote ──
  console.log("[2/9] Getting vendor quote...");
  const vendor = new GiftFiVendor({ apiUrl: config.vendor.apiUrl, apiKey: config.vendor.apiKey });
  const quoteResult = await runStep<VendorQuote>("vendor_quote", () =>
    vendor.getQuote(opts.amountUsd),
  );
  results.push(quoteResult);
  if (!quoteResult.success) return fail(quoteResult.error!);
  const quote = quoteResult.data!;

  // Re-check policy with actual amount
  const policy = await fetchPolicy(config.sui);
  const recheck = checkPolicy(policy, quote.amountSui, sender);
  if (!recheck.allowed) return fail(recheck.reason!);

  // ── Step 3: Vendor Purchase (atomic PTB) ──
  console.log("[3/9] Executing atomic payment + vendor purchase...");
  const payFn = createPayFn(config.sui);
  const purchaseResult = await runStep<VendorPurchaseResult>("vendor_purchase", () =>
    vendor.purchase(quote, payFn),
  );
  results.push(purchaseResult);
  if (!purchaseResult.success) return fail(purchaseResult.error!);
  walletCode = purchaseResult.data!.walletCode;
  paymentTxDigest = purchaseResult.data!.vendorTxId;

  // ── Step 4–6: Google Play Automation ──
  const browser = await launchBrowser();
  const context = await createContext(browser, config.google.cookiesPath);
  const page = await newPage(context);

  try {
    // Step 4: Login
    console.log("[4/9] Logging in to Google...");
    const loginResult = await runStep("google_login", () =>
      loginToGoogle(page, config.google),
    );
    results.push(loginResult);
    if (!loginResult.success) return fail(loginResult.error!);
    screenshots.push(await takeScreenshot(page, screenshotDir, "google_login"));

    // Step 5: Redeem
    console.log("[5/9] Redeeming gift card code...");
    const redeemResult = await runStep("google_redeem", () =>
      redeemPlayCode(page, walletCode!),
    );
    results.push(redeemResult);
    if (!redeemResult.success) return fail(redeemResult.error!);
    screenshots.push(await takeScreenshot(page, screenshotDir, "google_redeem"));

    // Step 6: Purchase
    console.log("[6/9] Purchasing app...");
    const appPurchaseResult = await runStep<string>("google_purchase", () =>
      purchaseApp(page, opts.appName),
    );
    results.push(appPurchaseResult);
    if (!appPurchaseResult.success) return fail(appPurchaseResult.error!);
    screenshots.push(await takeScreenshot(page, screenshotDir, "google_purchase"));
  } finally {
    await closeBrowser();
  }

  // ── Step 7: Proof Assemble ──
  console.log("[7/9] Assembling proof bundle...");
  const bundle = assembleBundle({
    sessionId,
    startedAt,
    gameTitle: opts.appName,
    amountSui: quote.amountSui.toString(),
    paymentTxDigest,
    screenshots,
    partial: false,
  });

  // ── Step 8: Proof Anchor ──
  console.log("[8/9] Anchoring proof on chain...");
  const anchorResult = await runStep<AnchorRecord>("proof_anchor", () =>
    anchorProof(config.sui, bundle.bundleHash),
  );
  results.push(anchorResult);
  if (anchorResult.success) {
    anchorRecord = anchorResult.data;
    bundle.anchorTxDigest = anchorRecord!.txDigest;
  }

  // ── Step 9: Walrus Upload ──
  console.log("[9/9] Uploading to Walrus...");
  const walrusUploadResult = await runStep<WalrusUploadResult>("walrus_upload", () =>
    uploadToWalrus(config.walrus, bundle),
  );
  results.push(walrusUploadResult);
  if (walrusUploadResult.success) {
    walrusResult = walrusUploadResult.data;
    bundle.walrusObjectId = walrusResult!.objectId;
  }

  // Save final bundle
  const outPath = join(screenshotDir, "proof_bundle.json");
  await writeFile(outPath, JSON.stringify(bundle, null, 2));
  console.log(`\nDone! Proof bundle saved to ${outPath}`);
  if (anchorRecord) console.log(`Anchor tx: ${anchorRecord.txDigest}`);
  if (walrusResult) console.log(`Walrus URL: ${walrusResult.url}`);

  return bundle;
}
