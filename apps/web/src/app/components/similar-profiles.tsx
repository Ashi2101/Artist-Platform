"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { getSimilarProfiles, type ProfileListItem } from "../lib/profile";
import { ProfileCard } from "./profile-card";
import { ProfileCardSkeleton } from "./ui/skeleton";

interface SimilarProfilesProps {
  profileId: string;
}

export function SimilarProfiles({ profileId }: SimilarProfilesProps) {
  const [items, setItems] = useState<ProfileListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getSimilarProfiles(profileId, 6)
      .then((res) => {
        if (!cancelled) setItems(res.items);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profileId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
            <Sparkles className="h-4 w-4" />
          </div>
          <h2 className="font-semibold text-lg">You may also like</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <ProfileCardSkeleton />
          <ProfileCardSkeleton />
        </div>
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <h2 className="font-semibold text-lg">You may also like</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.slice(0, 4).map((p) => (
          <ProfileCard key={p.id} profile={p} />
        ))}
      </div>
    </div>
  );
}