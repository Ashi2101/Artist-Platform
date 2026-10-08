import { apiRequest } from "./api";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
  skip: number;
  take: number;
}

export function listNotifications(
  token: string,
  params: { skip?: number; take?: number; unreadOnly?: boolean } = {},
) {
  const qs = new URLSearchParams();
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  if (params.unreadOnly) qs.set("unread", "true");
  const q = qs.toString();
  return apiRequest<NotificationListResponse>(
    `/api/notifications${q ? `?${q}` : ""}`,
    { token },
  );
}

export function getUnreadCount(token: string) {
  return apiRequest<{ count: number }>("/api/notifications/unread-count", {
    token,
  });
}

export function markAsRead(token: string, notificationId: string) {
  return apiRequest<{ ok: true }>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "POST", token },
  );
}

export function markAllAsRead(token: string) {
  return apiRequest<{ ok: true; count: number }>(
    "/api/notifications/read-all",
    { method: "POST", token },
  );
}

export function deleteNotification(token: string, notificationId: string) {
  return apiRequest<{ ok: true }>(
    `/api/notifications/${encodeURIComponent(notificationId)}`,
    { method: "DELETE", token },
  );
}