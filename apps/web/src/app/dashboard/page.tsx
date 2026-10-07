"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { getMyProfile, type Profile } from "../lib/profile";
import { ApiClientError } from "../lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!token || !user) return;
    if (user.role !== "PROFILE_OWNER" && user.role !== "ADMIN") {
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    setProfileError(null);
    getMyProfile(token)
      .then((p) => setProfile(p))
      .catch((err) => {
        if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
          setProfile(null);
        } else {
          setProfileError(
            err instanceof Error ? err.message : "Could not load profile",
          );
        }
      })
      .finally(() => setProfileLoading(false));
  }, [token, user]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading...</p>
      </div>
    );
  }

  if (!user) return null;

  const canOwnProfile = user.role === "PROFILE_OWNER" || user.role === "ADMIN";

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-3xl mx-auto w-full">
        <h1 className="text-3xl font-semibold mb-2">
          Welcome, {user.name || user.email}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-8">
          You are logged in as{" "}
          <span className="font-medium text-black dark:text-white">
            {user.role}
          </span>
        </p>

        {/* Profile section */}
        {canOwnProfile && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Your profile</h2>
              {profileLoading && (
                <span className="text-xs text-zinc-500">Loading...</span>
              )}
            </div>

            {profileError && (
              <p className="text-sm text-red-600 dark:text-red-400 mb-3">
                {profileError}
              </p>
            )}

            {!profileLoading && profile && (
              <div className="space-y-3">
                <div>
                  <p className="text-lg font-medium">{profile.displayName}</p>
                  <p className="text-sm text-zinc-500">
                    /{profile.slug} · {profile.visibility}
                  </p>
                </div>
                {profile.bio && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {profile.bio}
                  </p>
                )}
                <div className="flex gap-3 pt-2">
                  <Link
                    href={`/profile/${profile.slug}`}
                    className="rounded border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    View
                  </Link>
                  <Link
                    href="/profile/edit"
                    className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            )}

            {!profileLoading && !profile && (
              <div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-3">
                  You don&apos;t have a profile yet. Create one to appear in the
                  directory.
                </p>
                <Link
                  href="/profile/new"
                  className="inline-block rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  Create profile
                </Link>
              </div>
            )}
          </div>
        )}

        {!canOwnProfile && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900 mb-6">
            <h2 className="font-semibold mb-2">Browse the directory</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-3">
              Find artists, experts and service providers.
            </p>
            <Link
              href="/profiles"
              className="inline-block rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Browse profiles
            </Link>
          </div>
        )}

        {/* Account info */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-3">Account</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 shrink-0">User ID</dt>
              <dd className="font-mono text-xs truncate">{user.id}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Email</dt>
              <dd className="truncate">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Role</dt>
              <dd>{user.role}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}