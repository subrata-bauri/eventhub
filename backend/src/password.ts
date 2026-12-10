import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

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

export async function verifyPassword(
  password: string,
  storedHash: string | null
): Promise<boolean> {
  const parts = storedHash?.split("$");
  const isValidHash =
    parts?.length === 4 &&
    parts[0] === "scrypt" &&
    parts[1] === String(SCRYPT_COST) &&
    /^[0-9a-f]{32}$/.test(parts[2] ?? "") &&
    /^[0-9a-f]{128}$/.test(parts[3] ?? "");
  const salt = isValidHash ? Buffer.from(parts[2]!, "hex") : Buffer.alloc(16);
  const expectedKey = isValidHash ? Buffer.from(parts[3]!, "hex") : Buffer.alloc(SCRYPT_KEY_LENGTH);
  const actualKey = await deriveKey(password, salt);
  const matches = timingSafeEqual(actualKey, expectedKey);

  return isValidHash && matches;
}
