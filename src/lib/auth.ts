import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getLocalUserFromToken } from "./auth-store";
import type { AuthProviderKind, AuthUser } from "./auth-types";
import { isSupabaseConfigured } from "./supabase";

export const LOCAL_SESSION_COOKIE = "br_session";
export const SUPABASE_ACCESS_COOKIE = "br_access_token";
export const SUPABASE_REFRESH_COOKIE = "br_refresh_token";

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function getAuthProviderKind(): AuthProviderKind {
  return isSupabaseConfigured() && getAnonSupabaseClient() ? "supabase" : "local";
}

/**
 * Anon-key Supabase client for Auth operations (never uses service-role key).
 */
export function getAnonSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  if (url.includes("your-project-ref") || anonKey.includes("your_supabase_")) {
    return null;
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * User-scoped Supabase client carrying the authenticated user's JWT so
 * PostgreSQL Row Level Security (auth.uid() = owner_id) is enforced natively.
 */
export function getUserScopedSupabaseClient(accessToken: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey || !accessToken) return null;
  if (url.includes("your-project-ref") || anonKey.includes("your_supabase_")) {
    return null;
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function setLocalSessionCookie(
  res: NextResponse,
  token: string,
  maxAgeSeconds: number
): void {
  res.cookies.set(LOCAL_SESSION_COOKIE, token, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: maxAgeSeconds,
  });
}

export function setSupabaseAuthCookies(
  res: NextResponse,
  accessToken: string,
  refreshToken: string,
  expiresInSeconds = 3600
): void {
  res.cookies.set(SUPABASE_ACCESS_COOKIE, accessToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: Math.max(60, expiresInSeconds),
  });
  res.cookies.set(SUPABASE_REFRESH_COOKIE, refreshToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(LOCAL_SESSION_COOKIE, "", { ...BASE_COOKIE_OPTIONS, maxAge: 0 });
  res.cookies.set(SUPABASE_ACCESS_COOKIE, "", { ...BASE_COOKIE_OPTIONS, maxAge: 0 });
  res.cookies.set(SUPABASE_REFRESH_COOKIE, "", { ...BASE_COOKIE_OPTIONS, maxAge: 0 });
}

export function mapSupabaseUser(user: {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const metaName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  const fallbackName = (user.email || "Designer").split("@")[0] || "Designer";
  return {
    id: user.id,
    fullName: metaName || fallbackName,
    email: user.email || "",
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    provider: "supabase",
    createdAt: user.created_at || new Date().toISOString(),
  };
}

export interface VerifiedSession {
  user: AuthUser;
  accessToken: string | null;
  refreshedSession?: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
}

/**
 * Verifies the active session strictly on the server from HttpOnly cookies.
 * Handles transparent Supabase refresh token rotation if access token expired.
 */
export async function getServerSession(): Promise<VerifiedSession | null> {
  const cookieStore = await cookies();
  const provider = getAuthProviderKind();

  if (provider === "supabase") {
    const supabase = getAnonSupabaseClient();
    if (!supabase) return null;

    const accessToken = cookieStore.get(SUPABASE_ACCESS_COOKIE)?.value;
    const refreshToken = cookieStore.get(SUPABASE_REFRESH_COOKIE)?.value;

    if (accessToken) {
      const { data, error } = await supabase.auth.getUser(accessToken);
      if (!error && data.user) {
        return {
          user: mapSupabaseUser(data.user),
          accessToken,
        };
      }
    }

    if (refreshToken) {
      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: refreshToken,
      });
      if (!error && data.session && data.user) {
        return {
          user: mapSupabaseUser(data.user),
          accessToken: data.session.access_token,
          refreshedSession: {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresIn: data.session.expires_in ?? 3600,
          },
        };
      }
    }

    return null;
  }

  const localToken = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  const user = getLocalUserFromToken(localToken);
  if (!user) return null;

  return { user, accessToken: null };
}

export function attachRefreshedSessionCookies(
  res: NextResponse,
  session: VerifiedSession | null
): NextResponse {
  if (session?.refreshedSession) {
    setSupabaseAuthCookies(
      res,
      session.refreshedSession.accessToken,
      session.refreshedSession.refreshToken,
      session.refreshedSession.expiresIn
    );
  }
  return res;
}

export function getAppOrigin(req: Request): string {
  const envOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envOrigin && (envOrigin.startsWith("https://") || envOrigin.startsWith("http://localhost"))) {
    return envOrigin.replace(/\/$/, "");
  }
  try {
    const url = new URL(req.url);
    return url.origin;
  } catch {
    return "http://localhost:3000";
  }
}
