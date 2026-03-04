export interface ScreenshotArtifact {
  step: string;
  path: string;
  sha256: string;
  timestamp: number;
}

export interface ProofBundle {
  version: 1;
  sessionId: string;
  startedAt: number;
  completedAt?: number;
  gameTitle: string;
  amountSui: string;
  paymentTxDigest?: string;
  anchorTxDigest?: string;
  walrusObjectId?: string;
  screenshots: ScreenshotArtifact[];
  bundleHash: string;
  partial: boolean;
  error?: string;
}

export interface AnchorRecord {
  objectId: string;
  txDigest: string;
  bundleHash: string;
  timestamp: number;
}
