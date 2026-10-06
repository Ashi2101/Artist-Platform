import { Router, Request, Response, NextFunction } from "express";
import { registerUser, loginUser } from "../services/auth.service";
import { authenticate } from "../middleware/auth";

const router = Router();

router.post(
  "/register",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, name, role } = req.body ?? {};
      const result = await registerUser({ email, password, name, role });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/login",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body ?? {};
      const result = await loginUser({ email, password });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get("/me", authenticate, (req: Request, res: Response) => {
  res.json({ success: true, data: { user: req.user } });
});

export default router;