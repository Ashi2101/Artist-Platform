"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { listPlans, type Plan } from "../../lib/subscription";
import { submitPayment } from "../../lib/payment";
import { ApiClientError } from "../../lib/api";

export default function PaymentPage() {
  const params = useParams<{ planId: string }>();
  const planId = params?.planId;
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!planId) return;
    listPlans()
      .then((res) => {
        const found = res.items.find((p) => p.id === planId);
        if (!found) {
          router.replace("/pricing");
          return;
        }
        setPlan(found);
      })
      .catch(() => setError("Could not load plan"))
      .finally(() => setLoading(false));
  }, [planId, user, isLoading, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !plan) return;
    setError(null);
    setSubmitting(true);
    try {
      await submitPayment(token, {
        planId: plan.id,
        paymentReference: reference || undefined,
        notes: notes || undefined,
      });
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not submit payment",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading…</p>
      </div>
    );
  }

  if (!plan) return null;

  if (success) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold mb-3">Payment submitted</h1>
          <p className="text-zinc-600 dark:text-zinc-400 mb-6">
            Your payment for <strong>{plan.name}</strong> is pending admin
            verification. You&apos;ll get credits once it&apos;s verified.
          </p>
          <div className="flex gap-3 justify-center">
            <Link
              href="/credits"
              className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              View my payments
            </Link>
            <Link
              href="/pricing"
              className="rounded border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Back to plans
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <h1 className="text-2xl font-semibold mb-1">Complete payment</h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-6">
          Pay <strong>₹{plan.price}</strong> for the{" "}
          <strong>{plan.name}</strong> plan ({plan.credits} credits).
        </p>

        {/* Payment instructions */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 bg-zinc-50 dark:bg-zinc-950 mb-6 text-sm">
          <p className="font-medium mb-3">Pay using any of these methods:</p>
          <div className="space-y-2 text-zinc-700 dark:text-zinc-300">
            <p>
              <span className="font-medium">UPI:</span>{" "}
              <span className="font-mono">jaywatch@upi</span>
            </p>
            <p>
              <span className="font-medium">Bank Transfer:</span>
            </p>
            <ul className="ml-4 text-xs space-y-1">
              <li>Account name: Jay Watch</li>
              <li>Account no: 1234567890</li>
              <li>IFSC: HDFC0001234</li>
            </ul>
            <p className="text-xs text-zinc-500 pt-2">
              (Contact support to update these payment details.)
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900"
        >
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="ref">
              Transaction reference
            </label>
            <input
              id="ref"
              type="text"
              required
              maxLength={200}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. UPI transaction ID"
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
            <p className="mt-1 text-xs text-zinc-500">
              Copy from your UPI / bank app after payment.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="notes">
              Notes <span className="text-zinc-400">(optional)</span>
            </label>
            <textarea
              id="notes"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional info for the admin…"
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>

          {error && (
            <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || !reference.trim()}
              className="rounded bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {submitting ? "Submitting…" : "Submit payment"}
            </button>
            <Link
              href="/pricing"
              className="rounded border border-zinc-300 dark:border-zinc-700 px-5 py-2.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}