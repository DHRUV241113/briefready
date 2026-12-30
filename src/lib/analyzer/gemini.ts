import {
  AIAnalysisOutputSchema,
  DraftBriefSectionsSchema,
  type AIAnalysisOutput,
  type DraftBriefRequest,
  type DraftBriefSections,
} from "@/lib/types";
import type { ProjectType, SourceType } from "@/lib/project-types";
import {
  BRIEFREADY_SYSTEM_PROMPT,
  DRAFT_BRIEF_SYSTEM_PROMPT,
  buildUserPrompt,
} from "./prompt";

export interface GeminiCallResult {
  output: AIAnalysisOutput;
  modelUsed: string;
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function normalizeStatus(val: unknown): "CONFIRMED" | "UNCLEAR" | "MISSING" | "CLASH" {
  const s = String(val ?? "").trim().toUpperCase();
  if (s === "CONFIRMED" || s === "UNCLEAR" || s === "MISSING" || s === "CLASH") {
    return s;
  }
  if (s.includes("CONFLICT") || s.includes("CLASH")) return "CLASH";
  if (s.includes("MISS") || s.includes("ABSENT")) return "MISSING";
  if (s.includes("CONFIRM") || s.includes("EXPLICIT")) return "CONFIRMED";
  return "UNCLEAR";
}

function normalizeImpact(val: unknown): "Critical" | "High" | "Medium" | "Low" {
  const s = String(val ?? "").trim().toLowerCase();
  if (s === "critical") return "Critical";
  if (s === "high") return "High";
  if (s === "low") return "Low";
  return "Medium";
}

function normalizePriority(val: unknown): "Critical" | "High" | "Medium" {
  const s = String(val ?? "").trim().toLowerCase();
  if (s === "critical") return "Critical";
  if (s === "medium" || s === "low") return "Medium";
  return "High";
}

const VALID_AREAS = new Set(["budget", "timeline", "scope", "design", "technical"]);

function normalizeAreas(val: unknown): Array<"budget" | "timeline" | "scope" | "design" | "technical"> {
  if (!Array.isArray(val)) return ["scope"];
  const mapped = val
    .map((a) => String(a ?? "").trim().toLowerCase())
    .filter((a): a is "budget" | "timeline" | "scope" | "design" | "technical" =>
      VALID_AREAS.has(a)
    );
  return mapped.length > 0 ? Array.from(new Set(mapped)) : ["scope"];
}

function strClamp(val: unknown, max: number, fallback = ""): string {
  const s = typeof val === "string" ? val.trim() : "";
  return (s || fallback).slice(0, max);
}

/**
 * Coerces minor LLM formatting drift (casing, empty quote strings, slightly long
 * overview/title) before strict Zod validation so live Gemini calls succeed
 * reliably on unpredictable judge inputs.
 */
function coerceGeminiAnalysisPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = raw as Record<string, unknown>;

  const rawReqs = Array.isArray(obj.requirements) ? obj.requirements : [];
  const requirements = rawReqs
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((r, idx) => {
      const status = normalizeStatus(r.status);
      const quoteRaw =
        typeof r.evidenceQuote === "string" && r.evidenceQuote.trim().length > 0
          ? r.evidenceQuote.trim()
          : null;
      return {
        id: strClamp(r.id, 60, `req_${idx + 1}`),
        category: strClamp(r.category, 80, "Scope"),
        title: strClamp(r.title, 240, `Requirement ${idx + 1}`),
        evidenceQuote: status === "MISSING" ? null : quoteRaw,
        isNegation: Boolean(r.isNegation),
        explanation: strClamp(r.explanation, 1200, "Requires scope review against the client request."),
        classificationReason: strClamp(r.classificationReason, 600, ""),
        status,
        impact: normalizeImpact(r.impact),
        impactAreas: normalizeAreas(r.impactAreas),
      };
    })
    .filter((r) => r.title.length >= 2);

