import type {
  AIAnalysisOutput,
  ClientQuestion,
  Conflict,
  Deliverable,
  Requirement,
  RequirementStatus,
  SemanticSupport,
} from "@/lib/types";
import { generateId } from "@/lib/utils";

export interface ExactQuoteLocation {
  matchedQuote: string | null;
  lineStart: number;
  lineEnd: number;
  verified: boolean;
  matchLabel: string;
}

const VAGUE_TERMS_PATTERN =
  /\b(maybe|might|possibly|eventually|asap|clean|modern|tight|cozy|warm|nice-to-have|if possible|simple|sleek|tbd|around|roughly|probably|soon|keep it simple)\b/i;

const NEGATION_PATTERN =
  /\b(don'?t\s+(need|want|require)|do\s+not\s+(need|want|require)|no\s+need\s+for|without\s+|exclude\s+|skip\s+|not\s+needed|not\s+required)\b/i;

const NEGATION_TITLE_MARKERS =
  /\b(no|not|without|exclude|excluded|exclusion|skip|omit|avoid|doesn'?t|don'?t)\b/i;

/**
 * Finds the exact verbatim substring inside `source` matching `quote`.
 * Handles minor smart-quote or whitespace differences without inventing text.
 */
export function findExactVerbatimMatch(
  source: string,
  quote: string | null | undefined
): string | null {
  return locateQuoteWithLines(source, quote).matchedQuote;
}

/**
 * Enhanced quote locator (ported & upgraded from AI Studio evidence engine).
 * Returns exact verbatim text, 1-indexed lineStart/lineEnd, verification flag,
 * and human-readable match label.
 */
export function locateQuoteWithLines(
  source: string,
  quote: string | null | undefined
): ExactQuoteLocation {
  if (!quote) {
    return {
      matchedQuote: null,
      lineStart: 0,
      lineEnd: 0,
      verified: false,
      matchLabel: "No quotation cited",
    };
  }

  const cleaned = quote.trim().replace(/^["""']+|["""']+$/g, "").trim();
  if (cleaned.length < 2) {
    return {
      matchedQuote: null,
      lineStart: 0,
      lineEnd: 0,
      verified: false,
      matchLabel: "No quotation cited",
    };
  }

  const toLines = (startIdx: number, matchText: string) => {
    const lineStart = source.slice(0, startIdx).split(/\r?\n/).length;
    const lineEnd = lineStart + matchText.split(/\r?\n/).length - 1;
    return { lineStart, lineEnd };
  };

  // 1. Direct case-sensitive match
  const exactIdx = source.indexOf(cleaned);
  if (exactIdx !== -1) {
    const matchedQuote = source.slice(exactIdx, exactIdx + cleaned.length);
    const { lineStart, lineEnd } = toLines(exactIdx, matchedQuote);
    return {
      matchedQuote,
      lineStart,
      lineEnd,
      verified: true,
      matchLabel: "Exact verbatim match",
    };
  }

  // 2. Case-insensitive match returning original source casing
  const ciIdx = source.toLowerCase().indexOf(cleaned.toLowerCase());
  if (ciIdx !== -1) {
    const matchedQuote = source.slice(ciIdx, ciIdx + cleaned.length);
    const { lineStart, lineEnd } = toLines(ciIdx, matchedQuote);
    return {
      matchedQuote,
      lineStart,
      lineEnd,
      verified: true,
      matchLabel: "Exact verbatim match",
    };
  }

  // 3. Whitespace-collapsed regex match
  const normalizedQuote = cleaned.replace(/\s+/g, " ").toLowerCase();
  const words = normalizedQuote.split(" ").filter(Boolean);
  if (words.length >= 2) {
    const escapedWords = words.map((w) =>
      w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const pattern = new RegExp(escapedWords.join("\\s+"), "i");
    const match = source.match(pattern);
    if (match && match[0] && match.index !== undefined) {
      const { lineStart, lineEnd } = toLines(match.index, match[0]);
      return {
        matchedQuote: match[0],
        lineStart,
        lineEnd,
        verified: true,
        matchLabel: "Normalized whitespace match",
      };
    }
  }

  // 4. Normalized punctuation-insensitive fallback across individual lines / pairs
  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const normQuote = normalize(cleaned);
  if (normQuote.length >= 10) {
    const lines = source.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const single = normalize(lines[i]);
      if (single.includes(normQuote)) {
        return {
          matchedQuote: lines[i].trim(),
          lineStart: i + 1,
          lineEnd: i + 1,
          verified: true,
          matchLabel: "Normalized wording match",
        };
      }
      if (i + 1 < lines.length) {
        const pair = normalize(`${lines[i]} ${lines[i + 1]}`);
        if (pair.includes(normQuote)) {
          return {
            matchedQuote: `${lines[i].trim()} ${lines[i + 1].trim()}`,
            lineStart: i + 1,
            lineEnd: i + 2,
            verified: true,
            matchLabel: "Normalized multi-line match",
          };
        }
      }
    }
  }

  return {
    matchedQuote: null,
    lineStart: 0,
    lineEnd: 0,
    verified: false,
    matchLabel: "Quote not found verbatim",
  };
}

/**
 * Classifies semantic support strength separately from exact substring matching.
 * Prevents vague or conditional statements from appearing unconditionally explicit.
 */
export function classifySemanticSupport(
  status: RequirementStatus,
  sourceQuote: string | null | undefined,
  exactMatched: boolean
): { level: SemanticSupport; label: string; detail: string } {
  if (status === "MISSING" || !sourceQuote || !sourceQuote.trim() || !exactMatched) {
    return {
      level: "missing",
      label: "Absent from client message",
      detail:
        "Not directly supported by source text. Treat as a missing checklist item until confirmed with the client.",
    };
  }

  if (status === "CLASH") {
    return {
      level: "conditional",
      label: "Conflicting source statement",
      detail:
        "Quoted directly from the message, but collides with another stated constraint, budget, or deadline.",
    };
  }

  if (status === "UNCLEAR" || VAGUE_TERMS_PATTERN.test(sourceQuote)) {
    return {
      level: "conditional",
      label: "Vague or conditional support",
      detail:
        "Client mentions this using subjective or conditional wording that needs concrete acceptance criteria before approval.",
    };
  }

  return {
    level: "explicit",
    label: "Explicit direct support",
    detail:
      "Supported directly by an unambiguous statement in the original client message. Designer approval remains separate.",
  };
}

/**
 * Splits a single line of text into plain and highlighted segments for line-numbered display.
 */
export function splitLineForHighlight(
  line: string,
  quote: string | null | undefined
): Array<{ text: string; highlighted: boolean }> {
  const cleanQuote = (quote || "").trim();
  if (!cleanQuote) return [{ text: line, highlighted: false }];

  const lowerLine = line.toLowerCase();
  const lowerQuote = cleanQuote.toLowerCase();
  const idx = lowerLine.indexOf(lowerQuote);

  if (idx !== -1) {
    const parts: Array<{ text: string; highlighted: boolean }> = [];
    if (idx > 0) parts.push({ text: line.slice(0, idx), highlighted: false });
    parts.push({
      text: line.slice(idx, idx + cleanQuote.length),
      highlighted: true,
    });
    if (idx + cleanQuote.length < line.length) {
      parts.push({
        text: line.slice(idx + cleanQuote.length),
        highlighted: false,
      });
    }
    return parts;
  }

  // Fallback for multi-line quotes: check if a substantial fragment of the quote matches this line
  const quoteLines = cleanQuote
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6);
  for (const ql of quoteLines) {
    const qIdx = lowerLine.indexOf(ql.toLowerCase());
    if (qIdx !== -1) {
      const parts: Array<{ text: string; highlighted: boolean }> = [];
      if (qIdx > 0) parts.push({ text: line.slice(0, qIdx), highlighted: false });
      parts.push({
        text: line.slice(qIdx, qIdx + ql.length),
        highlighted: true,
      });
      if (qIdx + ql.length < line.length) {
        parts.push({
          text: line.slice(qIdx + ql.length),
          highlighted: false,
        });
      }
      return parts;
    }
  }

  return [{ text: line, highlighted: false }];
}

export function normalizeAndVerifyAnalysis(
  raw: AIAnalysisOutput,
  originalRequest: string
): {
  requirements: Requirement[];
  conflicts: Conflict[];
  questions: ClientQuestion[];
  deliverables: Deliverable[];
  warnings: string[];
} {
  const warnings: string[] = [];
  let unverifiedCount = 0;

  const idToCode = new Map<string, string>();

  const requirements: Requirement[] = raw.requirements.map((item, idx) => {
    const id = item.id && item.id.trim().length > 0 ? item.id : generateId(`req${idx + 1}`);
    const code = `R-${String(idx + 1).padStart(2, "0")}`;
    idToCode.set(id, code);
    idToCode.set(code, code);

    const isMissing = item.status === "MISSING";
    const loc = isMissing
      ? {
          matchedQuote: null,
          lineStart: 0,
          lineEnd: 0,
          verified: false,
          matchLabel: "No quotation cited",
        }
      : locateQuoteWithLines(originalRequest, item.evidenceQuote);

    const quoteLooksNegative = Boolean(loc.matchedQuote && NEGATION_PATTERN.test(loc.matchedQuote));
    const isNegation = Boolean(item.isNegation || quoteLooksNegative);

    let title = item.title.trim();
    if (quoteLooksNegative && !NEGATION_TITLE_MARKERS.test(title) && item.status === "CONFIRMED") {
      warnings.push(
        `Adjusted requirement "${title}" to preserve negative phrasing from the client quote.`
      );
      title = `Exclusion: ${title} (not requested)`;
    }

    const evidenceVerified = !isMissing && loc.verified;
    if (!isMissing && !evidenceVerified) {
      unverifiedCount += 1;
    }

    const semantic = classifySemanticSupport(
      item.status,
      loc.matchedQuote,
      evidenceVerified
    );

    const defaultReason =
      item.status === "CONFIRMED"
        ? isNegation
          ? "Client explicitly excluded this item using negative wording."
          : "Explicitly stated in the original client request."
        : item.status === "UNCLEAR"
          ? "Mentioned in the request, but ambiguous or not objectively measurable."
          : item.status === "CLASH"
            ? "Conflicts with another stated constraint, budget, feature, or deadline."
            : "Inferred missing item — not supplied in the original client request.";

    const defaultCategory =
      item.impactAreas?.includes("budget")
        ? "Commercial"
        : item.impactAreas?.includes("timeline")
          ? "Timeline"
          : item.impactAreas?.includes("design")
            ? "Visual Direction"
            : item.impactAreas?.includes("technical")
              ? "Technical"
              : "Scope";

    return {
      id,
      code,
      category: item.category && item.category.trim().length > 0 ? item.category.trim() : defaultCategory,
      title,
      evidenceQuote: isMissing ? null : loc.matchedQuote,
      lineStart: loc.lineStart,
      lineEnd: loc.lineEnd,
      matchLabel: loc.matchLabel,
      semanticSupport: semantic.level,
      semanticLabel: semantic.label,
      semanticDetail: semantic.detail,
      isNegation,
      explanation: item.explanation.trim(),
      classificationReason:
        item.classificationReason && item.classificationReason.trim().length > 0
          ? item.classificationReason.trim()
          : defaultReason,
      status: item.status,
      impact:
        item.impact ??
        (item.status === "CLASH" ? "Critical" : item.status === "MISSING" ? "High" : "Medium"),
      impactAreas:
        item.impactAreas && item.impactAreas.length > 0 ? item.impactAreas : ["scope"],
      // Strict human approval gate: never auto-approve AI extractions
      approvalStatus: "pending",
      designerNote: "",
      isInferredMissing: isMissing || (!isMissing && !evidenceVerified),
      evidenceVerified,
      createdBy: "ai",
    };
  });

  if (unverifiedCount > 0) {
    warnings.push(
      `${unverifiedCount} quote${unverifiedCount === 1 ? "" : "s"} could not be matched verbatim in the source text and were flagged for manual review.`
    );
  }

  const conflicts: Conflict[] = raw.conflicts.map((conflict, idx) => ({
    id: conflict.id && conflict.id.trim().length > 0 ? conflict.id : generateId(`con${idx + 1}`),
    title: conflict.title.trim(),
    description: conflict.description.trim(),
    severity: conflict.severity ?? "High",
    impactAreas:
      conflict.impactAreas && conflict.impactAreas.length > 0
        ? conflict.impactAreas
        : ["budget", "scope"],
    statementA: conflict.statementA.trim(),
    quoteA: findExactVerbatimMatch(originalRequest, conflict.quoteA),
    statementB: conflict.statementB.trim(),
    quoteB: findExactVerbatimMatch(originalRequest, conflict.quoteB),
    recommendation: conflict.recommendation.trim(),
    resolved: false,
    resolutionNote: "",
  }));

  const priorityRank: Record<ClientQuestion["priority"], number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
  };

  const questions: ClientQuestion[] = raw.questions
    .map((q, idx) => {
      const relatedIds = q.relatedRequirementIds ?? [];
      const relatedCodes = Array.from(
        new Set(
          relatedIds
            .map((rid) => idToCode.get(rid))
            .filter((code): code is string => Boolean(code))
        )
      );
      return {
        id: q.id && q.id.trim().length > 0 ? q.id : generateId(`q${idx + 1}`),
        question: q.question.trim(),
        priority: q.priority ?? "High",
        reason: q.reason.trim(),
        targetRole: q.targetRole?.trim() || "Client",
        relatedRequirementIds: relatedIds,
        relatedRequirementCodes: relatedCodes,
        answered: false,
        answerText: "",
      };
    })
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);

  const deliverables: Deliverable[] = raw.deliverables.map((d, idx) => ({
    id: d.id && d.id.trim().length > 0 ? d.id : generateId(`del${idx + 1}`),
    title: d.title.trim(),
    completed: false,
    category: d.category ?? "core",
  }));

  return { requirements, conflicts, questions, deliverables, warnings };
}
