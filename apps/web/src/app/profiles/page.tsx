"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { listProfiles, type ProfileListItem } from "../lib/profile";
import { listServices, listExpertise, type MasterItem } from "../lib/master";

export default function ProfilesDirectoryPage() {
  const [profiles, setProfiles] = useState<ProfileListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<MasterItem[]>([]);
  const [expertise, setExpertise] = useState<MasterItem[]>([]);

  const [q, setQ] = useState("");
  const [serviceSlug, setServiceSlug] = useState("");
  const [expertiseSlug, setExpertiseSlug] = useState("");

  useEffect(() => {
    Promise.all([listServices(), listExpertise()])
      .then(([svcs, exp]) => {
        setServices(svcs.items);
        setExpertise(exp.items);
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
      });
      setProfiles(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profiles");
    } finally {
      setLoading(false);
    }
  }, [q, serviceSlug, expertiseSlug]);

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
  };

  const hasFilters = !!(q || serviceSlug || expertiseSlug);

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-5xl mx-auto w-full">
        <h1 className="text-3xl font-semibold mb-2">Browse profiles</h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-8">
          Find artists, experts and service providers.
        </p>

        {/* Filters */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 bg-white dark:bg-zinc-900 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Search name or bio…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
            <select
              value={serviceSlug}
              onChange={(e) => setServiceSlug(e.target.value)}
              className="rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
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
              className="rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            >
              <option value="">All expertise</option>
              {expertise.map((e) => (
                <option key={e.id} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between mt-3">
            <p className="text-xs text-zinc-500">
              {loading
                ? "Loading…"
                : `${total} profile${total === 1 ? "" : "s"} found`}
            </p>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="text-xs underline text-zinc-600 dark:text-zinc-400"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300 mb-4">
            {error}
          </div>
        )}

        {!loading && profiles.length === 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-12 text-center bg-white dark:bg-zinc-900">
            <p className="text-zinc-500">No profiles match your search.</p>
            {hasFilters && (
              <button onClick={clearFilters} className="mt-2 text-sm underline">
                Clear filters
              </button>
            )}
          </div>
        )}

        {profiles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((p) => (
              <Link
                key={p.id}
                href={`/profile/${p.slug}`}
                className="block rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
              >
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.imageUrl}
                      alt={p.displayName}
                      className="w-16 h-16 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 border border-zinc-200 dark:border-zinc-800">
                      <span className="text-xl font-semibold text-zinc-500 dark:text-zinc-400">
                        {p.displayName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold truncate">
                      {p.displayName}
                    </h2>
                    <p className="text-xs text-zinc-500 font-mono mb-2 truncate">
                      /{p.slug}
                    </p>

                    {p.bio && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {p.bio}
                      </p>
                    )}
                  </div>
                </div>

                {p.services.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-4">
                    {p.services.slice(0, 3).map((s) => (
                      <span
                        key={s.id}
                        className="rounded-full bg-black text-white dark:bg-white dark:text-black px-2 py-0.5 text-xs"
                      >
                        {s.name}
                      </span>
                    ))}
                    {p.services.length > 3 && (
                      <span className="text-xs text-zinc-500 px-1 py-0.5">
                        +{p.services.length - 3}
                      </span>
                    )}
                  </div>
                )}

                {p.expertise.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {p.expertise.slice(0, 3).map((e) => (
                      <span
                        key={e.id}
                        className="rounded-full border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-xs"
                      >
                        {e.name}
                      </span>
                    ))}
                    {p.expertise.length > 3 && (
                      <span className="text-xs text-zinc-500 px-1 py-0.5">
                        +{p.expertise.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}