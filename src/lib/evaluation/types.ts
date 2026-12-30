/**
 * Round 3 Readiness — Evaluation Harness & Privacy Audit Types
 * ---------------------------------------------------------------------------
 * These interfaces prepare BriefReady for CodePulse Round 3 without
 * cluttering the Round 2 MVP runtime:
 *  1. Golden benchmark suite (25+ messy client messages)
 *  2. Multi-model AI comparison & accuracy/citation-grounding reporting
 *  3. Automated privacy (PII) checks & structured error telemetry
 */

import type { RequirementStatus } from "@/lib/types";

export interface GoldenTestCase {
  id: string;
  label: string;
  channel: "email" | "whatsapp" | "slack" | "call_notes";
  clientRequest: string;
  expectedConfirmedKeywords: string[];
  expectedExclusions: string[];
  expectedUnclearKeywords: string[];
  expectedMissingDimensions: string[];
  expectedConflictCountMin: number;
  notes?: string;
}

export interface ModelEvaluationMetrics {
  modelId: string;
  testCaseId: string;
  latencyMs: number;
  schemaValidOnFirstTry: boolean;
  citationGroundingRate: number; // % of non-MISSING items with verbatim quotes
  negationPreservationRate: number; // % of negative statements correctly kept negative
  conflictRecall: number;
  classificationBreakdown: Record<RequirementStatus, number>;
  errors: string[];
}

export interface PrivacyAuditFinding {
  type: "email" | "phone" | "url_secret" | "payment_info" | "address";
  maskedPreview: string;
  startIndex: number;
  endIndex: number;
  severity: "warning" | "high";
}

export interface PrivacyAuditReport {
  checkedAt: string;
  containsSensitiveData: boolean;
  findings: PrivacyAuditFinding[];
}
