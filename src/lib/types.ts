import { z } from "zod";

// ---------------------------------------------------------------------------
// Core Enums
// ---------------------------------------------------------------------------

export const RequirementStatusSchema = z.enum([
  "CONFIRMED",
  "UNCLEAR",
  "MISSING",
  "CLASH",
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const ApprovalStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "tbc",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ImpactLevelSchema = z.enum(["Critical", "High", "Medium", "Low"]);
export type ImpactLevel = z.infer<typeof ImpactLevelSchema>;

export const ImpactAreaSchema = z.enum([
  "budget",
  "timeline",
  "scope",
  "design",
  "technical",
]);
export type ImpactArea = z.infer<typeof ImpactAreaSchema>;

export const QuestionPrioritySchema = z.enum(["Critical", "High", "Medium"]);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

export const AnalysisModeSchema = z.enum(["gemini", "demo"]);
export type AnalysisMode = z.infer<typeof AnalysisModeSchema>;

export const ProjectTypeSchema = z.enum([
  "auto",
  "ecommerce",
  "portfolio",
  "business",
  "saas",
]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const SourceTypeSchema = z.enum(["email", "message", "notes"]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const SemanticSupportSchema = z.enum([
  "explicit",
  "conditional",
  "missing",
]);
export type SemanticSupport = z.infer<typeof SemanticSupportSchema>;

export const BriefIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid brief ID format.");

// ---------------------------------------------------------------------------
// Decision Log Entry (Lightweight Decision Tracking)
// ---------------------------------------------------------------------------

export const DecisionLogEntrySchema = z.object({
  id: z.string().min(1).max(80),
  timestamp: z.string().max(64),
  action: z.enum([
    "analyzed",
    "requirement_approved",
    "requirement_rejected",
    "requirement_tbc",
    "requirement_edited",
    "requirement_added",
    "conflict_resolved",
    "conflict_reopened",
    "question_answered",
    "brief_drafted",
    "brief_approved",
    "brief_reopened",
  ]),
  target: z.string().max(300),
  detail: z.string().max(1000).default(""),
});
export type DecisionLogEntry = z.infer<typeof DecisionLogEntrySchema>;

// ---------------------------------------------------------------------------
// Requirement, Conflict, Question, Deliverable
// ---------------------------------------------------------------------------

export const RequirementSchema = z.object({
  id: z.string().min(1).max(80),
  code: z.string().max(24).default(""),
  category: z.string().max(100).default("Scope"),
  title: z.string().min(2).max(300),
  evidenceQuote: z.string().max(2000).nullable().default(null),
  lineStart: z.number().int().min(0).max(50000).default(0),
  lineEnd: z.number().int().min(0).max(50000).default(0),
  matchLabel: z.string().max(120).default(""),
  semanticSupport: SemanticSupportSchema.default("missing"),
  semanticLabel: z.string().max(160).default(""),
  semanticDetail: z.string().max(1000).default(""),
  isNegation: z.boolean().default(false),
  explanation: z.string().min(2).max(2000),
  classificationReason: z.string().min(2).max(1000).default(""),
  status: RequirementStatusSchema,
  impact: ImpactLevelSchema.default("Medium"),
  impactAreas: z.array(ImpactAreaSchema).max(10).default(["scope"]),
  approvalStatus: ApprovalStatusSchema.default("pending"),
  designerNote: z.string().max(2000).default(""),
  isInferredMissing: z.boolean().default(false),
  evidenceVerified: z.boolean().default(false),
  createdBy: z.enum(["ai", "user"]).default("ai"),
});
export type Requirement = z.infer<typeof RequirementSchema>;

export const ConflictSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  description: z.string().min(2),
  severity: ImpactLevelSchema.default("High"),
  impactAreas: z.array(ImpactAreaSchema).default(["budget", "scope"]),
  statementA: z.string().min(1),
  quoteA: z.string().nullable().default(null),
  statementB: z.string().min(1),
  quoteB: z.string().nullable().default(null),
  recommendation: z.string().min(2),
  resolved: z.boolean().default(false),
  resolutionNote: z.string().default(""),
});
export type Conflict = z.infer<typeof ConflictSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(4),
  priority: QuestionPrioritySchema.default("High"),
  reason: z.string().min(2),
  targetRole: z.string().default("Client"),
  relatedRequirementIds: z.array(z.string()).default([]),
  relatedRequirementCodes: z.array(z.string()).default([]),
  answered: z.boolean().default(false),
  answerText: z.string().default(""),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const DeliverableSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  completed: z.boolean().default(false),
  category: z.enum(["core", "conditional"]).default("core"),
});
export type Deliverable = z.infer<typeof DeliverableSchema>;

export const PipelineStageSummarySchema = z.object({
  stage: z.number().int().min(1).max(8),
  key: z.string(),
  label: z.string(),
  summary: z.string(),
  status: z.enum(["completed", "awaiting_human"]),
});
export type PipelineStageSummary = z.infer<typeof PipelineStageSummarySchema>;

// ---------------------------------------------------------------------------
// Strict AI Output Schema (returned by Gemini / Demo Engine)
// ---------------------------------------------------------------------------

