"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";
import { NotificationBell } from "./notification-bell";

export function Navbar() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.push("/");
  };

  const navigate = (href: string) => {
    setMobileOpen(false);
    router.push(href);
  };

  const NAV_LINKS = user
    ? [
        { href: "/profiles", label: "Browse" },
        { href: "/pricing", label: "Pricing" },
        { href: "/credits", label: "Credits" },
        { href: "/saved", label: "Saved" },
        ...(user.role === "PROFILE_OWNER" || user.role === "ADMIN"
          ? [{ href: "/analytics", label: "Analytics" }]
          : []),
        ...(user.role === "ADMIN"
          ? [{ href: "/admin", label: "Admin", destructive: true }]
          : []),
      ]
    : [
        { href: "/profiles", label: "Browse" },
        { href: "/pricing", label: "Pricing" },
      ];

  return (
    <nav className="border-b border-border glass sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="font-semibold text-lg tracking-tight hover:opacity-80 transition-opacity shrink-0"
        >
          Artist Platform
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          {isLoading ? (
            <span className="text-muted-foreground text-sm">...</span>
          ) : user ? (
            <>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors",
                    "destructive" in link &&
                      link.destructive &&
                      "text-destructive hover:bg-destructive/10",
                  )}
                >
                  {link.label}
                </Link>
              ))}

              <div className="w-px h-5 bg-border mx-2" />

              <NotificationBell />
              <ThemeToggle />

              <span className="text-sm text-muted-foreground ml-1 mr-2 max-w-[140px] truncate">
                {user.name || user.email}
              </span>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/dashboard")}
              >
                Dashboard
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
                >
                  {link.label}
                </Link>
              ))}

              <ThemeToggle />

              <div className="w-px h-5 bg-border mx-2" />

              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/login")}
              >
                Login
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => router.push("/register")}
              >
                Register
              </Button>
            </>
          )}
        </div>

        {/* Mobile: bell + theme + hamburger */}
        <div className="flex md:hidden items-center gap-1">
          <NotificationBell />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="h-9 w-9 rounded-lg hover:bg-accent flex items-center justify-center transition-colors"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-background">
          <div className="px-4 py-4 space-y-1">
            {isLoading ? (
              <p className="text-muted-foreground text-sm py-2">Loading…</p>
            ) : user ? (
              <>
                {/* User info */}
                <div className="pb-3 mb-3 border-b border-border">
                  <p className="text-xs text-muted-foreground mb-1">
                    Signed in as
                  </p>
                  <p className="font-medium text-sm truncate">
                    {user.name || user.email}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {user.role}
                  </p>
                </div>

                {/* Nav links */}
                {NAV_LINKS.map((link) => (
                  <button
                    key={link.href}
                    onClick={() => navigate(link.href)}
                    className={cn(
                      "w-full text-left px-3 py-3 text-sm font-medium rounded-lg hover:bg-accent transition-colors",
                      "destructive" in link &&
                        link.destructive &&
                        "text-destructive hover:bg-destructive/10",
                    )}
                  >
                    {link.label}
                  </button>
                ))}

                <button
                  onClick={() => navigate("/dashboard")}
                  className="w-full text-left px-3 py-3 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
                >
                  Dashboard
                </button>

                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-3 text-sm font-medium rounded-lg hover:bg-accent transition-colors text-destructive"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                {NAV_LINKS.map((link) => (
                  <button
                    key={link.href}
                    onClick={() => navigate(link.href)}
                    className="w-full text-left px-3 py-3 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
                  >
                    {link.label}
                  </button>
                ))}

                <div className="pt-3 mt-3 border-t border-border space-y-2">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate("/login")}
                  >
                    Login
                  </Button>
                  <Button
                    className="w-full"
                    onClick={() => navigate("/register")}
                  >
                    Register
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}