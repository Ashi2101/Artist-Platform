"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  TrendingUp,
  UserSquare2,
  Users,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getAdminStats, type AdminStats } from "../lib/admin";
import { ApiClientError } from "../lib/api";
import { StatCard } from "../components/stat-card";
import { QuickAction } from "../components/quick-action";
import { Skeleton } from "../components/ui/skeleton";
import { Badge } from "../components/ui/badge";

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    getAdminStats(token)
      .then(setStats)
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Load failed"),
      )
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <p className="text-destructive text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="gradient" className="text-xs">
            Admin
          </Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Platform analytics and moderation.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending payments"
          value={stats?.pendingPayments ?? 0}
          icon={CreditCard}
          hint={
            (stats?.pendingPayments ?? 0) > 0
              ? "Needs attention"
              : "All clear"
          }
          variant="gradient"
          highlight={(stats?.pendingPayments ?? 0) > 0}
          href="/admin/payments?status=pending"
        />
        <StatCard
          label="Total users"
          value={stats?.totalUsers ?? 0}
          icon={Users}
          hint="All registered"
          href="/admin/users"
        />
        <StatCard
          label="Active profiles"
          value={stats?.totalProfiles ?? 0}
          icon={UserSquare2}
          hint="Public + active"
          href="/admin/profiles"
        />
        <StatCard
          label="Subscriptions"
          value={stats?.activeSubscriptions ?? 0}
          icon={TrendingUp}
          hint="Currently active"
        />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="font-semibold mb-3">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickAction
            href="/admin/payments?status=pending"
            icon={CreditCard}
            title="Review pending payments"
            description="Verify or reject submissions awaiting action"
            variant="gradient"
          />
          <QuickAction
            href="/admin/users"
            icon={Users}
            title="Manage users"
            description="Browse and filter all registered accounts"
          />
          <QuickAction
            href="/admin/profiles"
            icon={UserSquare2}
            title="Moderate profiles"
            description="Review all profiles on the platform"
            variant="success"
          />
        </div>
      </div>

      {/* CTA banner */}
      {(stats?.pendingPayments ?? 0) > 0 && (
        <Link
          href="/admin/payments?status=pending"
          className="group relative block overflow-hidden rounded-xl border border-warning/40 bg-warning/5 p-6 hover:bg-warning/10 transition-colors"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-warning mb-1">
                {stats?.pendingPayments} payment
                {(stats?.pendingPayments ?? 0) === 1 ? "" : "s"} awaiting
                verification
              </p>
              <p className="text-xs text-muted-foreground">
                Verify or reject to activate customer subscriptions.
              </p>
            </div>
            <ArrowRight className="h-5 w-5 text-warning group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      )}
    </div>
  );
}