"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";

export function Navbar() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <nav className="border-b border-border glass sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          href="/"
          className="font-semibold text-lg tracking-tight hover:opacity-80 transition-opacity"
        >
          Jay Watch
        </Link>

        <div className="flex items-center gap-1">
          {isLoading ? (
            <span className="text-muted-foreground text-sm">...</span>
          ) : user ? (
            <>
              <Link
                href="/profiles"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Browse
              </Link>
              <Link
                href="/pricing"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Pricing
              </Link>
              <Link
                href="/credits"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Credits
              </Link>
              <Link
                href="/saved"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Saved
              </Link>
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="px-3 py-2 text-sm font-medium rounded-lg text-destructive hover:bg-destructive/10 transition-colors"
                >
                  Admin
                </Link>
              )}

              <div className="w-px h-5 bg-border mx-2" />

              <ThemeToggle />

              <span className="text-sm text-muted-foreground ml-1 mr-2 hidden sm:inline">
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
              <Link
                href="/profiles"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Browse
              </Link>
              <Link
                href="/pricing"
                className="px-3 py-2 text-sm font-medium rounded-lg hover:bg-accent transition-colors"
              >
                Pricing
              </Link>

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
      </div>
    </nav>
  );
}