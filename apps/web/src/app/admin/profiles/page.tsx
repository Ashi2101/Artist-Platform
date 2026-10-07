"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Search, UserSquare2, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getAdminProfiles, type AdminProfile } from "../../lib/admin";
import { ApiClientError } from "../../lib/api";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Skeleton } from "../../components/ui/skeleton";

export default function AdminProfilesPage() {
  const { token } = useAuth();
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const fetchProfiles = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminProfiles(token, {
        q: q || undefined,
        take: 100,
      });
      setProfiles(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [token, q]);

  useEffect(() => {
    const t = setTimeout(fetchProfiles, 300);
    return () => clearTimeout(t);
  }, [fetchProfiles]);

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profiles</h1>
        <p className="text-muted-foreground text-sm mt-1">
          All profiles on the platform.
        </p>
      </div>

      {/* Search */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by name or slug…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-10 pr-9 h-11"
          />
          {q && (
            <button
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Clear"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          {loading ? "Loading…" : `${total} profile${total === 1 ? "" : "s"}`}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <UserSquare2 className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No profiles found</h3>
          <p className="text-sm text-muted-foreground">
            Try adjusting your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profiles.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-border bg-card p-4 shadow-sm hover:border-foreground/20 transition-colors"
            >
              <div className="flex items-start gap-3">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.imageUrl}
                    alt={p.displayName}
                    className="h-12 w-12 rounded-full object-cover border border-border shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center shrink-0">
                    <span className="text-sm font-semibold text-white">
                      {p.displayName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {p.displayName}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        /{p.slug}
                      </p>
                    </div>
                    <Link
                      href={`/profile/${p.slug}`}
                      target="_blank"
                      className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                      aria-label="View public profile"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <Badge
                      variant={p.visibility === "public" ? "success" : "secondary"}
                      className="text-[10px]"
                    >
                      {p.visibility}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      {p.status}
                    </Badge>
                  </div>

                  {p.owner && (
                    <p className="text-xs text-muted-foreground mt-2 truncate">
                      {p.owner.name || p.owner.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-border text-center">
                <div>
                  <p className="text-sm font-semibold">
                    {p.counts.services + p.counts.expertise}
                  </p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    Tags
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold">{p.counts.media}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    Media
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    {p.counts.awards +
                      p.counts.achievements +
                      p.counts.projects}
                  </p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    Items
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}