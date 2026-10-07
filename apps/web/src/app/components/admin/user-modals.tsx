"use client";

import { useState, FormEvent } from "react";
import { Loader2, X, Trash2, KeyRound, Coins, Pencil } from "lucide-react";
import { toast } from "sonner";
import {
  updateAdminUser,
  deleteAdminUser,
  resetAdminUserPassword,
  adjustAdminUserCredits,
  type AdminUserDetail,
  type AdminRole,
} from "../../lib/admin";
import { ApiClientError } from "../../lib/api";
import { Button } from "../ui/button";
import { Input, Textarea } from "../ui/input";

// ============== EDIT MODAL ==============

interface EditProps {
  token: string;
  user: AdminUserDetail;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export function EditUserModal({ token, user, open, onClose, onUpdated }: EditProps) {
  const [email, setEmail] = useState(user.email);
  const [name, setName] = useState(user.name ?? "");
  const [role, setRole] = useState<AdminRole>(user.role);
  const [status, setStatus] = useState(user.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await updateAdminUser(token, user.id, { email, name, role, status });
      toast.success("User updated");
      onUpdated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
              <Pencil className="h-4 w-4" />
            </div>
            <h3 className="font-semibold">Edit user</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Name</label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="CUSTOMER">Customer</option>
              <option value="PROFILE_OWNER">Profile Owner</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-11 rounded-lg border border-input bg-background px-3 text-sm"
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
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============== CREDITS MODAL ==============

interface CreditsProps {
  token: string;
  user: AdminUserDetail;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export function CreditsModal({ token, user, open, onClose, onUpdated }: CreditsProps) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const numericAmount = Number(amount);
  const isGrant = !Number.isNaN(numericAmount) && numericAmount > 0;
  const isDeduct = !Number.isNaN(numericAmount) && numericAmount < 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!numericAmount) return;
    setError(null);
    setBusy(true);
    try {
      await adjustAdminUserCredits(token, user.id, {
        amount: numericAmount,
        reason: reason || undefined,
      });
      toast.success(
        isGrant ? "Credits granted" : "Credits deducted",
      );
      onUpdated();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Adjust failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full shadow-xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-warning/20 flex items-center justify-center">
              <Coins className="h-4 w-4 text-warning" />
            </div>
            <h3 className="font-semibold">Adjust credits</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-lg bg-muted/40 border border-border p-3 text-sm">
            <p className="text-muted-foreground">
              Current balance:{" "}
              <span className="font-semibold text-foreground">
                {user.creditBalance} credits
              </span>
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Amount</label>
            <Input
              type="number"
              required
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 50 to grant, -20 to deduct"
              className="h-11"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Positive = grant, Negative = deduct. Max ±10000.
            </p>
          </div>

          {amount && (
            <div
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                isGrant
                  ? "border-success/30 bg-success/5 text-success"
                  : isDeduct
                    ? "border-destructive/30 bg-destructive/5 text-destructive"
                    : "border-border bg-muted/40 text-muted-foreground"
              }`}
            >
              {isGrant && `+${numericAmount} credits will be granted`}
              {isDeduct && `${numericAmount} credits will be deducted`}
              {!isGrant && !isDeduct && "Enter a non-zero amount"}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-2">Reason (optional)</label>
            <Textarea
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why are you adjusting credits?"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !numericAmount}
              className={
                isDeduct
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : ""
              }
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isDeduct ? (
                "Deduct credits"
              ) : (
                "Grant credits"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============== RESET PASSWORD MODAL ==============

interface ResetProps {
  token: string;
  userId: string;
  open: boolean;
  onClose: () => void;
}

export function ResetPasswordModal({ token, userId, open, onClose }: ResetProps) {
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await resetAdminUserPassword(token, userId, newPassword);
      toast.success("Password reset successfully");
      setNewPassword("");
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full shadow-xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
              <KeyRound className="h-4 w-4" />
            </div>
            <h3 className="font-semibold">Reset password</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">New password</label>
            <Input
              type="text"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Share the new password with the user manually.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reset password"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============== DELETE MODAL ==============

interface DeleteProps {
  token: string;
  userId: string;
  userEmail: string;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteUserModal({
  token,
  userId,
  userEmail,
  open,
  onClose,
  onDeleted,
}: DeleteProps) {
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const confirmed = confirmText === "DELETE";

  const handleDelete = async () => {
    if (!confirmed) return;
    setError(null);
    setBusy(true);
    try {
      await deleteAdminUser(token, userId);
      toast.success("User deleted");
      onDeleted();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full shadow-xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-destructive/15 flex items-center justify-center">
              <Trash2 className="h-4 w-4 text-destructive" />
            </div>
            <h3 className="font-semibold text-destructive">Delete user</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p className="font-medium text-destructive mb-1">
              This action cannot be undone.
            </p>
            <p className="text-muted-foreground">
              All data belonging to{" "}
              <span className="font-mono text-foreground">{userEmail}</span>{" "}
              will be permanently deleted: profile, subscriptions, payments,
              credits history, and unlocks.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Type <span className="font-mono text-destructive">DELETE</span> to
              confirm
            </label>
            <Input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="h-11 font-mono"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              disabled={busy || !confirmed}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Delete permanently"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}