import { Request, Response, NextFunction } from "express";
import multer from "multer";

export function uploadErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        success: false,
        error: {
          code: "FILE_TOO_LARGE",
          message: "File size exceeds the allowed limit",
        },
      });
      return;
    }
    res.status(400).json({
      success: false,
      error: { code: "UPLOAD_ERROR", message: err.message },
    });
    return;
  }

  if (err instanceof Error && err.message.includes("allowed")) {
    res.status(400).json({
      success: false,
      error: { code: "INVALID_FILE_TYPE", message: err.message },
    });
    return;
  }

  next(err);
}