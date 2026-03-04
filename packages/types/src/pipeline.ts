export type PipelineStep =
  | "policy_check"
  | "vendor_quote"
  | "vendor_purchase"
  | "google_login"
  | "google_redeem"
  | "google_purchase"
  | "proof_assemble"
  | "proof_anchor"
  | "walrus_upload";

export interface StepResult<T = unknown> {
  step: PipelineStep;
  success: boolean;
  data?: T;
  error?: string;
  durationMs: number;
}

export interface PipelineContext {
  sessionId: string;
  appName: string;
  amountUsd: number;
  screenshotDir: string;
  results: StepResult[];
}
