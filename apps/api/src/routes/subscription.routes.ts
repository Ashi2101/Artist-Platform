import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middleware/auth";
import {
  listActivePlans,
  getMySubscriptions,
  subscribeToPlan,
  cancelSubscription,
} from "../services/subscription.service";

const router = Router();

// Public: list active plans
router.get("/plans", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listActivePlans();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

// Auth: my subscriptions
router.get(
  "/me",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await getMySubscriptions(req.user!.userId);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

// Auth: subscribe to a plan
router.post(
  "/subscribe",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { planId } = req.body ?? {};
      if (!planId || typeof planId !== "string") {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_INPUT", message: "planId is required" },
        });
        return;
      }
      const result = await subscribeToPlan(req.user!.userId, planId);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// Auth: cancel a subscription
router.post(
  "/:id/cancel",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await cancelSubscription(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;