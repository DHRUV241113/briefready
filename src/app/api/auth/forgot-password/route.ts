import { NextRequest, NextResponse } from "next/server";
import { getAnonSupabaseClient, getAppOrigin, getAuthProviderKind } from "@/lib/auth";
import { createLocalPasswordResetToken } from "@/lib/auth-store";
import { ForgotPasswordSchema } from "@/lib/auth-types";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 4_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "auth:forgot", 6, 60_000);
  if (rateErr) return rateErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const origin = getAppOrigin(req);
  const provider = getAuthProviderKind();

  // Always return a generic success message to prevent email enumeration.
  const genericMessage =
    "If an account exists for that email address, a secure password reset link has been prepared.";

  if (provider === "supabase") {
    const supabase = getAnonSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/reset-password`,
      });
      if (error) {
        sanitizePublicError("auth:forgot", error, genericMessage);
      }
    } catch (err) {
      sanitizePublicError("auth:forgot", err, genericMessage);
    }
    return NextResponse.json({ message: genericMessage, provider: "supabase" });
  }

  const { resetToken } = createLocalPasswordResetToken(email);
  const devResetLink =
    resetToken && process.env.NODE_ENV !== "production"
      ? `${origin}/reset-password?token=${encodeURIComponent(resetToken)}`
      : undefined;

  if (resetToken && process.env.NODE_ENV === "production") {
    console.info(
      "[BriefReady:auth] Password reset requested in local mode without SMTP configured. Configure Supabase Auth for automated email delivery."
    );
  }

  return NextResponse.json({
    message:
      process.env.NODE_ENV === "production"
        ? "If an account exists for that email, a reset token was generated. Connect Supabase Auth or SMTP to send reset emails automatically."
        : genericMessage,
    provider: "local",
    ...(devResetLink ? { devResetLink } : {}),
  });
}
