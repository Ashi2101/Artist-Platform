import { apiRequest } from "./api";

export interface CreditBalance {
  balance: number;
  unlockCost: number;
}

export interface LedgerEntry {
  id: string;
  type: "CREDIT" | "DEBIT" | "REFUND" | "ADJUSTMENT";
  amount: number;
  reference: string | null;
  description: string | null;
  relatedProfileId: string | null;
  createdAt: string;
}

export interface LedgerResponse {
  items: LedgerEntry[];
  total: number;
  skip: number;
  take: number;
}

export interface UnlockedContact {
  accessId: string;
  accessedAt: string;
  accessStatus: string;
  profile: {
    id: string;
    displayName: string;
    slug: string;
    bio: string | null;
  };
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
  };
}

export interface UnlockResult {
  accessId: string;
  creditTransactionId: string;
  targetProfileId: string;
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
  };
  remainingBalance: number;
}

export function getBalance(token: string) {
  return apiRequest<CreditBalance>("/api/credit/balance", { token });
}

export function getLedger(token: string) {
  return apiRequest<LedgerResponse>("/api/credit/ledger", { token });
}

export function unlockProfile(token: string, profileId: string) {
  return apiRequest<UnlockResult>(
    `/api/credit/unlock/${encodeURIComponent(profileId)}`,
    { method: "POST", token },
  );
}

export function getUnlocked(token: string) {
  return apiRequest<{ items: UnlockedContact[] }>("/api/credit/unlocked", {
    token,
  });
}