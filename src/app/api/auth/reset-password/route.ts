import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookies,
  getAuthProviderKind,
  getUserScopedSupabaseClient,
  SUPABASE_ACCESS_COOKIE,
} from "@/lib/auth";
import { resetLocalPasswordWithToken } from "@/lib/auth-store";
import { ResetPasswordSchema } from "@/lib/auth-types";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 8_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "auth:reset", 10, 60_000);
  if (rateErr) return rateErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check your new password." },
      { status: 400 }
    );
  }

  const { token, password } = parsed.data;
  const provider = getAuthProviderKind();

  if (provider === "supabase") {
    const cookieStore = await cookies();
    const recoveryToken = token || cookieStore.get(SUPABASE_ACCESS_COOKIE)?.value;
    if (!recoveryToken) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const supabase = getUserScopedSupabaseClient(recoveryToken);
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }

    try {
      const { error: userErr } = await supabase.auth.getUser(recoveryToken);
      if (userErr) {
        return NextResponse.json(
          { error: "This password reset link has expired or is invalid. Please request a new one." },
          { status: 400 }
        );
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        return NextResponse.json(
          { error: sanitizePublicError("auth:reset", error, "Unable to update password. Please request a new reset link.") },
          { status: 400 }
        );
      }

      const res = NextResponse.json({
        success: true,
        message: "Password updated successfully. You can now sign in with your new password.",
      });
      clearAuthCookies(res);
      return res;
    } catch (err) {
      return NextResponse.json(
        { error: sanitizePublicError("auth:reset", err, "Unable to reset password.") },
        { status: 500 }
      );
    }
  }

  if (!token) {
    return NextResponse.json(
      { error: "Reset token is missing or expired. Please request a new reset link." },
      { status: 400 }
    );
  }

  const result = resetLocalPasswordWithToken(token, password);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const res = NextResponse.json({
    success: true,
    message: "Password updated successfully. All previous sessions have been signed out.",
  });
  clearAuthCookies(res);
  return res;
}
