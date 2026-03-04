import type {
  GiftCardVendor,
  VendorQuote,
  VendorPurchaseResult,
  PayFn,
  GiftFiConfig,
  GiftFiCatalog,
  GiftFiQuoteResponse,
  GiftFiRedeemResponse,
} from "@clawfi/types";
import { VendorError } from "@clawfi/types";

export class GiftFiVendor implements GiftCardVendor {
  constructor(
    private readonly config: GiftFiConfig,
    private readonly currency: "SUI" | "USDC" = "SUI",
    private readonly productId?: string,
  ) {}

  async getCatalog(): Promise<GiftFiCatalog> {
    const res = await fetch(`${this.config.apiUrl}/catalog`);
    if (!res.ok) {
      throw new VendorError(`Catalog request failed: ${res.status}`);
    }
    return (await res.json()) as GiftFiCatalog;
  }

  async getQuote(amountUsd: number): Promise<VendorQuote> {
    let targetProductId = this.productId;

    if (!targetProductId) {
      const catalog = await this.getCatalog();
      for (const brand of catalog.brands) {
        const match = brand.products.find(
          (p) => p.denominationUsd === amountUsd && p.inStock > 0,
        );
        if (match) {
          targetProductId = match.id;
          break;
        }
      }
      if (!targetProductId) {
        throw new VendorError(`No product found for $${amountUsd}`);
      }
    }

    try {
      const res = await fetch(`${this.config.apiUrl}/quote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: targetProductId, currency: this.currency }),
      });

      if (!res.ok) {
        throw new Error(`Quote API returned ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as GiftFiQuoteResponse;

      return {
        vendorId: "giftfi",
        amountUsd: data.amountUsd,
        amountSui: BigInt(data.amountCrypto),
        exchangeRate: data.exchangeRate ?? 1,
        expiresAt: new Date(data.expiresAt).getTime(),
        quoteId: data.quoteId,
        paymentAddress: data.paymentAddress,
        currency: data.currency as "SUI" | "USDC",
        amountCrypto: data.amountCrypto,
      };
    } catch (err) {
      if (err instanceof VendorError) throw err;
      throw new VendorError("Failed to get GiftFi quote", err);
    }
  }

  async purchase(quote: VendorQuote, payFn: PayFn): Promise<VendorPurchaseResult> {
    if (!quote.paymentAddress) {
      throw new VendorError("Quote missing paymentAddress");
    }

    // Execute on-chain payment
    const txDigest = await payFn(quote.amountSui, quote.paymentAddress);

    // Redeem with tx proof
    try {
      console.log(`[GiftFi] Redeeming: quoteId=${quote.quoteId} txDigest=${txDigest}`);
      const res = await fetch(`${this.config.apiUrl}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteId: quote.quoteId, txDigest }),
      });

      if (!res.ok) {
        const body = await res.text();
        console.error(`[GiftFi] Redeem failed: ${res.status} ${body}`);
        throw new Error(`Redeem API returned ${res.status}: ${body}`);
      }

      const data = (await res.json()) as GiftFiRedeemResponse;

      return {
        walletCode: data.code,
        vendorTxId: data.orderId,
        amountUsd: data.denominationUsd,
        amountSui: quote.amountSui,
      };
    } catch (err) {
      throw new VendorError(
        `Payment succeeded (${txDigest}) but redemption failed`,
        err,
      );
    }
  }
}
