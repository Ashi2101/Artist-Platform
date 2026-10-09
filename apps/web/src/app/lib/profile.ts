import { apiRequest } from "./api";
import type { MediaItem } from "./media";
import type { LocationItem } from "./master";
import type { ReviewItem } from "./review";

export type ProfileVisibility = "public" | "private";

export interface Profile {
  id: string;
  userId: string | null;
  displayName: string;
  slug: string;
  bio: string | null;
  imageUrl: string | null;
  visibility: ProfileVisibility;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileListItem extends Profile {
  services: Array<{ id: string; name: string; slug: string }>;
  expertise: Array<{ id: string; name: string; slug: string }>;
  locations: LocationItem[];
  ratingAverage: number | null;
  ratingCount: number;
  viewCount: number;
}

export interface ProfileListResponse {
  items: ProfileListItem[];
  total: number;
  skip: number;
  take: number;
}

export interface CreateProfileInput {
  displayName: string;
  bio?: string;
  visibility?: ProfileVisibility;
}

export interface UpdateProfileInput {
  displayName?: string;
  bio?: string;
  visibility?: ProfileVisibility;
}

export function getMyProfile(token: string) {
  return apiRequest<Profile>("/api/profile/me", { token });
}

export function getProfileBySlug(slug: string) {
  return apiRequest<Profile>(`/api/profile/slug/${encodeURIComponent(slug)}`);
}

export function createProfile(token: string, input: CreateProfileInput) {
  return apiRequest<Profile>("/api/profile", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function updateProfile(
  token: string,
  id: string,
  input: UpdateProfileInput,
) {
  return apiRequest<Profile>(`/api/profile/${encodeURIComponent(id)}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export type ProfileSortBy = "recent" | "views" | "rating" | "reviews";

export interface ListProfilesParams {
  skip?: number;
  take?: number;
  q?: string;
  service?: string;
  expertise?: string;
  city?: string;
  sortBy?: ProfileSortBy;
  minRating?: number;
}

export function listProfiles(params: ListProfilesParams = {}) {
  const qs = new URLSearchParams();
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.service) qs.set("service", params.service);
  if (params.expertise) qs.set("expertise", params.expertise);
  if (params.city) qs.set("city", params.city);
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.minRating !== undefined && params.minRating > 0)
    qs.set("minRating", String(params.minRating));
  const q = qs.toString();
  return apiRequest<ProfileListResponse>(`/api/profile${q ? `?${q}` : ""}`);
}

// ============== ENRICHMENT ==============

export interface ProfileDetails extends Profile {
  services: Array<{ id: string; name: string; slug: string }>;
  expertise: Array<{ id: string; name: string; slug: string }>;
  locations: LocationItem[];
}

export function getProfileDetailsBySlug(slug: string) {
  return apiRequest<ProfileDetails>(
    `/api/profile/slug/${encodeURIComponent(slug)}/details`,
  );
}

export function attachService(token: string, profileId: string, serviceId: string) {
  return apiRequest<{ ok: true; profileId: string; attachedId: string }>(
    `/api/profile/${encodeURIComponent(profileId)}/services`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ serviceId }),
    },
  );
}

export function detachService(
  token: string,
  profileId: string,
  serviceId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/services/${encodeURIComponent(serviceId)}`,
    { method: "DELETE", token },
  );
}

export function attachExpertise(
  token: string,
  profileId: string,
  expertiseId: string,
) {
  return apiRequest<{ ok: true; profileId: string; attachedId: string }>(
    `/api/profile/${encodeURIComponent(profileId)}/expertise`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ expertiseId }),
    },
  );
}

export function detachExpertise(
  token: string,
  profileId: string,
  expertiseId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/expertise/${encodeURIComponent(expertiseId)}`,
    { method: "DELETE", token },
  );
}

// ============== LOCATIONS ==============

export function listProfileLocations(profileId: string) {
  return apiRequest<{ items: LocationItem[] }>(
    `/api/profile/${encodeURIComponent(profileId)}/locations`,
  );
}

export function attachLocation(
  token: string,
  profileId: string,
  locationId: string,
) {
  return apiRequest<{ id: string; location: LocationItem }>(
    `/api/profile/${encodeURIComponent(profileId)}/locations`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ locationId }),
    },
  );
}

export function detachLocation(
  token: string,
  profileId: string,
  locationId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/locations/${encodeURIComponent(locationId)}`,
    { method: "DELETE", token },
  );
}

