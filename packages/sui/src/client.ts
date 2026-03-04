import { getFullnodeUrl, SuiClient } from "@mysten/sui/client";
import type { SuiConfig } from "@clawfi/types";

let _client: SuiClient | null = null;

export function getSuiClient(config: SuiConfig): SuiClient {
  if (!_client) {
    _client = new SuiClient({ url: config.rpcUrl || getFullnodeUrl("testnet") });
  }
  return _client;
}

export function resetClient(): void {
  _client = null;
}
