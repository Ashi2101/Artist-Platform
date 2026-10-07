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
  addServiceToProfile,
  removeServiceFromProfile,
  addExpertiseToProfile,
  removeExpertiseFromProfile,
  getProfileDetailsBySlug,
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
router.get(
  "/me",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await getMyProfile(req.user!.userId);
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

// Public: detailed profile by slug (MUST be before /:id)
router.get(
  "/slug/:slug/details",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = String(req.params.slug);
      const profile = await getProfileDetailsBySlug(slug);
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  },
);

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

// Authenticated: attach service
router.post(
  "/:id/services",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { serviceId } = req.body ?? {};
      if (!serviceId || typeof serviceId !== "string") {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_INPUT", message: "serviceId is required" },
        });
        return;
      }
      const result = await addServiceToProfile(
        req.user!.userId,
        profileId,
        serviceId,
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: detach service
router.delete(
  "/:id/services/:serviceId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const serviceId = String(req.params.serviceId);
      const result = await removeServiceFromProfile(
        req.user!.userId,
        profileId,
        serviceId,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: attach expertise
router.post(
  "/:id/expertise",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { expertiseId } = req.body ?? {};
      if (!expertiseId || typeof expertiseId !== "string") {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_INPUT", message: "expertiseId is required" },
        });
        return;
      }
      const result = await addExpertiseToProfile(
        req.user!.userId,
        profileId,
        expertiseId,
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: detach expertise
router.delete(
  "/:id/expertise/:expertiseId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const expertiseId = String(req.params.expertiseId);
      const result = await removeExpertiseFromProfile(
        req.user!.userId,
        profileId,
        expertiseId,
      );
      res.json({ success: true, data: result });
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