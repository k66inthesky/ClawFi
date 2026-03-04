import { Transaction } from "@mysten/sui/transactions";
import type { SuiClient } from "@mysten/sui/client";
import type { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import type { SuiConfig } from "@clawfi/types";
import { PaymentError } from "@clawfi/types";
import { getSuiClient } from "./client.js";
import { loadKeypair, getAddress } from "./wallet.js";

export interface PaymentParams {
  amountMist: bigint;
  recipientAddress: string;
}

export async function executeAtomicPayment(
  config: SuiConfig,
  params: PaymentParams,
): Promise<string> {
  const client = getSuiClient(config);
  const keypair = loadKeypair(config);
  const sender = getAddress(keypair);

  const tx = new Transaction();
  tx.setSender(sender);

  // Step 1: Policy check – assert_payment_allowed
  tx.moveCall({
    target: `${config.packageId}::policy::assert_payment_allowed`,
    arguments: [
      tx.object(config.policyObjectId),
      tx.pure.u64(params.amountMist),
      tx.pure.address(sender),
    ],
  });

  // Step 2: Split coins and transfer
  const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(params.amountMist)]);
  tx.transferObjects([coin], tx.pure.address(params.recipientAddress));

  try {
    const result = await client.signAndExecuteTransaction({
      signer: keypair,
      transaction: tx,
      options: { showEffects: true },
    });

    if (result.effects?.status?.status !== "success") {
      throw new Error(result.effects?.status?.error ?? "Transaction failed");
    }

    return result.digest;
  } catch (err) {
    if (err instanceof PaymentError) throw err;
    throw new PaymentError("Atomic payment transaction failed", err);
  }
}

export function createPayFn(config: SuiConfig) {
  return async (amountMist: bigint, recipientAddress: string): Promise<string> => {
    return executeAtomicPayment(config, { amountMist, recipientAddress });
  };
}

export interface TokenPaymentParams {
  coinType: string;
  amount: bigint;
  recipientAddress: string;
}

export async function executeTokenPayment(
  config: SuiConfig,
  params: TokenPaymentParams,
): Promise<string> {
  const client = getSuiClient(config);
  const keypair = loadKeypair(config);
  const sender = getAddress(keypair);

  const tx = new Transaction();
  tx.setSender(sender);

  // Step 1: Policy check
  tx.moveCall({
    target: `${config.packageId}::policy::assert_payment_allowed`,
    arguments: [
      tx.object(config.policyObjectId),
      tx.pure.u64(params.amount),
      tx.pure.address(sender),
    ],
  });

  // Step 2: For SUI, split from gas; for other tokens, fetch coins and merge
  const isSui = params.coinType === "0x2::sui::SUI";

  if (isSui) {
    const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(params.amount)]);
    tx.transferObjects([coin], tx.pure.address(params.recipientAddress));
  } else {
    // Fetch all coins of this type owned by sender
    const coins = await client.getCoins({ owner: sender, coinType: params.coinType });

    if (coins.data.length === 0) {
      throw new PaymentError(`No ${params.coinType} coins found`);
    }

    const primaryCoin = tx.object(coins.data[0].coinObjectId);

    // Merge additional coins if needed
    if (coins.data.length > 1) {
      const mergeCoins = coins.data.slice(1).map((c) => tx.object(c.coinObjectId));
      tx.mergeCoins(primaryCoin, mergeCoins);
    }

    const [paymentCoin] = tx.splitCoins(primaryCoin, [tx.pure.u64(params.amount)]);
    tx.transferObjects([paymentCoin], tx.pure.address(params.recipientAddress));
  }

  try {
    const result = await client.signAndExecuteTransaction({
      signer: keypair,
      transaction: tx,
      options: { showEffects: true },
    });

    if (result.effects?.status?.status !== "success") {
      throw new Error(result.effects?.status?.error ?? "Transaction failed");
    }

    return result.digest;
  } catch (err) {
    if (err instanceof PaymentError) throw err;
    throw new PaymentError("Token payment transaction failed", err);
  }
}
