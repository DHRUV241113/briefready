import { NextRequest, NextResponse } from "next/server";
import { getAnonSupabaseClient, setSupabaseAuthCookies } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  const supabase = getAnonSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login?error=auth_unavailable", req.url));
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.session) {
      const target = type === "recovery" ? "/reset-password" : "/dashboard";
      const res = NextResponse.redirect(new URL(target, req.url));
      setSupabaseAuthCookies(
        res,
        data.session.access_token,
        data.session.refresh_token,
        data.session.expires_in ?? 3600
      );
      return res;
    }
  }

  if (tokenHash && (type === "signup" || type === "email" || type === "recovery")) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      if (type === "recovery" && data.session) {
        const res = NextResponse.redirect(new URL("/reset-password", req.url));
        setSupabaseAuthCookies(
          res,
          data.session.access_token,
          data.session.refresh_token,
          data.session.expires_in ?? 3600
        );
        return res;
      }
      return NextResponse.redirect(new URL("/login?verified=1", req.url));
    }
  }

  const failTarget = type === "recovery" ? "/reset-password?expired=1" : "/verify-email?expired=1";
  return NextResponse.redirect(new URL(failTarget, req.url));
}
