"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Coins,
  Crown,
  Eye,
  Image as ImageIcon,
  LayoutDashboard,
  Pencil,
  Search,
  Sparkles,
  Unlock,
  User as UserIcon,
  Wallet,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getMyProfile, type Profile } from "../lib/profile";
import {
  getBalance,
  getUnlocked,
  type CreditBalance,
  type UnlockedContact,
} from "../lib/credit";
import {
  getMySubscriptions,
  type UserSubscription,
} from "../lib/subscription";
import { ApiClientError } from "../lib/api";
import { StatCard } from "../components/stat-card";
import { QuickAction } from "../components/quick-action";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Skeleton } from "../components/ui/skeleton";
import { getMyViewStats, type ViewStats } from "../lib/view";

function DashboardSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <Skeleton className="h-48 w-full rounded-none" />
      <div className="max-w-5xl mx-auto w-full px-4 -mt-12 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [balance, setBalance] = useState<CreditBalance | null>(null);
  const [subs, setSubs] = useState<UserSubscription[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedContact[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewStats, setViewStats] = useState<ViewStats | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!token || !user) return;
    setDataLoading(true);
    setError(null);

    const canOwnProfile =
      user.role === "PROFILE_OWNER" || user.role === "ADMIN";

    const profilePromise: Promise<Profile | null> = canOwnProfile
      ? getMyProfile(token).catch((err) => {
          if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
            return null;
          }
          throw err;
        })
      : Promise.resolve(null);

        const viewStatsPromise: Promise<ViewStats | null> = canOwnProfile
      ? getMyViewStats(token).catch(() => null)
      : Promise.resolve(null);

    Promise.all([
      profilePromise,
      getBalance(token),
      getMySubscriptions(token),
      getUnlocked(token),
      viewStatsPromise,
    ])
      .then(([p, b, s, u, vs]) => {
        setProfile(p);
        setBalance(b);
        setSubs(s.items);
        setUnlocked(u.items);
        setViewStats(vs);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load data"),
      )
      .finally(() => setDataLoading(false));
  }, [token, user]);

  if (isLoading || dataLoading) return <DashboardSkeleton />;

  if (!user) return null;

  const canOwnProfile =
    user.role === "PROFILE_OWNER" || user.role === "ADMIN";

  const activeSub = subs.find(
    (s) => s.status === "active" && !s.isExpired,
  );
  const pendingSub = subs.find((s) => s.status === "pending");

  const profileComplete = profile
    ? [profile.displayName, profile.bio, profile.imageUrl].filter(Boolean)
        .length
    : 0;
  const profileCompletion = profile
    ? Math.round((profileComplete / 3) * 100)
    : 0;

  return (
    <div className="flex flex-1 flex-col">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-60%] left-[-10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-20 blur-[120px]" />
          <div className="absolute top-[-40%] right-[-5%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-2)] to-[var(--gradient-3)] opacity-15 blur-[140px]" />
        </div>

        <div className="max-w-5xl mx-auto px-4 py-12">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
              <LayoutDashboard className="h-4 w-4 text-white" />
            </div>
            <Badge variant="secondary" className="text-xs">
              {user.role === "ADMIN"
                ? "Admin"
                : user.role === "PROFILE_OWNER"
                  ? "Profile Owner"
                  : "Customer"}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
            Welcome back, {user.name || user.email.split("@")[0]}
          </h1>
          <p className="text-muted-foreground">
            Here&apos;s an overview of your account.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto w-full px-4 py-10 space-y-8">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* STATS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Credits"
            value={balance?.balance ?? 0}
            icon={Coins}
            hint="1 per contact unlock"
            variant="gradient"
            highlight={(balance?.balance ?? 0) > 0}
            href="/credits"
          />
          <StatCard
            label="Subscription"
            value={
              activeSub
                ? activeSub.plan.name
                : pendingSub
                  ? "Pending"
                  : "None"
            }
            icon={Crown}
            hint={
              activeSub
                ? `Expires ${new Date(activeSub.expiryDate).toLocaleDateString()}`
                : pendingSub
                  ? "Awaiting verification"
                  : "No active plan"
            }
            highlight={!!activeSub}
            href="/pricing"
          />
          {canOwnProfile ? (
            <>
              <StatCard
                label="Profile"
                value={profile ? "Live" : "Not created"}
                icon={UserIcon}
                hint={profile ? `/${profile.slug}` : "Create yours"}
                highlight={!!profile}
                href={profile ? `/profile/${profile.slug}` : "/profile/new"}
              />
              <StatCard
                label="Profile views"
                value={viewStats?.total ?? 0}
                icon={Eye}
                hint={
                  viewStats && viewStats.last7Days > 0
                    ? `${viewStats.last7Days} in last 7 days`
                    : "Get seen by more people"
                }
                variant="gradient"
                href={profile ? `/profile/${profile.slug}` : undefined}
              />
            </>
          ) : (
            <>
              <StatCard
                label="Unlocked"
                value={unlocked.length}
                icon={Unlock}
                hint="Contacts unlocked"
                href="/credits"
              />
              <StatCard
                label="Profile"
                value={profile ? "Live" : "N/A"}
                icon={UserIcon}
                hint={
                  profile
                    ? `/${profile.slug}`
                    : "Customers can browse"
                }
                href={profile ? `/profile/${profile.slug}` : "/profiles"}
              />
            </>
          )}
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT — Profile / CTA */}
          <div className="lg:col-span-2 space-y-6">
            {canOwnProfile && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <h2 className="font-semibold">Your profile</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Manage how you appear in the directory
                    </p>
                  </div>
                  {profile && (
                    <Badge
                      variant={profile.visibility === "public" ? "success" : "secondary"}
                    >
                      {profile.visibility}
                    </Badge>
                  )}
                </div>

                {profile ? (
                  <div className="flex items-start gap-4">
                    {profile.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.imageUrl}
                        alt={profile.displayName}
                        className="h-16 w-16 rounded-full object-cover border border-border shrink-0"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                        <span className="text-lg font-semibold text-white">
                          {profile.displayName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">
                        {profile.displayName}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        /{profile.slug}
                      </p>
                      {profile.bio && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                          {profile.bio}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    You haven&apos;t created a profile yet. Create one to appear
                    in the directory.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mt-6">
                  {profile ? (
                    <>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => router.push(`/profile/${profile.slug}`)}
                      >
                        <Eye className="h-4 w-4" />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push("/profile/edit")}
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push("/profile/edit")}
                      >
                        <ImageIcon className="h-4 w-4" />
                        Media
                      </Button>
                    </>
                  ) : (
                    <Button
                      onClick={() => router.push("/profile/new")}
                      size="sm"
                    >
                      Create profile
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            )}

            {!canOwnProfile && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <h2 className="font-semibold mb-1">
                  Browse the directory
                </h2>
                <p className="text-sm text-muted-foreground mb-5">
                  Discover artists, experts and service providers. Unlock
                  verified contacts with your credits.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => router.push("/profiles")}>
                    <Search className="h-4 w-4" />
                    Browse profiles
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/credits")}
                  >
                    <Wallet className="h-4 w-4" />
                    My credits
                  </Button>
                </div>
              </div>
            )}

            {/* QUICK ACTIONS */}
            <div>
              <h2 className="font-semibold mb-3">Quick actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {canOwnProfile ? (
                  <>
                    <QuickAction
                      href={profile ? "/profile/edit" : "/profile/new"}
                      icon={Pencil}
                      title={profile ? "Edit profile" : "Create profile"}
                      description="Update your info, services and expertise"
                      variant="gradient"
                    />
                    <QuickAction
                      href="/profile/edit"
                      icon={ImageIcon}
                      title="Upload media"
                      description="Add portfolio images and PDFs"
                      variant="success"
                    />
                    <QuickAction
                      href={profile ? `/profile/${profile.slug}` : "/profiles"}
                      icon={Eye}
                      title="View public page"
                      description="See what customers see"
                    />
                    <QuickAction
                      href="/pricing"
                      icon={Coins}
                      title="Buy credits"
                      description="Unlock contact details of others"
                      variant="warning"
                    />
                  </>
                ) : (
                  <>
                    <QuickAction
                      href="/profiles"
                      icon={Search}
                      title="Find a profile"
                      description="Search by service, expertise or name"
                      variant="gradient"
                    />
                    <QuickAction
                      href="/credits"
                      icon={Unlock}
                      title="My unlocked contacts"
                      description="View all profiles you've unlocked"
                      variant="success"
                    />
                    <QuickAction
                      href="/pricing"
                      icon={Coins}
                      title="Buy more credits"
                      description="Top up your account to unlock more"
                      variant="warning"
                    />
                    <QuickAction
                      href="/profiles"
                      icon={Sparkles}
                      title="Explore categories"
                      description="Browse by service or expertise"
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT — Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Account card */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h2 className="font-semibold mb-4">Account</h2>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground mb-0.5">
                    Email
                  </dt>
                  <dd className="truncate">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground mb-0.5">
                    Role
                  </dt>
                  <dd>
                    <Badge variant="secondary" className="text-xs">
                      {user.role}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground mb-0.5">
                    User ID
                  </dt>
                  <dd className="font-mono text-xs truncate text-muted-foreground">
                    {user.id}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Subscription card */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold">Subscription</h2>
                <Crown className="h-4 w-4 text-[var(--gradient-2)]" />
              </div>

              {activeSub ? (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="success" className="text-xs">
                      Active
                    </Badge>
                    <span className="font-medium text-sm">
                      {activeSub.plan.name}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {activeSub.plan.credits} credits · Expires{" "}
                    {new Date(activeSub.expiryDate).toLocaleDateString()}
                  </p>
                </div>
              ) : pendingSub ? (
                <div>
                  <Badge variant="warning" className="text-xs mb-2">
                    Pending
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    Your {pendingSub.plan.name} subscription is awaiting admin
                    verification.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-muted-foreground mb-4">
                    No active subscription. Get credits to unlock contacts.
                  </p>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => router.push("/pricing")}
                  >
                    View plans
                  </Button>
                </div>
              )}
            </div>

            {/* Recent unlocks (customers) */}
            {!canOwnProfile && unlocked.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <h2 className="font-semibold mb-4">Recent unlocks</h2>
                <ul className="space-y-3">
                  {unlocked.slice(0, 3).map((u) => (
                    <li key={u.accessId}>
                      <Link
                        href={`/profile/${u.profile.slug}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                          <span className="text-xs font-semibold text-white">
                            {u.profile.displayName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm truncate group-hover:underline">
                          {u.profile.displayName}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {unlocked.length > 3 && (
                  <Link
                    href="/credits"
                    className="text-xs text-muted-foreground hover:text-foreground mt-4 inline-flex items-center gap-1 transition-colors"
                  >
                    View all {unlocked.length} unlocks
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}