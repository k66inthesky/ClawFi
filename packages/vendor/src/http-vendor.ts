import type {
  GiftCardVendor,
  VendorQuote,
  VendorPurchaseResult,
  PayFn,
  VendorConfig,
} from "@clawfi/types";
import { VendorError } from "@clawfi/types";
import { randomUUID } from "node:crypto";

export class HttpVendor implements GiftCardVendor {
  constructor(private readonly config: VendorConfig) {}

  async getQuote(amountUsd: number): Promise<VendorQuote> {
    const url = `${this.config.apiUrl}/quote`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({ amountUsd, currency: "SUI" }),
      });

      if (!res.ok) {
        throw new Error(`Vendor API returned ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as {
        amountSui: string;
        exchangeRate: number;
        expiresAt: number;
        quoteId: string;
      };

      return {
        vendorId: "http-vendor",
        amountUsd,
        amountSui: BigInt(data.amountSui),
        exchangeRate: data.exchangeRate,
        expiresAt: data.expiresAt,
        quoteId: data.quoteId,
      };
    } catch (err) {
      if (err instanceof VendorError) throw err;
      throw new VendorError("Failed to get vendor quote", err);
    }
  }

  async purchase(quote: VendorQuote, payFn: PayFn): Promise<VendorPurchaseResult> {
    // Step 1: Initiate purchase to get recipient address
    const initiateUrl = `${this.config.apiUrl}/purchase/initiate`;
    let recipientAddress: string;
    let purchaseId: string;

    try {
      const res = await fetch(initiateUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({ quoteId: quote.quoteId }),
      });

      if (!res.ok) {
        throw new Error(`Initiate returned ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as { recipientAddress: string; purchaseId: string };
      recipientAddress = data.recipientAddress;
      purchaseId = data.purchaseId;
    } catch (err) {
      throw new VendorError("Failed to initiate vendor purchase", err);
    }

    // Step 2: Execute on-chain payment via payFn (atomic PTB)
    const txDigest = await payFn(quote.amountSui, recipientAddress);

    // Step 3: Confirm payment and get wallet code
    const confirmUrl = `${this.config.apiUrl}/purchase/confirm`;
    try {
      const res = await fetch(confirmUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({ purchaseId, txDigest }),
      });

      if (!res.ok) {
        throw new Error(`Confirm returned ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as { walletCode: string };
      return {
        walletCode: data.walletCode,
        vendorTxId: purchaseId,
        amountUsd: quote.amountUsd,
        amountSui: quote.amountSui,
      };
    } catch (err) {
      throw new VendorError(
        `Payment succeeded (${txDigest}) but wallet code retrieval failed`,
        err,
      );
    }
  }
}
