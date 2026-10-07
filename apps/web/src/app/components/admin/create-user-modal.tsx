"use client";

import { useState, FormEvent } from "react";
import { Loader2, X, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createAdminUser, type AdminRole } from "../../lib/admin";
import { ApiClientError } from "../../lib/api";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

interface Props {
  token: string;
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateUserModal({ token, open, onClose, onCreated }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AdminRole>("CUSTOMER");
  const [status, setStatus] = useState("active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => {
    setEmail("");
    setPassword("");
    setName("");
    setRole("CUSTOMER");
    setStatus("active");
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createAdminUser(token, {
        email,
        password,
        name: name || undefined,
        role,
        status,
      });
      toast.success("User created");
      reset();
      onCreated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
              <UserPlus className="h-4 w-4 text-white" />
            </div>
            <h3 className="font-semibold">Create user</h3>
          </div>
          <button
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="cu-email">
              Email <span className="text-destructive">*</span>
            </label>
            <Input
              id="cu-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="h-11"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="cu-pass">
              Password <span className="text-destructive">*</span>
            </label>
            <Input
              id="cu-pass"
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Share with user manually.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="cu-name">
              Name
            </label>
            <Input
              id="cu-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name (optional)"
              className="h-11"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="cu-role">
              Role
            </label>
            <select
              id="cu-role"
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="CUSTOMER">Customer</option>
              <option value="PROFILE_OWNER">Profile Owner</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2" htmlFor="cu-status">
              Status
            </label>
            <select
              id="cu-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating…
                </>
              ) : (
                "Create user"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}