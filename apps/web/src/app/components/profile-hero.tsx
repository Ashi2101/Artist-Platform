"use client";

import { useState } from "react";
import { Copy, Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { ProfileDetailsFull } from "../lib/profile";
import { Badge } from "./ui/badge";
import { RatingBadge } from "./ui/star-rating";
import { Eye } from "lucide-react";
import { SaveButton } from "./save-button";

interface ProfileHeroProps {
  profile: ProfileDetailsFull;
  isOwnProfile: boolean;
  token: string | null;
  currentUserId: string | null;
}

export function ProfileHero({ profile, isOwnProfile, token, currentUserId, }: ProfileHeroProps) {
  const [copied, setCopied] = useState(false);

  const initials = profile.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  const handleCopy = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: profile.displayName,
          text: profile.bio ?? `Check out ${profile.displayName} on Jay Watch`,
          url,
        });
      } catch {
        /* user cancelled */
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <section className="relative">
      {/* Cover */}
      <div className="relative h-40 sm:h-52 overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--gradient-1)] via-[var(--gradient-2)] to-[var(--gradient-3)] opacity-70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(0,0,0,0.15),transparent_60%)]" />
      </div>

      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5 sm:gap-6 -mt-14 sm:-mt-16">
          {/* Avatar */}
          {profile.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.imageUrl}
              alt={profile.displayName}
              className="h-28 w-28 sm:h-32 sm:w-32 rounded-full object-cover border-4 border-background shadow-lg shrink-0 bg-background"
            />
          ) : (
            <div className="h-28 w-28 sm:h-32 sm:w-32 rounded-full border-4 border-background shadow-lg shrink-0 bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
              <span className="text-3xl font-bold text-white">
                {initials}
              </span>
            </div>
          )}

          {/* Info */}
          <div className="flex-1 min-w-0 pt-2 sm:pt-0 sm:pb-3">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight truncate">
              {profile.displayName}
            </h1>
            <p className="text-sm text-muted-foreground font-mono mt-1">
              /{profile.slug}
            </p>
                      {(profile.ratingCount > 0 || profile.viewCount > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {profile.ratingCount > 0 && (
              <RatingBadge
                average={profile.ratingAverage}
                count={profile.ratingCount}
                size="md"
              />
            )}
            {profile.viewCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Eye className="h-4 w-4" />
                <span className="font-semibold text-foreground">
                  {profile.viewCount}
                </span>
                <span>
                  view{profile.viewCount === 1 ? "" : "s"}
                </span>
              </span>
            )}
          </div>
        )}
            {isOwnProfile && (
              <Badge variant="gradient" className="mt-2">
                Your profile
              </Badge>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 sm:pb-3 shrink-0">
            <SaveButton
              profileId={profile.id}
              profileOwnerUserId={profile.userId}
              token={token}
              currentUserId={currentUserId}
              variant="hero"
            />
            <button
              onClick={handleCopy}
              className="h-10 px-3 rounded-lg border border-border bg-background text-sm font-medium hover:bg-accent transition-colors inline-flex items-center gap-2 active:scale-[0.98]"
              aria-label="Copy link"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-success" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span className="hidden sm:inline">Copy link</span>
                </>
              )}
            </button>
            <button
              onClick={handleShare}
              className="h-10 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors inline-flex items-center gap-2 active:scale-[0.98]"
              aria-label="Share"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Share</span>
            </button>
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="mt-6 mb-8 text-foreground/80 whitespace-pre-wrap text-pretty max-w-3xl">
            {profile.bio}
          </p>
        )}
      </div>
    </section>
  );
}