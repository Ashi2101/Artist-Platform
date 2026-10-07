import { apiRequest } from "./api";

// ============== STATS ==============

export interface AdminStats {
  pendingPayments: number;
  totalUsers: number;
  totalProfiles: number;
  activeSubscriptions: number;
}

export function getAdminStats(token: string) {
  return apiRequest<AdminStats>("/api/admin/stats", { token });
}

// ============== PAYMENTS ==============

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

// ============== USERS ==============

export type AdminRole = "ADMIN" | "PROFILE_OWNER" | "CUSTOMER";

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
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

export interface AdminUserDetail {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
  status: string;
  createdAt: string;
  updatedAt: string;
  creditBalance: number;
  profile: {
    id: string;
    displayName: string;
    slug: string;
    imageUrl: string | null;
    visibility: string;
    status: string;
    createdAt: string;
  } | null;
  subscriptions: Array<{
    id: string;
    status: string;
    startDate: string;
    expiryDate: string;
    verifiedAt: string | null;
    createdAt: string;
    plan: {
      id: string;
      name: string;
      credits: number;
      price: string | null;
    };
  }>;
  payments: Array<{
    id: string;
    status: string;
    amount: string;
    paymentReference: string | null;
    createdAt: string;
    plan: { id: string; name: string };
  }>;
  creditLedger: Array<{
    id: string;
    type: string;
    amount: number;
    reference: string | null;
    description: string | null;
    createdAt: string;
  }>;
  counts: {
    subscriptions: number;
    payments: number;
    creditLedger: number;
    profileAccesses: number;
    blogPosts: number;
  };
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

export function getAdminUserDetail(token: string, userId: string) {
  return apiRequest<AdminUserDetail>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { token },
  );
}

export interface AdminCreateUserInput {
  email: string;
  password: string;
  name?: string;
  role?: AdminRole;
  status?: string;
}

export function createAdminUser(token: string, input: AdminCreateUserInput) {
  return apiRequest<AdminUser>("/api/admin/users", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export interface AdminUpdateUserInput {
  email?: string;
  name?: string;
  role?: AdminRole;
  status?: string;
}

export function updateAdminUser(
  token: string,
  userId: string,
  input: AdminUpdateUserInput,
) {
  return apiRequest<AdminUser>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    },
  );
}

export function deleteAdminUser(token: string, userId: string) {
  return apiRequest<{ ok: true; deletedUserId: string; email: string }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { method: "DELETE", token },
  );
}

export function resetAdminUserPassword(
  token: string,
  userId: string,
  newPassword: string,
) {
  return apiRequest<{ ok: true }>(
    `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ newPassword }),
    },
  );
}

export function adjustAdminUserCredits(
  token: string,
  userId: string,
  input: { amount: number; reason?: string },
) {
  return apiRequest<{
    entry: {
      id: string;
      type: string;
      amount: number;
      reference: string | null;
      description: string | null;
      createdAt: string;
    };
    direction: "grant" | "deduction";
  }>(`/api/admin/users/${encodeURIComponent(userId)}/credits`, {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

// ============== PROFILES ==============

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

export interface AdminUpdateProfileInput {
  displayName?: string;
  bio?: string;
  visibility?: "public" | "private";
  status?: "active" | "inactive";
}

export function updateAdminProfile(
  token: string,
  profileId: string,
  input: AdminUpdateProfileInput,
) {
  return apiRequest<{
    id: string;
    displayName: string;
    slug: string;
    visibility: string;
    status: string;
  }>(`/api/admin/profiles/${encodeURIComponent(profileId)}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export function deleteAdminProfile(token: string, profileId: string) {
  return apiRequest<{
    ok: true;
    deletedProfileId: string;
    slug: string;
  }>(`/api/admin/profiles/${encodeURIComponent(profileId)}`, {
    method: "DELETE",
    token,
  });
}