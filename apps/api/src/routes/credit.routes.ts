import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middleware/auth";
import {
  getCreditBalance,
  listCreditLedger,
  unlockProfileContact,
  listMyUnlockedContacts,
  UNLOCK_COST,
} from "../services/credit.service";

const router = Router();

router.get(
  "/balance",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const balance = await getCreditBalance(req.user!.userId);
      res.json({
        success: true,
        data: { balance, unlockCost: UNLOCK_COST },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/ledger",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const skip = Number(req.query.skip) || 0;
      const take = Number(req.query.take) || 50;
      const result = await listCreditLedger(req.user!.userId, { skip, take });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/unlock/:profileId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.profileId);
      const result = await unlockProfileContact(req.user!.userId, profileId);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/unlocked",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await listMyUnlockedContacts(req.user!.userId);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;