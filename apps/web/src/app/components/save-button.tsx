"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { saveProfile, unsaveProfile, getSavedState } from "../lib/saved";
import { ApiClientError } from "../lib/api";
import { cn } from "../lib/utils";

interface SaveButtonProps {
  profileId: string;
  profileOwnerUserId: string | null;
  token: string | null;
  currentUserId: string | null;
  variant?: "hero" | "icon";
  onSavedChange?: (saved: boolean) => void;
}

export function SaveButton({
  profileId,
  profileOwnerUserId,
  token,
  currentUserId,
  variant = "hero",
  onSavedChange,
}: SaveButtonProps) {
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const isOwner = currentUserId === profileOwnerUserId;
  const canSave = !!token && !isOwner;

  useEffect(() => {
    if (!token || isOwner) {
      setChecking(false);
      return;
    }
    getSavedState(token, profileId)
      .then((s) => setSaved(s.saved))
      .catch(() => {
        /* ignore */
      })
      .finally(() => setChecking(false));
  }, [token, profileId, isOwner]);

  const handleToggle = async () => {
    if (!token) {
      toast.error("Sign in to save profiles");
      return;
    }
    if (loading) return;
    setLoading(true);
    const prev = saved;
    setSaved(!prev); // optimistic

    try {
      if (prev) {
        await unsaveProfile(token, profileId);
        toast.success("Removed from saved");
      } else {
        await saveProfile(token, profileId);
        toast.success("Saved to your collection");
      }
      onSavedChange?.(!prev);
    } catch (err) {
      setSaved(prev); // rollback
      const msg = err instanceof ApiClientError ? err.message : "Action failed";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!canSave) return null;

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleToggle();
        }}
        disabled={loading || checking}
        className={cn(
          "inline-flex items-center justify-center h-8 w-8 rounded-full transition-all",
          "bg-background/80 backdrop-blur border border-border hover:border-foreground/40",
          saved && "bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] border-transparent",
        )}
        aria-label={saved ? "Remove from saved" : "Save profile"}
      >
        <Bookmark
          className={cn(
            "h-4 w-4",
            saved ? "fill-white text-white" : "text-foreground",
          )}
        />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading || checking}
      className={cn(
        "h-10 px-3 rounded-lg border text-sm font-medium transition-all active:scale-[0.98] inline-flex items-center gap-2",
        saved
          ? "bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] border-transparent text-white hover:brightness-110"
          : "border-border bg-background hover:bg-accent",
      )}
      aria-label={saved ? "Remove from saved" : "Save profile"}
    >
      <Bookmark
        className={cn("h-4 w-4", saved && "fill-white")}
      />
      <span className="hidden sm:inline">
        {saved ? "Saved" : "Save"}
      </span>
    </button>
  );
}