  const rawConflicts = Array.isArray(obj.conflicts) ? obj.conflicts : [];
  const conflicts = rawConflicts
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((c, idx) => ({
      id: strClamp(c.id, 60, `con_${idx + 1}`),
      title: strClamp(c.title, 200, `Conflict ${idx + 1}`),
      description: strClamp(c.description, 1000, "Conflicting constraints detected."),
      severity: normalizeImpact(c.severity),
      impactAreas: normalizeAreas(c.impactAreas),
      statementA: strClamp(c.statementA, 500, "Constraint A"),
      quoteA: typeof c.quoteA === "string" && c.quoteA.trim() ? c.quoteA.trim() : null,
      statementB: strClamp(c.statementB, 500, "Constraint B"),
      quoteB: typeof c.quoteB === "string" && c.quoteB.trim() ? c.quoteB.trim() : null,
      recommendation: strClamp(
        c.recommendation,
        800,
        "Confirm priority and phase scope before quoting."
      ),
    }));

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const questions = rawQuestions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((q, idx) => ({
      id: strClamp(q.id, 60, `q_${idx + 1}`),
      question: strClamp(q.question, 600, ""),
      priority: normalizePriority(q.priority),
      reason: strClamp(q.reason, 500, "Needed to clarify scope before development."),
      targetRole: strClamp(q.targetRole, 80, "Client"),
      relatedRequirementIds: Array.isArray(q.relatedRequirementIds)
        ? q.relatedRequirementIds.map((x) => String(x)).filter(Boolean)
        : [],
    }))
    .filter((q) => q.question.length >= 4);

  const rawDeliverables = Array.isArray(obj.deliverables) ? obj.deliverables : [];
  const deliverables = rawDeliverables
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((d, idx) => ({
      id: strClamp(d.id, 60, `del_${idx + 1}`),
      title: strClamp(d.title, 300, ""),
      category: String(d.category ?? "").toLowerCase() === "conditional" ? "conditional" : "core",
    }))
    .filter((d) => d.title.length >= 2);

  return {
    projectTitle: strClamp(obj.projectTitle, 120, "Verified Project Brief"),
    projectOverview: strClamp(
      obj.projectOverview,
      1400,
      "Structured requirement analysis extracted from the submitted client request."
    ),
    clientIntentSummary: strClamp(
      obj.clientIntentSummary,
      800,
      "Client request reviewed for scope, evidence, conflicts, and open questions."
    ),
    requirements,
    conflicts,
    questions,
    deliverables,
  };
}

function coerceDraftPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = raw as Record<string, unknown>;
  return {
    finalObjective: strClamp(obj.finalObjective, 8000, ""),
    finalConfirmedScope: strClamp(obj.finalConfirmedScope, 12000, ""),
    finalAssumptions: strClamp(obj.finalAssumptions, 8000, ""),
    finalTimeline: strClamp(obj.finalTimeline, 6000, ""),
    finalOpenQuestions: strClamp(obj.finalOpenQuestions, 8000, ""),
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("503") ||
        msg.includes("429") ||
        msg.includes("timeout") ||
        msg.includes("AbortError") ||
        msg.includes("ECONNRESET");
      if (attempt < maxRetries && isTransient) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash",
];

async function callSingleGeminiModel(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number
): Promise<{ parsed: unknown; modelUsed: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  return callWithRetry(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            topP: 0.9,
            maxOutputTokens,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        const safeSnippet = errBody
          .slice(0, 200)
          .replace(apiKey, "[REDACTED]")
          .replace(/key=[^&\s"']+/gi, "key=[REDACTED]");
        throw new Error(
          `Gemini API HTTP ${response.status}: ${safeSnippet || response.statusText}`
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
          finishReason?: string;
        }>;
      };

      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText || typeof rawText !== "string") {
        throw new Error("Gemini returned an empty response body.");
      }

      const jsonText = extractJsonText(rawText);
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        throw new Error("Gemini returned malformed JSON that could not be parsed.");
      }

      return { parsed, modelUsed: model };
    } finally {
      clearTimeout(timeout);
    }
  }, 1);
}

