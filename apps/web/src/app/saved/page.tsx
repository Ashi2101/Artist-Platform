"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Search } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { listMySaved, type SavedItem } from "../lib/saved";
import { ApiClientError } from "../lib/api";
import { ProfileCard } from "../components/profile-card";
import { ProfileCardSkeleton } from "../components/ui/skeleton";

export default function SavedProfilesPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!token || !user) return;
    setLoading(true);
    setError(null);
    listMySaved(token)
      .then((res) => setItems(res.items))
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Load failed"),
      )
      .finally(() => setLoading(false));
  }, [token, user, isLoading, router]);

  if (isLoading || loading) {
    return (
      <div className="flex flex-1 flex-col">
        <section className="border-b border-border">
          <div className="max-w-5xl mx-auto px-4 py-12">
            <h1 className="text-4xl font-bold tracking-tight mb-2">Saved</h1>
            <p className="text-muted-foreground">
              Your bookmarked profiles
            </p>
          </div>
        </section>
        <section className="max-w-5xl mx-auto w-full px-4 py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <ProfileCardSkeleton key={i} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex flex-1 flex-col">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-60%] left-[10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-10 blur-[120px]" />
        </div>

        <div className="max-w-5xl mx-auto px-4 py-12">
          <div className="flex items-center gap-2 mb-2">
            <Bookmark className="h-5 w-5 text-[var(--gradient-2)]" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Your collection
            </span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">Saved</h1>
          <p className="text-muted-foreground">
            {items.length > 0
              ? `${items.length} saved profile${items.length === 1 ? "" : "s"}`
              : "Profiles you bookmark will appear here"}
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto w-full px-4 py-10">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive mb-6">
            {error}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center opacity-80">
              <Bookmark className="h-6 w-6 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No saved profiles yet</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
              Browse the directory and bookmark profiles you want to revisit.
            </p>
            <Link
              href="/profiles"
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Search className="h-4 w-4" />
              Browse profiles
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((s) => (
              <ProfileCard key={s.savedId} profile={s.profile} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}