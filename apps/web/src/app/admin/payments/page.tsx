"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, XCircle, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../../contexts/AuthContext";
import {
  getAdminPayments,
  verifyPayment,
  rejectPayment,
  type AdminPayment,
} from "../../lib/admin";
import { ApiClientError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input, Textarea } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Skeleton } from "../../components/ui/skeleton";

type StatusFilter = "pending" | "verified" | "rejected" | "all";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

export default function AdminPaymentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token } = useAuth();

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
    fetchPayments();
  }, [fetchPayments]);

  const handleVerify = async (paymentId: string) => {
    if (!token) return;
    setActionBusy(paymentId);
    try {
      await verifyPayment(token, paymentId);
      toast.success("Payment verified — subscription activated");
      await fetchPayments();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Verify failed");
    } finally {
      setActionBusy(null);
    }
  };

  const handleReject = async () => {
    if (!token || !rejectModalId) return;
    setActionBusy(rejectModalId);
    try {
      await rejectPayment(token, rejectModalId, rejectReason || undefined);
      toast.success("Payment rejected");
      setRejectModalId(null);
      setRejectReason("");
      await fetchPayments();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Reject failed");
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Verify or reject manual payment submissions.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => {
              setStatusFilter(f.value);
              const url = f.value === "pending"
                ? "/admin/payments"
                : `/admin/payments?status=${f.value}`;
              router.replace(url);
            }}
            className={`h-9 px-4 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === f.value
                ? "bg-primary text-primary-foreground"
                : "border border-border hover:bg-accent"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Clock className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">
            No {statusFilter === "all" ? "" : statusFilter} payments
          </h3>
          <p className="text-sm text-muted-foreground">
            Nothing to display here right now.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-border bg-card p-5 shadow-sm hover:border-foreground/20 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <p className="font-semibold">
                      {p.plan.name} — ₹{p.amount}
                    </p>
                    <Badge
                      variant={
                        p.status === "pending"
                          ? "warning"
                          : p.status === "verified"
                            ? "success"
                            : "destructive"
                      }
                      className="text-xs"
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <p className="text-sm">
                    <span className="text-muted-foreground">User: </span>
                    <span className="font-medium">
                      {p.user.name || p.user.email}
                    </span>
                    {p.user.name && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {p.user.email}
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-2">
                    <span>
                      Ref:{" "}
                      <span className="font-mono text-foreground/80">
                        {p.paymentReference ?? "—"}
                      </span>
                    </span>
                    <span>
                      Submitted{" "}
                      {new Date(p.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {p.notes &&
                    !p.notes.startsWith("Verified by") &&
                    !p.notes.startsWith("Rejected by") && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Notes: {p.notes}
                      </p>
                    )}
                </div>
              </div>

              {/* Actions */}
              {p.status === "pending" && (
                <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
                  <Button
                    size="sm"
                    onClick={() => handleVerify(p.id)}
                    disabled={actionBusy === p.id}
                    className="bg-success hover:bg-success/90 text-success-foreground"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {actionBusy === p.id ? "Working…" : "Verify & activate"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRejectModalId(p.id);
                      setRejectReason("");
                    }}
                    disabled={actionBusy === p.id}
                    className="text-destructive border-destructive/40 hover:bg-destructive/10"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              )}

              {p.status === "verified" && p.verifiedAt && (
                <p className="text-xs text-success pt-3 border-t border-border">
                  ✓ Verified {new Date(p.verifiedAt).toLocaleString()}
                </p>
              )}
              {p.status === "rejected" && p.rejectedAt && (
                <p className="text-xs text-destructive pt-3 border-t border-border">
                  ✕ Rejected {new Date(p.rejectedAt).toLocaleString()}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reject modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold text-lg">Reject payment</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  This will cancel the pending subscription.
                </p>
              </div>
              <button
                onClick={() => setRejectModalId(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <Textarea
                rows={3}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Reason (optional)…"
              />
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setRejectModalId(null)}
                  disabled={actionBusy === rejectModalId}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleReject}
                  disabled={actionBusy === rejectModalId}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {actionBusy === rejectModalId ? "Rejecting…" : "Confirm reject"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}