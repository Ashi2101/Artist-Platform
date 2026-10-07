"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export function Navbar() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <nav className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          href="/"
          className="font-semibold text-lg text-black dark:text-zinc-50"
        >
          Jay Watch
        </Link>
        <div className="flex items-center gap-4 text-sm">
          {isLoading ? (
            <span className="text-zinc-500">...</span>
          ) : user ? (
            <>
              <Link href="/profiles" className="hover:underline">
                Browse
              </Link>
              <Link href="/pricing" className="hover:underline">
                Pricing
              </Link>
              <Link href="/credits" className="hover:underline">
                Credits
              </Link>
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="hover:underline font-medium text-red-600 dark:text-red-400"
                >
                  Admin
                </Link>
              )}
              <span className="text-zinc-600 dark:text-zinc-400">
                {user.name || user.email}{" "}
                <span className="text-xs text-zinc-500">({user.role})</span>
              </span>
              <Link href="/dashboard" className="hover:underline">
                Dashboard
              </Link>
              <button onClick={handleLogout} className="hover:underline">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/profiles" className="hover:underline">
                Browse
              </Link>
              <Link href="/pricing" className="hover:underline">
                Pricing
              </Link>
              <Link href="/login" className="hover:underline">
                Login
              </Link>
              <Link
                href="/register"
                className="rounded bg-black text-white px-3 py-1.5 hover:bg-zinc-800 dark:bg-white dark:text-black"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}