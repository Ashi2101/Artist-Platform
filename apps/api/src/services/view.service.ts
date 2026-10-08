import { prisma } from "../config/prisma";

export class ViewError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "ViewError";
  }
}

export const ViewErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
} as const;

const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface RecordViewInput {
  profileId: string;
  viewerId?: string | null;
  sessionId?: string | null;
}

export async function recordProfileView(input: RecordViewInput) {
  const { profileId } = input;
  const viewerId = input.viewerId ?? null;
  const sessionId = input.sessionId?.trim() || null;

  if (!viewerId && !sessionId) {
    throw new ViewError(
      ViewErrorCodes.INVALID_INPUT,
      "Either an authenticated user or a sessionId is required",
    );
  }
  if (sessionId && sessionId.length > 100) {
    throw new ViewError(
      ViewErrorCodes.INVALID_INPUT,
      "sessionId must be at most 100 characters",
    );
  }

  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true, status: true },
  });
  if (!profile) {
    throw new ViewError(ViewErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.status !== "active") {
    throw new ViewError(
      ViewErrorCodes.NOT_FOUND,
      "Profile not found",
    );
  }

  // Owner viewing own profile should not count
  if (viewerId && profile.userId === viewerId) {
    const total = await prisma.profileView.count({ where: { profileId } });
    return { viewCount: total, counted: false };
  }

  const since = new Date(Date.now() - DEDUP_WINDOW_MS);

  const dedupWhere: Record<string, unknown> = {
    profileId,
    viewedAt: { gte: since },
  };
  if (viewerId) dedupWhere.viewerId = viewerId;
  else dedupWhere.sessionId = sessionId;

  const recent = await prisma.profileView.findFirst({
    where: dedupWhere,
    select: { id: true },
  });

  let counted = false;
  if (!recent) {
    await prisma.profileView.create({
      data: { profileId, viewerId, sessionId },
    });
    counted = true;
  }

  const total = await prisma.profileView.count({ where: { profileId } });
  return { viewCount: total, counted };
}

export async function getProfileViewCount(profileId: string) {
  return prisma.profileView.count({ where: { profileId } });
}

export async function getMyProfileViewStats(
  userId: string,
  days = 30,
) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) {
    return { total: 0, last30Days: 0, last7Days: 0, daily: [] };
  }

  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const since7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [total, last30Days, last7Days, rows] = await Promise.all([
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
  ]);

  // Build daily series for last 30 days
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, 0);
  }
  for (const r of rows) {
    const key = r.viewedAt.toISOString().slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }
  const daily = Array.from(buckets.entries()).map(([date, count]) => ({
    date,
    count,
  }));

  return {
    total,
    last30Days,
    last7Days,
    daily,
  };
}