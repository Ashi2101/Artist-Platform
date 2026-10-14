import { Request, Response, NextFunction } from "express";
import { AuthError, AuthErrorCodes } from "../services/auth.service";
import { ProfileError, ProfileErrorCodes } from "../services/profile.service";
import {
  SubscriptionError,
  SubscriptionErrorCodes,
} from "../services/subscription.service";
import { CreditError, CreditErrorCodes } from "../services/credit.service";
import { PaymentError, PaymentErrorCodes } from "../services/payment.service";
import { AdminError } from "../services/admin.service";
import { MediaError, MediaErrorCodes } from "../services/media.service";
import { LocationError } from "../services/location.service";
import { ReviewError } from "../services/review.service";
import { ViewError } from "../services/view.service";
import { SavedError } from "../services/saved.service";
import { NotificationError } from "../services/notification.service";
import { AnalyticsError } from "../services/analytics.service";

const STATUS_BY_CODE: Record<string, number> = {
  [AuthErrorCodes.INVALID_INPUT]: 400,
  [AuthErrorCodes.INVALID_ROLE]: 400,
  [AuthErrorCodes.EMAIL_TAKEN]: 409,
  [AuthErrorCodes.INVALID_CREDENTIALS]: 401,
  [AuthErrorCodes.ACCOUNT_INACTIVE]: 403,
  [ProfileErrorCodes.ALREADY_EXISTS]: 409,
  [ProfileErrorCodes.NOT_FOUND]: 404,
  [ProfileErrorCodes.FORBIDDEN]: 403,
  [SubscriptionErrorCodes.ALREADY_ACTIVE]: 409,
  [CreditErrorCodes.INSUFFICIENT_CREDITS]: 402,
  [CreditErrorCodes.ALREADY_UNLOCKED]: 409,
  [PaymentErrorCodes.INVALID_STATE]: 409,
  [MediaErrorCodes.LIMIT_EXCEEDED]: 400,
};

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (
    err instanceof AuthError ||
    err instanceof ProfileError ||
    err instanceof SubscriptionError ||
    err instanceof CreditError ||
    err instanceof PaymentError ||
    err instanceof AdminError ||
    err instanceof MediaError ||
    err instanceof LocationError ||
    err instanceof ReviewError ||
    err instanceof ViewError ||
    err instanceof SavedError ||
    err instanceof NotificationError ||
    err instanceof AnalyticsError 
  ) {
    const status = STATUS_BY_CODE[err.code] ?? 400;
    res.status(status).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
    return;
  }

  if (
    typeof err === "object" &&
    err !== null &&
    ("status" in err || "statusCode" in err)
  ) {
    const anyErr = err as {
      status?: number;
      statusCode?: number;
      message?: string;
    };
    const status = anyErr.status ?? anyErr.statusCode ?? 500;
    if (status >= 400 && status < 600) {
      res.status(status).json({
        success: false,
        error: {
          code:
            status === 404
              ? "NOT_FOUND"
              : status === 403
                ? "FORBIDDEN"
                : "REQUEST_ERROR",
          message: anyErr.message || "Request failed",
        },
      });
      return;
    }
  }

  console.error("[error]", err);
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal server error" },
  });
}