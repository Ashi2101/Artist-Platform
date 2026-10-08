import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middleware/auth";
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from "../services/notification.service";

const router = Router();

router.get(
  "/",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const skip = Number(req.query.skip) || 0;
      const take = Number(req.query.take) || 20;
      const unreadOnly = req.query.unread === "true";
      const result = await listNotifications(req.user!.userId, {
        skip,
        take,
        unreadOnly,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/unread-count",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await getUnreadCount(req.user!.userId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/read-all",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await markAllAsRead(req.user!.userId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/read",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await markAsRead(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await deleteNotification(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;