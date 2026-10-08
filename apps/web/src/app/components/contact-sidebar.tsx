"use client";

import Link from "next/link";
import { Mail, MessageCircle, Phone, Lock, Loader2 } from "lucide-react";
import type { UnlockedContact } from "../lib/credit";

interface ContactSidebarProps {
  isOwnProfile: boolean;
  hasProtectedContact: boolean;
  unlockedContact: UnlockedContact | null;
  unlockBusy: boolean;
  unlockError: string | null;
  isAuthenticated: boolean;
  onUnlock: () => void;
}

export function ContactSidebar({
  isOwnProfile,
  hasProtectedContact,
  unlockedContact,
  unlockBusy,
  unlockError,
  isAuthenticated,
  onUnlock,
}: ContactSidebarProps) {
  return (
    <div className="lg:sticky lg:top-20 space-y-4">
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--gradient-1)] to-[var(--gradient-2)] flex items-center justify-center">
            <Phone className="h-4 w-4 text-white" />
          </div>
          <h2 className="font-semibold">Contact</h2>
        </div>

        {isOwnProfile ? (
          <div className="text-sm text-muted-foreground">
            This is your profile. Manage contact details in{" "}
            <Link href="/profile/edit" className="text-foreground underline underline-offset-4">
              edit profile
            </Link>
            .
          </div>
        ) : !hasProtectedContact ? (
          <p className="text-sm text-muted-foreground">
            This profile has no contact details published.
          </p>
        ) : unlockedContact ? (
          <div className="space-y-3">
            <p className="text-xs text-success font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
              Unlocked
            </p>
            <ul className="space-y-2.5 text-sm">
              {unlockedContact.contact.phone && (
                <li>
                  <a
                    href={`tel:${unlockedContact.contact.phone}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-accent transition-colors group"
                  >
                    <Phone className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    <span className="truncate font-medium">
                      {unlockedContact.contact.phone}
                    </span>
                  </a>
                </li>
              )}
              {unlockedContact.contact.whatsapp && (
                <li>
                  <a
                    href={`https://wa.me/${unlockedContact.contact.whatsapp.replace(/[^\d]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-accent transition-colors group"
                  >
                    <MessageCircle className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    <span className="truncate font-medium">
                      {unlockedContact.contact.whatsapp}
                    </span>
                  </a>
                </li>
              )}
              {unlockedContact.contact.email && (
                <li>
                  <a
                    href={`mailto:${unlockedContact.contact.email}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-accent transition-colors group"
                  >
                    <Mail className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    <span className="truncate font-medium">
                      {unlockedContact.contact.email}
                    </span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative rounded-lg border border-dashed border-border bg-muted/40 p-4 text-center">
              <Lock className="h-5 w-5 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                Contact details are protected
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Spend 1 credit to view
              </p>
            </div>

            {unlockError && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-sm text-destructive">
                {unlockError}
              </div>
            )}

            <button
              onClick={onUnlock}
              disabled={unlockBusy}
              className="w-full h-11 rounded-lg bg-gradient-to-r from-[var(--gradient-1)] to-[var(--gradient-2)] text-white text-sm font-medium hover:brightness-110 disabled:opacity-50 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              {unlockBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Unlocking…
                </>
              ) : isAuthenticated ? (
                <>
                  <Lock className="h-4 w-4" />
                  Unlock contact · 1 credit
                </>
              ) : (
                "Sign in to unlock"
              )}
            </button>
          </div>
        )}
      </div>

      {/* Report hint */}
      {!isOwnProfile && (
        <p className="text-xs text-muted-foreground text-center px-4">
          Report inaccurate profiles to{" "}
          <span className="text-foreground/70">support@artistplatform.local</span>
        </p>
      )}
    </div>
  );
}