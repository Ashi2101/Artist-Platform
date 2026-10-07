import { Request, Response, NextFunction } from "express";
import { AuthError, AuthErrorCodes } from "../services/auth.service";
import { ProfileError, ProfileErrorCodes } from "../services/profile.service";

const STATUS_BY_CODE: Record<string, number> = {
  [AuthErrorCodes.INVALID_INPUT]: 400,
  [AuthErrorCodes.INVALID_ROLE]: 400,
  [AuthErrorCodes.EMAIL_TAKEN]: 409,
  [AuthErrorCodes.INVALID_CREDENTIALS]: 401,
  [AuthErrorCodes.ACCOUNT_INACTIVE]: 403,
  [ProfileErrorCodes.ALREADY_EXISTS]: 409,
  [ProfileErrorCodes.NOT_FOUND]: 404,
  [ProfileErrorCodes.FORBIDDEN]: 403,
};

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AuthError || err instanceof ProfileError) {
    const status = STATUS_BY_CODE[err.code] ?? 400;
    res.status(status).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
    return;
  }

  console.error("[error]", err);
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal server error" },
  });
}