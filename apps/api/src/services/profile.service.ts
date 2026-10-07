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

const PUBLIC_PROFILE_SELECT = {
  id: true,
  userId: true,
  displayName: true,
  slug: true,
  bio: true,
  visibility: true,
  status: true,
  createdAt: true,
  updatedAt: true,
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

export async function listProfiles(options: { skip?: number; take?: number } = {}) {
  const take = Math.min(Math.max(options.take ?? 20, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);
  const where = { visibility: "public", status: "active" } as const;

  const [items, total] = await Promise.all([
    prisma.profile.findMany({
      where,
      select: PUBLIC_PROFILE_SELECT,
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.profile.count({ where }),
  ]);

  return { items, total, skip, take };
}