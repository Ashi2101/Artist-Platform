"use client";

import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import type { ProfileListItem } from "../lib/profile";
import { Badge } from "./ui/badge";
import { cn } from "../lib/utils";
import { RatingBadge } from "./ui/star-rating";
import { SaveButton } from "./save-button";
import { useAuth } from "../contexts/AuthContext";

interface ProfileCardProps {
  profile: ProfileListItem;
  className?: string;
}

export function ProfileCard({ profile, className }: ProfileCardProps) {
  const { token, user } = useAuth();
  const initials = profile.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Link
      href={`/profile/${profile.slug}`}
      className={cn(
        "group relative block rounded-xl border border-border bg-card p-5 transition-all duration-300",
        "hover:border-foreground/20 hover:shadow-lg hover:-translate-y-0.5",
        className,
      )}
    >
      <div className="absolute top-3 right-3 z-10">
        <SaveButton
          profileId={profile.id}
          profileOwnerUserId={profile.userId}
          token={token}
          currentUserId={user?.id ?? null}
          variant="icon"
        />
      </div>
      <div className="flex items-start gap-4">
        <div className="relative shrink-0">
          {profile.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.imageUrl}
              alt={profile.displayName}
              className="h-16 w-16 rounded-full object-cover border border-border"
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center border border-border">
              <span className="text-lg font-semibold text-white">
                {initials}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold truncate group-hover:text-foreground">
                {profile.displayName}
              </h3>
              <p className="text-xs text-muted-foreground font-mono truncate">
                /{profile.slug}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
          </div>

          {profile.bio && (
            <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
              {profile.bio}
            </p>
          )}
          {(profile.ratingCount > 0 || profile.ratingAverage !== null) && (
  <div className="mt-2">
    <RatingBadge
      average={profile.ratingAverage}
      count={profile.ratingCount}
      size="sm"
    />
  </div>
)}
        </div>
      </div>
      {/* Views */}
      {profile.viewCount > 0 && (
        <div className="flex items-center gap-1 mt-3 text-xs text-muted-foreground">
          <span className="inline-block w-1 h-1 rounded-full bg-muted-foreground" />
          <span>Seen by {profile.viewCount} people</span>
        </div>
      )}
      {/* Locations */}
      {profile.locations && profile.locations.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-4">
          {profile.locations.slice(0, 3).map((l) => (
            <span
              key={l.id}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted/60 rounded-full px-2 py-0.5"
            >
              <MapPin className="h-3 w-3" />
              {l.city}
            </span>
          ))}
          {profile.locations.length > 3 && (
            <span className="text-xs text-muted-foreground px-1 py-0.5">
              +{profile.locations.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Services */}
      {profile.services.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {profile.services.slice(0, 3).map((s) => (
            <Badge key={s.id} variant="default" className="text-xs">
              {s.name}
            </Badge>
          ))}
          {profile.services.length > 3 && (
            <span className="text-xs text-muted-foreground self-center px-1">
              +{profile.services.length - 3} more
            </span>
          )}
        </div>
      )}

      {/* Expertise */}
      {profile.expertise.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {profile.expertise.slice(0, 3).map((e) => (
            <Badge key={e.id} variant="outline" className="text-xs">
              {e.name}
            </Badge>
          ))}
          {profile.expertise.length > 3 && (
            <span className="text-xs text-muted-foreground self-center px-1">
              +{profile.expertise.length - 3}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}