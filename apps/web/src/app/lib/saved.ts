import { apiRequest } from "./api";
import type { ProfileListItem } from "./profile";

export interface SavedItem {
  savedId: string;
  savedAt: string;
  profile: ProfileListItem;
}

export interface SavedListResponse {
  items: SavedItem[];
  total: number;
  skip: number;
  take: number;
}

export interface SavedState {
  saved: boolean;
  savedAt: string | null;
}

export function saveProfile(token: string, profileId: string) {
  return apiRequest<{ id: string; profileId: string; savedAt: string }>(
    `/api/profile/${encodeURIComponent(profileId)}/save`,
    { method: "POST", token },
  );
}

export function unsaveProfile(token: string, profileId: string) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/save`,
    { method: "DELETE", token },
  );
}

export function getSavedState(token: string, profileId: string) {
  return apiRequest<SavedState>(
    `/api/profile/${encodeURIComponent(profileId)}/save`,
    { token },
  );
}

export function listMySaved(
  token: string,
  params: { skip?: number; take?: number } = {},
) {
  const qs = new URLSearchParams();
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  const q = qs.toString();
  return apiRequest<SavedListResponse>(
    `/api/saved/me${q ? `?${q}` : ""}`,
    { token },
  );
}

export function batchCheckSaved(token: string, profileIds: string[]) {
  return apiRequest<{ items: Array<{ profileId: string; savedAt: string }> }>(
    "/api/saved/me/batch-check",
    {
      method: "POST",
      token,
      body: JSON.stringify({ profileIds }),
    },
  );
}