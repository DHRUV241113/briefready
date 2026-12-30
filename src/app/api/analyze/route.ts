import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getUserScopedSupabaseClient } from "@/lib/auth";
import { INITIAL_PIPELINE_SUMMARIES } from "@/lib/constants";
import {
  buildGroundedDraftBrief,
  runDemoAnalysis,
} from "@/lib/analyzer/demo-engine";
import { normalizeAndVerifyAnalysis } from "@/lib/analyzer/evidence";
import { analyzeWithGemini } from "@/lib/analyzer/gemini";
import { inferProjectType } from "@/lib/project-types";
import { calculateReadinessScore, deriveBriefStatus } from "@/lib/scoring";
import {
  checkContentLength,
  checkRateLimit,
  redactSecrets,
  sanitizePublicError,
} from "@/lib/security";
import {
  getServerSupabaseClient,
  isMissingColumnError,
  mapRecordToLegacyRow,
  mapRecordToRow,
} from "@/lib/supabase";
import { buildCompleteBriefMarkdown } from "@/lib/export";
import { AnalyzeRequestSchema, type BriefRecord } from "@/lib/types";
import { generateId } from "@/lib/utils";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 128_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "analyze", 20, 60_000);
  if (rateErr) return rateErr;

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in first to analyze a client request." },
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

  const parsedReq = AnalyzeRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    return NextResponse.json(
      {
        error:
          parsedReq.error.issues[0]?.message ||
          "Please provide a valid client request.",
      },
      { status: 400 }
    );
  }

  const {
    clientRequest,
    projectHint,
    clientName,
    sourceType,
    projectType,
    forceDemo,
  } = parsedReq.data;
  const warnings: string[] = [];

  const resolvedProjectType =
    projectType && projectType !== "auto"
      ? projectType
      : inferProjectType(clientRequest);

  let analysisMode: "gemini" | "demo" = "gemini";
  let modelUsed = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  let demoReason: string | null = null;
  let rawAnalysis;

  const hasApiKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY.trim() !== "your_gemini_api_key_here"
  );

  if (forceDemo || !hasApiKey) {
    analysisMode = "demo";
    modelUsed = "briefready-demo-engine-v2";
    demoReason = forceDemo
      ? "Demo Mode requested manually."
      : "GEMINI_API_KEY is not configured on the server — running structured Demo Mode analysis.";
    rawAnalysis = runDemoAnalysis(clientRequest, projectHint, resolvedProjectType);
  } else {
    try {
      const result = await analyzeWithGemini(clientRequest, {
        projectHint,
        clientName,
        sourceType,
        projectType: resolvedProjectType,
      });
      rawAnalysis = result.output;
      modelUsed = result.modelUsed;
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Unknown AI provider error";
      const msg = redactSecrets(rawMsg).slice(0, 180);
      analysisMode = "demo";
      modelUsed = "briefready-demo-engine-v2";
      demoReason = `Live Gemini API call failed (${msg}). Showing clearly labeled Demo Mode fallback so your workflow stays unblocked.`;
      warnings.push(demoReason);
      rawAnalysis = runDemoAnalysis(
        clientRequest,
        projectHint,
        resolvedProjectType
      );
    }
  }

  // Deterministic Step 3–5 post-validation: verify exact verbatim quotes, line anchors & negations
  const normalized = normalizeAndVerifyAnalysis(rawAnalysis, clientRequest);
  warnings.push(...normalized.warnings);

  const resolvedClientName = clientName?.trim() || "Client";
  const initialDraft = buildGroundedDraftBrief({
    title: rawAnalysis.projectTitle,
    clientName: resolvedClientName,
    summary: rawAnalysis.projectOverview,
    requirements: normalized.requirements,
    conflicts: normalized.conflicts,
    questions: normalized.questions,
    forceDemo: true,
  });

  const now = new Date().toISOString();
  const baseBrief: BriefRecord = {
    id: generateId("brf"),
    briefNumber: 1,
    projectTitle: rawAnalysis.projectTitle,
    clientName: resolvedClientName,
    sourceType: sourceType || "email",
    projectType: resolvedProjectType,
    projectOverview: rawAnalysis.projectOverview,
    originalRequest: clientRequest,
    clientIntentSummary: rawAnalysis.clientIntentSummary,
    requirements: normalized.requirements,
    conflicts: normalized.conflicts,
    questions: normalized.questions,
    deliverables: normalized.deliverables,
    pipelineStages: INITIAL_PIPELINE_SUMMARIES({
      totalReq: normalized.requirements.length,
      verifiedQuotes: normalized.requirements.filter((r) => r.evidenceVerified)
        .length,
      conflicts: normalized.conflicts.length,
      criticalOrHigh:
        normalized.requirements.filter(
          (r) => r.impact === "Critical" || r.impact === "High"
        ).length +
        normalized.conflicts.filter(
          (c) => c.severity === "Critical" || c.severity === "High"
        ).length,
      questions: normalized.questions.length,
    }),
    analysisMode,
    modelUsed,
    demoReason,
    readinessScore: 0,
    finalBriefNotes: "",
    finalObjective: initialDraft.finalObjective,
    finalConfirmedScope: initialDraft.finalConfirmedScope,
    finalAssumptions: initialDraft.finalAssumptions,
    finalTimeline: initialDraft.finalTimeline,
    finalOpenQuestions: initialDraft.finalOpenQuestions,
    revision: 1,
    isLockedApproved: false,
    approvedAt: null,
    decisionLog: [
      {
        id: generateId("log"),
        timestamp: now,
        action: "analyzed",
        target: `${normalized.requirements.length} items extracted`,
        detail: `${analysisMode === "gemini" ? modelUsed : "Demo Mode"} · ${resolvedProjectType} checklist`,
      },
    ],
    briefStatus: "in_review",
    createdAt: now,
    updatedAt: now,
    persistenceSource: "local",
  };

  baseBrief.readinessScore = calculateReadinessScore(baseBrief);
  baseBrief.briefStatus = deriveBriefStatus(baseBrief);

  // Best-effort persistence to Supabase if configured
  const supabase =
    (session.accessToken ? getUserScopedSupabaseClient(session.accessToken) : null) ||
    getServerSupabaseClient();
  if (supabase) {
    try {
      const md = buildCompleteBriefMarkdown(baseBrief);
      let { error } = await supabase
        .from("briefs")
        .insert(mapRecordToRow(baseBrief, md, session.user.id));
      if (error && isMissingColumnError(error.message)) {
        const retry = await supabase
          .from("briefs")
          .insert(mapRecordToLegacyRow(baseBrief, md));
        error = retry.error;
      }
      if (!error) {
        baseBrief.persistenceSource = "supabase";
      } else {
        sanitizePublicError("analyze:insert", error);
        warnings.push(
          "Database sync unavailable; brief is saved locally in your browser."
        );
      }
    } catch (dbErr) {
      sanitizePublicError("analyze:insert_exception", dbErr);
      warnings.push("Could not reach database; brief is saved locally.");
    }
  }

  return NextResponse.json({
    brief: baseBrief,
    warnings,
  });
}
