import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";
import type { SuiConfig } from "@clawfi/types";
import { PaymentError } from "@clawfi/types";

export function loadKeypair(config: SuiConfig): Ed25519Keypair {
  try {
    const { secretKey } = decodeSuiPrivateKey(config.privateKey);
    return Ed25519Keypair.fromSecretKey(secretKey);
  } catch (err) {
    throw new PaymentError("Failed to load keypair from private key", err);
  }
}

export function getAddress(keypair: Ed25519Keypair): string {
  return keypair.getPublicKey().toSuiAddress();
}
