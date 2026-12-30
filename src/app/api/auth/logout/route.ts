import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearAuthCookies,
  getAnonSupabaseClient,
  getAuthProviderKind,
  LOCAL_SESSION_COOKIE,
  SUPABASE_ACCESS_COOKIE,
} from "@/lib/auth";
import { revokeLocalSessionToken } from "@/lib/auth-store";

export const runtime = "nodejs";

export async function POST() {
  const cookieStore = await cookies();
  const provider = getAuthProviderKind();

  if (provider === "supabase") {
    const token = cookieStore.get(SUPABASE_ACCESS_COOKIE)?.value;
    const supabase = getAnonSupabaseClient();
    if (supabase && token) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Proceed clearing cookies regardless
      }
    }
  } else {
    revokeLocalSessionToken(cookieStore.get(LOCAL_SESSION_COOKIE)?.value);
  }

  const res = NextResponse.json({ success: true });
  clearAuthCookies(res);
  return res;
}
