import { NextRequest, NextResponse } from "next/server";
import {
  attachRefreshedSessionCookies,
  getAuthProviderKind,
  getServerSession,
  getUserScopedSupabaseClient,
  mapSupabaseUser,
  setLocalSessionCookie,
} from "@/lib/auth";
import { changeLocalUserPassword, updateLocalUserProfile } from "@/lib/auth-store";
import { ChangePasswordSchema, UpdateProfileSchema } from "@/lib/auth-types";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest) {
  const sizeErr = checkContentLength(req, 8_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "auth:profile", 20, 60_000);
  if (rateErr) return rateErr;

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const payload = body as { action?: string };
  const provider = getAuthProviderKind();

  if (payload?.action === "password") {
    const parsedPw = ChangePasswordSchema.safeParse(body);
    if (!parsedPw.success) {
      return NextResponse.json(
        { error: parsedPw.error.issues[0]?.message || "Invalid password input." },
        { status: 400 }
      );
    }

    if (provider === "supabase" && session.accessToken) {
      const supabase = getUserScopedSupabaseClient(session.accessToken);
      if (!supabase) {
        return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
      }
      // Re-verify current password before allowing password change
      const { error: checkErr } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password: parsedPw.data.currentPassword,
      });
      if (checkErr) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
      const { error } = await supabase.auth.updateUser({
        password: parsedPw.data.newPassword,
      });
      if (error) {
        return NextResponse.json(
          { error: sanitizePublicError("auth:change_pw", error, "Unable to change password.") },
          { status: 400 }
        );
      }
      return attachRefreshedSessionCookies(
        NextResponse.json({ success: true, message: "Password updated successfully." }),
        session
      );
    }

    const result = changeLocalUserPassword(
      session.user.id,
      parsedPw.data.currentPassword,
      parsedPw.data.newPassword
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    const res = NextResponse.json({ success: true, message: "Password updated successfully." });
    setLocalSessionCookie(res, result.sessionToken, result.maxAgeSeconds);
    return res;
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile details." },
      { status: 400 }
    );
  }

  if (provider === "supabase" && session.accessToken) {
    const supabase = getUserScopedSupabaseClient(session.accessToken);
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }
    const { data, error } = await supabase.auth.updateUser({
      data: { full_name: parsed.data.fullName },
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: sanitizePublicError("auth:profile", error, "Unable to update profile.") },
        { status: 400 }
      );
    }

    // Best-effort sync to public.profiles table
    await supabase
      .from("profiles")
      .upsert({
        id: data.user.id,
        full_name: parsed.data.fullName,
        email: data.user.email || session.user.email,
        updated_at: new Date().toISOString(),
      });

    return attachRefreshedSessionCookies(
      NextResponse.json({ user: mapSupabaseUser(data.user), message: "Profile updated." }),
      session
    );
  }

  const updated = updateLocalUserProfile(session.user.id, parsed.data.fullName);
  if (!updated.ok) {
    return NextResponse.json({ error: updated.error }, { status: 404 });
  }
  return NextResponse.json({ user: updated.user, message: "Profile updated." });
}
