import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { BriefRecord } from "@/lib/types";

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = "";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return false;
  if (url.includes("your-project-ref")) return false;
  if (key.includes("your_supabase_")) return false;

  // Enforce HTTPS in production; permit HTTP only for local dev instances
  if (url.startsWith("https://")) return true;
  if (
    process.env.NODE_ENV !== "production" &&
    (url.startsWith("http://localhost") || url.startsWith("http://127.0.0.1"))
  ) {
    return true;
  }
  return false;
}

export function getServerSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

  const signature = `${url}:${key.slice(0, 8)}`;
  if (cachedClient && cachedKeySignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        return fetch(input, {
          ...init,
          signal: init?.signal ?? controller.signal,
        }).finally(() => clearTimeout(timer));
      },
    },
  });
  cachedKeySignature = signature;
  return cachedClient;
}

export interface SupabaseBriefRow {
  id: string;
  project_title: string;
  project_overview: string;
  original_request: string;
  client_intent_summary: string;
  requirements: BriefRecord["requirements"];
  conflicts: BriefRecord["conflicts"];
  questions: BriefRecord["questions"];
  deliverables: BriefRecord["deliverables"];
  pipeline_stages: BriefRecord["pipelineStages"];
  analysis_mode: BriefRecord["analysisMode"];
  model_used: string;
  demo_reason: string | null;
  readiness_score: number;
  final_brief_notes: string;
  brief_status: BriefRecord["briefStatus"];
  final_brief_markdown: string;
  created_at: string;
  updated_at: string;
  // Optional Round 2.5 metadata columns (safe fallback if absent in older DB schemas)
  brief_number?: number;
  client_name?: string;
  source_type?: BriefRecord["sourceType"];
  project_type?: BriefRecord["projectType"];
  final_objective?: string;
  final_confirmed_scope?: string;
  final_assumptions?: string;
  final_timeline?: string;
  final_open_questions?: string;
  revision?: number;
  is_locked_approved?: boolean;
  approved_at?: string | null;
  decision_log?: BriefRecord["decisionLog"];
  owner_id?: string | null;
}

export function mapRecordToRow(
  brief: BriefRecord,
  finalBriefMarkdown = "",
  ownerId?: string | null
): SupabaseBriefRow {
  return {
    id: brief.id,
    ...(ownerId ? { owner_id: ownerId } : {}),
    project_title: brief.projectTitle,
    project_overview: brief.projectOverview,
    original_request: brief.originalRequest,
    client_intent_summary: brief.clientIntentSummary,
    requirements: brief.requirements,
    conflicts: brief.conflicts,
    questions: brief.questions,
    deliverables: brief.deliverables,
    pipeline_stages: brief.pipelineStages,
    analysis_mode: brief.analysisMode,
    model_used: brief.modelUsed,
    demo_reason: brief.demoReason,
    readiness_score: brief.readinessScore,
    final_brief_notes: brief.finalBriefNotes,
    brief_status: brief.briefStatus,
    final_brief_markdown: finalBriefMarkdown,
    created_at: brief.createdAt,
    updated_at: brief.updatedAt,
    brief_number: brief.briefNumber,
    client_name: brief.clientName,
    source_type: brief.sourceType,
    project_type: brief.projectType,
    final_objective: brief.finalObjective,
    final_confirmed_scope: brief.finalConfirmedScope,
    final_assumptions: brief.finalAssumptions,
    final_timeline: brief.finalTimeline,
    final_open_questions: brief.finalOpenQuestions,
    revision: brief.revision,
    is_locked_approved: brief.isLockedApproved,
    approved_at: brief.approvedAt,
    decision_log: brief.decisionLog,
  };
}

export function mapRecordToLegacyRow(
  brief: BriefRecord,
  finalBriefMarkdown = ""
): Omit<
  SupabaseBriefRow,
  | "brief_number"
  | "client_name"
  | "source_type"
  | "project_type"
  | "final_objective"
  | "final_confirmed_scope"
  | "final_assumptions"
  | "final_timeline"
  | "final_open_questions"
  | "revision"
  | "is_locked_approved"
  | "approved_at"
  | "decision_log"
  | "owner_id"
> {
  return {
    id: brief.id,
    project_title: brief.projectTitle,
    project_overview: brief.projectOverview,
    original_request: brief.originalRequest,
    client_intent_summary: brief.clientIntentSummary,
    requirements: brief.requirements,
    conflicts: brief.conflicts,
    questions: brief.questions,
    deliverables: brief.deliverables,
    pipeline_stages: brief.pipelineStages,
    analysis_mode: brief.analysisMode,
    model_used: brief.modelUsed,
    demo_reason: brief.demoReason,
    readiness_score: brief.readinessScore,
    final_brief_notes: brief.finalBriefNotes,
    brief_status: brief.briefStatus,
    final_brief_markdown: finalBriefMarkdown,
    created_at: brief.createdAt,
    updated_at: brief.updatedAt,
  };
}

export function isMissingColumnError(message: string | undefined): boolean {
  if (!message) return false;
  return /could not find the ['"].+['"] column|column .+ does not exist/i.test(
    message
  );
}

export function mapRowToRecord(row: SupabaseBriefRow): BriefRecord {
  return {
    id: row.id,
    briefNumber: typeof row.brief_number === "number" ? row.brief_number : 1,
    projectTitle: row.project_title,
    clientName: row.client_name || "Client",
    sourceType:
      row.source_type === "message" || row.source_type === "notes"
        ? row.source_type
        : "email",
    projectType:
      row.project_type === "ecommerce" ||
      row.project_type === "portfolio" ||
      row.project_type === "business" ||
      row.project_type === "saas"
        ? row.project_type
        : "auto",
    projectOverview: row.project_overview ?? "",
    originalRequest: row.original_request,
    clientIntentSummary: row.client_intent_summary ?? "",
    requirements: Array.isArray(row.requirements) ? row.requirements : [],
    conflicts: Array.isArray(row.conflicts) ? row.conflicts : [],
    questions: Array.isArray(row.questions) ? row.questions : [],
    deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
    pipelineStages: Array.isArray(row.pipeline_stages) ? row.pipeline_stages : [],
    analysisMode: row.analysis_mode === "gemini" ? "gemini" : "demo",
    modelUsed: row.model_used || "gemini-3.5-flash-lite",
    demoReason: row.demo_reason ?? null,
    readinessScore:
      typeof row.readiness_score === "number" ? row.readiness_score : 50,
    finalBriefNotes: row.final_brief_notes ?? "",
    finalObjective: row.final_objective ?? "",
    finalConfirmedScope: row.final_confirmed_scope ?? "",
    finalAssumptions: row.final_assumptions ?? "",
    finalTimeline: row.final_timeline ?? "",
    finalOpenQuestions: row.final_open_questions ?? "",
    revision: typeof row.revision === "number" ? row.revision : 1,
    isLockedApproved: Boolean(row.is_locked_approved),
    approvedAt: row.approved_at ?? null,
    decisionLog: Array.isArray(row.decision_log) ? row.decision_log : [],
    briefStatus: row.brief_status || "in_review",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    persistenceSource: "supabase",
  };
}
