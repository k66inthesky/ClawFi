import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { SecretsError } from "@clawfi/types";
import { deriveKey } from "./keyring.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

export interface EncryptedPayload {
  ct: string;   // ciphertext (hex)
  iv: string;   // initialization vector (hex)
  tag: string;  // auth tag (hex)
  salt: string; // PBKDF2 salt (hex)
}

export function encrypt(plaintext: string, masterPassword: string): EncryptedPayload {
  const { key, salt } = deriveKey(masterPassword);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });

  let ct = cipher.update(plaintext, "utf8", "hex");
  ct += cipher.final("hex");
  const tag = cipher.getAuthTag();

  return {
    ct,
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    salt: salt.toString("hex"),
  };
}

export function decrypt(payload: EncryptedPayload, masterPassword: string): string {
  const salt = Buffer.from(payload.salt, "hex");
  const { key } = deriveKey(masterPassword, salt);
  const iv = Buffer.from(payload.iv, "hex");
  const tag = Buffer.from(payload.tag, "hex");

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(tag);

  try {
    let plaintext = decipher.update(payload.ct, "hex", "utf8");
    plaintext += decipher.final("utf8");
    return plaintext;
  } catch (err) {
    throw new SecretsError("Decryption failed – wrong password or corrupted data", err);
  }
}
