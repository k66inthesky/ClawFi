export interface PolicyObject {
  id: string;
  maxAmountPerTx: bigint;
  dailyLimit: bigint;
  dailySpent: bigint;
  whitelist: string[];
  paused: boolean;
  admin: string;
}

export interface PolicyCheckResult {
  allowed: boolean;
  reason?: string;
  remainingDaily: bigint;
}
