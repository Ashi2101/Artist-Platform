import { apiRequest } from "./api";

export type ProfileVisibility = "public" | "private";

export interface Profile {
  id: string;
  userId: string | null;
  displayName: string;
  slug: string;
  bio: string | null;
  visibility: ProfileVisibility;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileListResponse {
  items: Profile[];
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

export function listProfiles(params?: { skip?: number; take?: number }) {
  const qs = new URLSearchParams();
  if (params?.skip !== undefined) qs.set("skip", String(params.skip));
  if (params?.take !== undefined) qs.set("take", String(params.take));
  const q = qs.toString();
  return apiRequest<ProfileListResponse>(`/api/profile${q ? `?${q}` : ""}`);
}
// ============== ENRICHMENT ==============

export interface ProfileDetails extends Profile {
  services: Array<{ id: string; name: string; slug: string }>;
  expertise: Array<{ id: string; name: string; slug: string }>;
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