"use client";

import { useRef, useState } from "react";
import { ApiClientError } from "../lib/api";
import {
  uploadMediaImage,
  uploadMediaDocument,
  deleteMedia,
  type MediaItem,
} from "../lib/media";

interface Props {
  profileId: string;
  token: string;
  items: MediaItem[];
  onItemsChange: (items: MediaItem[]) => void;
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaGallery({ profileId, token, items, onItemsChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (file: File, kind: "image" | "document") => {
    setError(null);
    setBusy(true);
    try {
      const created =
        kind === "image"
          ? await uploadMediaImage(token, profileId, file)
          : await uploadMediaDocument(token, profileId, file);
      onItemsChange([created, ...items]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleUpload(file, "image");
    e.target.value = "";
  };

  const handleDocChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleUpload(file, "document");
    e.target.value = "";
  };

  const handleDelete = async (mediaId: string) => {
    if (!confirm("Delete this file?")) return;
    setError(null);
    setBusy(true);
    try {
      await deleteMedia(token, profileId, mediaId);
      onItemsChange(items.filter((m) => m.id !== mediaId));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const images = items.filter((m) => m.category === "image");
  const documents = items.filter((m) => m.category === "document");

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-3 mb-1">
        <div>
          <h2 className="font-semibold">Portfolio & files</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Images (JPG/PNG/WEBP/GIF, max 5 MB) and PDFs (max 10 MB).
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <label
            className={`rounded bg-black text-white px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 ${
              busy ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            + Image
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageChange}
              disabled={busy}
              className="hidden"
            />
          </label>
          <label
            className={`rounded border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
              busy ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            + PDF
            <input
              ref={docInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleDocChange}
              disabled={busy}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="rounded bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300 mt-3">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-zinc-500 mt-4">No files uploaded yet.</p>
      ) : (
        <>
          {images.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-zinc-500 mb-2">
                Images ({images.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {images.map((m) => (
                  <div
                    key={m.id}
                    className="relative group rounded border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.url}
                      alt={m.fileName}
                      className="w-full aspect-square object-cover"
                    />
                    <div className="p-2">
                      <p className="text-xs truncate" title={m.fileName}>
                        {m.fileName}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {formatBytes(m.fileSize)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id)}
                      disabled={busy}
                      className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 disabled:opacity-40"
                      aria-label={`Delete ${m.fileName}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {documents.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-medium text-zinc-500 mb-2">
                Documents ({documents.length})
              </p>
              <ul className="space-y-2">
                {documents.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded border border-zinc-200 dark:border-zinc-800 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-lg shrink-0">📄</span>
                      <div className="min-w-0">
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium hover:underline truncate block"
                        >
                          {m.fileName}
                        </a>
                        <p className="text-[10px] text-zinc-500">
                          {formatBytes(m.fileSize)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id)}
                      disabled={busy}
                      className="text-zinc-400 hover:text-red-600 disabled:opacity-40 text-lg leading-none shrink-0"
                      aria-label={`Delete ${m.fileName}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}