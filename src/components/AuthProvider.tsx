"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AuthProviderKind, AuthUser } from "@/lib/auth-types";
import { setActiveStorageUser } from "@/lib/storage";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  provider: AuthProviderKind;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PROTECTED_PREFIXES = ["/dashboard", "/history", "/briefs", "/account"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [provider, setProvider] = useState<AuthProviderKind>("local");
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setActiveStorageUser(null);
        return null;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: AuthUser | null;
        provider?: AuthProviderKind;
      };
      if (data.provider === "supabase" || data.provider === "local") {
        setProvider(data.provider);
      }
      const nextUser = data.authenticated && data.user ? data.user : null;
      setUser(nextUser);
      setActiveStorageUser(nextUser ? nextUser.id : null);
      return nextUser;
    } catch {
      setUser(null);
      setActiveStorageUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // If middleware allowed a request with a stale/expired cookie, redirect cleanly
  useEffect(() => {
    if (loading) return;
    const isProtected = PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (isProtected && !user) {
      router.replace(`/login?reason=expired&next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local client state even if network is interrupted
    }
    setUser(null);
    setActiveStorageUser(null);
    router.push("/login");
    router.refresh();
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, provider, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
