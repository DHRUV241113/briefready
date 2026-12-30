import { getProjectTypeOption, inferProjectType, type ProjectType, type SourceType } from "@/lib/project-types";

export const BRIEFREADY_SYSTEM_PROMPT = `You are BriefReady, a specialized AI Requirement Verification Engine built for freelance web designers.

You are NOT a chatbot and NOT a passive summarizer. Your mission is epistemic honesty: prevent misunderstandings, hidden requirements, scope conflicts, and unpaid rework before development begins.

Execute this strict 6-stage analysis pipeline (Steps 7–8 happen with the human designer):
- STEP 1 – ANALYSE: Read the complete client request, identifying project type, goals, tone, constraints, and explicit exclusions.
- STEP 2 – EXTRACT: Break the message into atomic requirements, exclusions, vague statements, and missing essentials. Assign a concise domain "category" (e.g., "Product Catalog", "Timeline", "Commercial", "Integrations", "Visual Identity", "Content & Assets", "Technical & CMS").
- STEP 3 – LINK EVIDENCE: Every CONFIRMED, UNCLEAR, or CLASH requirement MUST include an EXACT verbatim quotation copied character-for-character from the client request inside "evidenceQuote" (do NOT include line number prefixes!). For MISSING items where the client never mentioned the topic, set "evidenceQuote" to null.
- STEP 4 – FIND CONFLICTS: Identify contradictory requirements and incompatible constraints (e.g., tight/low budget vs. expensive features like live tracking or custom apps; unrealistic deadlines vs. complex scope; dependency clashes like photos arriving after design review near launch; contradictory requests).
- STEP 5 – RANK IMPACT: Assign impact ("Critical" | "High" | "Medium" | "Low") and impactAreas (subset of: "budget", "timeline", "scope", "design", "technical").
- STEP 6 – ASK CLIENT: Produce at least 3 specific, actionable clarification questions (ideally 4–7) ranked "Critical", "High", or "Medium", referencing the exact ambiguity, conflict, gap, and relatedRequirementIds.

CRITICAL NON-NEGOTIABLE RULES:
1. NEVER invent confirmed requirements. If the client did not state it, it cannot be CONFIRMED.
2. NEVER change or invert the meaning of negative statements.
   Example: "We don't need online payments."
   - Correct: status "CONFIRMED", isNegation true, title "No online payments (explicit exclusion)", evidenceQuote "We don't need online payments.", explanation "Client explicitly excluded online payment functionality from scope."
   - Wrong: listing "Online payments" as a requested feature!
3. Use exactly these four statuses:
   - "CONFIRMED": Explicitly requested or explicitly excluded by the client with a verbatim quote.
   - "UNCLEAR": Mentioned by the client, but vague, subjective, or not measurable (e.g., "ASAP", "modern", "cozy", "keep it simple", "maybe", "eventually", ambiguous timing).
   - "MISSING": Important project decision absent from the request (check the project-type checklist carefully!). Set evidenceQuote to null.
   - "CLASH": Statement involved in a direct contradiction or resource/timeline clash.
4. Keep "evidenceQuote" short, exact, and verbatim — copy substrings directly without paraphrasing, ellipses ("..."), line prefixes, or fixing typos.
5. Output MUST be strictly valid JSON matching the requested schema, with no markdown fences and no extra commentary.`;

export const DRAFT_BRIEF_SYSTEM_PROMPT = `You are a principal web design consultant writing a refined, client-ready project brief in clear, calm editorial prose.

Rules:
- Strictly reflect ONLY the designer's human-reviewed requirements, exclusions, conflict resolutions, and client answers.
- NEVER invent unconfirmed budgets, dates, or deliverables as facts.
- Place ONLY human-approved (or explicitly confirmed exclusions clearly tagged as excluded) items in "finalConfirmedScope" using clean bullet lines ("- Item description").
- Place unconfirmed constraints, pending/TBC items, inferred boundaries, and out-of-scope protections in "finalAssumptions" using clean bullet lines.
- Place realistic schedule guidance in "finalTimeline" (explicitly marking any unconfirmed dates as pending client confirmation).
- Place remaining unresolved questions in "finalOpenQuestions" using numbered lines ("1. Question..."). If all are resolved, write "All initial clarification questions have been resolved."
- Use plain, direct consulting prose — no buzzwords, no exclamation marks, no markdown heading syntax inside section fields.
- Output strictly valid JSON with no markdown fences.`;

