"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  getAdminPayments,
  verifyPayment,
  rejectPayment,
  type AdminPayment,
} from "../../lib/admin";
import { ApiClientError } from "../../lib/api";

type StatusFilter = "all" | "pending" | "verified" | "rejected";

export default function AdminPaymentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, isLoading } = useAuth();

  const initialStatus = (searchParams.get("status") ?? "pending") as StatusFilter;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);

  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const fetchPayments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminPayments(
        token,
        statusFilter === "all" ? undefined : statusFilter,
      );
      setPayments(res.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!isLoading && user && user.role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleVerify = async (paymentId: string) => {
    if (!token) return;
    setActionBusy(paymentId);
    setError(null);
    try {
      await verifyPayment(token, paymentId);
      await fetchPayments();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Verify failed");
    } finally {
      setActionBusy(null);
    }
  };

  const handleReject = async () => {
    if (!token || !rejectModalId) return;
    setActionBusy(rejectModalId);
    setError(null);
    try {
      await rejectPayment(token, rejectModalId, rejectReason || undefined);
      setRejectModalId(null);
      setRejectReason("");
      await fetchPayments();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Reject failed");
    } finally {
      setActionBusy(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading…</p>
      </div>
    );
  }

  const filters: StatusFilter[] = ["pending", "verified", "rejected", "all"];

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-5xl mx-auto w-full">
        <div className="mb-6">
          <Link
            href="/admin"
            className="text-sm text-zinc-500 hover:underline"
          >
            ← Back to admin
          </Link>
          <h1 className="text-3xl font-semibold mt-2 mb-1">Payments</h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Verify or reject manual payment submissions.
          </p>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-6">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`rounded px-4 py-1.5 text-sm font-medium ${
                statusFilter === f
                  ? "bg-black text-white dark:bg-white dark:text-black"
                  : "border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300 mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-zinc-500">Loading…</p>
        ) : payments.length === 0 ? (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-12 text-center bg-white dark:bg-zinc-900">
            <p className="text-zinc-500">
              No {statusFilter === "all" ? "" : statusFilter} payments found.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {payments.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 bg-white dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold">
                        {p.plan.name} — ₹{p.amount}
                      </p>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          p.status === "pending"
                            ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300"
                            : p.status === "verified"
                              ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
                              : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      User: <span className="font-medium">{p.user.name || p.user.email}</span>
                      {p.user.name && (
                        <span className="text-zinc-500"> · {p.user.email}</span>
                      )}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      Ref: <span className="font-mono">{p.paymentReference ?? "—"}</span>
                      {" · "}
                      Submitted: {new Date(p.createdAt).toLocaleString()}
                    </p>
                    {p.notes && !p.notes.startsWith("Verified by") && !p.notes.startsWith("Rejected by") && (
                      <p className="text-xs text-zinc-500 mt-1">
                        Notes: {p.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800 mt-3">
                  {p.status === "pending" && (
                    <>
                      <button
                        onClick={() => handleVerify(p.id)}
                        disabled={actionBusy === p.id}
                        className="rounded bg-green-600 text-white px-4 py-1.5 text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                      >
                        {actionBusy === p.id ? "Working…" : "Verify & activate"}
                      </button>
                      <button
                        onClick={() => {
                          setRejectModalId(p.id);
                          setRejectReason("");
                        }}
                        disabled={actionBusy === p.id}
                        className="rounded border border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 px-4 py-1.5 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {p.status === "verified" && p.verifiedAt && (
                    <p className="text-xs text-zinc-500">
                      Verified {new Date(p.verifiedAt).toLocaleString()}
                    </p>
                  )}
                  {p.status === "rejected" && p.rejectedAt && (
                    <p className="text-xs text-zinc-500">
                      Rejected {new Date(p.rejectedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reject modal */}
      {rejectModalId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 rounded-lg max-w-md w-full p-6">
            <h3 className="font-semibold text-lg mb-3">Reject payment</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
              This will cancel the pending subscription. Optional reason:
            </p>
            <textarea
              rows={3}
              maxLength={500}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason (optional)…"
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setRejectModalId(null);
                  setRejectReason("");
                }}
                disabled={actionBusy === rejectModalId}
                className="rounded border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={actionBusy === rejectModalId}
                className="rounded bg-red-600 text-white px-4 py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {actionBusy === rejectModalId ? "Rejecting…" : "Confirm reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}