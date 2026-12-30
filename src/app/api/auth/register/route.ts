import { NextRequest, NextResponse } from "next/server";
import {
  getAnonSupabaseClient,
  getAppOrigin,
  getAuthProviderKind,
  mapSupabaseUser,
  setLocalSessionCookie,
  setSupabaseAuthCookies,
} from "@/lib/auth";
import { registerLocalUser } from "@/lib/auth-store";
import { RegisterSchema } from "@/lib/auth-types";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 16_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "auth:register", 10, 60_000);
  if (rateErr) return rateErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check your registration details." },
      { status: 400 }
    );
  }

  const { fullName, email, password } = parsed.data;
  const provider = getAuthProviderKind();

  if (provider === "supabase") {
    const supabase = getAnonSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }

    const origin = getAppOrigin(req);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${origin}/api/auth/callback?type=signup`,
        },
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("already registered") || msg.includes("already exists")) {
          return NextResponse.json(
            { error: "An account with this email address already exists. Please sign in instead." },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: sanitizePublicError("auth:register", error, "Unable to create account. Please try again.") },
          { status: 400 }
        );
      }

      if (!data.user) {
        return NextResponse.json({ error: "Unable to create account." }, { status: 400 });
      }

      // Supabase returns empty identities array when email already exists with confirmation enabled
      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return NextResponse.json(
          { error: "An account with this email address already exists. Please sign in instead." },
          { status: 409 }
        );
      }

      const requiresVerification = !data.session;
      const res = NextResponse.json({
        user: mapSupabaseUser(data.user),
        provider: "supabase",
        requiresEmailVerification: requiresVerification,
        message: requiresVerification
          ? "Account created! Please check your email inbox and click the verification link before signing in."
          : "Account created successfully.",
      });

      if (data.session) {
        setSupabaseAuthCookies(
          res,
          data.session.access_token,
          data.session.refresh_token,
          data.session.expires_in ?? 3600
        );
      }
      return res;
    } catch (err) {
      return NextResponse.json(
        { error: sanitizePublicError("auth:register", err, "Unable to register right now.") },
        { status: 500 }
      );
    }
  }

  // Local cryptographic auth fallback (when Supabase is not yet configured)
  const requireVerify = process.env.AUTH_REQUIRE_EMAIL_VERIFICATION === "true";
  const result = registerLocalUser({
    fullName,
    email,
    password,
    requireEmailVerification: requireVerify,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const origin = getAppOrigin(req);
  const verifyPreviewUrl =
    requireVerify && result.verificationToken && process.env.NODE_ENV !== "production"
      ? `${origin}/verify-email?token=${encodeURIComponent(result.verificationToken)}`
      : undefined;

  const res = NextResponse.json({
    user: result.user,
    provider: "local",
    requiresEmailVerification: requireVerify,
    ...(verifyPreviewUrl ? { devVerificationLink: verifyPreviewUrl } : {}),
    message: requireVerify
      ? "Account created! Please verify your email address before signing in."
      : "Account created successfully. You are now signed in.",
  });

  if (result.sessionToken) {
    setLocalSessionCookie(res, result.sessionToken, result.maxAgeSeconds);
  }
  return res;
}
