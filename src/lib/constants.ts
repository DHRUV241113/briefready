import type { PipelineStageSummary } from "./types";

export const APP_NAME = "BriefReady";
export const APP_TAGLINE = "Turning Client Requests Into Verified Project Briefs.";
export const APP_HEADLINE = "Agree Scope. Then Build.";
export const TEAM_NAME = "404 Founders";
export const TEAM_MEMBERS = ["Dhruv Prajapati", "Jay Prajapati"] as const;
export const HACKATHON_NAME = "CodePulse – Round 2";

export const EXAMPLE_BAKERY_REQUEST =
  "Hey! Need a clean modern website for our bakery ASAP—maybe by next Friday? Should show our menu, online cake orders, and feel cozy like our shop. Budget is tight so keep it simple. Also please include live delivery tracking and we will send the final photos after you finish the design review on Tuesday.";

export const EXAMPLE_NEGATION_REQUEST =
  "Hi! Looking for a simple one-page portfolio website for my architecture studio. Showcase 6 residential projects with a contact form so visitors can email inquiries. We don't need online payments or user accounts. Keep the tone minimal and warm, and launch sometime next month. Budget around $1,800.";

export const EXAMPLE_CLOTHING_REQUEST =
  "Need a clean modern website for my clothing business ASAP. Budget is tight. Customers should be able to view our products.";

export const EXAMPLE_OAKWOOD_REQUEST = `Hi there,

We are preparing to exhibit at the Autumn Architecture Fair in mid-October and our current website feels dated compared to our recent residential work. We definitely need the redesigned site live at least two weeks before the fair opens.

Our core goal is to showcase 10–12 completed residential projects with large, calm photography and short stories about each home. Potential homeowners should be able to read about our studio approach and submit an inquiry form specifying their site location and approximate budget.

On the nice-to-have side, we might want a way for prospective clients to book a 20-minute intro call directly on the site, and eventually sell two digital renovation guidebooks as PDFs if it does not complicate the schedule.

Please keep the tone refined and uncluttered. Let us know what you need from our team to get started.

Best,
Sarah Chen
Managing Partner, Oakwood Studio`;

export const PIPELINE_STAGES: Array<{
  stage: number;
  key: string;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    stage: 1,
    key: "analyse",
    label: "STEP 1 – ANALYSE",
    shortLabel: "Analyse",
    description: "Understand the complete client request and intent.",
  },
  {
    stage: 2,
    key: "extract",
    label: "STEP 2 – EXTRACT",
    shortLabel: "Extract",
    description: "Extract atomic requirements, exclusions, and statements.",
  },
  {
    stage: 3,
    key: "link_evidence",
    label: "STEP 3 – LINK EVIDENCE",
    shortLabel: "Link Evidence",
    description: "Connect every requirement to an exact verbatim client quote.",
  },
  {
    stage: 4,
    key: "find_conflicts",
    label: "STEP 4 – FIND CONFLICTS",
    shortLabel: "Find Conflicts",
    description: "Detect contradictory requirements and incompatible constraints.",
  },
  {
    stage: 5,
    key: "rank_impact",
    label: "STEP 5 – RANK IMPACT",
    shortLabel: "Rank Impact",
    description: "Rank issues by impact on budget, timeline, and project scope.",
  },
  {
    stage: 6,
    key: "ask_client",
    label: "STEP 6 – ASK CLIENT",
    shortLabel: "Ask Client",
    description: "Generate specific, prioritized clarification questions.",
  },
  {
    stage: 7,
    key: "human_review",
    label: "STEP 7 – HUMAN REVIEW",
    shortLabel: "Human Review",
    description: "Approve, reject, edit, or mark each requirement as TBC.",
  },
  {
    stage: 8,
    key: "build_brief",
    label: "STEP 8 – BUILD BRIEF",
    shortLabel: "Build Brief",
    description: "Generate the final structured, sign-off-ready project brief.",
  },
];

export const STATUS_META = {
  CONFIRMED: {
    label: "Confirmed",
    description: "Explicitly requested and backed by an exact client quotation.",
    dot: "bg-teal-400",
    text: "text-teal-300",
    bg: "bg-teal-500/15",
    border: "border-teal-400/35",
    highlight: "bg-teal-400/25 ring-1 ring-teal-400/70 text-teal-100",
  },
  UNCLEAR: {
    label: "Unclear",
    description: "Mentioned by the client, but vague or not measurable.",
    dot: "bg-amber-400",
    text: "text-amber-300",
    bg: "bg-amber-500/15",
    border: "border-amber-400/35",
    highlight: "bg-amber-400/25 ring-1 ring-amber-400/70 text-amber-100",
  },
  MISSING: {
    label: "Missing",
    description: "Essential decision or constraint not supplied by the client.",
    dot: "bg-sky-400",
    text: "text-sky-300",
    bg: "bg-sky-500/15",
    border: "border-sky-400/35",
    highlight: "bg-sky-400/20 ring-1 ring-sky-400/60 text-sky-100",
  },
  CLASH: {
    label: "Clash",
    description: "Contradictory statements, features, budget, or deadline constraints.",
    dot: "bg-rose-400",
    text: "text-rose-300",
    bg: "bg-rose-500/15",
    border: "border-rose-400/40",
    highlight: "bg-rose-400/25 ring-1 ring-rose-400/70 text-rose-100",
  },
} as const;

export const INITIAL_PIPELINE_SUMMARIES = (
  counts: {
    totalReq: number;
    verifiedQuotes: number;
    conflicts: number;
    criticalOrHigh: number;
    questions: number;
  }
): PipelineStageSummary[] => [
  {
    stage: 1,
    key: "analyse",
    label: "Analyse",
    summary: "Parsed client message, tone, goals, and negation boundaries.",
    status: "completed",
  },
  {
    stage: 2,
    key: "extract",
    label: "Extract",
    summary: `Extracted ${counts.totalReq} atomic requirements, exclusions, and gaps.`,
    status: "completed",
  },
  {
    stage: 3,
    key: "link_evidence",
    label: "Link Evidence",
    summary: `Verified ${counts.verifiedQuotes} verbatim quotation links against source text.`,
    status: "completed",
  },
  {
    stage: 4,
    key: "find_conflicts",
    label: "Find Conflicts",
    summary:
      counts.conflicts > 0
        ? `Flagged ${counts.conflicts} scope, budget, or timeline conflict${counts.conflicts === 1 ? "" : "s"}.`
        : "No direct contradictions detected.",
    status: "completed",
  },
  {
    stage: 5,
    key: "rank_impact",
    label: "Rank Impact",
    summary: `Prioritized ${counts.criticalOrHigh} Critical/High impact issue${counts.criticalOrHigh === 1 ? "" : "s"}.`,
    status: "completed",
  },
  {
    stage: 6,
    key: "ask_client",
    label: "Ask Client",
    summary: `Generated ${counts.questions} prioritized clarification question${counts.questions === 1 ? "" : "s"}.`,
    status: "completed",
  },
  {
    stage: 7,
    key: "human_review",
    label: "Human Review",
    summary: "Awaiting designer approval, rejection, or TBC decisions.",
    status: "awaiting_human",
  },
  {
    stage: 8,
    key: "build_brief",
    label: "Build Brief",
    summary: "Live brief ready — updates automatically as you approve items.",
    status: "completed",
  },
];

export const LOCAL_STORAGE_KEY = "briefready_briefs_v2";
