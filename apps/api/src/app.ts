import "dotenv/config";

import path from "node:path";
import express, { Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import profileRoutes from "./routes/profile.routes";
import masterRoutes from "./routes/master.routes";
import subscriptionRoutes from "./routes/subscription.routes";
import creditRoutes from "./routes/credit.routes";
import paymentRoutes from "./routes/payment.routes";
import adminRoutes from "./routes/admin.routes";
import { errorHandler } from "./middleware/errorHandler";
import { UPLOAD_PATHS } from "./config/upload";
import { uploadErrorHandler } from "./middleware/uploadErrorHandler";
import savedRoutes from "./routes/saved.routes";
import notificationRoutes from "./routes/notification.routes";

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

// Static serving for uploaded files (before body parsers)
// Static serving for uploaded files (before body parsers)
app.use(
  "/uploads",
  express.static(UPLOAD_PATHS.root, {
    maxAge: "7d",
    index: false,
    dotfiles: "deny",
    // fallthrough default (true) — lets unmatched files reach 404 handlers
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (req: Request, res: Response) => {
  res.json({
    success: true,
    message: "API is running",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/master", masterRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/credit", creditRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(uploadErrorHandler);
app.use(errorHandler);

export default app;