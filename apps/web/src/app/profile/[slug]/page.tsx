"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  getProfileDetailsFullBySlug,
  type ProfileDetailsFull,
} from "../../lib/profile";
import {
  unlockProfile,
  getUnlocked,
  type UnlockedContact,
} from "../../lib/credit";
import { ApiClientError } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";

export default function PublicProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const router = useRouter();
  const { user, token } = useAuth();

  const [profile, setProfile] = useState<ProfileDetailsFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [unlockedContact, setUnlockedContact] = useState<UnlockedContact | null>(
    null,
  );
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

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

  useEffect(() => {
    if (!token || !profile) return;
    getUnlocked(token)
      .then((res) => {
        const match = res.items.find((u) => u.profile.id === profile.id);
        if (match) setUnlockedContact(match);
      })
      .catch(() => {
        /* ignore */
      });
  }, [token, profile]);

  const handleUnlock = async () => {
    if (!token) {
      router.push("/login");
      return;
    }
    if (!profile) return;
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const res = await unlockProfile(token, profile.id);
      setUnlockedContact({
        accessId: res.accessId,
        accessedAt: new Date().toISOString(),
        accessStatus: "unlocked",
        profile: {
          id: profile.id,
          displayName: profile.displayName,
          slug: profile.slug,
          bio: profile.bio,
        },
        contact: res.contact,
      });
    } catch (err) {
      setUnlockError(
        err instanceof ApiClientError ? err.message : "Could not unlock contact",
      );
    } finally {
      setUnlockBusy(false);
    }
  };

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
          <Link href="/profiles" className="underline">
            Browse profiles
          </Link>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <p className="text-red-600 dark:text-red-400">
          {error ?? "Something went wrong"}
        </p>
      </div>
    );
  }

  const isOwnProfile = user?.id === profile.userId;

  const profileImages = profile.media.filter((m) => m.category === "image");
  const profileDocuments = profile.media.filter(
    (m) => m.category === "document",
  );

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-3xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-8 bg-white dark:bg-zinc-900">
          <div className="flex items-start gap-6">
            {profile.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.imageUrl}
                alt={profile.displayName}
                className="w-24 h-24 rounded-full object-cover shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="text-3xl font-semibold">{profile.displayName}</h1>
              <p className="text-sm text-zinc-500 font-mono mt-1">
                /{profile.slug}
              </p>
            </div>
          </div>

          {profile.bio && (
            <p className="mt-6 text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
              {profile.bio}
            </p>
          )}
        </div>

        {/* Services */}
        {profile.services.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Services</h2>
            <div className="flex flex-wrap gap-2">
              {profile.services.map((s) => (
                <span
                  key={s.id}
                  className="rounded-full bg-black text-white dark:bg-white dark:text-black px-3 py-1 text-sm"
                >
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Expertise */}
        {profile.expertise.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Expertise</h2>
            <div className="flex flex-wrap gap-2">
              {profile.expertise.map((e) => (
                <span
                  key={e.id}
                  className="rounded-full border border-zinc-300 dark:border-zinc-700 px-3 py-1 text-sm"
                >
                  {e.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Awards */}
        {profile.awards.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Awards</h2>
            <ul className="space-y-3">
              {profile.awards.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-sm">{a.title}</p>
                  {a.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {a.description}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Achievements */}
        {profile.achievements.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Achievements</h2>
            <ul className="space-y-3">
              {profile.achievements.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-sm">{a.title}</p>
                  {a.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {a.description}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Projects */}
        {profile.projects.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-3">Projects</h2>
            <ul className="space-y-3">
              {profile.projects.map((p) => (
                <li key={p.id}>
                  <p className="font-medium text-sm">{p.title}</p>
                  {p.description && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {p.description}
                    </p>
                  )}
                  {p.link && (
                    <a
                      href={p.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline break-all"
                    >
                      {p.link}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Portfolio Images */}
        {profileImages.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-4">Portfolio</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {profileImages.map((m) => (
                <a
                  key={m.id}
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.url}
                    alt={m.fileName}
                    className="w-full aspect-square object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Documents */}
        {profileDocuments.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
            <h2 className="font-semibold mb-4">Documents</h2>
            <ul className="space-y-2">
              {profileDocuments.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-3 rounded border border-zinc-200 dark:border-zinc-800 px-3 py-2"
                >
                  <span className="text-lg">📄</span>
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium hover:underline"
                  >
                    {m.fileName}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Contact / Unlock section */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-3">Contact</h2>

          {isOwnProfile ? (
            <p className="text-sm text-zinc-500">
              This is your profile. Manage contact details in{" "}
              <Link href="/profile/edit" className="underline">
                edit profile
              </Link>
              .
            </p>
          ) : !profile.hasProtectedContact ? (
            <p className="text-sm text-zinc-500">
              This profile has no contact details published.
            </p>
          ) : unlockedContact ? (
            <div className="space-y-2 text-sm">
              {unlockedContact.contact.phone && (
                <p>
                  📞{" "}
                  <a
                    href={`tel:${unlockedContact.contact.phone}`}
                    className="hover:underline"
                  >
                    {unlockedContact.contact.phone}
                  </a>
                </p>
              )}
              {unlockedContact.contact.whatsapp && (
                <p>
                  💬{" "}
                  <a
                    href={`https://wa.me/${unlockedContact.contact.whatsapp.replace(/[^\d]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {unlockedContact.contact.whatsapp}
                  </a>
                </p>
              )}
              {unlockedContact.contact.email && (
                <p>
                  ✉️{" "}
                  <a
                    href={`mailto:${unlockedContact.contact.email}`}
                    className="hover:underline"
                  >
                    {unlockedContact.contact.email}
                  </a>
                </p>
              )}
            </div>
          ) : (
            <div>
              <p className="text-sm text-zinc-500 mb-3">
                Contact details are protected. Unlock to view.
              </p>
              {unlockError && (
                <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300 mb-3">
                  {unlockError}
                </div>
              )}
              <button
                onClick={handleUnlock}
                disabled={unlockBusy}
                className="rounded bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                {unlockBusy
                  ? "Unlocking…"
                  : token
                    ? "Unlock contact (1 credit)"
                    : "Sign in to unlock"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}