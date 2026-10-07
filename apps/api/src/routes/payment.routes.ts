import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middleware/auth";
import { submitPayment, listMyPayments } from "../services/payment.service";

const router = Router();

router.post(
  "/submit",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { planId, paymentReference, notes } = req.body ?? {};
      const result = await submitPayment(req.user!.userId, {
        planId,
        paymentReference,
        notes,
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/my",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await listMyPayments(req.user!.userId);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;