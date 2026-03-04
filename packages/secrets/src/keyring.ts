import { pbkdf2Sync, randomBytes } from "node:crypto";
import { SecretsError } from "@clawfi/types";

const ITERATIONS = 100_000;
const KEY_LENGTH = 32; // 256 bits
const DIGEST = "sha512";

export interface DerivedKey {
  key: Buffer;
  salt: Buffer;
}

export function deriveKey(password: string, salt?: Buffer): DerivedKey {
  if (!password) {
    throw new SecretsError("Master password must not be empty");
  }
  const usedSalt = salt ?? randomBytes(32);
  const key = pbkdf2Sync(password, usedSalt, ITERATIONS, KEY_LENGTH, DIGEST);
  return { key, salt: usedSalt };
}
