import { deleteUploadedFile } from "../config/upload";
import { prisma } from "../config/prisma";

export class ProfileError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "ProfileError";
  }
}

export const ProfileErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  ALREADY_EXISTS: "ALREADY_EXISTS",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
} as const;

export interface ProfileInput {
  displayName: string;
  bio?: string;
  visibility?: "public" | "private";
}

export interface UpdateProfileInput {
  displayName?: string;
  bio?: string;
  visibility?: "public" | "private";
}

export interface ListProfilesOptions {
  skip?: number;
  take?: number;
  q?: string;
  serviceSlug?: string;
  expertiseSlug?: string;
  city?: string;
  sortBy?: "recent" | "views" | "rating" | "reviews";
  minRating?: number;
}

const PUBLIC_PROFILE_SELECT = {
  id: true,
  userId: true,
  displayName: true,
  slug: true,
  bio: true,
  imageUrl: true,
  visibility: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

const LOCATION_SELECT = {
  id: true,
  country: true,
  state: true,
  city: true,
  locality: true,
} as const;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function generateUniqueSlug(base: string): Promise<string> {
  const slug = slugify(base);
  if (!slug) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Display name must contain valid characters",
    );
  }
  let candidate = slug;
  let suffix = 0;
  while (suffix < 100) {
    const existing = await prisma.profile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${slug}-${suffix}`;
  }
  return `${slug}-${Date.now()}`;
}

function validateVisibility(v: unknown): "public" | "private" {
  if (v === undefined || v === null) return "public";
  if (v !== "public" && v !== "private") {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Visibility must be 'public' or 'private'",
    );
  }
  return v;
}

export async function createProfile(userId: string, input: ProfileInput) {
  const displayName = input.displayName?.trim() ?? "";
  if (displayName.length < 2 || displayName.length > 100) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Display name must be 2-100 characters",
    );
  }

  const bio = input.bio?.trim() || null;
  if (bio && bio.length > 2000) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Bio must be at most 2000 characters",
    );
  }

  const visibility = validateVisibility(input.visibility);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!user) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "User not found");
  }
  if (user.role !== "PROFILE_OWNER" && user.role !== "ADMIN") {
    throw new ProfileError(
      ProfileErrorCodes.FORBIDDEN,
      "Only PROFILE_OWNER accounts can create a profile",
    );
  }

  const existing = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "You already have a profile",
    );
  }

  const slug = await generateUniqueSlug(displayName);

  return prisma.profile.create({
    data: { displayName, slug, bio, visibility, userId },
    select: PUBLIC_PROFILE_SELECT,
  });
}

export async function getMyProfile(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: PUBLIC_PROFILE_SELECT,
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  return profile;
}

export async function getProfileById(id: string) {
  const profile = await prisma.profile.findUnique({
    where: { id },
    select: PUBLIC_PROFILE_SELECT,
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  return profile;
}

export async function getProfileBySlug(slug: string) {
  const profile = await prisma.profile.findUnique({
    where: { slug },
    select: PUBLIC_PROFILE_SELECT,
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  return profile;
}

export async function updateProfile(
  userId: string,
  profileId: string,
  input: UpdateProfileInput,
) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true },
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId !== userId) {
    throw new ProfileError(
      ProfileErrorCodes.FORBIDDEN,
      "You do not own this profile",
    );
  }

  const data: { displayName?: string; bio?: string | null; visibility?: string } = {};

  if (input.displayName !== undefined) {
    const dn = input.displayName.trim();
    if (dn.length < 2 || dn.length > 100) {
      throw new ProfileError(
        ProfileErrorCodes.INVALID_INPUT,
        "Display name must be 2-100 characters",
      );
    }
    data.displayName = dn;
  }
  if (input.bio !== undefined) {
    const b = input.bio.trim() || null;
    if (b && b.length > 2000) {
      throw new ProfileError(
        ProfileErrorCodes.INVALID_INPUT,
        "Bio must be at most 2000 characters",
      );
    }
    data.bio = b;
  }
  if (input.visibility !== undefined) {
    data.visibility = validateVisibility(input.visibility);
  }

  return prisma.profile.update({
    where: { id: profileId },
    data,
    select: PUBLIC_PROFILE_SELECT,
  });
}

export async function deleteProfile(userId: string, profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true },
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId !== userId) {
    throw new ProfileError(
      ProfileErrorCodes.FORBIDDEN,
      "You do not own this profile",
    );
  }
  await prisma.profile.delete({ where: { id: profileId } });
  return { ok: true };
}

export async function listProfiles(options: ListProfilesOptions = {}) {
  const take = Math.min(Math.max(options.take ?? 20, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);
  const q = options.q?.trim();
  const sortBy = options.sortBy ?? "recent";
  const minRating =
    typeof options.minRating === "number" && options.minRating > 0
      ? options.minRating
      : null;

  const where: Record<string, unknown> = {
    visibility: "public",
    status: "active",
  };

  if (q && q.length > 0) {
    where.OR = [
      { displayName: { contains: q } },
      { bio: { contains: q } },
    ];
  }

  if (options.serviceSlug) {
    where.services = {
      some: { service: { slug: options.serviceSlug } },
    };
  }

  if (options.expertiseSlug) {
    where.expertise = {
      some: { expertise: { slug: options.expertiseSlug } },
    };
  }

  if (options.city) {
    where.profileConnections = {
      some: { location: { city: options.city } },
    };
  }

  // When sorting by rating/reviews OR filtering by minRating, we must
  // fetch candidates and post-process. Otherwise use Prisma native ordering.
  const needsPostProcess =
    sortBy === "rating" || sortBy === "reviews" || minRating !== null;
  const MAX_FETCH = 500;

  const orderBy = needsPostProcess
    ? { createdAt: "desc" as const }
    : sortBy === "views"
      ? { views: { _count: "desc" as const } }
      : { createdAt: "desc" as const };

  const items = await prisma.profile.findMany({
    where,
    select: {
      id: true,
      userId: true,
      displayName: true,
      slug: true,
      bio: true,
      imageUrl: true,
      visibility: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      services: {
        select: {
          service: { select: { id: true, name: true, slug: true } },
        },
      },
      expertise: {
        select: {
          expertise: { select: { id: true, name: true, slug: true } },
        },
      },
      profileConnections: {
        select: { location: { select: LOCATION_SELECT } },
      },
      reviews: { select: { rating: true } },
      _count: { select: { views: true } },
    },
    orderBy,
    take: needsPostProcess ? MAX_FETCH : take,
    skip: needsPostProcess ? 0 : skip,
  });

  let mapped = items.map((p) => {
    const reviewCount = p.reviews.length;
    const ratingAverage =
      reviewCount > 0
        ? Math.round(
            (p.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount) * 10,
          ) / 10
        : null;

    return {
      id: p.id,
      userId: p.userId,
      displayName: p.displayName,
      slug: p.slug,
      bio: p.bio,
      imageUrl: p.imageUrl,
      visibility: p.visibility,
      status: p.status,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      services: p.services.map((sp) => sp.service),
      expertise: p.expertise.map((ep) => ep.expertise),
      locations: p.profileConnections.map((pc) => pc.location),
      ratingAverage,
      ratingCount: reviewCount,
      viewCount: p._count.views,
    };
  });

  if (needsPostProcess) {
    // Filter by min rating
    if (minRating !== null) {
      mapped = mapped.filter(
        (p) => p.ratingAverage !== null && p.ratingAverage >= minRating,
      );
    }

    // Sort
    mapped.sort((a, b) => {
      if (sortBy === "rating") {
        const aR = a.ratingAverage ?? 0;
        const bR = b.ratingAverage ?? 0;
        if (bR !== aR) return bR - aR;
        if (b.ratingCount !== a.ratingCount)
          return b.ratingCount - a.ratingCount;
        return b.viewCount - a.viewCount;
      }
      if (sortBy === "reviews") {
        if (b.ratingCount !== a.ratingCount)
          return b.ratingCount - a.ratingCount;
        const aR = a.ratingAverage ?? 0;
        const bR = b.ratingAverage ?? 0;
        return bR - aR;
      }
      // Fallback
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });

    const totalFiltered = mapped.length;
    mapped = mapped.slice(skip, skip + take);

    return {
      items: mapped,
      total: totalFiltered,
      skip,
      take,
    };
  }

  const total = await prisma.profile.count({ where });

  return {
    items: mapped,
    total,
    skip,
    take,
  };
}

// ============== ENRICHMENT ==============

interface AttachResult {
  ok: true;
  profileId: string;
  attachedId: string;
}

async function assertOwnership(userId: string, profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true },
  });
  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId !== userId) {
    throw new ProfileError(
      ProfileErrorCodes.FORBIDDEN,
      "You do not own this profile",
    );
  }
  return profile;
}

export async function addServiceToProfile(
  userId: string,
  profileId: string,
  serviceId: string,
): Promise<AttachResult> {
  await assertOwnership(userId, profileId);

  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    select: { id: true },
  });
  if (!service) {
    throw new ProfileError(
      ProfileErrorCodes.NOT_FOUND,
      "Service not found",
    );
  }

  const existing = await prisma.serviceProfile.findUnique({
    where: { profileId_serviceId: { profileId, serviceId } },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "Service already attached to this profile",
    );
  }

  const created = await prisma.serviceProfile.create({
    data: { profileId, serviceId },
    select: { id: true },
  });
  return { ok: true, profileId, attachedId: created.id };
}

export async function removeServiceFromProfile(
  userId: string,
  profileId: string,
  serviceId: string,
): Promise<{ ok: true }> {
  await assertOwnership(userId, profileId);

  const existing = await prisma.serviceProfile.findUnique({
    where: { profileId_serviceId: { profileId, serviceId } },
    select: { id: true },
  });
  if (!existing) {
    throw new ProfileError(
      ProfileErrorCodes.NOT_FOUND,
      "Service is not attached to this profile",
    );
  }

  await prisma.serviceProfile.delete({ where: { id: existing.id } });
  return { ok: true };
}

export async function addExpertiseToProfile(
  userId: string,
  profileId: string,
  expertiseId: string,
): Promise<AttachResult> {
  await assertOwnership(userId, profileId);

  const expertise = await prisma.expertise.findUnique({
    where: { id: expertiseId },
    select: { id: true },
  });
  if (!expertise) {
    throw new ProfileError(
      ProfileErrorCodes.NOT_FOUND,
      "Expertise not found",
    );
  }

  const existing = await prisma.expertiseProfile.findUnique({
    where: { profileId_expertiseId: { profileId, expertiseId } },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "Expertise already attached to this profile",
    );
  }

  const created = await prisma.expertiseProfile.create({
    data: { profileId, expertiseId },
    select: { id: true },
  });
  return { ok: true, profileId, attachedId: created.id };
}

export async function removeExpertiseFromProfile(
  userId: string,
  profileId: string,
  expertiseId: string,
): Promise<{ ok: true }> {
  await assertOwnership(userId, profileId);

  const existing = await prisma.expertiseProfile.findUnique({
    where: { profileId_expertiseId: { profileId, expertiseId } },
    select: { id: true },
  });
  if (!existing) {
    throw new ProfileError(
      ProfileErrorCodes.NOT_FOUND,
      "Expertise is not attached to this profile",
    );
  }

  await prisma.expertiseProfile.delete({ where: { id: existing.id } });
  return { ok: true };
}

// ============== DETAILED PROFILE ==============

export async function getProfileDetailsBySlug(slug: string) {
  const profile = await prisma.profile.findUnique({
    where: { slug },
    select: {
      id: true,
      userId: true,
      displayName: true,
      slug: true,
      bio: true,
      imageUrl: true,
      visibility: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      services: {
        select: {
          id: true,
          assignedAt: true,
          service: { select: { id: true, name: true, slug: true } },
        },
      },
      expertise: {
        select: {
          id: true,
          assignedAt: true,
          expertise: { select: { id: true, name: true, slug: true } },
        },
      },
      profileConnections: {
        select: {
          id: true,
          location: { select: LOCATION_SELECT },
        },
        orderBy: { location: { city: "asc" } },
      },
      awards: {
        select: { id: true, title: true, description: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      achievements: {
        select: { id: true, title: true, description: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      projects: {
        select: {
          id: true,
          title: true,
          description: true,
          link: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
      media: {
        select: {
          id: true,
          fileName: true,
          storageKey: true,
          mimeType: true,
          fileSize: true,
          category: true,
          uploadedAt: true,
        },
        orderBy: { uploadedAt: "desc" },
      },
      reviews: {
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          updatedAt: true,
          reviewer: {
            select: {
              id: true,
              name: true,
              email: true,
              profile: {
                select: { imageUrl: true, slug: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      _count: {
        select: { protectedContacts: true, reviews: true, views: true },
      },
    },
  });

  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }

  const { _count, reviews, ...rest } = profile;

  const ratingCount = _count.reviews;
  const ratingAverage =
    ratingCount > 0
      ? Math.round(
          (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length) * 10,
        ) / 10
      : null;

  return {
    ...rest,
    services: profile.services.map((sp) => sp.service),
    expertise: profile.expertise.map((ep) => ep.expertise),
    locations: profile.profileConnections.map((pc) => pc.location),
    awards: profile.awards,
    achievements: profile.achievements,
    projects: profile.projects,
    media: profile.media.map((m) => ({
      ...m,
      url: `/uploads/${m.storageKey}`,
    })),
    reviews,
    ratingAverage,
    ratingCount,
    viewCount: _count.views,
    hasProtectedContact: _count.protectedContacts > 0,
  };
}

// ============== AWARDS / ACHIEVEMENTS / PROJECTS ==============

interface ChildInput {
  title?: string;
  description?: string;
  link?: string;
}

function validateTitle(raw: unknown): string {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (t.length < 1 || t.length > 200) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Title must be 1-200 characters",
    );
  }
  return t;
}

function validateDescription(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const d = typeof raw === "string" ? raw.trim() : "";
  if (d.length === 0) return null;
  if (d.length > 1000) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Description must be at most 1000 characters",
    );
  }
  return d;
}

function validateLink(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const l = typeof raw === "string" ? raw.trim() : "";
  if (l.length === 0) return null;
  if (l.length > 500) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "Link must be at most 500 characters",
    );
  }
  return l;
}

export async function addAward(userId: string, profileId: string, input: ChildInput) {
  await assertOwnership(userId, profileId);
  const title = validateTitle(input.title);
  const description = validateDescription(input.description);

  const existing = await prisma.award.findUnique({
    where: { profileId_title: { profileId, title } },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "An award with this title already exists",
    );
  }

  return prisma.award.create({
    data: { profileId, title, description },
    select: { id: true, title: true, description: true, createdAt: true },
  });
}

export async function removeAward(userId: string, profileId: string, awardId: string) {
  await assertOwnership(userId, profileId);
  const existing = await prisma.award.findUnique({
    where: { id: awardId },
    select: { id: true, profileId: true },
  });
  if (!existing || existing.profileId !== profileId) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Award not found");
  }
  await prisma.award.delete({ where: { id: awardId } });
  return { ok: true as const };
}

export async function addAchievement(userId: string, profileId: string, input: ChildInput) {
  await assertOwnership(userId, profileId);
  const title = validateTitle(input.title);
  const description = validateDescription(input.description);

  const existing = await prisma.achievement.findUnique({
    where: { profileId_title: { profileId, title } },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "An achievement with this title already exists",
    );
  }

  return prisma.achievement.create({
    data: { profileId, title, description },
    select: { id: true, title: true, description: true, createdAt: true },
  });
}

export async function removeAchievement(userId: string, profileId: string, achievementId: string) {
  await assertOwnership(userId, profileId);
  const existing = await prisma.achievement.findUnique({
    where: { id: achievementId },
    select: { id: true, profileId: true },
  });
  if (!existing || existing.profileId !== profileId) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Achievement not found");
  }
  await prisma.achievement.delete({ where: { id: achievementId } });
  return { ok: true as const };
}

export async function addProject(userId: string, profileId: string, input: ChildInput) {
  await assertOwnership(userId, profileId);
  const title = validateTitle(input.title);
  const description = validateDescription(input.description);
  const link = validateLink(input.link);

  const existing = await prisma.project.findUnique({
    where: { profileId_title: { profileId, title } },
    select: { id: true },
  });
  if (existing) {
    throw new ProfileError(
      ProfileErrorCodes.ALREADY_EXISTS,
      "A project with this title already exists",
    );
  }

  return prisma.project.create({
    data: { profileId, title, description, link },
    select: { id: true, title: true, description: true, link: true, createdAt: true },
  });
}

export async function removeProject(userId: string, profileId: string, projectId: string) {
  await assertOwnership(userId, profileId);
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, profileId: true },
  });
  if (!existing || existing.profileId !== profileId) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Project not found");
  }
  await prisma.project.delete({ where: { id: projectId } });
  return { ok: true as const };
}

// ============== PROTECTED CONTACT ==============

export interface ProtectedContactInput {
  phone?: string;
  whatsapp?: string;
  email?: string;
}

function validateContactField(
  raw: unknown,
  maxLen: number,
  fieldName: string,
): string | null {
  if (raw === undefined || raw === null) return null;
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v.length === 0) return null;
  if (v.length > maxLen) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      `${fieldName} must be at most ${maxLen} characters`,
    );
  }
  return v;
}

export async function getProtectedContact(userId: string, profileId: string) {
  await assertOwnership(userId, profileId);
  const contact = await prisma.protectedContact.findFirst({
    where: { profileId },
    select: {
      id: true,
      phone: true,
      whatsapp: true,
      email: true,
      createdAt: true,
    },
  });
  return contact;
}

export async function upsertProtectedContact(
  userId: string,
  profileId: string,
  input: ProtectedContactInput,
) {
  await assertOwnership(userId, profileId);

  const phone = validateContactField(input.phone, 30, "Phone");
  const whatsapp = validateContactField(input.whatsapp, 30, "WhatsApp");
  const email = validateContactField(input.email, 200, "Email");

  if (!phone && !whatsapp && !email) {
    throw new ProfileError(
      ProfileErrorCodes.INVALID_INPUT,
      "At least one contact field (phone, whatsapp, email) is required",
    );
  }

  const existing = await prisma.protectedContact.findFirst({
    where: { profileId },
    select: { id: true },
  });

  if (existing) {
    return prisma.protectedContact.update({
      where: { id: existing.id },
      data: { phone, whatsapp, email },
      select: {
        id: true,
        phone: true,
        whatsapp: true,
        email: true,
        createdAt: true,
      },
    });
  }

  return prisma.protectedContact.create({
    data: { profileId, phone, whatsapp, email },
    select: {
      id: true,
      phone: true,
      whatsapp: true,
      email: true,
      createdAt: true,
    },
  });
}

export async function deleteProtectedContact(
  userId: string,
  profileId: string,
) {
  await assertOwnership(userId, profileId);
  const existing = await prisma.protectedContact.findFirst({
    where: { profileId },
    select: { id: true },
  });
  if (!existing) {
    throw new ProfileError(
      ProfileErrorCodes.NOT_FOUND,
      "Protected contact not found",
    );
  }
  await prisma.protectedContact.delete({ where: { id: existing.id } });
  return { ok: true as const };
}

// ============== PROFILE IMAGE ==============

export async function updateProfileImage(
  userId: string,
  profileId: string,
  newImageUrl: string,
): Promise<{ id: string; imageUrl: string | null }> {
  await assertOwnership(userId, profileId);

  const current = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { imageUrl: true },
  });

  const updated = await prisma.profile.update({
    where: { id: profileId },
    data: { imageUrl: newImageUrl },
    select: { id: true, imageUrl: true },
  });

  if (current?.imageUrl && current.imageUrl !== newImageUrl) {
    deleteUploadedFile(current.imageUrl);
  }

  return updated;
}

export async function removeProfileImage(
  userId: string,
  profileId: string,
): Promise<{ id: string; imageUrl: null }> {
  await assertOwnership(userId, profileId);

  const current = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { imageUrl: true },
  });

  const updated = await prisma.profile.update({
    where: { id: profileId },
    data: { imageUrl: null },
    select: { id: true, imageUrl: true },
  });

  if (current?.imageUrl) {
    deleteUploadedFile(current.imageUrl);
  }

  return { id: updated.id, imageUrl: null };
}

// ============== SIMILAR PROFILES ==============

export async function getSimilarProfiles(profileId: string, limit = 6) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      services: { select: { serviceId: true } },
      expertise: { select: { expertiseId: true } },
    },
  });

  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }

  const serviceIds = profile.services.map((s) => s.serviceId);
  const expertiseIds = profile.expertise.map((e) => e.expertiseId);

  if (serviceIds.length === 0 && expertiseIds.length === 0) {
    return prisma.profile.findMany({
      where: {
        id: { not: profileId },
        visibility: "public",
        status: "active",
      },
      select: PUBLIC_PROFILE_SELECT,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  const candidates = await prisma.profile.findMany({
    where: {
      id: { not: profileId },
      visibility: "public",
      status: "active",
      OR: [
        { services: { some: { serviceId: { in: serviceIds } } } },
        { expertise: { some: { expertiseId: { in: expertiseIds } } } },
      ],
    },
    select: {
      id: true,
      createdAt: true,
      services: { select: { serviceId: true } },
      expertise: { select: { expertiseId: true } },
      reviews: { select: { rating: true } },
      _count: { select: { views: true } },
    },
    take: 200,
  });

  if (candidates.length === 0) {
    return [];
  }

  const scored = candidates.map((c) => {
    const sharedServices = c.services.filter((s) =>
      serviceIds.includes(s.serviceId),
    ).length;
    const sharedExpertise = c.expertise.filter((e) =>
      expertiseIds.includes(e.expertiseId),
    ).length;
    const score = sharedServices + sharedExpertise * 1.5;

    const reviewCount = c.reviews.length;
    const avgRating =
      reviewCount > 0
        ? c.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount
        : 0;

    return {
      id: c.id,
      score,
      avgRating,
      viewCount: c._count.views,
      createdAt: c.createdAt.getTime(),
    };
  });

  // Multi-level sort: score → avg rating → views → recency
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
    if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
    return b.createdAt - a.createdAt;
  });

  const topIds = scored.slice(0, limit).map((s) => s.id);

  const items = await prisma.profile.findMany({
    where: { id: { in: topIds } },
    select: {
      id: true,
      userId: true,
      displayName: true,
      slug: true,
      bio: true,
      imageUrl: true,
      visibility: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      services: {
        select: {
          service: { select: { id: true, name: true, slug: true } },
        },
      },
      expertise: {
        select: {
          expertise: { select: { id: true, name: true, slug: true } },
        },
      },
      profileConnections: {
        select: { location: { select: LOCATION_SELECT } },
      },
      reviews: { select: { rating: true } },
      _count: { select: { views: true } },
    },
  });

  const itemsMap = new Map(items.map((i) => [i.id, i]));
  const ordered = topIds
    .map((id) => itemsMap.get(id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);

  return ordered.map((p) => {
    const reviewCount = p.reviews.length;
    const ratingAverage =
      reviewCount > 0
        ? Math.round(
            (p.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount) *
              10,
          ) / 10
        : null;

    return {
      id: p.id,
      userId: p.userId,
      displayName: p.displayName,
      slug: p.slug,
      bio: p.bio,
      imageUrl: p.imageUrl,
      visibility: p.visibility,
      status: p.status,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      services: p.services.map((sp) => sp.service),
      expertise: p.expertise.map((ep) => ep.expertise),
      locations: p.profileConnections.map((pc) => pc.location),
      ratingAverage,
      ratingCount: reviewCount,
      viewCount: p._count.views,
    };
  });
}