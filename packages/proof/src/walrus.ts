import type { WalrusConfig, WalrusUploadResult, ProofBundle } from "@clawfi/types";
import { ProofError } from "@clawfi/types";

export async function uploadToWalrus(
  config: WalrusConfig,
  bundle: ProofBundle,
): Promise<WalrusUploadResult> {
  const body = JSON.stringify(bundle, (_key, value) =>
    typeof value === "bigint" ? value.toString() : (value as unknown),
  );

  try {
    const res = await fetch(`${config.publisherUrl}/v1/store`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
    });

    if (!res.ok) {
      throw new Error(`Walrus upload returned ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as {
      newlyCreated?: { blobObject: { id: string; blobId: string } };
      alreadyCertified?: { blobId: string };
    };

    if (data.newlyCreated) {
      const { id, blobId } = data.newlyCreated.blobObject;
      return {
        objectId: id,
        blobId,
        url: `${config.aggregatorUrl}/v1/${blobId}`,
      };
    }

    if (data.alreadyCertified) {
      return {
        objectId: "",
        blobId: data.alreadyCertified.blobId,
        url: `${config.aggregatorUrl}/v1/${data.alreadyCertified.blobId}`,
      };
    }

    throw new Error("Unexpected Walrus response format");
  } catch (err) {
    if (err instanceof ProofError) throw err;
    throw new ProofError("Failed to upload proof bundle to Walrus", err);
  }
}
