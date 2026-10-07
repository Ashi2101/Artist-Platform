"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  getMyProfile,
  updateProfile,
  type Profile,
  type ProfileVisibility,
} from "../../lib/profile";
import { ApiClientError } from "../../lib/api";

export default function EditProfilePage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState<ProfileVisibility>("public");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!token || !user) return;
    setLoading(true);
    getMyProfile(token)
      .then((p) => {
        setProfile(p);
        setDisplayName(p.displayName);
        setBio(p.bio ?? "");
        setVisibility(p.visibility);
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
          router.replace("/profile/new");
        } else {
          setError(err instanceof Error ? err.message : "Could not load profile");
        }
      })
      .finally(() => setLoading(false));
  }, [token, user, isLoading, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !profile) return;
    setError(null);
    setSubmitting(true);
    try {
      await updateProfile(token, profile.id, {
        displayName,
        bio,
        visibility,
      });
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not update profile",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading...</p>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <h1 className="text-2xl font-semibold mb-6">Edit profile</h1>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900"
        >
          <div>
            <label className="block text-sm font-medium mb-1">Profile URL</label>
            <p className="text-sm text-zinc-500 font-mono">
              /profile/{profile.slug}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Slug cannot be changed after creation.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="displayName">
              Display name
            </label>
            <input
              id="displayName"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="bio">
              Bio
            </label>
            <textarea
              id="bio"
              rows={5}
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
            <p className="mt-1 text-xs text-zinc-500">{bio.length}/2000</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="visibility">
              Visibility
            </label>
            <select
              id="visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            >
              <option value="public">Public — appears in directory</option>
              <option value="private">Private — only you can see it</option>
            </select>
          </div>

          {error && (
            <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {submitting ? "Saving…" : "Save changes"}
            </button>
            <Link
              href="/dashboard"
              className="rounded border border-zinc-300 dark:border-zinc-700 px-5 py-2.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}