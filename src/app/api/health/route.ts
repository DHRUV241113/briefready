import { NextResponse } from "next/server";
import { getAuthProviderKind } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET() {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(
    geminiKey && geminiKey !== "your_gemini_api_key_here"
  );

  return NextResponse.json({
    status: "ok",
    geminiConfigured,
    model: geminiConfigured
      ? process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
      : "briefready-demo-engine-v2",
    supabaseConfigured: isSupabaseConfigured(),
    authProvider: getAuthProviderKind(),
  });
}
