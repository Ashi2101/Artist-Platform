import { prisma } from "../config/prisma";

export class AnalyticsError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "AnalyticsError";
  }
}

export const AnalyticsErrorCodes = {
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DailySeriesPoint {
  date: string;
  count: number;
}

function buildDailySeries(days: number, points: { date: Date }[]) {
  const now = new Date();
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY_MS);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, 0);
  }
  for (const p of points) {
    const key = p.date.toISOString().slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }
  return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
}

export async function getProfileAnalytics(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true, displayName: true, slug: true, imageUrl: true },
  });

  if (!profile) {
    throw new AnalyticsError(
      AnalyticsErrorCodes.NOT_FOUND,
      "You need to create a profile first",
    );
  }

  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const since7 = new Date(now.getTime() - 7 * DAY_MS);

  const [
    totalViews,
    views30,
    views7,
    viewPoints,
    totalUnlocks,
    unlockPoints,
    reviewItems,
  ] = await Promise.all([
    prisma.profileView.count({ where: { profileId: profile.id } }),
    prisma.profileView.count({
      where: { profileId: profile.id, viewedAt: { gte: since30 } },
    }),
    prisma.profileView.count({
      where: { profileId: profile.id, viewedAt: { gte: since7 } },
    }),
    prisma.profileView.findMany({
      where: { profileId: profile.id, viewedAt: { gte: since30 } },
      select: { viewedAt: true },
      orderBy: { viewedAt: "asc" },
    }),
    prisma.profileAccess.count({
      where: { targetProfileId: profile.id, accessStatus: "unlocked" },
    }),
    prisma.profileAccess.findMany({
      where: { targetProfileId: profile.id, accessStatus: "unlocked" },
      select: {
        accessedAt: true,
        viewer: { select: { id: true, name: true, email: true } },
      },
      orderBy: { accessedAt: "desc" },
      take: 100,
    }),
    prisma.review.findMany({
      where: { profileId: profile.id },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        reviewer: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const viewsDaily = buildDailySeries(
    30,
    viewPoints.map((p) => ({ date: p.viewedAt })),
  );

  const unlocksDaily = buildDailySeries(
    30,
    unlockPoints.map((p) => ({ date: p.accessedAt })),
  );

  const reviewCount = reviewItems.length;
  const avgRating =
    reviewCount > 0
      ? Math.round(
          (reviewItems.reduce((acc, r) => acc + r.rating, 0) / reviewCount) * 10,
        ) / 10
      : null;

  const ratingDistribution: Record<number, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  for (const r of reviewItems) {
    ratingDistribution[r.rating] = (ratingDistribution[r.rating] ?? 0) + 1;
  }

  const recentUnlocks = unlockPoints.slice(0, 5).map((u) => ({
    accessedAt: u.accessedAt,
    viewer: {
      id: u.viewer.id,
      name: u.viewer.name,
      email: u.viewer.email,
    },
  }));

  const recentReviews = reviewItems.slice(0, 5);

  return {
    profile: {
      id: profile.id,
      displayName: profile.displayName,
      slug: profile.slug,
      imageUrl: profile.imageUrl,
    },
    views: {
      total: totalViews,
      last30Days: views30,
      last7Days: views7,
      daily: viewsDaily,
    },
    unlocks: {
      total: totalUnlocks,
      daily: unlocksDaily,
      recent: recentUnlocks,
    },
    reviews: {
      total: reviewCount,
      average: avgRating,
      distribution: ratingDistribution,
      recent: recentReviews,
    },
  };
}