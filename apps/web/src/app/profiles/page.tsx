"use client";

import { useEffect, useState, useCallback } from "react";
import { MapPin, Search, X } from "lucide-react";
import { listProfiles, type ProfileListItem } from "../lib/profile";
import {
  listServices,
  listExpertise,
  listLocations,
  type MasterItem,
  type LocationItem,
} from "../lib/master";
import { ProfileCard } from "../components/profile-card";
import { ProfileCardSkeleton } from "../components/ui/skeleton";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";

export default function ProfilesDirectoryPage() {
  const [profiles, setProfiles] = useState<ProfileListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<MasterItem[]>([]);
  const [expertise, setExpertise] = useState<MasterItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);

  const [q, setQ] = useState("");
  const [serviceSlug, setServiceSlug] = useState("");
  const [expertiseSlug, setExpertiseSlug] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    Promise.all([listServices(), listExpertise(), listLocations()])
      .then(([svcs, exp, locs]) => {
        setServices(svcs.items);
        setExpertise(exp.items);
        setLocations(locs.items);
      })
      .catch(() => {
        /* ignore */
      });
  }, []);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listProfiles({
        take: 50,
        q: q || undefined,
        service: serviceSlug || undefined,
        expertise: expertiseSlug || undefined,
        city: city || undefined,
      });
      setProfiles(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profiles");
    } finally {
      setLoading(false);
    }
  }, [q, serviceSlug, expertiseSlug, city]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProfiles();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchProfiles]);

  const clearFilters = () => {
    setQ("");
    setServiceSlug("");
    setExpertiseSlug("");
    setCity("");
  };

  const clearSearch = () => setQ("");
  const clearService = () => setServiceSlug("");
  const clearExpertise = () => setExpertiseSlug("");
  const clearCity = () => setCity("");

  const hasFilters = !!(q || serviceSlug || expertiseSlug || city);

  const serviceLabel = services.find((s) => s.slug === serviceSlug)?.name;
  const expertiseLabel = expertise.find((e) => e.slug === expertiseSlug)?.name;
  const cityLabel = city || undefined;

  return (
    <div className="flex flex-1 flex-col">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-[-60%] left-[10%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] opacity-10 blur-[120px]" />
          <div className="absolute top-[-40%] right-[5%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-[var(--gradient-2)] to-[var(--gradient-3)] opacity-10 blur-[140px]" />
        </div>

        <div className="max-w-5xl mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold tracking-tight mb-2">
            Browse profiles
          </h1>
          <p className="text-muted-foreground mb-8">
            Discover artists, experts and service providers.
          </p>

          <div className="rounded-xl border border-border bg-card/70 glass p-4 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  type="text"
                  placeholder="Search name or bio…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-10 pr-9 h-11"
                />
                {q && (
                  <button
                    onClick={clearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <select
                value={serviceSlug}
                onChange={(e) => setServiceSlug(e.target.value)}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All services</option>
                {services.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={expertiseSlug}
                onChange={(e) => setExpertiseSlug(e.target.value)}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All expertise</option>
                {expertise.map((e) => (
                  <option key={e.id} value={e.slug}>
                    {e.name}
                  </option>
                ))}
              </select>

              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All cities</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.city}>
                    {l.city}, {l.state}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-border">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {loading
                    ? "Searching…"
                    : `${total} profile${total === 1 ? "" : "s"}`}
                </span>

                {q && (
                  <Badge variant="secondary" className="gap-1 pr-1">
                    <span className="truncate max-w-[120px]">
                      &ldquo;{q}&rdquo;
                    </span>
                    <button
                      onClick={clearSearch}
                      className="ml-0.5 hover:text-destructive transition-colors"
                      aria-label="Remove search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {serviceLabel && (
                  <Badge variant="secondary" className="gap-1 pr-1">
                    {serviceLabel}
                    <button
                      onClick={clearService}
                      className="ml-0.5 hover:text-destructive transition-colors"
                      aria-label="Remove service filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {expertiseLabel && (
                  <Badge variant="secondary" className="gap-1 pr-1">
                    {expertiseLabel}
                    <button
                      onClick={clearExpertise}
                      className="ml-0.5 hover:text-destructive transition-colors"
                      aria-label="Remove expertise filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {cityLabel && (
                  <Badge variant="secondary" className="gap-1 pr-1">
                    <MapPin className="h-3 w-3" />
                    {cityLabel}
                    <button
                      onClick={clearCity}
                      className="ml-0.5 hover:text-destructive transition-colors"
                      aria-label="Remove city filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
              </div>

              {hasFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto w-full px-4 py-10">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProfileCardSkeleton key={i} />
            ))}
          </div>
        ) : profiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center opacity-80">
              <Search className="h-6 w-6 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No profiles found</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
              {hasFilters
                ? "Try adjusting your search or filters to see more results."
                : "No profiles have been published yet. Check back soon."}
            </p>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.98]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((p) => (
              <ProfileCard key={p.id} profile={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}