import { apiRequest } from "./api";

export interface Plan {
  id: string;
  name: string;
  description: string | null;
  credits: number;
  price: string | null;
  duration: string | null;
  status: string;
}

export interface SubscriptionPlanInfo {
  id: string;
  name: string;
  credits: number;
  price: string | null;
  duration: string | null;
}

export interface UserSubscription {
  id: string;
  status: string;
  startDate: string;
  expiryDate: string;
  paymentReference: string | null;
  verifiedAt: string | null;
  notes: string | null;
  createdAt: string;
  isExpired?: boolean;
  plan: SubscriptionPlanInfo;
}

export function listPlans() {
  return apiRequest<{ items: Plan[] }>("/api/subscription/plans");
}

export function getMySubscriptions(token: string) {
  return apiRequest<{ items: UserSubscription[] }>("/api/subscription/me", {
    token,
  });
}

export function subscribeToPlan(token: string, planId: string) {
  return apiRequest<{
    id: string;
    status: string;
    startDate: string;
    expiryDate: string;
    verifiedAt: string | null;
    plan: SubscriptionPlanInfo;
  }>("/api/subscription/subscribe", {
    method: "POST",
    token,
    body: JSON.stringify({ planId }),
  });
}

export function cancelSubscription(token: string, subscriptionId: string) {
  return apiRequest<{ id: string; status: string }>(
    `/api/subscription/${encodeURIComponent(subscriptionId)}/cancel`,
    { method: "POST", token },
  );
}