"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getProfileDetailsFullBySlug,
  type ProfileDetailsFull,
} from "../../lib/profile";
import { ApiClientError } from "../../lib/api";

export default function PublicProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [profile, setProfile] = useState<ProfileDetailsFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    getProfileDetailsFullBySlug(slug)
      .then((p) => setProfile(p))
      .catch((err) => {
        if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
          setNotFound(true);
        } else {
          setError(err instanceof Error ? err.message : "Could not load profile");
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading…</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-2">Profile not found</h1>
          <Link href="/" className="underline">Back to home</Link>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <p className="text-red-600 dark:text-red-400">{error ?? "Something went wrong"}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-3xl mx-auto w-full space-y-6">
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-8 bg-white dark:bg-zinc-900">
          <h1 className="text-3xl font-semibold">{profile.displayName}</h1>
          <p className="text-sm text-zinc-500 font-mono mt-1">/{profile.slug}</p>
          {profile.bio && (
            <p className="mt-6 text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">{profile.bio}</p>
          )}
        </div>

        {profile.services.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Services</h2>
            <div className="flex flex-wrap gap-2">
              {profile.services.map((s) => (
                <span key={s.id} className="rounded-full bg-black text-white dark:bg-white dark:text-black px-3 py-1 text-sm">
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {profile.expertise.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Expertise</h2>
            <div className="flex flex-wrap gap-2">
              {profile.expertise.map((e) => (
                <span key={e.id} className="rounded-full border border-zinc-300 dark:border-zinc-700 px-3 py-1 text-sm">
                  {e.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {profile.awards.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Awards</h2>
            <ul className="space-y-3">
              {profile.awards.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-sm">{a.title}</p>
                  {a.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">{a.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {profile.achievements.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Achievements</h2>
            <ul className="space-y-3">
              {profile.achievements.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-sm">{a.title}</p>
                  {a.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">{a.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {profile.projects.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Projects</h2>
            <ul className="space-y-3">
              {profile.projects.map((p) => (
                <li key={p.id}>
                  <p className="font-medium text-sm">{p.title}</p>
                  {p.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">{p.description}</p>
                  )}
                  {p.link && (
                    <a href={p.link} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 dark:text-blue-400 hover:underline break-all">
                      {p.link}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}