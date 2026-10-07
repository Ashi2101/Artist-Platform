"use client";

import { Star } from "lucide-react";
import { cn } from "../../lib/utils";

interface StarRatingProps {
  value: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "h-3 w-3",
  md: "h-4 w-4",
  lg: "h-5 w-5",
} as const;

export function StarRating({ value, size = "md", className }: StarRatingProps) {
  const iconClass = SIZES[size];
  return (
    <div className={cn("inline-flex items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = value >= i - 0.25;
        return (
          <Star
            key={i}
            className={cn(
              iconClass,
              filled
                ? "fill-[var(--gradient-2)] text-[var(--gradient-2)]"
                : "text-muted-foreground/40",
            )}
          />
        );
      })}
    </div>
  );
}

interface RatingBadgeProps {
  average: number | null;
  count: number;
  size?: "sm" | "md";
  className?: string;
}

export function RatingBadge({
  average,
  count,
  size = "md",
  className,
}: RatingBadgeProps) {
  if (average === null || count === 0) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-muted-foreground text-xs",
          className,
        )}
      >
        <Star className={SIZES[size === "sm" ? "sm" : "md"]} />
        No reviews yet
      </span>
    );
  }
  return (
    <span
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      <StarRating value={average} size={size} />
      <span
        className={cn(
          "font-semibold",
          size === "sm" ? "text-xs" : "text-sm",
        )}
      >
        {average.toFixed(1)}
      </span>
      <span
        className={cn(
          "text-muted-foreground",
          size === "sm" ? "text-xs" : "text-sm",
        )}
      >
        ({count})
      </span>
    </span>
  );
}