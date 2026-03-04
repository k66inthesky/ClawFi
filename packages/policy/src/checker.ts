import type { SuiConfig, PolicyObject, PolicyCheckResult } from "@clawfi/types";
import { PolicyError } from "@clawfi/types";
import { getSuiClient } from "@clawfi/sui";

export async function fetchPolicy(config: SuiConfig): Promise<PolicyObject> {
  const client = getSuiClient(config);

  try {
    const obj = await client.getObject({
      id: config.policyObjectId,
      options: { showContent: true },
    });

    if (!obj.data?.content || obj.data.content.dataType !== "moveObject") {
      throw new Error("Policy object not found or not a Move object");
    }

    const fields = obj.data.content.fields as Record<string, unknown>;
    return {
      id: config.policyObjectId,
      maxAmountPerTx: BigInt(String(fields["max_amount_per_tx"] ?? 0)),
      dailyLimit: BigInt(String(fields["daily_limit"] ?? 0)),
      dailySpent: BigInt(String(fields["daily_spent"] ?? 0)),
      whitelist: (fields["whitelist"] as string[]) ?? [],
      paused: Boolean(fields["paused"]),
      admin: String(fields["admin"] ?? ""),
    };
  } catch (err) {
    if (err instanceof PolicyError) throw err;
    throw new PolicyError("Failed to fetch policy object", err);
  }
}

export function checkPolicy(
  policy: PolicyObject,
  amountMist: bigint,
  sender: string,
): PolicyCheckResult {
  if (policy.paused) {
    return { allowed: false, reason: "Policy is paused", remainingDaily: 0n };
  }

  if (policy.whitelist.length > 0 && !policy.whitelist.includes(sender)) {
    return { allowed: false, reason: "Sender not in whitelist", remainingDaily: 0n };
  }

  if (amountMist > policy.maxAmountPerTx) {
    return {
      allowed: false,
      reason: `Amount ${amountMist} exceeds max per tx ${policy.maxAmountPerTx}`,
      remainingDaily: policy.dailyLimit - policy.dailySpent,
    };
  }

  const remaining = policy.dailyLimit - policy.dailySpent;
  if (amountMist > remaining) {
    return {
      allowed: false,
      reason: `Amount ${amountMist} exceeds remaining daily limit ${remaining}`,
      remainingDaily: remaining,
    };
  }

  return { allowed: true, remainingDaily: remaining - amountMist };
}
