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
  addAward,
  removeAward,
  addAchievement,
  removeAchievement,
  addProject,
  removeProject,
  getProtectedContact,
  upsertProtectedContact,
  deleteProtectedContact,
  updateProfileImage,
  removeProfileImage,
} from "../services/profile.service";
import { uploadProfileImage } from "../config/upload";
import { uploadMediaImage, uploadMediaDocument, deleteUploadedFile } from "../config/upload";
import {
  addMedia,
  listMedia,
  removeMedia,
} from "../services/media.service";

const router = Router();

// Public: list profiles
// Public: list profiles with search + filters
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 20;
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const serviceSlug =
      typeof req.query.service === "string" ? req.query.service : undefined;
    const expertiseSlug =
      typeof req.query.expertise === "string" ? req.query.expertise : undefined;

    const result = await listProfiles({
      skip,
      take,
      q,
      serviceSlug,
      expertiseSlug,
    });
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
// ============== AWARDS ==============

router.post(
  "/:id/awards",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { title, description } = req.body ?? {};
      const award = await addAward(req.user!.userId, profileId, { title, description });
      res.status(201).json({ success: true, data: award });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/awards/:awardId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const awardId = String(req.params.awardId);
      const result = await removeAward(req.user!.userId, profileId, awardId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ============== ACHIEVEMENTS ==============

router.post(
  "/:id/achievements",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { title, description } = req.body ?? {};
      const ach = await addAchievement(req.user!.userId, profileId, { title, description });
      res.status(201).json({ success: true, data: ach });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/achievements/:achievementId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const achievementId = String(req.params.achievementId);
      const result = await removeAchievement(req.user!.userId, profileId, achievementId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ============== PROJECTS ==============

router.post(
  "/:id/projects",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { title, description, link } = req.body ?? {};
      const project = await addProject(req.user!.userId, profileId, { title, description, link });
      res.status(201).json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/projects/:projectId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const projectId = String(req.params.projectId);
      const result = await removeProject(req.user!.userId, profileId, projectId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
// ============== PROTECTED CONTACT ==============

router.get(
  "/:id/contact",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const contact = await getProtectedContact(req.user!.userId, profileId);
      res.json({ success: true, data: contact });
    } catch (err) {
      next(err);
    }
  },
);

router.put(
  "/:id/contact",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { phone, whatsapp, email } = req.body ?? {};
      const contact = await upsertProtectedContact(req.user!.userId, profileId, {
        phone,
        whatsapp,
        email,
      });
      res.json({ success: true, data: contact });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/contact",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const result = await deleteProtectedContact(req.user!.userId, profileId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
// Authenticated: upload/replace profile image
router.post(
  "/:id/image",
  authenticate,
  uploadProfileImage.single("image"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: "No file uploaded (expected multipart field 'image')",
          },
        });
        return;
      }
      const profileId = String(req.params.id);
      const publicUrl = `/uploads/profile-images/${req.file.filename}`;
      const updated = await updateProfileImage(
        req.user!.userId,
        profileId,
        publicUrl,
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: remove profile image
router.delete(
  "/:id/image",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const result = await removeProfileImage(req.user!.userId, profileId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
// ============== MEDIA ==============

router.post(
  "/:id/media/image",
  authenticate,
  uploadMediaImage.single("file"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: "No file uploaded (expected multipart field 'file')",
          },
        });
        return;
      }
      const profileId = String(req.params.id);
      const storageKey = `media/images/${req.file.filename}`;
      try {
        const media = await addMedia(req.user!.userId, profileId, {
          fileName: req.file.originalname,
          storageKey,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          category: "image",
        });
        res.status(201).json({ success: true, data: media });
      } catch (err) {
        // DB insert failed after multer already saved file → cleanup
        deleteUploadedFile(`/uploads/${storageKey}`);
        throw err;
      }
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/media/document",
  authenticate,
  uploadMediaDocument.single("file"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: "No file uploaded (expected multipart field 'file')",
          },
        });
        return;
      }
      const profileId = String(req.params.id);
      const storageKey = `media/documents/${req.file.filename}`;
      try {
        const media = await addMedia(req.user!.userId, profileId, {
          fileName: req.file.originalname,
          storageKey,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          category: "document",
        });
        res.status(201).json({ success: true, data: media });
      } catch (err) {
        deleteUploadedFile(`/uploads/${storageKey}`);
        throw err;
      }
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id/media",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const items = await listMedia(profileId);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/media/:mediaId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const mediaId = String(req.params.mediaId);
      const result = await removeMedia(req.user!.userId, profileId, mediaId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
export default router;