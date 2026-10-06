import { sign, verify, SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export interface AuthTokenPayload {
  userId: string;
  role: string;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  if (!payload.userId) {
    throw new Error("payload.userId is required");
  }
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return sign(
    { userId: payload.userId, role: payload.role },
    env.JWT_SECRET,
    options,
  );
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  if (typeof token !== "string" || token.length === 0) {
    throw new Error("Invalid or expired token");
  }
  let decoded: unknown;
  try {
    decoded = verify(token, env.JWT_SECRET);
  } catch {
    throw new Error("Invalid or expired token");
  }
  const payload = decoded as Partial<AuthTokenPayload>;
  if (!payload || typeof payload !== "object" || !payload.userId || !payload.role) {
    throw new Error("Malformed token payload");
  }
  return { userId: payload.userId, role: payload.role };
}