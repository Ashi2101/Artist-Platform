import { Router, Request, Response, NextFunction } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { optionalAuth } from "../middleware/optionalAuth";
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
  getProtectedContact,
  upsertProtectedContact,
  deleteProtectedContact,
  updateProfileImage,
  removeProfileImage,
  getSimilarProfiles,
} from "../services/profile.service";
import {
  createReview,
  updateReview,
  deleteReview,
  getMyReview,
  listProfileReviews,
} from "../services/review.service";
import {
  attachLocation,
  detachLocation,
  listProfileLocations,
} from "../services/location.service";
import {
  addMedia,
  listMedia,
  removeMedia,
} from "../services/media.service";
import {
  recordProfileView,
  getMyProfileViewStats,
} from "../services/view.service";
import {
  uploadProfileImage,
  uploadMediaImage,
  uploadMediaDocument,
  deleteUploadedFile,
} from "../config/upload";
import {
  saveProfile,
  unsaveProfile,
  isProfileSaved,
} from "../services/saved.service";
import { getProfileAnalytics } from "../services/analytics.service";

const router = Router();

// Public: list profiles
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const skip = Number(req.query.skip) || 0;
    const take = Number(req.query.take) || 20;
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const serviceSlug =
      typeof req.query.service === "string" ? req.query.service : undefined;
    const expertiseSlug =
      typeof req.query.expertise === "string" ? req.query.expertise : undefined;
    const city = typeof req.query.city === "string" ? req.query.city : undefined;

    const sortByRaw =
      typeof req.query.sortBy === "string" ? req.query.sortBy : undefined;
    const sortBy =
      sortByRaw && ["recent", "views", "rating", "reviews"].includes(sortByRaw)
        ? (sortByRaw as "recent" | "views" | "rating" | "reviews")
        : undefined;

    const minRatingRaw =
      typeof req.query.minRating === "string"
        ? Number(req.query.minRating)
        : undefined;
    const minRating =
      minRatingRaw !== undefined &&
        Number.isFinite(minRatingRaw) &&
        minRatingRaw > 0 &&
        minRatingRaw <= 5
        ? minRatingRaw
        : undefined;

    const result = await listProfiles({
      skip,
      take,
      q,
      serviceSlug,
      expertiseSlug,
      city,
      sortBy,
      minRating,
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

// Authenticated: my profile view stats
router.get(
  "/me/views",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await getMyProfileViewStats(req.user!.userId);
      res.json({ success: true, data: stats });
    } catch (err) {
      next(err);
    }
  },
);

// Authenticated: full analytics for profile owner
router.get(
  "/me/analytics",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getProfileAnalytics(req.user!.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// Public: detailed profile by slug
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

// Public: get by slug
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

// ============== REVIEWS ==============

router.get(
  "/:id/reviews",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const skip = Number(req.query.skip) || 0;
      const take = Number(req.query.take) || 20;
      const result = await listProfileReviews(profileId, { skip, take });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id/reviews/me",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const review = await getMyReview(req.user!.userId, profileId);
      res.json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/reviews",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { rating, comment } = req.body ?? {};
      const review = await createReview(req.user!.userId, profileId, {
        rating,
        comment,
      });
      res.status(201).json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/:id/reviews/:reviewId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reviewId = String(req.params.reviewId);
      const { rating, comment } = req.body ?? {};
      const review = await updateReview(req.user!.userId, reviewId, {
        rating,
        comment,
      });
      res.json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/reviews/:reviewId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reviewId = String(req.params.reviewId);
      const result = await deleteReview(
        req.user!.userId,
        req.user!.role,
        reviewId,
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ============== SIMILAR PROFILES ==============

router.get(
  "/:id/similar",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 12);
      const items = await getSimilarProfiles(profileId, limit);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

// ============== VIEWS ==============

router.post(
  "/:id/view",
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { sessionId } = req.body ?? {};
      const result = await recordProfileView({
        profileId,
        viewerId: req.user?.userId ?? null,
        sessionId: typeof sessionId === "string" ? sessionId : null,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ============== SERVICES ==============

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

// ============== EXPERTISE ==============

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

// ============== LOCATIONS ==============

router.get(
  "/:id/locations",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const items = await listProfileLocations(profileId);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/locations",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const { locationId } = req.body ?? {};
      if (!locationId || typeof locationId !== "string") {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_INPUT", message: "locationId is required" },
        });
        return;
      }
      const result = await attachLocation(
        req.user!.userId,
        profileId,
        locationId,
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/locations/:locationId",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const locationId = String(req.params.locationId);
      const result = await detachLocation(
        req.user!.userId,
        profileId,
        locationId,
      );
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

// ============== CONTACT ==============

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

// ============== PROFILE IMAGE ==============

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
// ============== SAVED PROFILES ==============

router.post(
  "/:id/save",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const result = await saveProfile(req.user!.userId, profileId);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id/save",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const result = await unsaveProfile(req.user!.userId, profileId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id/save",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileId = String(req.params.id);
      const result = await isProfileSaved(req.user!.userId, profileId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
export default router;