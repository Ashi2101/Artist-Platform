import { apiRequest } from "./api";

export interface RecordViewResult {
  viewCount: number;
  counted: boolean;
}

export interface ViewStats {
  total: number;
  last30Days: number;
  last7Days: number;
  daily: Array<{ date: string; count: number }>;
}

const SESSION_KEY = "jw_view_session_id";

export function getViewSessionId(): string {
  if (typeof window === "undefined") return "";
  let sid = window.localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export function recordProfileView(
  profileId: string,
  token?: string | null,
) {
  return apiRequest<RecordViewResult>(
    `/api/profile/${encodeURIComponent(profileId)}/view`,
    {
      method: "POST",
      token: token ?? undefined,
      body: JSON.stringify({ sessionId: getViewSessionId() }),
    },
  );
}

export function getMyViewStats(token: string) {
  return apiRequest<ViewStats>("/api/profile/me/views", { token });
}