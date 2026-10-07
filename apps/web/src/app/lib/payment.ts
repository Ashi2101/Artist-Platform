import { apiRequest } from "./api";

export interface PaymentSubmission {
  id: string;
  status: "pending" | "verified" | "rejected";
  amount: string;
  paymentReference: string | null;
  notes: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  plan: {
    id: string;
    name: string;
    price: string | null;
    credits: number;
  };
}

export interface SubmitPaymentResult {
  submission: PaymentSubmission;
  subscription: {
    id: string;
    status: string;
    startDate: string;
    expiryDate: string;
    plan: {
      id: string;
      name: string;
      price: string | null;
      credits: number;
      duration: string | null;
    };
  };
}

export function submitPayment(
  token: string,
  input: { planId: string; paymentReference?: string; notes?: string },
) {
  return apiRequest<SubmitPaymentResult>("/api/payment/submit", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function listMyPayments(token: string) {
  return apiRequest<{ items: PaymentSubmission[] }>("/api/payment/my", {
    token,
  });
}