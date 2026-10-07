import { Router, Request, Response, NextFunction } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import {
  createProfile,
  getMyProfile,
  getProfileById,
  getProfileBySlug,
  updateProfile,
  deleteProfile,
  listProfiles,
} from "../services/profile.service";

const router = Router();

// Public: list profiles
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 20;
    const result = await listProfiles({ skip, take });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Authenticated: my own profile
router.get("/me", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await getMyProfile(req.user!.userId);
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});

// Public: get by slug (MUST be before /:id)
router.get(
  "/slug/:slug",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug);
      const profile = await getProfileBySlug(slug);
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated + role: create own profile
router.post(
  "/",
  authenticate,
  requireRole("PROFILE_OWNER", "ADMIN"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { displayName, bio, visibility } = req.body ?? {};
      const profile = await createProfile(req.user!.userId, {
        displayName,
        bio,
        visibility,
      });
      res.status(201).json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

// Public: get by id
router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const profile = await getProfileById(id);
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});

// Authenticated: update own profile
router.patch(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const { displayName, bio, visibility } = req.body ?? {};
      const profile = await updateProfile(req.user!.userId, id, {
        displayName,
        bio,
        visibility,
      });
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: delete own profile
router.delete(
  "/:id",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const result = await deleteProfile(req.user!.userId, id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

export default router;