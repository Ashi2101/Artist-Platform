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
    },
  });

  if (!profile) {
    throw new ProfileError(ProfileErrorCodes.NOT_FOUND, "Profile not found");
  }

  return {
    id: profile.id,
    userId: profile.userId,
    displayName: profile.displayName,
    slug: profile.slug,
    bio: profile.bio,
    visibility: profile.visibility,
    status: profile.status,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    services: profile.services.map((sp) => sp.service),
    expertise: profile.expertise.map((ep) => ep.expertise),
  };
}