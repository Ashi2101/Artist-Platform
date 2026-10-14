import { apiRequest } from "./api";

export interface DailyPoint {
  date: string;
  count: number;
}

export interface RecentUnlock {
  accessedAt: string;
  viewer: {
    id: string;
    name: string | null;
    email: string;
  };
}

export interface RecentReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: {
    id: string;
    name: string | null;
    email: string;
  };
}

export interface ProfileAnalytics {
  profile: {
    id: string;
    displayName: string;
    slug: string;
    imageUrl: string | null;
  };
  views: {
    total: number;
    last30Days: number;
    last7Days: number;
    daily: DailyPoint[];
  };
  unlocks: {
    total: number;
    daily: DailyPoint[];
    recent: RecentUnlock[];
  };
  reviews: {
    total: number;
    average: number | null;
    distribution: Record<number, number>;
    recent: RecentReview[];
  };
}

export function getMyAnalytics(token: string) {
  return apiRequest<ProfileAnalytics>("/api/profile/me/analytics", { token });
}