import { NextRequest, NextResponse } from "next/server";
import { getAnonSupabaseClient, getAuthProviderKind } from "@/lib/auth";
import { verifyLocalEmailToken } from "@/lib/auth-store";
import { VerifyEmailSchema } from "@/lib/auth-types";
import { checkRateLimit, sanitizePublicError } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const rateErr = checkRateLimit(req, "auth:verify", 15, 60_000);
  if (rateErr) return rateErr;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = VerifyEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Verification token is missing or invalid." }, { status: 400 });
  }

  const provider = getAuthProviderKind();
  if (provider === "supabase") {
    const supabase = getAnonSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "Authentication service unavailable." }, { status: 503 });
    }
    try {
      const { error } = await supabase.auth.verifyOtp({
        type: "signup",
        token_hash: parsed.data.token,
      });
      if (error) {
        return NextResponse.json(
          { error: sanitizePublicError("auth:verify", error, "This verification link is invalid or has expired.") },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        message: "Email address verified successfully. You can now sign in.",
      });
    } catch (err) {
      return NextResponse.json(
        { error: sanitizePublicError("auth:verify", err, "Unable to verify email.") },
        { status: 500 }
      );
    }
  }

  const result = verifyLocalEmailToken(parsed.data.token);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    user: result.user,
    message: "Email address verified successfully. You can now sign in.",
  });
}
