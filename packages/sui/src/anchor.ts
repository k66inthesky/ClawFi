import { Transaction } from "@mysten/sui/transactions";
import type { SuiConfig, AnchorRecord } from "@clawfi/types";
import { ProofError } from "@clawfi/types";
import { getSuiClient } from "./client.js";
import { loadKeypair, getAddress } from "./wallet.js";

export async function recordProofOnChain(
  config: SuiConfig,
  bundleHash: string,
): Promise<AnchorRecord> {
  const client = getSuiClient(config);
  const keypair = loadKeypair(config);
  const sender = getAddress(keypair);

  const tx = new Transaction();
  tx.setSender(sender);

  tx.moveCall({
    target: `${config.packageId}::policy::record_proof`,
    arguments: [
      tx.object(config.proofAnchorObjectId),
      tx.pure.vector("u8", Array.from(Buffer.from(bundleHash, "hex"))),
    ],
  });

  try {
    const result = await client.signAndExecuteTransaction({
      signer: keypair,
      transaction: tx,
      options: { showEffects: true, showObjectChanges: true },
    });

    if (result.effects?.status?.status !== "success") {
      throw new Error(result.effects?.status?.error ?? "Anchor tx failed");
    }

    const created = result.objectChanges?.find(
      (c) => c.type === "created",
    );

    return {
      objectId: created && "objectId" in created ? created.objectId : "",
      txDigest: result.digest,
      bundleHash,
      timestamp: Date.now(),
    };
  } catch (err) {
    if (err instanceof ProofError) throw err;
    throw new ProofError("Failed to anchor proof on chain", err);
  }
}
