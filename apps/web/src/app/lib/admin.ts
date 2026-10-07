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