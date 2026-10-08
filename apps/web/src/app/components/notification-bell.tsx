"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  type NotificationItem,
} from "../lib/notification";
import { cn } from "../lib/utils";

const POLL_INTERVAL_MS = 30000;

const TYPE_ICONS: Record<string, string> = {
  payment_verified: "✓",
  payment_rejected: "✕",
  unlock: "🔓",
  review: "⭐",
  credits: "💰",
  system: "ℹ️",
};

export function NotificationBell() {
  const { user, token } = useAuth();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchUnread = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getUnreadCount(token);
      setUnreadCount(res.count);
    } catch {
      /* ignore */
    }
  }, [token]);

  // Poll unread count
  useEffect(() => {
    if (!token) return;
    fetchUnread();
    const interval = setInterval(fetchUnread, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [token, fetchUnread]);

  // Load list when opening
  useEffect(() => {
    if (!open || !token) return;
    setLoading(true);
    listNotifications(token, { take: 10 })
      .then((res) => setItems(res.items))
      .catch(() => {
        /* ignore */
      })
      .finally(() => setLoading(false));
  }, [open, token]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleItemClick = async (item: NotificationItem) => {
    setOpen(false);
    if (!item.read && token) {
      try {
        await markAsRead(token, item.id);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        /* ignore */
      }
    }
    if (item.link) router.push(item.link);
  };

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

  if (!user || !token) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative h-9 w-9 rounded-lg hover:bg-accent flex items-center justify-center transition-colors"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover shadow-xl overflow-hidden z-50">
          <div className="flex items-center justify-between p-3 border-b border-border">
            <p className="font-semibold text-sm">Notifications</p>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={busy}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Loading…
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="h-6 w-6 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  No notifications yet
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={cn(
                        "w-full text-left p-3 hover:bg-accent transition-colors flex items-start gap-3",
                        !item.read && "bg-accent/40",
                      )}
                    >
                      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 text-sm">
                        {TYPE_ICONS[item.type] ?? "•"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm",
                            !item.read
                              ? "font-semibold"
                              : "font-medium text-muted-foreground",
                          )}
                        >
                          {item.title}
                        </p>
                        {item.message && (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                        )}
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {!item.read && (
                        <div className="w-2 h-2 rounded-full bg-[var(--gradient-2)] shrink-0 mt-1.5" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            onClick={() => {
              setOpen(false);
              router.push("/notifications");
            }}
            className="w-full py-2.5 text-xs font-medium text-center border-t border-border hover:bg-accent transition-colors"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
}