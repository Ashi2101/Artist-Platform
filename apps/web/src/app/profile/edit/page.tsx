"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  getMyProfile,
  getProfileDetailsFullBySlug,
  updateProfile,
  attachService,
  detachService,
  attachExpertise,
  detachExpertise,
  addAward,
  removeAward,
  addAchievement,
  removeAchievement,
  addProject,
  removeProject,
  getProtectedContact,
  upsertProtectedContact,
  type Profile,
  type ProfileVisibility,
  type AwardItem,
  type AchievementItem,
  type ProjectItem,
  type ProtectedContact,
  uploadProfileImage,
  removeProfileImage,
} from "../../lib/profile";
import { listServices, listExpertise, type MasterItem } from "../../lib/master";
import { ApiClientError } from "../../lib/api";
import { ChildItemSection } from "../../components/ChildItemSection";
import { listMedia, type MediaItem } from "../../lib/media";
import { MediaGallery } from "../../components/MediaGallery";

interface AttachedItem {
  id: string;
  name: string;
  slug: string;
}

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

  const [allServices, setAllServices] = useState<MasterItem[]>([]);
  const [allExpertise, setAllExpertise] = useState<MasterItem[]>([]);
  const [attachedServices, setAttachedServices] = useState<AttachedItem[]>([]);
  const [attachedExpertise, setAttachedExpertise] = useState<AttachedItem[]>([]);
  const [serviceToAdd, setServiceToAdd] = useState("");
  const [expertiseToAdd, setExpertiseToAdd] = useState("");

  const [awards, setAwards] = useState<AwardItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  const [enrichError, setEnrichError] = useState<string | null>(null);
  const [enrichBusy, setEnrichBusy] = useState(false);

  // Contact state
  const [contact, setContact] = useState<ProtectedContact | null>(null);
  const [contactPhone, setContactPhone] = useState("");
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactSaving, setContactSaving] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!token || !user) return;
    setLoading(true);
    Promise.all([getMyProfile(token), listServices(), listExpertise()])
      .then(async ([p, svcs, exp]) => {
        setProfile(p);
        setDisplayName(p.displayName);
        setBio(p.bio ?? "");
        setVisibility(p.visibility);
        setAllServices(svcs.items);
        setAllExpertise(exp.items);

        const [details, ct, md] = await Promise.all([
          getProfileDetailsFullBySlug(p.slug),
          getProtectedContact(token, p.id),
          listMedia(p.id),
        ]);

        setAttachedServices(details.services);
        setAttachedExpertise(details.expertise);
        setAwards(details.awards);
        setAchievements(details.achievements);
        setProjects(details.projects);
        setMedia(md.items);
        setContact(ct);
        if (ct) {
          setContactPhone(ct.phone ?? "");
          setContactWhatsapp(ct.whatsapp ?? "");
          setContactEmail(ct.email ?? "");
        }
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
      await updateProfile(token, profile.id, { displayName, bio, visibility });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update profile");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddService = async () => {
    if (!token || !profile || !serviceToAdd) return;
    setEnrichError(null);
    setEnrichBusy(true);
    try {
      await attachService(token, profile.id, serviceToAdd);
      const svc = allServices.find((s) => s.id === serviceToAdd);
      if (svc) setAttachedServices((p) => [...p, { id: svc.id, name: svc.name, slug: svc.slug }]);
      setServiceToAdd("");
    } catch (err) {
      setEnrichError(err instanceof ApiClientError ? err.message : "Could not add service");
    } finally {
      setEnrichBusy(false);
    }
  };

  const handleRemoveService = async (serviceId: string) => {
    if (!token || !profile) return;
    setEnrichError(null);
    setEnrichBusy(true);
    try {
      await detachService(token, profile.id, serviceId);
      setAttachedServices((p) => p.filter((s) => s.id !== serviceId));
    } catch (err) {
      setEnrichError(err instanceof ApiClientError ? err.message : "Could not remove service");
    } finally {
      setEnrichBusy(false);
    }
  };

  const handleAddExpertise = async () => {
    if (!token || !profile || !expertiseToAdd) return;
    setEnrichError(null);
    setEnrichBusy(true);
    try {
      await attachExpertise(token, profile.id, expertiseToAdd);
      const exp = allExpertise.find((e) => e.id === expertiseToAdd);
      if (exp) setAttachedExpertise((p) => [...p, { id: exp.id, name: exp.name, slug: exp.slug }]);
      setExpertiseToAdd("");
    } catch (err) {
      setEnrichError(err instanceof ApiClientError ? err.message : "Could not add expertise");
    } finally {
      setEnrichBusy(false);
    }
  };

  const handleRemoveExpertise = async (expertiseId: string) => {
    if (!token || !profile) return;
    setEnrichError(null);
    setEnrichBusy(true);
    try {
      await detachExpertise(token, profile.id, expertiseId);
      setAttachedExpertise((p) => p.filter((e) => e.id !== expertiseId));
    } catch (err) {
      setEnrichError(err instanceof ApiClientError ? err.message : "Could not remove expertise");
    } finally {
      setEnrichBusy(false);
    }
  };

  const handleSaveContact = async () => {
    if (!token || !profile) return;
    setContactError(null);
    setContactSuccess(null);
    setContactSaving(true);
    try {
      const updated = await upsertProtectedContact(token, profile.id, {
        phone: contactPhone || undefined,
        whatsapp: contactWhatsapp || undefined,
        email: contactEmail || undefined,
      });
      setContact(updated);
      setContactSuccess("Contact details saved.");
    } catch (err) {
      setContactError(
        err instanceof ApiClientError ? err.message : "Could not save contact",
      );
    } finally {
      setContactSaving(false);
    }
  };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token || !profile) return;
    setImageError(null);
    setImageUploading(true);
    try {
      const result = await uploadProfileImage(token, profile.id, file);
      setProfile((p) => (p ? { ...p, imageUrl: result.imageUrl } : p));
    } catch (err) {
      setImageError(err instanceof ApiClientError ? err.message : "Upload failed");
    } finally {
      setImageUploading(false);
      e.target.value = "";
    }
  };

  const handleImageRemove = async () => {
    if (!token || !profile) return;
    if (!confirm("Remove your profile image?")) return;
    setImageError(null);
    setImageUploading(true);
    try {
      await removeProfileImage(token, profile.id);
      setProfile((p) => (p ? { ...p, imageUrl: null } : p));
    } catch (err) {
      setImageError(err instanceof ApiClientError ? err.message : "Remove failed");
    } finally {
      setImageUploading(false);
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

  const availableServices = allServices.filter(
    (s) => !attachedServices.some((a) => a.id === s.id),
  );
  const availableExpertise = allExpertise.filter(
    (e) => !attachedExpertise.some((a) => a.id === e.id),
  );

  return (
    <div className="flex flex-1 flex-col px-4 py-12">
      <div className="max-w-2xl mx-auto w-full space-y-6">
        <h1 className="text-2xl font-semibold">Edit profile</h1>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900"
        >
          <div>
            <label className="block text-sm font-medium mb-1">Profile URL</label>
            <p className="text-sm text-zinc-500 font-mono">/profile/{profile.slug}</p>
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
              rows={4}
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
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
              Back to dashboard
            </Link>
          </div>
        </form>

                {/* Profile Image */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-1">Profile image</h2>
          <p className="text-xs text-zinc-500 mb-4">
            JPG, PNG, WEBP or GIF. Max 5 MB.
          </p>

          <div className="flex items-start gap-4">
            <div className="w-24 h-24 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
              {profile.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.imageUrl}
                  alt={profile.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-semibold text-zinc-400">
                  {profile.displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="profile-image-input"
                className={`inline-block rounded bg-black text-white px-4 py-2 text-sm font-medium cursor-pointer hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 ${
                  imageUploading ? "opacity-50 pointer-events-none" : ""
                }`}
              >
                {imageUploading
                  ? "Uploading…"
                  : profile.imageUrl
                    ? "Replace image"
                    : "Upload image"}
              </label>
              <input
                id="profile-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                disabled={imageUploading}
                className="hidden"
              />

              {profile.imageUrl && (
                <button
                  type="button"
                  onClick={handleImageRemove}
                  disabled={imageUploading}
                  className="text-sm text-red-600 dark:text-red-400 hover:underline disabled:opacity-50 text-left"
                >
                  Remove image
                </button>
              )}

              {imageError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {imageError}
                </p>
              )}
            </div>
          </div>
        </div>

        {enrichError && (
          <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {enrichError}
          </div>
        )}

        {/* Services */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-3">Services</h2>
          <p className="text-xs text-zinc-500 mb-4">What you offer.</p>

          {attachedServices.length > 0 ? (
            <div className="flex flex-wrap gap-2 mb-4">
              {attachedServices.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-sm"
                >
                  {s.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveService(s.id)}
                    disabled={enrichBusy}
                    className="text-zinc-500 hover:text-red-600 disabled:opacity-40"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500 mb-4">No services added yet.</p>
          )}

          <div className="flex gap-2">
            <select
              value={serviceToAdd}
              onChange={(e) => setServiceToAdd(e.target.value)}
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">— Choose a service —</option>
              {availableServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddService}
              disabled={!serviceToAdd || enrichBusy}
              className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Add
            </button>
          </div>
        </div>

        {/* Expertise */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-3">Expertise</h2>
          <p className="text-xs text-zinc-500 mb-4">Your areas of expertise.</p>

          {attachedExpertise.length > 0 ? (
            <div className="flex flex-wrap gap-2 mb-4">
              {attachedExpertise.map((e) => (
                <span
                  key={e.id}
                  className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-sm"
                >
                  {e.name}
                  <button
                    type="button"
                    onClick={() => handleRemoveExpertise(e.id)}
                    disabled={enrichBusy}
                    className="text-zinc-500 hover:text-red-600 disabled:opacity-40"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500 mb-4">No expertise added yet.</p>
          )}

          <div className="flex gap-2">
            <select
              value={expertiseToAdd}
              onChange={(e) => setExpertiseToAdd(e.target.value)}
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">— Choose expertise —</option>
              {availableExpertise.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddExpertise}
              disabled={!expertiseToAdd || enrichBusy}
              className="rounded bg-black text-white px-4 py-2 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              Add
            </button>
          </div>
        </div>

        {/* Awards */}
        <ChildItemSection
          title="Awards"
          description="Awards and honors you have received."
          items={awards}
          busy={enrichBusy}
          onError={setEnrichError}
          onAdd={async (input) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              const created = await addAward(token, profile.id, input);
              setAwards((p) => [created, ...p]);
            } finally {
              setEnrichBusy(false);
            }
          }}
          onRemove={async (id) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              await removeAward(token, profile.id, id);
              setAwards((p) => p.filter((a) => a.id !== id));
            } finally {
              setEnrichBusy(false);
            }
          }}
        />

        {/* Achievements */}
        <ChildItemSection
          title="Achievements"
          description="Milestones you are proud of."
          items={achievements}
          busy={enrichBusy}
          onError={setEnrichError}
          onAdd={async (input) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              const created = await addAchievement(token, profile.id, input);
              setAchievements((p) => [created, ...p]);
            } finally {
              setEnrichBusy(false);
            }
          }}
          onRemove={async (id) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              await removeAchievement(token, profile.id, id);
              setAchievements((p) => p.filter((a) => a.id !== id));
            } finally {
              setEnrichBusy(false);
            }
          }}
        />

        {/* Projects */}
        <ChildItemSection
          title="Projects"
          description="Portfolio of your work."
          items={projects}
          includeLink
          busy={enrichBusy}
          onError={setEnrichError}
          onAdd={async (input) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              const created = await addProject(token, profile.id, input);
              setProjects((p) => [created, ...p]);
            } finally {
              setEnrichBusy(false);
            }
          }}
          onRemove={async (id) => {
            if (!token || !profile) return;
            setEnrichBusy(true);
            try {
              await removeProject(token, profile.id, id);
              setProjects((p) => p.filter((a) => a.id !== id));
            } finally {
              setEnrichBusy(false);
            }
          }}
        />

        {/* Media Gallery */}
        {token && (
          <MediaGallery
            profileId={profile.id}
            token={token}
            items={media}
            onItemsChange={setMedia}
          />
        )}

        {/* Protected Contact */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
          <h2 className="font-semibold mb-1">Contact details</h2>
          <p className="text-xs text-zinc-500 mb-4">
            These are shown only to customers who spend credits to unlock them.
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="cPhone">
                Phone
              </label>
              <input
                id="cPhone"
                type="tel"
                maxLength={30}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="cWhatsapp">
                WhatsApp
              </label>
              <input
                id="cWhatsapp"
                type="tel"
                maxLength={30}
                value={contactWhatsapp}
                onChange={(e) => setContactWhatsapp(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="cEmail">
                Contact email
              </label>
              <input
                id="cEmail"
                type="email"
                maxLength={200}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contact@example.com"
                className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            {contactError && (
              <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300">
                {contactError}
              </div>
            )}
            {contactSuccess && (
              <div className="rounded bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-3 py-2 text-sm text-green-700 dark:text-green-300">
                {contactSuccess}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveContact}
              disabled={contactSaving}
              className="rounded bg-black text-white px-5 py-2 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {contactSaving ? "Saving…" : contact ? "Update contact" : "Save contact"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}