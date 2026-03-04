export interface GiftFiBrand {
  id: string;
  name: string;
  products: GiftFiProduct[];
}

export interface GiftFiProduct {
  id: string;
  denominationUsd: number;
  description?: string | null;
  inStock: number;
}

export interface GiftFiCatalog {
  brands: GiftFiBrand[];
}

export interface GiftFiQuoteRequest {
  productId: string;
  currency: "SUI" | "USDC";
}

export interface GiftFiQuoteResponse {
  quoteId: string;
  currency: string;
  amountUsd: number;
  amountCrypto: string;
  exchangeRate: number | null;
  paymentAddress: string;
  expiresAt: string;
}

export interface GiftFiRedeemRequest {
  quoteId: string;
  txDigest: string;
}

export interface GiftFiRedeemResponse {
  orderId: string;
  code: string;
  brand: string;
  brandId: string;
  denominationUsd: number;
}

export interface GiftFiConfig {
  apiUrl: string;
  apiKey?: string;
}
