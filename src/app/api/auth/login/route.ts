import { NextRequest, NextResponse } from "next/server";
import {
  getAnonSupabaseClient,
  getAuthProviderKind,
  mapSupabaseUser,
  setLocalSessionCookie,
  setSupabaseAuthCookies,
} from "@/lib/auth";
import { authenticateLocalUser } from "@/lib/auth-store";
import { LoginSchema } from "@/lib/auth-types";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 8_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "auth:login", 15, 60_000);
  if (rateErr) return rateErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please enter valid credentials." },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const provider = getAuthProviderKind();

  if (provider === "supabase") {
    const supabase = getAnonSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("email not confirmed")) {
          return NextResponse.json(
            { error: "Please verify your email address before signing in." },
            { status: 403 }
          );
        }
        return NextResponse.json(
          { error: "Invalid email address or password." },
          { status: 401 }
        );
      }

      if (!data.session || !data.user) {
        return NextResponse.json(
          { error: "Invalid email address or password." },
          { status: 401 }
        );
      }

      const res = NextResponse.json({
        user: mapSupabaseUser(data.user),
        provider: "supabase",
      });
      setSupabaseAuthCookies(
        res,
        data.session.access_token,
        data.session.refresh_token,
        data.session.expires_in ?? 3600
      );
      return res;
    } catch (err) {
      return NextResponse.json(
        { error: sanitizePublicError("auth:login", err, "Unable to sign in right now.") },
        { status: 500 }
      );
    }
  }

  const result = authenticateLocalUser(email, password);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const res = NextResponse.json({
    user: result.user,
    provider: "local",
  });
  setLocalSessionCookie(res, result.sessionToken, result.maxAgeSeconds);
  return res;
}
