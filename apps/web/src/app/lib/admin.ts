import { apiRequest } from "./api";

export interface AdminStats {
  pendingPayments: number;
  totalUsers: number;
  totalProfiles: number;
  activeSubscriptions: number;
}

export interface AdminPayment {
  id: string;
  status: "pending" | "verified" | "rejected";
  amount: string;
  paymentReference: string | null;
  notes: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
  };
  plan: {
    id: string;
    name: string;
    price: string | null;
    credits: number;
    duration: string | null;
  };
}

export interface AdminPaymentsResponse {
  items: AdminPayment[];
  total: number;
  skip: number;
  take: number;
}

export function getAdminStats(token: string) {
  return apiRequest<AdminStats>("/api/admin/stats", { token });
}

export function getAdminPayments(
  token: string,
  status?: "pending" | "verified" | "rejected",
) {
  const qs = status ? `?status=${status}` : "";
  return apiRequest<AdminPaymentsResponse>(`/api/admin/payments${qs}`, {
    token,
  });
}

export function verifyPayment(token: string, paymentId: string) {
  return apiRequest<{
    payment: { id: string; status: string; verifiedAt: string };
    subscription: {
      id: string;
      status: string;
      startDate: string;
      expiryDate: string;
    };
  }>(`/api/admin/payments/${encodeURIComponent(paymentId)}/verify`, {
    method: "POST",
    token,
  });
}

export function rejectPayment(
  token: string,
  paymentId: string,
  reason?: string,
) {
  return apiRequest<{ id: string; status: string; rejectedAt: string }>(
    `/api/admin/payments/${encodeURIComponent(paymentId)}/reject`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    },
  );
}
// ============== USER & PROFILE LISTING ==============

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "PROFILE_OWNER" | "CUSTOMER";
  status: string;
  createdAt: string;
  subscriptionCount: number;
  unlockCount: number;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  total: number;
  skip: number;
  take: number;
}

export interface AdminProfile {
  id: string;
  userId: string | null;
  displayName: string;
  slug: string;
  imageUrl: string | null;
  visibility: string;
  status: string;
  createdAt: string;
  owner: { id: string; email: string; name: string | null } | null;
  counts: {
    services: number;
    expertise: number;
    media: number;
    awards: number;
    achievements: number;
    projects: number;
  };
}

export interface AdminProfilesResponse {
  items: AdminProfile[];
  total: number;
  skip: number;
  take: number;
}

export function getAdminUsers(
  token: string,
  params: { q?: string; role?: string; skip?: number; take?: number } = {},
) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.role) qs.set("role", params.role);
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  const q = qs.toString();
  return apiRequest<AdminUsersResponse>(
    `/api/admin/users${q ? `?${q}` : ""}`,
    { token },
  );
}

export function getAdminProfiles(
  token: string,
  params: { q?: string; skip?: number; take?: number } = {},
) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.skip !== undefined) qs.set("skip", String(params.skip));
  if (params.take !== undefined) qs.set("take", String(params.take));
  const q = qs.toString();
  return apiRequest<AdminProfilesResponse>(
    `/api/admin/profiles${q ? `?${q}` : ""}`,
    { token },
  );
}