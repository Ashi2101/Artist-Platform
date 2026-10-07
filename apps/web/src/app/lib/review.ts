import { apiRequest } from "./api";

export interface ReviewReviewer {
  id: string;
  name: string | null;
  email: string;
  profile: {
    imageUrl: string | null;
    slug: string;
  } | null;
}

export interface ReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  reviewer: ReviewReviewer;
}

export interface ReviewListResponse {
  items: ReviewItem[];
  total: number;
  skip: number;
  take: number;
  average: number | null;
  distribution: Record<number, number>;
}

export function listProfileReviews(
  profileId: string,
  params: { skip?: number; take?: number } = {},
) {
  const qs = new URLSearchParams();
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  const q = qs.toString();
  return apiRequest<ReviewListResponse>(
    `/api/profile/${encodeURIComponent(profileId)}/reviews${q ? `?${q}` : ""}`,
  );
}

export function getMyReview(token: string, profileId: string) {
  return apiRequest<ReviewItem | null>(
    `/api/profile/${encodeURIComponent(profileId)}/reviews/me`,
    { token },
  );
}

export function createReview(
  token: string,
  profileId: string,
  input: { rating: number; comment?: string },
) {
  return apiRequest<ReviewItem>(
    `/api/profile/${encodeURIComponent(profileId)}/reviews`,
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    },
  );
}

export function updateReview(
  token: string,
  profileId: string,
  reviewId: string,
  input: { rating?: number; comment?: string },
) {
  return apiRequest<ReviewItem>(
    `/api/profile/${encodeURIComponent(profileId)}/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    },
  );
}

export function deleteReview(
  token: string,
  profileId: string,
  reviewId: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/profile/${encodeURIComponent(profileId)}/reviews/${encodeURIComponent(reviewId)}`,
    { method: "DELETE", token },
  );
}