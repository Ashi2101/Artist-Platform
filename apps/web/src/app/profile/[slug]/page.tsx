"use client";

import { SimilarProfiles } from "../../components/similar-profiles";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Award,
  Briefcase,
  FileText,
  FolderGit2,
  Image as ImageIcon,
  MapPin,
  Sparkles,
  Trophy,
} from "lucide-react";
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
import { ProfileHero } from "../../components/profile-hero";
import { ContactSidebar } from "../../components/contact-sidebar";
import { Lightbox } from "../../components/ui/lightbox";
import { Skeleton } from "../../components/ui/skeleton";
import { Badge } from "../../components/ui/badge";
import { ReviewsSection } from "../../components/reviews-section";
import { recordProfileView } from "../../lib/view";

function SectionHeader({
  icon: Icon,
  title,
  count,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2.5 mb-5">
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
        <Icon className="h-4 w-4 text-foreground" />
      </div>
      <h2 className="font-semibold text-lg">{title}</h2>
      {count !== undefined && (
        <Badge variant="secondary" className="ml-1">
          {count}
        </Badge>
      )}
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <Skeleton className="h-40 sm:h-52 w-full rounded-none" />
      <div className="max-w-5xl mx-auto w-full px-4">
        <div className="flex items-end gap-6 -mt-14">
          <Skeleton className="h-32 w-32 rounded-full shrink-0" />
          <div className="flex-1 space-y-2 pb-3">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-4 w-1/4" />
          </div>
        </div>
      </div>
      <div className="max-w-5xl mx-auto w-full px-4 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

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

  const [lightboxIndex, setLightboxIndex] = useState(-1);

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
          setError(
            err instanceof Error ? err.message : "Could not load profile",
          );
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
  // Fire a view when the profile loads (deduped server-side)
  useEffect(() => {
    if (!profile) return;
    // Fire and forget — errors ignored
    recordProfileView(profile.id, token ?? null).catch(() => {
      /* ignore */
    });
  }, [profile, token]);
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

  if (loading) return <ProfileSkeleton />;

  if (notFound) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-24">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-muted flex items-center justify-center">
            <span className="text-2xl">🔍</span>
          </div>
          <h1 className="text-2xl font-semibold mb-2">Profile not found</h1>
          <p className="text-muted-foreground mb-6 text-sm">
            The profile you are looking for does not exist or has been removed.
          </p>
          <Link
            href="/profiles"
            className="inline-flex items-center h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Browse profiles
          </Link>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-24">
        <p className="text-destructive">{error ?? "Something went wrong"}</p>
      </div>
    );
  }

  const isOwnProfile = user?.id === profile.userId;
  const portfolioImages = profile.media.filter((m) => m.category === "image");
  const documents = profile.media.filter((m) => m.category === "document");

  return (
    <div className="flex flex-1 flex-col">
      <ProfileHero
        profile={profile}
        isOwnProfile={isOwnProfile}
        token={token ?? null}
        currentUserId={user?.id ?? null}
      />

      <div className="max-w-5xl mx-auto w-full px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-5">
            {/* Locations */}
            {profile.locations.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={MapPin}
                  title="Locations"
                  count={profile.locations.length}
                />
                <div className="flex flex-wrap gap-2">
                  {profile.locations.map((l) => (
                    <Badge key={l.id} variant="outline" className="gap-1.5 py-1 px-3">
                      <MapPin className="h-3 w-3" />
                      {l.city}
                      <span className="text-muted-foreground">· {l.state}</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Services */}
            {profile.services.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={Briefcase}
                  title="Services"
                  count={profile.services.length}
                />
                <div className="flex flex-wrap gap-2">
                  {profile.services.map((s) => (
                    <Badge
                      key={s.id}
                      variant="default"
                      className="text-sm px-3 py-1"
                    >
                      {s.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Expertise */}
            {profile.expertise.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={Sparkles}
                  title="Expertise"
                  count={profile.expertise.length}
                />
                <div className="flex flex-wrap gap-2">
                  {profile.expertise.map((e) => (
                    <Badge
                      key={e.id}
                      variant="outline"
                      className="text-sm px-3 py-1"
                    >
                      {e.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Awards */}
            {profile.awards.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={Award}
                  title="Awards"
                  count={profile.awards.length}
                />
                <ul className="space-y-4">
                  {profile.awards.map((a) => (
                    <li
                      key={a.id}
                      className="border-l-2 border-[var(--gradient-2)] pl-4"
                    >
                      <p className="font-medium">{a.title}</p>
                      {a.description && (
                        <p className="text-sm text-muted-foreground mt-1">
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
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={Trophy}
                  title="Achievements"
                  count={profile.achievements.length}
                />
                <ul className="space-y-4">
                  {profile.achievements.map((a) => (
                    <li
                      key={a.id}
                      className="border-l-2 border-[var(--gradient-1)] pl-4"
                    >
                      <p className="font-medium">{a.title}</p>
                      {a.description && (
                        <p className="text-sm text-muted-foreground mt-1">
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
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={FolderGit2}
                  title="Projects"
                  count={profile.projects.length}
                />
                <ul className="space-y-4">
                  {profile.projects.map((p) => (
                    <li key={p.id}>
                      <p className="font-medium">{p.title}</p>
                      {p.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {p.description}
                        </p>
                      )}
                      {p.link && (
                        <a
                          href={p.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[var(--gradient-1)] hover:underline break-all mt-1 inline-block"
                        >
                          {p.link}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Reviews */}
            <ReviewsSection
              profileId={profile.id}
              profileOwnerUserId={profile.userId}
              token={token ?? null}
              currentUserId={user?.id ?? null}
              currentUserRole={user?.role ?? null}
              initialAverage={profile.ratingAverage}
              initialCount={profile.ratingCount}
              initialReviews={profile.reviews}
            />

            {/* Portfolio Images */}
            {portfolioImages.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={ImageIcon}
                  title="Portfolio"
                  count={portfolioImages.length}
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {portfolioImages.map((m, i) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLightboxIndex(i)}
                      className="group relative block w-full aspect-square rounded-lg overflow-hidden border border-border bg-muted hover:border-foreground/30 transition-all"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.url}
                        alt={m.fileName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Documents */}
            {documents.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
                <SectionHeader
                  icon={FileText}
                  title="Documents"
                  count={documents.length}
                />
                <ul className="space-y-2">
                  {documents.map((m) => (
                    <li key={m.id}>
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 hover:bg-accent transition-colors group"
                      >
                        <FileText className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                        <span className="text-sm font-medium truncate flex-1">
                          {m.fileName}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0">
                          Open →
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {profile.services.length === 0 &&
              profile.expertise.length === 0 &&
              profile.locations.length === 0 &&
              profile.awards.length === 0 &&
              profile.achievements.length === 0 &&
              profile.projects.length === 0 &&
              portfolioImages.length === 0 &&
              documents.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-10 text-center">
                  <p className="text-muted-foreground text-sm">
                    This profile doesn&apos;t have any content yet.
                  </p>
                </div>
              )}
                          {/* Similar Profiles */}
            <SimilarProfiles profileId={profile.id} />
          </div>

          <aside className="lg:col-span-1">
            <ContactSidebar
              isOwnProfile={isOwnProfile}
              hasProtectedContact={profile.hasProtectedContact}
              unlockedContact={unlockedContact}
              unlockBusy={unlockBusy}
              unlockError={unlockError}
              isAuthenticated={!!token}
              onUnlock={handleUnlock}
            />
          </aside>
        </div>
      </div>

      <Lightbox
        images={portfolioImages}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(-1)}
        onIndexChange={setLightboxIndex}
      />
    </div>
  );
}