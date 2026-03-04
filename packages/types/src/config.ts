export interface SuiConfig {
  rpcUrl: string;
  privateKey: string;
  policyObjectId: string;
  proofAnchorObjectId: string;
  packageId: string;
}

export interface GoogleConfig {
  email: string;
  password: string;
  cookiesPath?: string;
}

export interface VendorConfig {
  apiUrl: string;
  apiKey: string;
}

export interface WalrusConfig {
  aggregatorUrl: string;
  publisherUrl: string;
}

export interface ClawFiConfig {
  sui: SuiConfig;
  google: GoogleConfig;
  vendor: VendorConfig;
  walrus: WalrusConfig;
}
