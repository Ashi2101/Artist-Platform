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
  type Profile,
  type ProfileVisibility,
  type AwardItem,
  type AchievementItem,
  type ProjectItem,
} from "../../lib/profile";
import { listServices, listExpertise, type MasterItem } from "../../lib/master";
import { ApiClientError } from "../../lib/api";
import { ChildItemSection } from "../../components/ChildItemSection";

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

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
      return;
    }
    if (!token || !user) return;
    setLoading(true);
    Promise.all([
      getMyProfile(token),
      listServices(),
      listExpertise(),
    ])
      .then(async ([p, svcs, exp]) => {
        setProfile(p);
        setDisplayName(p.displayName);
        setBio(p.bio ?? "");
        setVisibility(p.visibility);
        setAllServices(svcs.items);
        setAllExpertise(exp.items);

        const details = await getProfileDetailsFullBySlug(p.slug);
        setAttachedServices(details.services);
        setAttachedExpertise(details.expertise);
        setAwards(details.awards);
        setAchievements(details.achievements);
        setProjects(details.projects);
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

  if (isLoading || loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-zinc-500">Loading...</p>
      </div>
    );
  }

  if (!profile) return null;

  const availableServices = allServices.filter((s) => !attachedServices.some((a) => a.id === s.id));
  const availableExpertise = allExpertise.filter((e) => !attachedExpertise.some((a) => a.id === e.id));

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
            <label className="block text-sm font-medium mb-1" htmlFor="displayName">Display name</label>
            <input
              id="displayName" type="text" required minLength={2} maxLength={100}
              value={displayName} onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="bio">Bio</label>
            <textarea
              id="bio" rows={4} maxLength={2000}
              value={bio} onChange={(e) => setBio(e.target.value)}
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="visibility">Visibility</label>
            <select
              id="visibility" value={visibility}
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
              type="submit" disabled={submitting}
              className="rounded bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {submitting ? "Saving…" : "Save changes"}
            </button>
            <Link href="/dashboard" className="rounded border border-zinc-300 dark:border-zinc-700 px-5 py-2.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
              Back to dashboard
            </Link>
          </div>
        </form>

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
                <span key={s.id} className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-sm">
                  {s.name}
                  <button type="button" onClick={() => handleRemoveService(s.id)} disabled={enrichBusy} className="text-zinc-500 hover:text-red-600 disabled:opacity-40">×</button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500 mb-4">No services added yet.</p>
          )}

          <div className="flex gap-2">
            <select
              value={serviceToAdd} onChange={(e) => setServiceToAdd(e.target.value)}
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">— Choose a service —</option>
              {availableServices.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button" onClick={handleAddService} disabled={!serviceToAdd || enrichBusy}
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
                <span key={e.id} className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-sm">
                  {e.name}
                  <button type="button" onClick={() => handleRemoveExpertise(e.id)} disabled={enrichBusy} className="text-zinc-500 hover:text-red-600 disabled:opacity-40">×</button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500 mb-4">No expertise added yet.</p>
          )}

          <div className="flex gap-2">
            <select
              value={expertiseToAdd} onChange={(e) => setExpertiseToAdd(e.target.value)}
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">— Choose expertise —</option>
              {availableExpertise.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
            <button
              type="button" onClick={handleAddExpertise} disabled={!expertiseToAdd || enrichBusy}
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
      </div>
    </div>
  );
}