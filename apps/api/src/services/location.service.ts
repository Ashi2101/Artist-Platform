import { prisma } from "../config/prisma";

export class LocationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "LocationError";
  }
}

export const LocationErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_EXISTS: "ALREADY_EXISTS",
} as const;

async function assertOwnership(userId: string, profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true },
  });
  if (!profile) {
    throw new LocationError(LocationErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId !== userId) {
    throw new LocationError(
      LocationErrorCodes.FORBIDDEN,
      "You do not own this profile",
    );
  }
  return profile;
}

const LOCATION_SELECT = {
  id: true,
  country: true,
  state: true,
  city: true,
  locality: true,
} as const;

export async function listProfileLocations(profileId: string) {
  const links = await prisma.profileConnection.findMany({
    where: { profileId },
    select: {
      id: true,
      location: { select: LOCATION_SELECT },
    },
    orderBy: { location: { city: "asc" } },
  });
  return links.map((l) => l.location);
}

export async function attachLocation(
  userId: string,
  profileId: string,
  locationId: string,
) {
  await assertOwnership(userId, profileId);

  const location = await prisma.location.findUnique({
    where: { id: locationId },
    select: { id: true },
  });
  if (!location) {
    throw new LocationError(LocationErrorCodes.NOT_FOUND, "Location not found");
  }

  const existing = await prisma.profileConnection.findUnique({
    where: { profileId_locationId: { profileId, locationId } },
    select: { id: true },
  });
  if (existing) {
    throw new LocationError(
      LocationErrorCodes.ALREADY_EXISTS,
      "Location already attached to this profile",
    );
  }

  const created = await prisma.profileConnection.create({
    data: { profileId, locationId },
    select: {
      id: true,
      location: { select: LOCATION_SELECT },
    },
  });
  return created;
}

export async function detachLocation(
  userId: string,
  profileId: string,
  locationId: string,
) {
  await assertOwnership(userId, profileId);

  const existing = await prisma.profileConnection.findUnique({
    where: { profileId_locationId: { profileId, locationId } },
    select: { id: true },
  });
  if (!existing) {
    throw new LocationError(
      LocationErrorCodes.NOT_FOUND,
      "Location is not attached to this profile",
    );
  }

  await prisma.profileConnection.delete({ where: { id: existing.id } });
  return { ok: true as const };
}

/**
 * Return all distinct cities currently used by at least one public+active
 * profile. Used to populate the directory city filter dropdown.
 */
export async function listActiveCities() {
  const links = await prisma.profileConnection.findMany({
    where: {
      profile: {
        visibility: "public",
        status: "active",
      },
    },
    select: {
      location: { select: LOCATION_SELECT },
    },
    distinct: ["locationId"],
    orderBy: { location: { city: "asc" } },
  });
  return links.map((l) => l.location);
}