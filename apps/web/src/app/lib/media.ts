import { apiRequest } from "./api";

export type MediaCategory = "image" | "document";

export interface MediaItem {
  id: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  fileSize: number | null;
  category: MediaCategory | null;
  uploadedAt: string;
  url: string;
}

export function listMedia(profileId: string) {
  return apiRequest<{ items: MediaItem[] }>(
    `/api/profile/${encodeURIComponent(profileId)}/media`,
  );
}

export function uploadMediaImage(
  token: string,
  profileId: string,
  file: File,
) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<MediaItem>(
    `/api/profile/${encodeURIComponent(profileId)}/media/image`,
    { method: "POST", token, body: form },
  );
}

export function uploadMediaDocument(
  token: string,
  profileId: string,
  file: File,
) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<MediaItem>(
    `/api/profile/${encodeURIComponent(profileId)}/media/document`,
    { method: "POST", token, body: form },
  );
}

export function deleteMedia(token: string, profileId: string, mediaId: string) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/media/${encodeURIComponent(mediaId)}`,
    { method: "DELETE", token },
  );
}