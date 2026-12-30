import type { BriefRecord } from "@/lib/types";

/**
 * Deterministic Readiness Score (0–100)
 * ---------------------------------------------------------------------------
 * Transparent, weighted formula computed in deterministic code (NOT the LLM).
 * Reflects how safe it is to start execution on this brief right now.
 */
export function calculateReadinessScore(
  brief: Pick<BriefRecord, "requirements" | "conflicts">
): number {
  const { requirements, conflicts } = brief;
  if (requirements.length === 0) return 0;

  let score = 100;

  const activeRequirements = requirements.filter((r) => r.approvalStatus !== "rejected");
  const unclearPending = activeRequirements.filter(
    (r) => r.status === "UNCLEAR" && r.approvalStatus !== "approved"
  ).length;
  const missingPending = activeRequirements.filter(
    (r) => r.status === "MISSING" && r.approvalStatus !== "approved"
  ).length;
  const clashPending = activeRequirements.filter(
    (r) => r.status === "CLASH" && r.approvalStatus !== "approved"
  ).length;
  const unresolvedConflicts = conflicts.filter((c) => !c.resolved).length;
  const approvedCount = activeRequirements.filter(
    (r) => r.approvalStatus === "approved"
  ).length;

  score -= unresolvedConflicts * 14;
  score -= clashPending * 6;
  score -= missingPending * 8;
  score -= unclearPending * 6;

  // Reward human verification progress
  const approvalBonus = Math.min(20, Math.round((approvedCount / Math.max(1, activeRequirements.length)) * 20));
  score += approvalBonus;

  return Math.max(8, Math.min(100, Math.round(score)));
}

export function deriveBriefStatus(
  brief: Pick<BriefRecord, "requirements" | "conflicts"> & {
    isLockedApproved?: boolean;
  }
): BriefRecord["briefStatus"] {
  if (brief.isLockedApproved) return "approved";
  const active = brief.requirements.filter((r) => r.approvalStatus !== "rejected");
  if (active.length === 0) return "draft";

  const approved = active.filter((r) => r.approvalStatus === "approved").length;
  const unresolvedConflicts = brief.conflicts.filter((c) => !c.resolved).length;

  if (approved === active.length && unresolvedConflicts === 0) {
    return "approved";
  }
  if (approved > 0) {
    return "partially_approved";
  }
  return "in_review";
}

export function computeDashboardStats(briefs: BriefRecord[]) {
  let approvedRequirements = 0;
  let pendingRequirements = 0;
  let unresolvedConflicts = 0;
  let totalClashes = 0;

  for (const brief of briefs) {
    for (const req of brief.requirements) {
      if (req.approvalStatus === "approved") approvedRequirements += 1;
      else if (req.approvalStatus === "pending" || req.approvalStatus === "tbc") {
        pendingRequirements += 1;
      }
      if (req.status === "CLASH" && req.approvalStatus !== "rejected" && req.approvalStatus !== "approved") {
        totalClashes += 1;
      }
    }
    unresolvedConflicts += brief.conflicts.filter((c) => !c.resolved).length;
  }

  return {
    totalBriefs: briefs.length,
    approvedRequirements,
    pendingRequirements,
    unresolvedConflicts,
    totalClashes,
  };
}
