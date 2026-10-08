import { Request, Response, NextFunction } from "express";
import { verifyAuthToken, AuthTokenPayload } from "../utils/jwt";

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}

/**
 * Like authenticate, but does NOT reject requests without a valid token.
 * If a valid token is provided, req.user is populated.
 * If no token or invalid token, req.user is left undefined and the request continues.
 */
export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next();
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    req.user = verifyAuthToken(token);
  } catch {
    // silently ignore — treat as anonymous
  }
  next();
}