export interface VendorQuote {
  vendorId: string;
  amountUsd: number;
  amountSui: bigint;
  exchangeRate: number;
  expiresAt: number;
  quoteId: string;
  paymentAddress?: string;
  currency?: "SUI" | "USDC";
  amountCrypto?: string;
}

export interface VendorPurchaseResult {
  walletCode: string;
  vendorTxId: string;
  amountUsd: number;
  amountSui: bigint;
}

export type PayFn = (amountSui: bigint, recipientAddress: string) => Promise<string>;

export interface GiftCardVendor {
  getQuote(amountUsd: number): Promise<VendorQuote>;
  purchase(quote: VendorQuote, payFn: PayFn): Promise<VendorPurchaseResult>;
}
