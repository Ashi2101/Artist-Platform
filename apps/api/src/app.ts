import "dotenv/config";

import express, { Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import profileRoutes from "./routes/profile.routes";
import masterRoutes from "./routes/master.routes";
import { errorHandler } from "./middleware/errorHandler";
import subscriptionRoutes from "./routes/subscription.routes";
import creditRoutes from "./routes/credit.routes";
import paymentRoutes from "./routes/payment.routes";
import adminRoutes from "./routes/admin.routes";
const app = express();

app.use(helmet());
app.use(
  cors({
    origin: true,
    credentials: true,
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
app.use(errorHandler);

export default app;