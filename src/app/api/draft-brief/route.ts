import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { buildGroundedDraftBrief } from "@/lib/analyzer/demo-engine";
import { draftBriefWithGemini } from "@/lib/analyzer/gemini";
import {
  checkContentLength,
  checkRateLimit,
  redactSecrets,
} from "@/lib/security";
import { DraftBriefRequestSchema } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 256_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "draft-brief", 20, 60_000);
  if (rateErr) return rateErr;

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in first to draft a brief." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = DraftBriefRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please provide valid brief drafting data.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const hasApiKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY.trim() !== "your_gemini_api_key_here"
  );

  if (input.forceDemo || !hasApiKey) {
    return NextResponse.json({
      sections: buildGroundedDraftBrief(input),
      mode: "demo",
      modelUsed: "briefready-grounded-drafter-v2",
      warning: hasApiKey
        ? null
        : "GEMINI_API_KEY is not configured — synthesized grounded brief sections deterministically from your reviewed items.",
    });
  }

  try {
    const result = await draftBriefWithGemini(input);
    return NextResponse.json({
      sections: result.sections,
      mode: "gemini",
      modelUsed: result.modelUsed,
      warning: null,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unable to reach Gemini API.";
    const safeMsg = redactSecrets(msg).slice(0, 180);
    return NextResponse.json({
      sections: buildGroundedDraftBrief(input),
      mode: "demo",
      modelUsed: "briefready-grounded-drafter-v2",
      warning: `Live AI drafting failed (${safeMsg}). Generated grounded brief deterministically from your reviewed items.`,
    });
  }
}
