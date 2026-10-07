import { prisma } from "../config/prisma";
import { deleteUploadedFile } from "../config/upload";

export class MediaError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "MediaError";
  }
}

export const MediaErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_EXISTS: "ALREADY_EXISTS",
  LIMIT_EXCEEDED: "LIMIT_EXCEEDED",
} as const;

const MAX_MEDIA_PER_PROFILE = 50;

async function assertOwnership(userId: string, profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true },
  });
  if (!profile) {
    throw new MediaError(MediaErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId !== userId) {
    throw new MediaError(
      MediaErrorCodes.FORBIDDEN,
      "You do not own this profile",
    );
  }
  return profile;
}

export function storageKeyToUrl(storageKey: string): string {
  return `/uploads/${storageKey}`;
}

interface AddMediaInput {
  fileName: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  category: "image" | "document";
}

const MEDIA_SELECT = {
  id: true,
  fileName: true,
  storageKey: true,
  mimeType: true,
  fileSize: true,
  category: true,
  uploadedAt: true,
} as const;

function withUrl<T extends { storageKey: string }>(m: T) {
  return { ...m, url: storageKeyToUrl(m.storageKey) };
}

export async function addMedia(
  userId: string,
  profileId: string,
  input: AddMediaInput,
) {
  await assertOwnership(userId, profileId);

  const count = await prisma.media.count({ where: { profileId } });
  if (count >= MAX_MEDIA_PER_PROFILE) {
    throw new MediaError(
      MediaErrorCodes.LIMIT_EXCEEDED,
      `You can have at most ${MAX_MEDIA_PER_PROFILE} files. Delete some to add more.`,
    );
  }

  const fileName = input.fileName.trim().slice(0, 200);
  if (!fileName) {
    throw new MediaError(MediaErrorCodes.INVALID_INPUT, "fileName is required");
  }

  const existing = await prisma.media.findUnique({
    where: { profileId_fileName: { profileId, fileName } },
    select: { id: true },
  });
  if (existing) {
    throw new MediaError(
      MediaErrorCodes.ALREADY_EXISTS,
      `A file named "${fileName}" already exists. Rename it and try again.`,
    );
  }

  const created = await prisma.media.create({
    data: {
      profileId,
      fileName,
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      category: input.category,
    },
    select: MEDIA_SELECT,
  });

  return withUrl(created);
}

export async function listMedia(profileId: string) {
  const items = await prisma.media.findMany({
    where: { profileId },
    select: MEDIA_SELECT,
    orderBy: { uploadedAt: "desc" },
  });
  return items.map(withUrl);
}

export async function removeMedia(
  userId: string,
  profileId: string,
  mediaId: string,
) {
  await assertOwnership(userId, profileId);

  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    select: { id: true, profileId: true, storageKey: true },
  });
  if (!media || media.profileId !== profileId) {
    throw new MediaError(MediaErrorCodes.NOT_FOUND, "Media not found");
  }

  await prisma.media.delete({ where: { id: mediaId } });
  deleteUploadedFile(`/uploads/${media.storageKey}`);
  return { ok: true as const };
}