// ============== AWARDS / ACHIEVEMENTS / PROJECTS ==============

export interface ChildItem {
  id: string;
  title: string;
  description: string | null;
  link?: string | null;
  createdAt: string;
}

export interface AwardItem extends ChildItem { }
export interface AchievementItem extends ChildItem { }
export interface ProjectItem extends ChildItem { }

export interface ProfileDetailsFull extends ProfileDetails {
  awards: AwardItem[];
  achievements: AchievementItem[];
  projects: ProjectItem[];
  media: MediaItem[];
  reviews: ReviewItem[];
  ratingAverage: number | null;
  ratingCount: number;
  viewCount: number;
  hasProtectedContact: boolean;
}

export function getProfileDetailsFullBySlug(slug: string) {
  return apiRequest<ProfileDetailsFull>(
    `/api/profile/slug/${encodeURIComponent(slug)}/details`,
  );
}

export function addAward(
  token: string,
  profileId: string,
  input: { title: string; description?: string },
) {
  return apiRequest<AwardItem>(
    `/api/profile/${encodeURIComponent(profileId)}/awards`,
    { method: "POST", token, body: JSON.stringify(input) },
  );
}
export function removeAward(token: string, profileId: string, awardId: string) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/awards/${encodeURIComponent(awardId)}`,
    { method: "DELETE", token },
  );
}

export function addAchievement(
  token: string,
  profileId: string,
  input: { title: string; description?: string },
) {
  return apiRequest<AchievementItem>(
    `/api/profile/${encodeURIComponent(profileId)}/achievements`,
    { method: "POST", token, body: JSON.stringify(input) },
  );
}
export function removeAchievement(
  token: string,
  profileId: string,
  achievementId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/achievements/${encodeURIComponent(achievementId)}`,
    { method: "DELETE", token },
  );
}

export function addProject(
  token: string,
  profileId: string,
  input: { title: string; description?: string; link?: string },
) {
  return apiRequest<ProjectItem>(
    `/api/profile/${encodeURIComponent(profileId)}/projects`,
    { method: "POST", token, body: JSON.stringify(input) },
  );
}
export function removeProject(
  token: string,
  profileId: string,
  projectId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/projects/${encodeURIComponent(projectId)}`,
    { method: "DELETE", token },
  );
}

// ============== PROTECTED CONTACT ==============

export interface ProtectedContact {
  id: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  createdAt: string;
}

export interface ProtectedContactInput {
  phone?: string;
  whatsapp?: string;
  email?: string;
}

export function getProtectedContact(token: string, profileId: string) {
  return apiRequest<ProtectedContact | null>(
    `/api/profile/${encodeURIComponent(profileId)}/contact`,
    { token },
  );
}

export function upsertProtectedContact(
  token: string,
  profileId: string,
  input: ProtectedContactInput,
) {
  return apiRequest<ProtectedContact>(
    `/api/profile/${encodeURIComponent(profileId)}/contact`,
    {
      method: "PUT",
      token,
      body: JSON.stringify(input),
    },
  );
}

export function deleteProtectedContact(token: string, profileId: string) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/contact`,
    { method: "DELETE", token },
  );
}

// ============== PROFILE IMAGE ==============

export function uploadProfileImage(
  token: string,
  profileId: string,
  file: File,
) {
  const form = new FormData();
  form.append("image", file);
  return apiRequest<{ id: string; imageUrl: string | null }>(
    `/api/profile/${encodeURIComponent(profileId)}/image`,
    {
      method: "POST",
      token,
      body: form,
    },
  );
}

export function removeProfileImage(token: string, profileId: string) {
  return apiRequest<{ id: string; imageUrl: null }>(
    `/api/profile/${encodeURIComponent(profileId)}/image`,
    { method: "DELETE", token },
  );
}

// ============== SIMILAR PROFILES ==============

export function getSimilarProfiles(profileId: string, limit = 6) {
  return apiRequest<{ items: ProfileListItem[] }>(
    `/api/profile/${encodeURIComponent(profileId)}/similar?limit=${limit}`,
  );
}