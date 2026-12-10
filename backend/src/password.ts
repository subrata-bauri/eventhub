import { randomBytes, scrypt as scryptCallback } from "node:crypto";

const SCRYPT_COST = 32_768;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: SCRYPT_COST,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024
};

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);

  return `scrypt$${SCRYPT_COST}$${salt.toString("hex")}$${key.toString("hex")}`;
}
