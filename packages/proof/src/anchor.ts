import type { SuiConfig, AnchorRecord } from "@clawfi/types";
import { recordProofOnChain } from "@clawfi/sui";

export async function anchorProof(
  config: SuiConfig,
  bundleHash: string,
): Promise<AnchorRecord> {
  return recordProofOnChain(config, bundleHash);
}
