import { createNotification } from "./notification.service";
import { prisma } from "../config/prisma";

export class ReviewError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "ReviewError";
  }
}

export const ReviewErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_EXISTS: "ALREADY_EXISTS",
} as const;

interface CreateReviewInput {
  rating?: unknown;
  comment?: unknown;
}

function validateRating(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 5) {
    throw new ReviewError(
      ReviewErrorCodes.INVALID_INPUT,
      "Rating must be an integer between 1 and 5",
    );
  }
  return n;
}

function validateComment(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const c = typeof raw === "string" ? raw.trim() : "";
  if (c.length === 0) return null;
  if (c.length > 2000) {
    throw new ReviewError(
      ReviewErrorCodes.INVALID_INPUT,
      "Comment must be at most 2000 characters",
    );
  }
  return c;
}

const REVIEW_SELECT = {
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
} as const;

export async function createReview(
  userId: string,
  profileId: string,
  input: CreateReviewInput,
) {
  const rating = validateRating(input.rating);
  const comment = validateComment(input.comment);

  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true, status: true },
  });
  if (!profile) {
    throw new ReviewError(ReviewErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId === userId) {
    throw new ReviewError(
      ReviewErrorCodes.FORBIDDEN,
      "You cannot review your own profile",
    );
  }
  if (profile.status !== "active") {
    throw new ReviewError(
      ReviewErrorCodes.FORBIDDEN,
      "This profile is not available for reviews",
    );
  }

  const existing = await prisma.review.findUnique({
    where: { profileId_reviewerId: { profileId, reviewerId: userId } },
    select: { id: true },
  });
  if (existing) {
    throw new ReviewError(
      ReviewErrorCodes.ALREADY_EXISTS,
      "You have already reviewed this profile. Edit your existing review instead.",
    );
  }

    const created = await prisma.review.create({
    data: { profileId, reviewerId: userId, rating, comment },
    select: REVIEW_SELECT,
  });

  // Notify profile owner
  if (profile.userId && profile.userId !== userId) {
    void createNotification(profile.userId, {
      type: "review",
      title: `New ${rating}-star review`,
      message: comment
        ? comment.slice(0, 100)
        : `Someone left a ${rating}-star rating on your profile.`,
      link: `/profile/edit`,
    }).catch(() => {
      /* best-effort */
    });
  }

  return created;
}

export async function updateReview(
  userId: string,
  reviewId: string,
  input: CreateReviewInput,
) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true, reviewerId: true },
  });
  if (!review) {
    throw new ReviewError(ReviewErrorCodes.NOT_FOUND, "Review not found");
  }
  if (review.reviewerId !== userId) {
    throw new ReviewError(
      ReviewErrorCodes.FORBIDDEN,
      "You can only edit your own review",
    );
  }

  const data: { rating?: number; comment?: string | null } = {};
  if (input.rating !== undefined) data.rating = validateRating(input.rating);
  if (input.comment !== undefined) data.comment = validateComment(input.comment);

  return prisma.review.update({
    where: { id: reviewId },
    data,
    select: REVIEW_SELECT,
  });
}

export async function deleteReview(
  userId: string,
  userRole: string,
  reviewId: string,
) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true, reviewerId: true, profileId: true },
  });
  if (!review) {
    throw new ReviewError(ReviewErrorCodes.NOT_FOUND, "Review not found");
  }

  const isOwner = review.reviewerId === userId;
  const isAdmin = userRole === "ADMIN";
  if (!isOwner && !isAdmin) {
    throw new ReviewError(
      ReviewErrorCodes.FORBIDDEN,
      "You can only delete your own review",
    );
  }

  await prisma.review.delete({ where: { id: reviewId } });
  return { ok: true as const };
}

export async function getMyReview(userId: string, profileId: string) {
  return prisma.review.findUnique({
    where: { profileId_reviewerId: { profileId, reviewerId: userId } },
    select: REVIEW_SELECT,
  });
}

export interface ReviewListOptions {
  skip?: number;
  take?: number;
}

export async function listProfileReviews(
  profileId: string,
  options: ReviewListOptions = {},
) {
  const take = Math.min(Math.max(options.take ?? 20, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);

  const [items, total, aggregate] = await Promise.all([
    prisma.review.findMany({
      where: { profileId },
      select: REVIEW_SELECT,
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.review.count({ where: { profileId } }),
    prisma.review.aggregate({
      where: { profileId },
      _avg: { rating: true },
    }),
  ]);

  const average =
    aggregate._avg.rating !== null
      ? Math.round(aggregate._avg.rating * 10) / 10
      : null;

  // Rating distribution
  const distribution = await prisma.review.groupBy({
    by: ["rating"],
    where: { profileId },
    _count: { rating: true },
  });
  const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const d of distribution) {
    dist[d.rating] = d._count.rating;
  }

  return {
    items,
    total,
    skip,
    take,
    average,
    distribution: dist,
  };
}