"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, ApiClientError } from "../lib/api";

export type UserRole = "PROFILE_OWNER" | "CUSTOMER" | "ADMIN";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  status: string;
  createdAt: string;
}

interface AuthResponse {
  user: AuthUser;
  token: string;
}

interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  role?: "PROFILE_OWNER" | "CUSTOMER";
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

const STORAGE_KEY = "jay_watch_auth";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setIsLoading(false);
      return;
    }
    let parsed: { user: AuthUser; token: string } | null = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      setIsLoading(false);
      return;
    }
    if (!parsed?.token || !parsed.user) {
      window.localStorage.removeItem(STORAGE_KEY);
      setIsLoading(false);
      return;
    }
    const stored = parsed;
    apiRequest<unknown>("/api/auth/me", { token: stored.token })
      .then(() => {
        setUser(stored.user);
        setToken(stored.token);
      })
      .catch(() => {
        window.localStorage.removeItem(STORAGE_KEY);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const persist = useCallback((u: AuthUser, t: string) => {
    setUser(u);
    setToken(t);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: u, token: t }));
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setError(null);
      try {
        const res = await apiRequest<AuthResponse>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        persist(res.user, res.token);
      } catch (err) {
        const msg =
          err instanceof ApiClientError ? err.message : "Login failed";
        setError(msg);
        throw err;
      }
    },
    [persist],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      setError(null);
      try {
        const res = await apiRequest<AuthResponse>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(input),
        });
        persist(res.user, res.token);
      } catch (err) {
        const msg =
          err instanceof ApiClientError ? err.message : "Registration failed";
        setError(msg);
        throw err;
      }
    },
    [persist],
  );

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setError(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, error, login, register, logout, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}