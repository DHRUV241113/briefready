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

async function callGeminiJson(
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens = 4096
): Promise<{ parsed: unknown; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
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
    4096
  );

  const validated = AIAnalysisOutputSchema.safeParse(parsed);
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
    3072
  );

  const validated = DraftBriefSectionsSchema.safeParse(parsed);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    throw new Error(
      `Draft brief failed validation at ${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message || "Invalid shape"}`
    );
  }

  return { sections: validated.data, modelUsed };
}
