"use client";

import { useState, FormEvent } from "react";
import { ApiClientError } from "../lib/api";

export interface ChildItemDisplay {
  id: string;
  title: string;
  description: string | null;
  link?: string | null;
  createdAt: string;
}

interface Props {
  title: string;
  description: string;
  items: ChildItemDisplay[];
  includeLink?: boolean;
  busy: boolean;
  onAdd: (input: { title: string; description?: string; link?: string }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function ChildItemSection({
  title,
  description,
  items,
  includeLink = false,
  busy,
  onAdd,
  onRemove,
  onError,
}: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newLink, setNewLink] = useState("");

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      await onAdd({
        title: newTitle,
        description: newDesc || undefined,
        link: includeLink ? newLink || undefined : undefined,
      });
      setNewTitle("");
      setNewDesc("");
      setNewLink("");
      setFormOpen(false);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : `Could not add ${title.toLowerCase()}`);
    }
  };

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-6 bg-white dark:bg-zinc-900">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-zinc-500 mt-0.5">{description}</p>
        </div>
        {!formOpen && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="rounded bg-black text-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            + Add
          </button>
        )}
      </div>

      {items.length === 0 && !formOpen && (
        <p className="text-sm text-zinc-500">None added yet.</p>
      )}

      {items.length > 0 && (
        <ul className="space-y-2 mb-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 rounded border border-zinc-200 dark:border-zinc-800 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm">{item.title}</p>
                {item.description && (
                  <p className="text-xs text-zinc-500 mt-0.5">{item.description}</p>
                )}
                {item.link && (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline break-all"
                  >
                    {item.link}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                disabled={busy}
                className="text-zinc-400 hover:text-red-600 disabled:opacity-40 text-lg leading-none shrink-0"
                aria-label={`Remove ${item.title}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {formOpen && (
        <form onSubmit={handleAdd} className="space-y-2 rounded border border-zinc-300 dark:border-zinc-700 p-3 bg-zinc-50 dark:bg-zinc-950">
          <input
            type="text"
            required
            maxLength={200}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Title (required)"
            className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
          />
          <textarea
            rows={2}
            maxLength={1000}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Description (optional)"
            className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
          />
          {includeLink && (
            <input
              type="url"
              maxLength={500}
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder="Link (optional, https://...)"
              className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          )}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy || !newTitle.trim()}
              className="rounded bg-black text-white px-4 py-1.5 text-xs font-medium hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {busy ? "Adding…" : "Add"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setNewTitle("");
                setNewDesc("");
                setNewLink("");
              }}
              className="rounded border border-zinc-300 dark:border-zinc-700 px-4 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}