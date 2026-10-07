"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Coins,
  Crown,
  ExternalLink,
  KeyRound,
  Pencil,
  Shield,
  Trash2,
  TrendingUp,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../../../contexts/AuthContext";
import {
  getAdminUserDetail,
  type AdminUserDetail,
} from "../../../lib/admin";
import { ApiClientError } from "../../../lib/api";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { Skeleton } from "../../../components/ui/skeleton";
import {
  EditUserModal,
  CreditsModal,
  ResetPasswordModal,
  DeleteUserModal,
} from "../../../components/admin/user-modals";

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const userId = params?.id;
  const router = useRouter();
  const { token } = useAuth();

  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEdit, setShowEdit] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const fetchUser = useCallback(async () => {
    if (!token || !userId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminUserDetail(token, userId);
      setUser(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [token, userId]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="p-6 lg:p-8">
        <Link
          href="/admin/users"
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to users
        </Link>
        <p className="text-destructive mt-6">{error ?? "User not found"}</p>
      </div>
    );
  }

  const initials = (user.name || user.email)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Back */}
      <Link
        href="/admin/users"
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to users
      </Link>

      {/* Header card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start gap-5">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
            <span className="text-xl font-bold text-white">{initials}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-2xl font-bold tracking-tight truncate">
                {user.name || user.email.split("@")[0]}
              </h1>
              <Badge
                variant={
                  user.role === "ADMIN"
                    ? "gradient"
                    : user.role === "PROFILE_OWNER"
                      ? "default"
                      : "secondary"
                }
              >
                {user.role}
              </Badge>
              <Badge
                variant={
                  user.status === "active"
                    ? "success"
                    : user.status === "suspended"
                      ? "destructive"
                      : "secondary"
                }
              >
                {user.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground truncate">
              {user.email}
            </p>
            <p className="text-xs text-muted-foreground font-mono mt-1">
              {user.id}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Joined {new Date(user.createdAt).toLocaleDateString()}
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowEdit(true)}>
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowReset(true)}
            >
              <KeyRound className="h-4 w-4" />
              Reset password
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowCredits(true)}
            >
              <Coins className="h-4 w-4" />
              Adjust credits
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowDelete(true)}
              className="text-destructive border-destructive/40 hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Coins className="h-4 w-4 text-[var(--gradient-2)]" />
            <span className="text-xs text-muted-foreground">Credits</span>
          </div>
          <p className="text-2xl font-bold">{user.creditBalance}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Crown className="h-4 w-4 text-[var(--gradient-2)]" />
            <span className="text-xs text-muted-foreground">Subscriptions</span>
          </div>
          <p className="text-2xl font-bold">{user.counts.subscriptions}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="h-4 w-4 text-[var(--gradient-2)]" />
            <span className="text-xs text-muted-foreground">Payments</span>
          </div>
          <p className="text-2xl font-bold">{user.counts.payments}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="h-4 w-4 text-[var(--gradient-2)]" />
            <span className="text-xs text-muted-foreground">Unlocks</span>
          </div>
          <p className="text-2xl font-bold">{user.counts.profileAccesses}</p>
        </div>
      </div>

      {/* Profile */}
      {user.profile && (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-semibold mb-4">Profile</h2>
          <div className="flex items-center gap-4">
            {user.profile.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.profile.imageUrl}
                alt={user.profile.displayName}
                className="h-14 w-14 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center shrink-0">
                <UserIcon className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold truncate">
                {user.profile.displayName}
              </p>
              <p className="text-xs text-muted-foreground font-mono truncate">
                /{user.profile.slug}
              </p>
              <div className="flex gap-2 mt-2">
                <Badge variant="secondary" className="text-xs">
                  {user.profile.visibility}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {user.profile.status}
                </Badge>
              </div>
            </div>
            <Link
              href={`/profile/${user.profile.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View
            </Link>
          </div>
        </div>
      )}

      {/* Subscriptions */}
      {user.subscriptions.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-semibold mb-4">Recent subscriptions</h2>
          <ul className="space-y-2">
            {user.subscriptions.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3"
              >
                <div>
                  <p className="font-medium text-sm">{s.plan.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.plan.credits} credits ·{" "}
                    {new Date(s.startDate).toLocaleDateString()} →{" "}
                    {new Date(s.expiryDate).toLocaleDateString()}
                  </p>
                </div>
                <Badge
                  variant={
                    s.status === "active"
                      ? "success"
                      : s.status === "pending"
                        ? "warning"
                        : "secondary"
                  }
                  className="text-xs"
                >
                  {s.status}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Credit Ledger */}
      {user.creditLedger.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-semibold mb-4">Recent credit activity</h2>
          <ul className="divide-y divide-border">
            {user.creditLedger.slice(0, 10).map((c) => {
              const isDebit = c.type === "DEBIT";
              return (
                <li
                  key={c.id}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {c.description || c.type}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(c.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm shrink-0 font-semibold ${
                      isDebit ? "text-destructive" : "text-success"
                    }`}
                  >
                    {isDebit ? "−" : "+"}
                    {c.amount}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Modals */}
      {token && (
        <>
          <EditUserModal
            token={token}
            user={user}
            open={showEdit}
            onClose={() => setShowEdit(false)}
            onUpdated={() => {
              setShowEdit(false);
              fetchUser();
            }}
          />
          <CreditsModal
            token={token}
            user={user}
            open={showCredits}
            onClose={() => setShowCredits(false)}
            onUpdated={() => {
              setShowCredits(false);
              fetchUser();
            }}
          />
          <ResetPasswordModal
            token={token}
            userId={user.id}
            open={showReset}
            onClose={() => setShowReset(false)}
          />
          <DeleteUserModal
            token={token}
            userId={user.id}
            userEmail={user.email}
            open={showDelete}
            onClose={() => setShowDelete(false)}
            onDeleted={() => {
              setShowDelete(false);
              router.push("/admin/users");
            }}
          />
        </>
      )}
    </div>
  );
}