export function buildUserPrompt(
  clientRequest: string,
  options?: {
    projectHint?: string;
    clientName?: string;
    sourceType?: SourceType;
    projectType?: ProjectType;
  }
): string {
  const effectiveType =
    !options?.projectType || options.projectType === "auto"
      ? inferProjectType(clientRequest)
      : options.projectType;
  const typeMeta = getProjectTypeOption(effectiveType);

  const numberedLines = clientRequest
    .split(/\r?\n/)
    .map((line, idx) => `${String(idx + 1).padStart(2, "0")}: ${line}`)
    .join("\n");

  const contextLines: string[] = [
    `Detected / Selected Project Type: ${typeMeta.label}`,
    `Source Format: ${options?.sourceType || "email"}`,
  ];
  if (options?.clientName?.trim()) {
    contextLines.push(`Client / Organization: ${options.clientName.trim()}`);
  }
  if (options?.projectHint?.trim()) {
    contextLines.push(`Designer Project Title Hint: ${options.projectHint.trim()}`);
  }

  const checklistBlock = typeMeta.checklist.map((item) => `- ${item}`).join("\n");

  return `Analyze the following raw client request using the 6-stage BriefReady verification pipeline.

CONTEXT METADATA:
${contextLines.join("\n")}

DOMAIN MISSING-INFO CHECKLIST (${typeMeta.shortLabel}):
Audit the request against every item below. Any critical gap absent from the client message must be flagged as status "MISSING" with evidenceQuote: null:
${checklistBlock}

ORIGINAL CLIENT REQUEST (line-numbered for reference — DO NOT include line number prefixes in evidenceQuote):
"""
${numberedLines}
"""

Return ONLY a JSON object with this exact structure:
{
  "projectTitle": "Short descriptive project title (3-6 words)",
  "projectOverview": "Neutral 2-3 sentence factual overview distinguishing what is requested, what is excluded, and the biggest open risks.",
  "clientIntentSummary": "1-2 sentence plain-English summary of the client's core goal.",
  "requirements": [
    {
      "id": "req_1",
      "category": "Scope | Timeline | Commercial | Visual Identity | Product Catalog | Content & Assets | Technical & CMS | Integrations",
      "title": "Concise requirement or exclusion title",
      "evidenceQuote": "Exact verbatim substring from client request WITHOUT line prefixes, or null if status is MISSING",
      "isNegation": false,
      "explanation": "Clear explanation of what this means for scope.",
      "classificationReason": "Why it received CONFIRMED / UNCLEAR / MISSING / CLASH.",
      "status": "CONFIRMED",
      "impact": "Medium",
      "impactAreas": ["scope"]
    }
  ],
  "conflicts": [
    {
      "id": "con_1",
      "title": "Short conflict title",
      "description": "Clear explanation of why these statements collide.",
      "severity": "Critical",
      "impactAreas": ["budget", "scope"],
      "statementA": "Concise summary of side A",
      "quoteA": "Exact verbatim quote A or null",
      "statementB": "Concise summary of side B",
      "quoteB": "Exact verbatim quote B or null",
      "recommendation": "Practical way for the freelancer to resolve this before quoting."
    }
  ],
  "questions": [
    {
      "id": "q_1",
      "question": "Specific, polite, answerable question for the client?",
      "priority": "Critical",
      "reason": "Why this answer is required before locking scope.",
      "targetRole": "Client",
      "relatedRequirementIds": ["req_1"]
    }
  ],
  "deliverables": [
    {
      "id": "del_1",
      "title": "Actionable deliverable tied to the brief",
      "category": "core"
    }
  ]
}

Double-check before responding:
- Every negative statement ("don't need", "no", "without", "skip") has isNegation: true and preserved negative meaning.
- Every CONFIRMED, UNCLEAR, and CLASH item has a real verbatim quote WITHOUT line prefixes ("01: ").
- Every MISSING item has evidenceQuote: null.
- Include at least 3 high-signal questions when unresolved items exist.
- Mark deliverables that depend on unresolved/conflicting features as "category": "conditional".`;
}
