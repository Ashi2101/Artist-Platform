"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { getAdminStats, type AdminStats } from "../lib/admin";
import { ApiClientError } from "../lib/api";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!isLoading && user && user.role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }
    if (!token || !user) return;

    getAdminStats(token)
      .then(setStats)
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Load failed"),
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

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <p className="text-red-600 dark:text-red-400">{error}</p>
      </div>
    );
  }

  const cards = [
    {
      label: "Pending payments",
      value: stats?.pendingPayments ?? 0,
      href: "/admin/payments?status=pending",
      highlight: (stats?.pendingPayments ?? 0) > 0,
    },
    {
      label: "Total users",
      value: stats?.totalUsers ?? 0,
      href: null,
      highlight: false,
    },
    {
      label: "Active profiles",
      value: stats?.totalProfiles ?? 0,
      href: null,
      highlight: false,
    },
    {
      label: "Active subscriptions",
      value: stats?.activeSubscriptions ?? 0,
      href: null,
      highlight: false,
    },
  ];

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-5xl mx-auto w-full">
        <h1 className="text-3xl font-semibold mb-2">Admin dashboard</h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-8">
          Platform overview and management.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {cards.map((c) =>
            c.href ? (
              <Link
                key={c.label}
                href={c.href}
                className={`rounded-lg border p-5 bg-white dark:bg-zinc-900 transition-colors ${
                  c.highlight
                    ? "border-yellow-400 dark:border-yellow-600 hover:border-yellow-500"
                    : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                }`}
              >
                <p className="text-sm text-zinc-500">{c.label}</p>
                <p className="text-3xl font-bold mt-1">{c.value}</p>
              </Link>
            ) : (
              <div
                key={c.label}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 bg-white dark:bg-zinc-900"
              >
                <p className="text-sm text-zinc-500">{c.label}</p>
                <p className="text-3xl font-bold mt-1">{c.value}</p>
              </div>
            ),
          )}
        </div>

        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-4">Quick actions</h2>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/admin/payments"
              className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Manage payments
            </Link>
            <Link
              href="/admin/payments?status=pending"
              className="rounded border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              View pending only
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}