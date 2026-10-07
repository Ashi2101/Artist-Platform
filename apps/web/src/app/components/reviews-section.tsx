"use client";

import { useEffect, useState } from "react";
import {
  MessageSquare,
  Pencil,
  Star as StarIcon,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createReview,
  deleteReview,
  getMyReview,
  listProfileReviews,
  updateReview,
  type ReviewItem,
} from "../lib/review";
import { ApiClientError } from "../lib/api";
import { StarRating } from "./ui/star-rating";
import { Button } from "./ui/button";
import { Textarea } from "./ui/input";
import { Skeleton } from "./ui/skeleton";
import { cn } from "../lib/utils";

interface ReviewsSectionProps {
  profileId: string;
  profileOwnerUserId: string | null;
  token: string | null;
  currentUserId: string | null;
  currentUserRole: string | null;
  initialAverage: number | null;
  initialCount: number;
  initialReviews: ReviewItem[];
}

export function ReviewsSection({
  profileId,
  profileOwnerUserId,
  token,
  currentUserId,
  currentUserRole,
  initialAverage,
  initialCount,
  initialReviews,
}: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [average, setAverage] = useState<number | null>(initialAverage);
  const [count, setCount] = useState(initialCount);
  const [myReview, setMyReview] = useState<ReviewItem | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isOwner = currentUserId === profileOwnerUserId;

  // Load my review if logged in
  useEffect(() => {
    if (!token || isOwner) return;
    setLoading(true);
    getMyReview(token, profileId)
      .then((r) => {
        setMyReview(r);
        if (r) {
          setRating(r.rating);
          setComment(r.comment ?? "");
        }
      })
      .catch(() => {
        /* ignore */
      })
      .finally(() => setLoading(false));
  }, [token, profileId, isOwner]);

  const refresh = async () => {
    try {
      const res = await listProfileReviews(profileId);
      setReviews(res.items);
      setAverage(res.average);
      setCount(res.total);
    } catch {
      /* ignore */
    }
  };

  const handleSubmit = async () => {
    if (!token) return;
    setError(null);
    setBusy(true);
    try {
      if (myReview) {
        await updateReview(token, profileId, myReview.id, {
          rating,
          comment: comment || undefined,
        });
        toast.success("Review updated");
      } else {
        await createReview(token, profileId, {
          rating,
          comment: comment || undefined,
        });
        toast.success("Review posted");
      }
      await refresh();
      const fresh = await getMyReview(token, profileId);
      setMyReview(fresh);
      setFormOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Could not save review";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !myReview) return;
    if (!confirm("Delete your review?")) return;
    setBusy(true);
    try {
      await deleteReview(token, profileId, myReview.id);
      toast.success("Review deleted");
      setMyReview(null);
      setRating(5);
      setComment("");
      await refresh();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Could not delete",
      );
    } finally {
      setBusy(false);
    }
  };

  const canReview = !!token && !isOwner && !loading;

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
          <MessageSquare className="h-4 w-4" />
        </div>
        <h2 className="font-semibold text-lg">Reviews</h2>
        {count > 0 && (
          <span className="text-sm text-muted-foreground">
            ({count})
          </span>
        )}
      </div>

      {/* Summary */}
      {count > 0 ? (
        <div className="flex flex-wrap items-center gap-4 mb-6 pb-6 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-4xl font-bold">
              {average?.toFixed(1) ?? "—"}
            </span>
            <div>
              <StarRating value={average ?? 0} size="md" />
              <p className="text-xs text-muted-foreground mt-1">
                {count} review{count === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground mb-6 pb-6 border-b border-border">
          No reviews yet. Be the first to leave one.
        </p>
      )}

      {/* My review badge / action */}
      {isOwner && (
        <p className="text-sm text-muted-foreground mb-4">
          This is your profile. You cannot review yourself.
        </p>
      )}

      {canReview && !formOpen && (
        <div className="mb-6">
          {myReview ? (
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Your review
                </p>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFormOpen(true);
                      setError(null);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleDelete}
                    disabled={busy}
                    className="text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
              <StarRating value={myReview.rating} size="sm" />
              {myReview.comment && (
                <p className="text-sm mt-2">{myReview.comment}</p>
              )}
            </div>
          ) : (
            <Button onClick={() => setFormOpen(true)}>
              <StarIcon className="h-4 w-4" />
              Write a review
            </Button>
          )}
        </div>
      )}

      {!token && (
        <p className="text-sm text-muted-foreground mb-6">
          Sign in to leave a review.
        </p>
      )}

      {/* Review form */}
      {formOpen && canReview && (
        <div className="mb-6 rounded-lg border border-border bg-muted/30 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-medium text-sm">
              {myReview ? "Edit your review" : "Write a review"}
            </p>
            <button
              onClick={() => {
                setFormOpen(false);
                setError(null);
                if (myReview) {
                  setRating(myReview.rating);
                  setComment(myReview.comment ?? "");
                } else {
                  setRating(5);
                  setComment("");
                }
              }}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-3">
            <p className="text-sm font-medium mb-2">Your rating</p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => {
                const active = hoverRating ? i <= hoverRating : i <= rating;
                return (
                  <button
                    key={i}
                    type="button"
                    onMouseEnter={() => setHoverRating(i)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(i)}
                    className="p-0.5"
                    aria-label={`${i} star${i === 1 ? "" : "s"}`}
                  >
                    <StarIcon
                      className={cn(
                        "h-7 w-7 transition-colors",
                        active
                          ? "fill-[var(--gradient-2)] text-[var(--gradient-2)]"
                          : "text-muted-foreground/30",
                      )}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-sm text-muted-foreground">
                {rating}/5
              </span>
            </div>
          </div>

          <div className="mb-3">
            <label
              htmlFor="review-comment"
              className="block text-sm font-medium mb-2"
            >
              Comment <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="review-comment"
              rows={3}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience…"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {comment.length}/2000
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive mb-3">
              {error}
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={handleSubmit} disabled={busy}>
              {busy
                ? "Saving…"
                : myReview
                  ? "Update review"
                  : "Post review"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Reviews list */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          No reviews to show yet.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {reviews.map((r) => {
            const initials = (r.reviewer.name || r.reviewer.email)
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((s) => s[0]?.toUpperCase() ?? "")
              .join("");
            const isMine = currentUserId === r.reviewer.id;
            return (
              <li key={r.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  {r.reviewer.profile?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.reviewer.profile.imageUrl}
                      alt={r.reviewer.name ?? "Reviewer"}
                      className="h-10 w-10 rounded-full object-cover shrink-0 border border-border"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                      <span className="text-xs font-semibold text-white">
                        {initials}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="font-medium text-sm">
                        {r.reviewer.name || r.reviewer.email.split("@")[0]}
                      </p>
                      {isMine && (
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground border border-border rounded-full px-2 py-0.5">
                          You
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <StarRating value={r.rating} size="sm" />
                    {r.comment && (
                      <p className="text-sm text-foreground/90 mt-2 whitespace-pre-wrap">
                        {r.comment}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}