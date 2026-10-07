import { Router, Request, Response, NextFunction } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import {
  listPayments,
  verifyPayment,
  rejectPayment,
  getAdminStats,
  listUsers,
  getUserDetail,
  createUser,
  updateUser,
  deleteUser,
  resetUserPassword,
  adjustUserCredits,
  listAllProfiles,
  updateProfileAsAdmin,
  deleteProfileAsAdmin,
} from "../services/admin.service";

const router = Router();

// All admin routes require ADMIN role
router.use(authenticate);
router.use(requireRole("ADMIN"));

// ============== STATS ==============

router.get("/stats", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getAdminStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

// ============== PAYMENTS ==============

router.get("/payments", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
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

// ============== USERS ==============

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

router.post("/users", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name, role, status } = req.body ?? {};
    const user = await createUser({ email, password, name, role, status });
    res.status(201).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

router.get(
  "/users/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const user = await getUserDetail(id);
      res.json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/users/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { email, name, role, status } = req.body ?? {};
      const user = await updateUser(id, { email, name, role, status });
      res.json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/users/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await deleteUser(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/users/:id/reset-password",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { newPassword } = req.body ?? {};
      const result = await resetUserPassword(id, newPassword);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/users/:id/credits",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { amount, reason } = req.body ?? {};
      const result = await adjustUserCredits(req.user!.userId, id, {
        amount,
        reason,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ============== PROFILES ==============

router.get(
  "/profiles",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const skip = Number(req.query.skip) || 0;
      const take = Number(req.query.take) || 50;
      const result = await listAllProfiles({ q, skip, take });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/profiles/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { displayName, bio, visibility, status } = req.body ?? {};
      const profile = await updateProfileAsAdmin(id, {
        displayName,
        bio,
        visibility,
        status,
      });
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/profiles/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await deleteProfileAsAdmin(id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;