"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import {
  getBalance,
  getLedger,
  getUnlocked,
  type CreditBalance,
  type LedgerEntry,
  type UnlockedContact,
} from "../lib/credit";
import { listMyPayments, type PaymentSubmission } from "../lib/payment";
export default function CreditsPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [balance, setBalance] = useState<CreditBalance | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!token || !user) return;
    setLoading(true);
        Promise.all([
      getBalance(token),
      getLedger(token),
      getUnlocked(token),
      listMyPayments(token),
    ])
      .then(([b, l, u, p]) => {
        setBalance(b);
        setLedger(l.items);
        setUnlocked(u.items);
        setPayments(p.items);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Load failed"),
      )
      .finally(() => setLoading(false));
  }, [token, user, isLoading, router]);

  if (isLoading || loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading…</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-3xl mx-auto w-full space-y-6">
        <h1 className="text-3xl font-semibold">Credits</h1>

        {error && (
          <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Balance card */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500 mb-1">Available credits</p>
              <p className="text-4xl font-bold">{balance?.balance ?? 0}</p>
            </div>
            <Link
              href="/pricing"
              className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Buy more
            </Link>
          </div>
          <p className="text-xs text-zinc-500 mt-3">
            Each contact unlock costs {balance?.unlockCost ?? 1} credit.
          </p>
        </div>
                {/* Pending payments */}
        {payments.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-4">
              Payment submissions ({payments.length})
            </h2>
            <ul className="space-y-3">
              {payments.map((p) => (
                <li
                  key={p.id}
                  className="rounded border border-zinc-200 dark:border-zinc-800 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm">
                        {p.plan.name} — ₹{p.amount}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Ref: {p.paymentReference ?? "—"} ·{" "}
                        {new Date(p.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${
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
                </li>
              ))}
            </ul>
          </div>
        )}
        {/* Unlocked profiles */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-4">
            Unlocked contacts ({unlocked.length})
          </h2>

          {unlocked.length === 0 ? (
            <p className="text-sm text-zinc-500">
              You haven&apos;t unlocked any contacts yet.{" "}
              <Link href="/profiles" className="underline">
                Browse profiles
              </Link>
            </p>
          ) : (
            <ul className="space-y-4">
              {unlocked.map((u) => (
                <li
                  key={u.accessId}
                  className="rounded border border-zinc-200 dark:border-zinc-800 p-4"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <Link
                      href={`/profile/${u.profile.slug}`}
                      className="font-medium hover:underline"
                    >
                      {u.profile.displayName}
                    </Link>
                    <span className="text-xs text-zinc-500">
                      {new Date(u.accessedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-sm space-y-1 mt-2">
                    {u.contact.phone && (
                      <p>
                        📞{" "}
                        <a
                          href={`tel:${u.contact.phone}`}
                          className="hover:underline"
                        >
                          {u.contact.phone}
                        </a>
                      </p>
                    )}
                    {u.contact.whatsapp && (
                      <p>
                        💬{" "}
                        <a
                          href={`https://wa.me/${u.contact.whatsapp.replace(/[^\d]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          {u.contact.whatsapp}
                        </a>
                      </p>
                    )}
                    {u.contact.email && (
                      <p>
                        ✉️{" "}
                        <a
                          href={`mailto:${u.contact.email}`}
                          className="hover:underline"
                        >
                          {u.contact.email}
                        </a>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Ledger */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-4">Transaction history</h2>

          {ledger.length === 0 ? (
            <p className="text-sm text-zinc-500">No transactions yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {ledger.map((e) => {
                const isDebit = e.type === "DEBIT";
                return (
                  <li key={e.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {e.description ?? e.type}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {new Date(e.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm shrink-0 ${
                        isDebit
                          ? "text-red-600 dark:text-red-400"
                          : "text-green-600 dark:text-green-400"
                      }`}
                    >
                      {isDebit ? "−" : "+"}
                      {e.amount}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}