import { hash, compare } from "bcryptjs";
import { env } from "../config/env";

export async function hashPassword(plain: string): Promise<string> {
  if (typeof plain !== "string" || plain.length === 0) {
    throw new Error("Password must be a non-empty string");
  }
  const roundsCount = env.BCRYPT_ROUNDS;
  return hash(plain, roundsCount);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  if (typeof plain !== "string" || typeof hash !== "string" || plain.length === 0 || hash.length === 0) {
    return false;
  }
  try {
    return await compare(plain, hash);
  } catch {
    return false;
  }
}