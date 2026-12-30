"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AuthProviderKind, AuthUser } from "@/lib/auth-types";
import { setActiveStorageUser } from "@/lib/storage";
import { AuthGateModal } from "./AuthGateModal";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  provider: AuthProviderKind;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  openAuthModal: (targetPath?: string, label?: string, mode?: "login" | "register") => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PROTECTED_PREFIXES = ["/dashboard", "/history", "/briefs", "/account", "/analyze"];
const GATED_LINK_PREFIXES = ["/dashboard", "/history", "/briefs", "/account", "/analyze", "/about"];

function isPathInPrefixes(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [provider, setProvider] = useState<AuthProviderKind>("local");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const [gateOpen, setGateOpen] = useState(false);
  const [gateTarget, setGateTarget] = useState("/dashboard");
  const [gateLabel, setGateLabel] = useState<string | undefined>(undefined);
  const [gateMode, setGateMode] = useState<"login" | "register">("login");

  const openAuthModal = useCallback(
    (targetPath = "/dashboard", label?: string, mode: "login" | "register" = "login") => {
      setGateTarget(targetPath);
      setGateLabel(label);
      setGateMode(mode);
      setGateOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setGateOpen(false);
  }, []);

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

  // Global click gate: if signed out, clicking ANY app option pops up the
  // Login-first modal instead of navigating directly to the option.
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (user) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("http")) {
        return;
      }

      try {
        const parsed = new URL(rawHref, window.location.origin);
        if (parsed.origin !== window.location.origin) return;
        if (!isPathInPrefixes(parsed.pathname, GATED_LINK_PREFIXES)) return;

        e.preventDefault();
        e.stopPropagation();
        const labelText = anchor.textContent?.replace(/\s+/g, " ").trim().slice(0, 48);
        openAuthModal(`${parsed.pathname}${parsed.search}`, labelText || undefined, "login");
      } catch {
        // Ignore invalid URLs
      }
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, [user, openAuthModal]);

  const onProtectedRoute = isPathInPrefixes(pathname, PROTECTED_PREFIXES);

  // Reset loggingOut flag once we leave protected routes after sign-out
  useEffect(() => {
    if (loggingOut && !onProtectedRoute) {
      setLoggingOut(false);
    }
  }, [loggingOut, onProtectedRoute]);

  // If middleware allowed a request with a stale/expired cookie, force login modal
  useEffect(() => {
    if (loading || loggingOut) return;
    if (onProtectedRoute && !user) {
      openAuthModal(pathname, undefined, "login");
    }
  }, [loading, loggingOut, onProtectedRoute, user, pathname, openAuthModal]);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local client state even if network is interrupted
    }
    setUser(null);
    setActiveStorageUser(null);
    setGateOpen(false);
    router.push("/");
    router.refresh();
  }, [router]);

  const handleAuthenticated = useCallback(async () => {
    setLoggingOut(false);
    await refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{ user, loading, provider, refreshUser, logout, openAuthModal, closeAuthModal }}
    >
      {children}
      <AuthGateModal
        open={gateOpen || (!loading && !loggingOut && onProtectedRoute && !user)}
        targetPath={gateTarget}
        targetLabel={gateLabel}
        initialMode={gateMode}
        forced={!loading && !loggingOut && onProtectedRoute && !user}
        onClose={closeAuthModal}
        onAuthenticated={handleAuthenticated}
      />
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
