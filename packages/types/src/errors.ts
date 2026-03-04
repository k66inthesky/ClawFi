import type { PipelineStep } from "./pipeline.js";

export class ClawFiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ClawFiError";
  }
}

export class PolicyError extends ClawFiError {
  constructor(message: string, cause?: unknown) {
    super(message, "POLICY_ERROR", cause);
    this.name = "PolicyError";
  }
}

export class PaymentError extends ClawFiError {
  constructor(message: string, cause?: unknown) {
    super(message, "PAYMENT_ERROR", cause);
    this.name = "PaymentError";
  }
}

export class VendorError extends ClawFiError {
  constructor(message: string, cause?: unknown) {
    super(message, "VENDOR_ERROR", cause);
    this.name = "VendorError";
  }
}

export class AutomationError extends ClawFiError {
  constructor(
    message: string,
    public readonly step: PipelineStep,
    cause?: unknown,
  ) {
    super(message, "AUTOMATION_ERROR", cause);
    this.name = "AutomationError";
  }
}

export class ProofError extends ClawFiError {
  constructor(message: string, cause?: unknown) {
    super(message, "PROOF_ERROR", cause);
    this.name = "ProofError";
  }
}

export class SecretsError extends ClawFiError {
  constructor(message: string, cause?: unknown) {
    super(message, "SECRETS_ERROR", cause);
    this.name = "SecretsError";
  }
}
