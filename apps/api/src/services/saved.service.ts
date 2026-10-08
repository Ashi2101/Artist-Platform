import { prisma } from "../config/prisma";

export class SavedError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "SavedError";
  }
}

export const SavedErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_EXISTS: "ALREADY_EXISTS",
} as const;

const LOCATION_SELECT = {
  id: true,
  country: true,
  state: true,
  city: true,
  locality: true,
} as const;

export async function saveProfile(userId: string, profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true, status: true },
  });
  if (!profile) {
    throw new SavedError(SavedErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId === userId) {
    throw new SavedError(
      SavedErrorCodes.FORBIDDEN,
      "You cannot save your own profile",
    );
  }
  if (profile.status !== "active") {
    throw new SavedError(
      SavedErrorCodes.FORBIDDEN,
      "Profile is not available",
    );
  }

  const existing = await prisma.savedProfile.findUnique({
    where: { userId_profileId: { userId, profileId } },
    select: { id: true },
  });
  if (existing) {
    throw new SavedError(
      SavedErrorCodes.ALREADY_EXISTS,
      "Profile already saved",
    );
  }

  const saved = await prisma.savedProfile.create({
    data: { userId, profileId },
    select: { id: true, savedAt: true },
  });

  return { id: saved.id, profileId, savedAt: saved.savedAt };
}

export async function unsaveProfile(userId: string, profileId: string) {
  const existing = await prisma.savedProfile.findUnique({
    where: { userId_profileId: { userId, profileId } },
    select: { id: true },
  });
  if (!existing) {
    throw new SavedError(
      SavedErrorCodes.NOT_FOUND,
      "Profile is not saved",
    );
  }

  await prisma.savedProfile.delete({ where: { id: existing.id } });
  return { ok: true as const };
}

export async function isProfileSaved(userId: string, profileId: string) {
  const existing = await prisma.savedProfile.findUnique({
    where: { userId_profileId: { userId, profileId } },
    select: { id: true, savedAt: true },
  });
  return existing ? { saved: true, savedAt: existing.savedAt } : { saved: false, savedAt: null };
}

export async function listMySavedProfiles(
  userId: string,
  options: { skip?: number; take?: number } = {},
) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);

  const [items, total] = await Promise.all([
    prisma.savedProfile.findMany({
      where: { userId },
      select: {
        id: true,
        savedAt: true,
        profile: {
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
        },
      },
      orderBy: { savedAt: "desc" },
      take,
      skip,
    }),
    prisma.savedProfile.count({ where: { userId } }),
  ]);

  return {
    items: items.map((s) => {
      const p = s.profile;
      const reviewCount = p.reviews.length;
      const ratingAverage =
        reviewCount > 0
          ? Math.round(
              (p.reviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount) *
                10,
            ) / 10
          : null;

      return {
        savedId: s.id,
        savedAt: s.savedAt,
        profile: {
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
        },
      };
    }),
    total,
    skip,
    take,
  };
}

/**
 * Given a list of profileIds, return which of them are saved by this user.
 * Used by directory cards to render correct bookmark state.
 */
export async function batchCheckSaved(
  userId: string,
  profileIds: string[],
) {
  if (!Array.isArray(profileIds) || profileIds.length === 0) {
    return [];
  }
  const capped = profileIds.slice(0, 200);
  const rows = await prisma.savedProfile.findMany({
    where: {
      userId,
      profileId: { in: capped },
    },
    select: { profileId: true, savedAt: true },
  });
  return rows.map((r) => ({ profileId: r.profileId, savedAt: r.savedAt }));
}

export async function getSavedCount(profileId: string) {
  return prisma.savedProfile.count({ where: { profileId } });
}