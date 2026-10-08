"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  type NotificationItem,
} from "../lib/notification";
import { ApiClientError } from "../lib/api";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { cn } from "../lib/utils";

const TYPE_ICONS: Record<string, string> = {
  payment_verified: "✓",
  payment_rejected: "✕",
  unlock: "🔓",
  review: "⭐",
  credits: "💰",
  system: "ℹ️",
};

export default function NotificationsPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listNotifications(token, { take: 50 });
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    fetchData();
  }, [user, isLoading, router, fetchData]);

  const handleMarkAll = async () => {
    if (!token || busy) return;
    setBusy(true);
    try {
      await markAllAsRead(token);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      toast.success("All marked as read");
    } catch {
      toast.error("Action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleMarkOne = async (id: string) => {
    if (!token) return;
    try {
      await markAsRead(token, id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      /* ignore */
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await deleteNotification(token, id);
      setItems((prev) => prev.filter((n) => n.id !== id));
      toast.success("Deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  if (isLoading || loading) {
    return (
      <div className="max-w-3xl mx-auto w-full px-4 py-12 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex flex-1 flex-col">
      <section className="border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-1">
                Notifications
              </h1>
              <p className="text-muted-foreground text-sm">
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : "You're all caught up"}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAll}
                disabled={busy}
              >
                <CheckCheck className="h-4 w-4" />
                Mark all read
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="max-w-3xl mx-auto w-full px-4 py-8">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive mb-6">
            {error}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
              <Bell className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No notifications</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
              When something important happens, you&apos;ll see it here.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Go to dashboard
            </Link>
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "rounded-xl border p-4 transition-colors",
                  !item.read
                    ? "border-[var(--gradient-2)]/30 bg-accent/30"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0 text-lg">
                    {TYPE_ICONS[item.type] ?? "•"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          "text-sm",
                          !item.read ? "font-semibold" : "font-medium",
                        )}
                      >
                        {item.title}
                      </p>
                      {!item.read && (
                        <span className="inline-block w-2 h-2 rounded-full bg-[var(--gradient-2)] shrink-0 mt-1.5" />
                      )}
                    </div>
                    {item.message && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {item.message}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>

                    <div className="flex items-center gap-3 mt-3">
                      {item.link && (
                        <Link
                          href={item.link}
                          onClick={() => !item.read && handleMarkOne(item.id)}
                          className="text-xs font-medium underline underline-offset-4 hover:text-foreground"
                        >
                          View →
                        </Link>
                      )}
                      {!item.read && (
                        <button
                          onClick={() => handleMarkOne(item.id)}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          Mark as read
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-xs text-muted-foreground hover:text-destructive transition-colors inline-flex items-center gap-1 ml-auto"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}