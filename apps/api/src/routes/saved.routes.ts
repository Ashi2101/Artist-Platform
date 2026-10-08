import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middleware/auth";
import {
  listMySavedProfiles,
  batchCheckSaved,
} from "../services/saved.service";

const router = Router();

router.get(
  "/me",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const skip = Number(req.query.skip) || 0;
      const take = Number(req.query.take) || 50;
      const result = await listMySavedProfiles(req.user!.userId, {
        skip,
        take,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/me/batch-check",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { profileIds } = req.body ?? {};
      if (!Array.isArray(profileIds)) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: "profileIds must be an array",
          },
        });
        return;
      }
      const items = await batchCheckSaved(req.user!.userId, profileIds);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;