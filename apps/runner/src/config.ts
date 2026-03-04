import { config as loadDotenv } from "dotenv";
import { z } from "zod";
import type { ClawFiConfig } from "@clawfi/types";

loadDotenv({ path: "../../.env" });

const envSchema = z.object({
  SUI_RPC_URL: z.string().url(),
  SUI_PRIVATE_KEY: z.string().min(1),
  POLICY_OBJECT_ID: z.string().startsWith("0x"),
  PROOF_ANCHOR_OBJECT_ID: z.string().startsWith("0x"),
  PACKAGE_ID: z.string().startsWith("0x"),

  GOOGLE_EMAIL: z.string().email(),
  GOOGLE_PASSWORD: z.string().min(1),
  GOOGLE_COOKIES_PATH: z.string().default("./google_cookies.json"),

  VENDOR_API_URL: z.string().url(),
  VENDOR_API_KEY: z.string().min(1),

  WALRUS_AGGREGATOR_URL: z.string().url(),
  WALRUS_PUBLISHER_URL: z.string().url(),
});

export function loadConfig(): ClawFiConfig {
  const env = envSchema.parse(process.env);

  return {
    sui: {
      rpcUrl: env.SUI_RPC_URL,
      privateKey: env.SUI_PRIVATE_KEY,
      policyObjectId: env.POLICY_OBJECT_ID,
      proofAnchorObjectId: env.PROOF_ANCHOR_OBJECT_ID,
      packageId: env.PACKAGE_ID,
    },
    google: {
      email: env.GOOGLE_EMAIL,
      password: env.GOOGLE_PASSWORD,
      cookiesPath: env.GOOGLE_COOKIES_PATH,
    },
    vendor: {
      apiUrl: env.VENDOR_API_URL,
      apiKey: env.VENDOR_API_KEY,
    },
    walrus: {
      aggregatorUrl: env.WALRUS_AGGREGATOR_URL,
      publisherUrl: env.WALRUS_PUBLISHER_URL,
    },
  };
}