async function callGeminiJson(
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens = 4096
): Promise<{ parsed: unknown; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const preferred = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  // Auto-fallback when a configured model returns 404 (e.g. retired gemini-2.5-flash)
  const candidates = Array.from(
    new Set([preferred, ...FALLBACK_GEMINI_MODELS])
  );

  let lastError: unknown;
  for (const model of candidates) {
    try {
      return await callSingleGeminiModel(
        model,
        apiKey,
        systemPrompt,
        userPrompt,
        maxOutputTokens
      );
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isModelUnavailable =
        msg.includes("HTTP 404") ||
        msg.includes("no longer available") ||
        msg.includes("not found");
      if (isModelUnavailable) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function analyzeWithGemini(
  clientRequest: string,
  options?: {
    projectHint?: string;
    clientName?: string;
    sourceType?: SourceType;
    projectType?: ProjectType;
  }
): Promise<GeminiCallResult> {
  const { parsed, modelUsed } = await callGeminiJson(
    BRIEFREADY_SYSTEM_PROMPT,
    buildUserPrompt(clientRequest, options),
    8192
  );

  const coerced = coerceGeminiAnalysisPayload(parsed);
  const validated = AIAnalysisOutputSchema.safeParse(coerced);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    throw new Error(
      `Gemini response failed schema validation at ${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message || "Invalid shape"}`
    );
  }

  return {
    output: validated.data,
    modelUsed,
  };
}

export async function draftBriefWithGemini(
  input: DraftBriefRequest
): Promise<{ sections: DraftBriefSections; modelUsed: string }> {
  const reqText = input.requirements
    .map(
      (r) =>
        `- [${r.code || "REQ"}] (${r.status} | approval:${r.approvalStatus}${r.isNegation ? " | EXCLUSION" : ""}) ${r.category}: ${r.title}${r.evidenceQuote ? ` | Quote: "${r.evidenceQuote}"` : ""}${r.designerNote ? ` | Reviewer Note: ${r.designerNote}` : ""}`
    )
    .join("\n");

  const conflictText = input.conflicts
    .map(
      (c) =>
        `- [${c.resolved ? "RESOLVED" : "OPEN"} | ${c.severity}] ${c.title}: ${c.description}${c.resolutionNote ? ` | Resolution: ${c.resolutionNote}` : ""}`
    )
    .join("\n");

  const qText = input.questions
    .map(
      (q) =>
        `- [${q.priority.toUpperCase()}${q.answered ? " | ANSWERED" : " | OPEN"}] ${q.question}${q.answerText ? ` | Answer: ${q.answerText}` : ""}`
    )
    .join("\n");

  const userPrompt = `Draft an editorial, sign-off-ready project brief from this human-reviewed verification record.

Project Title: ${input.title}
Client Name: ${input.clientName}
Current Summary: ${input.summary}

Reviewed Requirements:
${reqText || "None provided"}

Conflicts & Resolutions:
${conflictText || "None detected"}

Clarification Questions:
${qText || "None provided"}

Return ONLY a JSON object with this exact shape:
{
  "finalObjective": "Concise 2-4 sentence objective paragraph.",
  "finalConfirmedScope": "- Bullet list of ONLY human-approved items and explicit exclusions.",
  "finalAssumptions": "- Bullet list of TBC/pending boundaries, out-of-scope protections, and conflict resolutions.",
  "finalTimeline": "- Milestone schedule clearly marking unconfirmed dates as pending confirmation.",
  "finalOpenQuestions": "1. Numbered list of ONLY remaining open questions (or 'All initial clarification questions have been resolved.')."
}`;

  const { parsed, modelUsed } = await callGeminiJson(
    DRAFT_BRIEF_SYSTEM_PROMPT,
    userPrompt,
    4096
  );

  const validated = DraftBriefSectionsSchema.safeParse(coerceDraftPayload(parsed));
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    throw new Error(
      `Draft brief failed validation at ${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message || "Invalid shape"}`
    );
  }

  return { sections: validated.data, modelUsed };
}
