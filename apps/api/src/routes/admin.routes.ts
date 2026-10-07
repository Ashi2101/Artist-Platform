import { Router, Request, Response, NextFunction } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import {
  listPayments,
  verifyPayment,
  rejectPayment,
  getAdminStats,
  listUsers,
  listAllProfiles,
} from "../services/admin.service";

const router = Router();

// All admin routes require ADMIN role
router.use(authenticate);
router.use(requireRole("ADMIN"));

router.get("/stats", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getAdminStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

router.get("/payments", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 50;
    const result = await listPayments({ status, skip, take });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/payments/:id/verify",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await verifyPayment(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/payments/:id/reject",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { reason } = req.body ?? {};
      const result = await rejectPayment(req.user!.userId, id, reason);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
router.get("/users", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const role = typeof req.query.role === "string" ? req.query.role : undefined;
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 50;
    const result = await listUsers({ q, role, skip, take });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get("/profiles", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 50;
    const result = await listAllProfiles({ q, skip, take });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});
export default router;