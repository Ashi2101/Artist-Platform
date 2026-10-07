import { Router, Request, Response, NextFunction } from "express";
import {
  listCategories,
  listServices,
  listExpertise,
  listLocations,
} from "../services/master.service";

const router = Router();

router.get("/categories", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listCategories();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

router.get("/services", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listServices();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

router.get("/expertise", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listExpertise();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

router.get("/locations", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listLocations();
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

export default router;