"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Eye,
  Lock,
  Star,
  TrendingUp,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getMyAnalytics, type ProfileAnalytics } from "../lib/analytics";
import { ApiClientError } from "../lib/api";
import { LineChart } from "../components/line-chart";
import { StatCard } from "../components/stat-card";
import { Skeleton } from "../components/ui/skeleton";
import { Badge } from "../components/ui/badge";
import { StarRating } from "../components/ui/star-rating";

function AnalyticsSkeleton() {
  return (
    <div className="max-w-5xl mx-auto w-full px-4 py-12 space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export default function AnalyticsPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [data, setData] = useState<ProfileAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!isLoading && user && user.role !== "PROFILE_OWNER" && user.role !== "ADMIN") {
      router.replace("/dashboard");
      return;
    }
    if (!token || !user) return;

    setLoading(true);
    getMyAnalytics(token)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
          setError("Create a profile first to see analytics.");
        } else {
          setError(
            err instanceof ApiClientError ? err.message : "Load failed",
          );
        }
      })
      .finally(() => setLoading(false));
  }, [token, user, isLoading, router]);

  if (isLoading || loading) return <AnalyticsSkeleton />;

  if (error || !data) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-24">
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <BarChart3 className="h-6 w-6 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-semibold mb-2">Analytics</h1>
          <p className="text-muted-foreground text-sm mb-6">
            {error ?? "Something went wrong"}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { profile, views, unlocks, reviews } = data;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-60%] left-[10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-10 blur-[120px]" />
        </div>

        <div className="max-w-5xl mx-auto px-4 py-12">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="h-5 w-5 text-[var(--gradient-2)]" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Analytics
            </span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">
            {profile.displayName}
          </h1>
          <div className="flex items-center gap-3">
            <Link
              href={`/profile/${profile.slug}`}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors font-mono"
            >
              /{profile.slug}
            </Link>
            <Badge variant="secondary">Last 30 days</Badge>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto w-full px-4 py-10 space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total views"
            value={views.total}
            icon={Eye}
            hint={`${views.last7Days} in last 7 days`}
            variant="gradient"
          />
          <StatCard
            label="Unlocks"
            value={unlocks.total}
            icon={Lock}
            hint="Contacts viewed"
          />
          <StatCard
            label="Avg rating"
            value={reviews.average !== null ? reviews.average.toFixed(1) : "—"}
            icon={Star}
            hint={`${reviews.total} review${reviews.total === 1 ? "" : "s"}`}
          />
          <StatCard
            label="30-day views"
            value={views.last30Days}
            icon={TrendingUp}
            hint="Rolling window"
          />
        </div>

        {/* Views chart */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
                <Eye className="h-4 w-4 text-white" />
              </div>
              <div>
                <h2 className="font-semibold">Profile views</h2>
                <p className="text-xs text-muted-foreground">
                  Daily views over the last 30 days
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold">{views.last30Days}</span>
          </div>
          <LineChart data={views.daily} height={240} ariaLabel="Daily views last 30 days" />
        </div>

        {/* Unlocks chart */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-semibold">Contact unlocks</h2>
                <p className="text-xs text-muted-foreground">
                  When people unlocked your contact details
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold">
              {unlocks.recent.length}
            </span>
          </div>
          <LineChart
            data={unlocks.daily}
            height={200}
            ariaLabel="Daily unlocks last 30 days"
          />
        </div>

        {/* Two column: recent unlocks + reviews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent unlocks */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="h-4 w-4 text-[var(--gradient-2)]" />
              <h2 className="font-semibold">Recent unlocks</h2>
            </div>
            {unlocks.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No one has unlocked your contact yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {unlocks.recent.map((u, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                      <span className="text-xs font-semibold text-white">
                        {(u.viewer.name || u.viewer.email).charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm truncate">
                        {u.viewer.name || u.viewer.email.split("@")[0]}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(u.accessedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent reviews */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Star className="h-4 w-4 text-[var(--gradient-2)]" />
              <h2 className="font-semibold">Recent reviews</h2>
            </div>
            {reviews.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No reviews yet.
              </p>
            ) : (
              <ul className="space-y-4">
                {reviews.recent.map((r) => (
                  <li key={r.id}>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium">
                        {r.reviewer.name || r.reviewer.email.split("@")[0]}
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <StarRating value={r.rating} size="sm" />
                    {r.comment && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {r.comment}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}