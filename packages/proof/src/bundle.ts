import type { ProofBundle, ScreenshotArtifact } from "@clawfi/types";
import { sha256Json } from "./hasher.js";
import { randomUUID } from "node:crypto";

export interface BundleInput {
  gameTitle: string;
  amountSui: string;
  paymentTxDigest?: string;
  anchorTxDigest?: string;
  walrusObjectId?: string;
  screenshots: ScreenshotArtifact[];
  partial: boolean;
  error?: string;
  sessionId?: string;
  startedAt?: number;
}

export function assembleBundle(input: BundleInput): ProofBundle {
  const bundle: Omit<ProofBundle, "bundleHash"> = {
    version: 1,
    sessionId: input.sessionId ?? randomUUID(),
    startedAt: input.startedAt ?? Date.now(),
    completedAt: input.partial ? undefined : Date.now(),
    gameTitle: input.gameTitle,
    amountSui: input.amountSui,
    paymentTxDigest: input.paymentTxDigest,
    anchorTxDigest: input.anchorTxDigest,
    walrusObjectId: input.walrusObjectId,
    screenshots: input.screenshots,
    partial: input.partial,
    error: input.error,
  };

  const bundleHash = sha256Json(bundle);

  return { ...bundle, bundleHash };
}