export const AIAnalysisOutputSchema = z.object({
  projectTitle: z.string().min(2).max(120),
  projectOverview: z.string().min(10).max(1400),
  clientIntentSummary: z.string().min(5).max(800),
  requirements: z.array(
    z.object({
      id: z.string().optional(),
      category: z.string().optional().default("Scope"),
      title: z.string().min(2),
      evidenceQuote: z.string().nullable().optional().default(null),
      isNegation: z.boolean().optional().default(false),
      explanation: z.string().min(2),
      classificationReason: z.string().optional().default(""),
      status: RequirementStatusSchema,
      impact: ImpactLevelSchema.optional().default("Medium"),
      impactAreas: z.array(ImpactAreaSchema).optional().default(["scope"]),
    })
  ),
  conflicts: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(2),
        description: z.string().min(2),
        severity: ImpactLevelSchema.optional().default("High"),
        impactAreas: z.array(ImpactAreaSchema).optional().default(["budget", "scope"]),
        statementA: z.string().min(1),
        quoteA: z.string().nullable().optional().default(null),
        statementB: z.string().min(1),
        quoteB: z.string().nullable().optional().default(null),
        recommendation: z.string().min(2),
      })
    )
    .default([]),
  questions: z
    .array(
      z.object({
        id: z.string().optional(),
        question: z.string().min(4),
        priority: QuestionPrioritySchema.optional().default("High"),
        reason: z.string().min(2),
        targetRole: z.string().optional().default("Client"),
        relatedRequirementIds: z.array(z.string()).optional().default([]),
      })
    )
    .default([]),
  deliverables: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(2),
        category: z.enum(["core", "conditional"]).optional().default("core"),
      })
    )
    .default([]),
});
export type AIAnalysisOutput = z.infer<typeof AIAnalysisOutputSchema>;

// ---------------------------------------------------------------------------
// API Request & Response Schemas
// ---------------------------------------------------------------------------

export const AnalyzeRequestSchema = z.object({
  clientRequest: z
    .string()
    .trim()
    .min(8, "Please paste at least 8 characters of a client request.")
    .max(30000, "Client request must be under 30,000 characters."),
  projectHint: z.string().trim().max(120).optional(),
  clientName: z.string().trim().max(120).optional(),
  sourceType: SourceTypeSchema.optional().default("email"),
  projectType: ProjectTypeSchema.optional().default("auto"),
  forceDemo: z.boolean().optional().default(false),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const DraftBriefSectionsSchema = z.object({
  finalObjective: z.string().max(8000),
  finalConfirmedScope: z.string().max(12000),
  finalAssumptions: z.string().max(8000),
  finalTimeline: z.string().max(6000),
  finalOpenQuestions: z.string().max(8000),
});
export type DraftBriefSections = z.infer<typeof DraftBriefSectionsSchema>;

export const DraftBriefRequestSchema = z.object({
  title: z.string().trim().min(1).max(160),
  clientName: z.string().trim().max(120).optional().default("Client"),
  summary: z.string().max(2500).optional().default(""),
  requirements: z.array(RequirementSchema).max(60),
  conflicts: z.array(ConflictSchema).max(30).optional().default([]),
  questions: z.array(ClientQuestionSchema).max(40).optional().default([]),
  forceDemo: z.boolean().optional().default(false),
});
export type DraftBriefRequest = z.infer<typeof DraftBriefRequestSchema>;

// ---------------------------------------------------------------------------
// Full Brief Record (Stored in Supabase & localStorage)
// ---------------------------------------------------------------------------

export const BriefRecordSchema = z.object({
  id: BriefIdSchema,
  briefNumber: z.number().int().min(1).max(1000000).default(1),
  projectTitle: z.string().min(1).max(160),
  clientName: z.string().max(120).default("Client"),
  sourceType: SourceTypeSchema.default("email"),
  projectType: ProjectTypeSchema.default("auto"),
  projectOverview: z.string().max(3000),
  originalRequest: z.string().min(1).max(30000),
  clientIntentSummary: z.string().max(1500).default(""),
  requirements: z.array(RequirementSchema).max(80),
  conflicts: z.array(ConflictSchema).max(40),
  questions: z.array(ClientQuestionSchema).max(60),
  deliverables: z.array(DeliverableSchema).max(80),
  pipelineStages: z.array(PipelineStageSummarySchema).max(12).default([]),
  analysisMode: AnalysisModeSchema,
  modelUsed: z.string().max(100).default("gemini-3.5-flash-lite"),
  demoReason: z.string().max(600).nullable().default(null),
  readinessScore: z.number().min(0).max(100),
  finalBriefNotes: z.string().max(8000).default(""),
  finalObjective: z.string().max(8000).default(""),
  finalConfirmedScope: z.string().max(12000).default(""),
  finalAssumptions: z.string().max(8000).default(""),
  finalTimeline: z.string().max(6000).default(""),
  finalOpenQuestions: z.string().max(8000).default(""),
  revision: z.number().int().min(1).max(10000).default(1),
  isLockedApproved: z.boolean().default(false),
  approvedAt: z.string().max(64).nullable().default(null),
  decisionLog: z.array(DecisionLogEntrySchema).max(120).default([]),
  briefStatus: z
    .enum(["draft", "in_review", "partially_approved", "approved"])
    .default("in_review"),
  createdAt: z.string().max(64),
  updatedAt: z.string().max(64),
  persistenceSource: z.enum(["supabase", "local"]).default("local"),
});
export type BriefRecord = z.infer<typeof BriefRecordSchema>;

export const AnalyzeResponseSchema = z.object({
  brief: BriefRecordSchema,
  warnings: z.array(z.string()).default([]),
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const BriefUpdatePayloadSchema = BriefRecordSchema.partial().omit({
  id: true,
  createdAt: true,
});
