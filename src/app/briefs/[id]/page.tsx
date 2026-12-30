"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  Lock,
  MessageSquareText,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { ConflictPanel } from "@/components/ConflictPanel";
import { EvidenceInspector } from "@/components/EvidenceInspector";
import { FinalBriefView } from "@/components/FinalBriefView";
import { QuestionsPanel } from "@/components/QuestionsPanel";
import { ReadinessRing } from "@/components/ReadinessRing";
import { RequirementCard } from "@/components/RequirementCard";
import { SourceHighlighter } from "@/components/SourceHighlighter";
import { useToast } from "@/components/ToastProvider";
import { calculateReadinessScore, deriveBriefStatus } from "@/lib/scoring";
import {
  deleteBrief,
  getBriefById,
  saveBrief,
  upsertLocalBrief,
} from "@/lib/storage";
import type {
  ApprovalStatus,
  BriefRecord,
  DecisionLogEntry,
  ImpactLevel,
  Requirement,
  RequirementStatus,
} from "@/lib/types";
import { cn, formatBriefNumber, formatRelativeDate, generateId } from "@/lib/utils";

type WorkspaceTab = "review" | "inspector" | "conflicts" | "questions" | "brief";
type StatusFilter = "ALL" | RequirementStatus;

export default function BriefWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const { user, loading: authLoading } = useAuth();

  const [brief, setBrief] = useState<BriefRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("review");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [conflictHighlight, setConflictHighlight] = useState<{
    quote: string | null;
    status: RequirementStatus;
    label: string;
    reason?: string;
  } | null>(null);

  // Add requirement inline form
  const [showAddReq, setShowAddReq] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState("");
  const [newReqExplanation, setNewReqExplanation] = useState("");
  const [newReqCategory, setNewReqCategory] = useState("Scope");
  const [newReqStatus, setNewReqStatus] = useState<RequirementStatus>("CONFIRMED");
  const [newReqImpact, setNewReqImpact] = useState<ImpactLevel>("Medium");
  const [newReqNegation, setNewReqNegation] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    const id = params?.id;
    if (!id) return;

    setLoading(true);
    getBriefById(id).then((found) => {
      if (!active) return;
      setBrief(found);
      if (found && found.requirements.length > 0) {
        setSelectedReqId(found.requirements[0].id);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [params?.id, authLoading, user]);

  // Apply patch + auto-recalculate readiness score + optional decision log entry
  const applyBriefUpdate = (
    patch: Partial<BriefRecord>,
    logEntry?: {
      action: DecisionLogEntry["action"];
      target: string;
      detail?: string;
    }
  ) => {
    setBrief((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      const nextLog = logEntry
        ? [
            {
              id: generateId("log"),
              timestamp: now,
              action: logEntry.action,
              target: logEntry.target,
              detail: logEntry.detail || "",
            },
            ...(prev.decisionLog || []),
          ].slice(0, 60)
        : prev.decisionLog || [];

      const merged: BriefRecord = {
        ...prev,
        ...patch,
        decisionLog: nextLog,
        updatedAt: now,
      };
      merged.readinessScore = calculateReadinessScore(merged);
      merged.briefStatus = deriveBriefStatus(merged);
      upsertLocalBrief(merged);
      return merged;
    });
    setDirty(true);
  };

  const handleSave = async () => {
    if (!brief) return;
    setSaving(true);
    const result = await saveBrief(brief);
    setBrief(result.brief);
    setDirty(Boolean(result.warning));
    setSaving(false);
    if (result.warning) {
      showToast("Saved locally with notice", {
        description: result.warning,
        type: "warning",
      });
    } else {
      showToast("Brief saved", {
        description:
          result.persistedTo === "supabase"
            ? "Synced to Supabase database and local browser."
            : "Saved locally in your browser (connect Supabase for cloud sync).",
      });
    }
  };

  const handleRegenerate = async () => {
    if (!brief) return;
    setRegenerating(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequest: brief.originalRequest,
          projectHint: brief.projectTitle,
          clientName: brief.clientName,
          sourceType: brief.sourceType,
          projectType: brief.projectType,
        }),
      });
      const text = await res.text();
      let data: { error?: string; brief?: BriefRecord } | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        throw new Error("Server returned an unexpected response. Please try again.");
      }
      if (!res.ok || !data?.brief) throw new Error(data?.error || "Failed to regenerate.");
      const regenerated = data.brief;
      const updated: BriefRecord = {
        ...regenerated,
        id: brief.id,
        briefNumber: brief.briefNumber,
        revision: (brief.revision || 1) + 1,
        createdAt: brief.createdAt,
      };
      await saveBrief(updated);
      setBrief(updated);
      setSelectedReqId(updated.requirements[0]?.id ?? null);
      setDirty(false);
      showToast("Analysis regenerated", {
        description: `Ran fresh 8-stage audit (${
          updated.analysisMode === "gemini" ? "Gemini AI" : "Demo Mode"
        }).`,
      });
    } catch (err) {
      showToast("Regeneration failed", {
        description: err instanceof Error ? err.message : "Please try again.",
        type: "error",
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleDeleteBrief = async () => {
    if (!brief) return;
    await deleteBrief(brief.id);
    showToast("Brief deleted", { type: "info" });
    router.push("/dashboard");
  };

  const handleAddRequirement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brief || !newReqTitle.trim()) return;

    const nextCode = `R-${String(brief.requirements.length + 1).padStart(2, "0")}`;
    const added: Requirement = {
      id: generateId("req"),
      code: nextCode,
      category: newReqCategory.trim() || "Scope",
      title: newReqTitle.trim(),
      evidenceQuote: null,
      lineStart: 0,
      lineEnd: 0,
      matchLabel: "Added manually",
      semanticSupport: "missing",
      semanticLabel: "Manually entered requirement",
      semanticDetail: "Added by the designer during human review.",
      isNegation: newReqNegation,
      explanation:
        newReqExplanation.trim() || "Added manually during designer review.",
      classificationReason: "Manually added by designer during Step 7 Human Review.",
      status: newReqStatus,
      impact: newReqImpact,
      impactAreas: ["scope"],
      approvalStatus: "pending",
      designerNote: "",
      isInferredMissing: newReqStatus === "MISSING",
      evidenceVerified: false,
      createdBy: "user",
    };

    applyBriefUpdate(
      { requirements: [added, ...brief.requirements] },
      {
        action: "requirement_added",
        target: `${nextCode} · ${added.title}`,
        detail: `${added.status} (${added.impact})`,
      }
    );
    setSelectedReqId(added.id);
    setNewReqTitle("");
    setNewReqExplanation("");
    setNewReqNegation(false);
    setShowAddReq(false);
    showToast("Requirement added");
  };

  const handleApproveAllConfirmed = () => {
    if (!brief) return;
    let changed = 0;
    let skippedUnverified = 0;
    const next = brief.requirements.map((r) => {
      if (r.status === "CONFIRMED" && r.approvalStatus === "pending") {
        if (r.createdBy === "user" || r.evidenceVerified) {
          changed += 1;
          return { ...r, approvalStatus: "approved" as ApprovalStatus };
        }
        skippedUnverified += 1;
      }
      return r;
    });
    if (changed === 0) {
      showToast(
        skippedUnverified > 0
          ? "Unverified items require manual check"
          : "No pending confirmed items left",
        {
          description:
            skippedUnverified > 0
              ? `${skippedUnverified} item(s) lacked a verbatim quote match — review manually.`
              : undefined,
          type: skippedUnverified > 0 ? "warning" : "info",
        }
      );
      return;
    }
    applyBriefUpdate(
      { requirements: next },
      {
        action: "requirement_approved",
        target: `Bulk approved ${changed} confirmed item(s)`,
        detail:
          skippedUnverified > 0
            ? `${skippedUnverified} unverified quote(s) left pending`
            : "All verified against source text",
      }
    );
    showToast(`Approved ${changed} evidence-backed item${changed === 1 ? "" : "s"}`, {
      description:
        skippedUnverified > 0
          ? `${skippedUnverified} unverified item(s) left pending for manual review.`
          : undefined,
    });
  };

  const handleJumpToRequirementCode = (code: string) => {
    if (!brief) return;
    const target = brief.requirements.find((r) => r.code === code);
    if (!target) return;
    setConflictHighlight(null);
    setSelectedReqId(target.id);
    setActiveTab("inspector");
  };

  const counts = useMemo(() => {
    if (!brief) {
      return {
        ALL: 0,
        CONFIRMED: 0,
        UNCLEAR: 0,
        MISSING: 0,
        CLASH: 0,
        approved: 0,
        unresolvedConflicts: 0,
        openQuestions: 0,
      };
    }
    return {
      ALL: brief.requirements.length,
      CONFIRMED: brief.requirements.filter((r) => r.status === "CONFIRMED").length,
      UNCLEAR: brief.requirements.filter((r) => r.status === "UNCLEAR").length,
      MISSING: brief.requirements.filter((r) => r.status === "MISSING").length,
      CLASH: brief.requirements.filter((r) => r.status === "CLASH").length,
      approved: brief.requirements.filter((r) => r.approvalStatus === "approved").length,
      unresolvedConflicts: brief.conflicts.filter((c) => !c.resolved).length,
      openQuestions: brief.questions.filter((q) => !q.answered).length,
    };
  }, [brief]);

  const filteredRequirements = useMemo(() => {
    if (!brief) return [];
    if (statusFilter === "ALL") return brief.requirements;
    return brief.requirements.filter((r) => r.status === statusFilter);
  }, [brief, statusFilter]);

  if (loading) {
    return (
      <AppShell title="Loading brief...">
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60 lg:col-span-5" />
            <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60 lg:col-span-7" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (!brief) {
    return (
      <AppShell title="Brief Not Found">
        <div className="surface-card flex flex-col items-center justify-center p-12 text-center">
          <AlertTriangle className="mb-3 h-10 w-10 text-amber-400" />
          <h2 className="text-lg font-bold text-white">
            We couldn&apos;t find that project brief
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-400">
            It may have been deleted from this browser or belongs to a different
            Supabase project.
          </p>
          <div className="mt-5 flex gap-3">
            <Link href="/dashboard" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Link>
            <Link href="/analyze" className="btn-primary">
              Analyze New Request
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={brief.projectTitle}
      subtitle={`No. ${formatBriefNumber(brief.briefNumber)} · ${brief.clientName || "Client"} · Updated ${formatRelativeDate(brief.updatedAt)}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating || brief.isLockedApproved}
            className="btn-secondary hidden py-2 text-xs sm:inline-flex"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", regenerating && "animate-spin")}
            />
            {regenerating ? "Re-running..." : "Regenerate"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn-primary py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : dirty ? "Save Changes" : "Saved"}
          </button>
        </div>
      }
    >
      {/* Demo Mode Notice Banner */}
      {brief.analysisMode === "demo" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              <strong className="text-amber-300">Demo Mode Analysis:</strong>{" "}
              {brief.demoReason ||
                "Add GEMINI_API_KEY in .env.local or Vercel Environment Variables to switch to live Gemini AI."}
            </p>
          </div>
          <Link
            href="/about#configuration"
            className="shrink-0 font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
          >
            Setup Gemini API
          </Link>
        </div>
      )}

      {/* Summary Header Card */}
      <div className="surface-card mb-6 flex flex-col justify-between gap-5 p-5 md:flex-row md:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-teal-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
            <span className="text-slate-700">/</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
              No. {formatBriefNumber(brief.briefNumber)} · Rev.{" "}
              {String(brief.revision || 1).padStart(2, "0")}
            </span>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                brief.analysisMode === "gemini"
                  ? "border-teal-400/35 bg-teal-500/10 text-teal-300"
                  : "border-amber-400/35 bg-amber-500/10 text-amber-300"
              )}
            >
              {brief.analysisMode === "gemini"
                ? `Gemini AI · ${brief.modelUsed}`
                : "Demo Mode Engine"}
            </span>
            {brief.projectType && brief.projectType !== "auto" && (
              <span className="rounded-full border border-slate-700 bg-navy-950 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300">
                {brief.projectType}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-navy-950 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300">
              {brief.isLockedApproved ? (
                <Lock className="h-3 w-3 text-emerald-400" />
              ) : (
                <ShieldCheck className="h-3 w-3 text-teal-400" />
              )}
              {brief.isLockedApproved
                ? "Locked Approved"
                : brief.briefStatus.replace(/_/g, " ")}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-300">
            {brief.projectOverview}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <span className="text-teal-300">
              <strong>{counts.CONFIRMED}</strong> Confirmed
            </span>
            <span className="text-amber-300">
              <strong>{counts.UNCLEAR}</strong> Unclear
            </span>
            <span className="text-sky-300">
              <strong>{counts.MISSING}</strong> Missing
            </span>
            <span className="text-rose-300">
              <strong>{counts.CLASH}</strong> Clash
            </span>
            <button
              type="button"
              onClick={handleDeleteBrief}
              className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" /> Delete Brief
            </button>
          </div>
        </div>

        <ReadinessRing score={brief.readinessScore} size={92} label="Ready" />
      </div>

      {/* Navigation Tabs */}
      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        {[
          {
            id: "review" as const,
            label: "Review Requirements",
            badge: `${counts.approved}/${counts.ALL}`,
            icon: CheckCircle2,
          },
          {
            id: "inspector" as const,
            label: "Evidence Inspector",
            badge: `${brief.requirements.filter((r) => r.evidenceVerified).length}`,
            icon: FileSearch,
          },
          {
            id: "conflicts" as const,
            label: "Conflicts",
            badge: String(counts.unresolvedConflicts),
            icon: AlertOctagon,
            danger: counts.unresolvedConflicts > 0,
          },
          {
            id: "questions" as const,
            label: "Client Questions",
            badge: `${counts.openQuestions} open`,
            icon: MessageSquareText,
          },
          {
            id: "brief" as const,
            label: "Final Brief & Export",
            badge: "PDF",
            icon: FileCheck2,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm",
                active
                  ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                  : "border-slate-800 bg-navy-900/70 text-slate-400 hover:border-slate-700 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono text-[10px]",
                  tab.danger
                    ? "bg-rose-500/20 text-rose-300"
                    : active
                      ? "bg-teal-400/20 text-teal-200"
                      : "bg-slate-800 text-slate-400"
                )}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "review" && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <SourceHighlighter
              originalRequest={brief.originalRequest}
              requirements={brief.requirements}
              selectedRequirementId={conflictHighlight ? null : selectedReqId}
              customHighlight={conflictHighlight}
              onSelectRequirement={(reqId) => {
                setConflictHighlight(null);
                setSelectedReqId(reqId);
              }}
            />
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-1.5">
                {(["ALL", "CONFIRMED", "UNCLEAR", "MISSING", "CLASH"] as StatusFilter[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                        statusFilter === f
                          ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                          : "border-slate-800 bg-navy-900 text-slate-400 hover:text-white"
                      )}
                    >
                      {f} ({counts[f]})
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApproveAllConfirmed}
                  className="btn-secondary py-1.5 text-xs"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Approve Confirmed
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddReq((v) => !v)}
                  className="btn-primary py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </button>
              </div>
            </div>

            {showAddReq && (
              <form
                onSubmit={handleAddRequirement}
                className="surface-card space-y-3 border-teal-400/30 p-4"
              >
                <h4 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                  Add Manual Requirement
                </h4>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newReqTitle}
                    onChange={(e) => setNewReqTitle(e.target.value)}
                    placeholder="Requirement title (e.g., Mobile-friendly checkout)"
                    className="input-field py-2 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={newReqCategory}
                    onChange={(e) => setNewReqCategory(e.target.value)}
                    placeholder="Category"
                    className="input-field py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  value={newReqExplanation}
                  onChange={(e) => setNewReqExplanation(e.target.value)}
                  placeholder="Why is this required or excluded?"
                  className="input-field py-2 text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={newReqStatus}
                    onChange={(e) =>
                      setNewReqStatus(e.target.value as RequirementStatus)
                    }
                    className="input-field w-32 py-1.5 text-xs"
                  >
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="UNCLEAR">Unclear</option>
                    <option value="MISSING">Missing</option>
                    <option value="CLASH">Clash</option>
                  </select>
                  <select
                    value={newReqImpact}
                    onChange={(e) => setNewReqImpact(e.target.value as ImpactLevel)}
                    className="input-field w-28 py-1.5 text-xs"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={newReqNegation}
                      onChange={(e) => setNewReqNegation(e.target.checked)}
                      className="rounded border-slate-600 bg-navy-950 text-teal-500"
                    />
                    Explicit exclusion
                  </label>
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddReq(false)}
                      className="btn-ghost py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary py-1.5 text-xs">
                      Add Requirement
                    </button>
                  </div>
                </div>
              </form>
            )}

            {filteredRequirements.length === 0 ? (
              <div className="surface-card p-8 text-center text-xs text-slate-400">
                No requirements match the selected filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredRequirements.map((req) => (
                  <RequirementCard
                    key={req.id}
                    requirement={req}
                    isSelected={selectedReqId === req.id && !conflictHighlight}
                    onSelect={() => {
                      setConflictHighlight(null);
                      setSelectedReqId(req.id);
                    }}
                    onInspect={() => {
                      setConflictHighlight(null);
                      setSelectedReqId(req.id);
                      setActiveTab("inspector");
                    }}
                    onApprovalChange={(nextStatus) => {
                      const action =
                        nextStatus === "approved"
                          ? "requirement_approved"
                          : nextStatus === "rejected"
                            ? "requirement_rejected"
                            : "requirement_tbc";
                      applyBriefUpdate(
                        {
                          requirements: brief.requirements.map((item) =>
                            item.id === req.id
                              ? { ...item, approvalStatus: nextStatus }
                              : item
                          ),
                        },
                        {
                          action,
                          target: `${req.code || "REQ"} · ${req.title}`,
                        }
                      );
                      if (
                        nextStatus === "approved" &&
                        (req.status === "MISSING" || req.status === "CLASH")
                      ) {
                        showToast("Approved non-confirmed item", {
                          description:
                            "Make sure you confirmed this decision with the client first.",
                          type: "warning",
                        });
                      }
                    }}
                    onUpdate={(patch) => {
                      applyBriefUpdate(
                        {
                          requirements: brief.requirements.map((item) =>
                            item.id === req.id ? { ...item, ...patch } : item
                          ),
                        },
                        {
                          action: "requirement_edited",
                          target: `${req.code || "REQ"} · ${patch.title || req.title}`,
                        }
                      );
                      showToast("Requirement updated");
                    }}
                    onDelete={() => {
                      applyBriefUpdate({
                        requirements: brief.requirements.filter(
                          (item) => item.id !== req.id
                        ),
                      });
                      if (selectedReqId === req.id) setSelectedReqId(null);
                      showToast("Requirement removed", { type: "info" });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "inspector" && (
        <EvidenceInspector
          originalRequest={brief.originalRequest}
          requirements={brief.requirements}
          selectedRequirementId={selectedReqId}
          onSelectRequirement={(id) => setSelectedReqId(id)}
          onUpdateRequirement={(id, patch, label) => {
            const existing = brief.requirements.find((r) => r.id === id);
            const action: DecisionLogEntry["action"] =
              patch.approvalStatus === "approved"
                ? "requirement_approved"
                : patch.approvalStatus === "rejected"
                  ? "requirement_rejected"
                  : patch.approvalStatus === "tbc"
                    ? "requirement_tbc"
                    : "requirement_edited";
            applyBriefUpdate(
              {
                requirements: brief.requirements.map((item) =>
                  item.id === id ? { ...item, ...patch } : item
                ),
              },
              {
                action,
                target: `${existing?.code || "REQ"} · ${existing?.title || "Item"}`,
                detail: label || "",
              }
            );
          }}
        />
      )}

      {activeTab === "conflicts" && (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <SourceHighlighter
              originalRequest={brief.originalRequest}
              requirements={brief.requirements}
              selectedRequirementId={null}
              customHighlight={conflictHighlight}
            />
          </div>
          <div className="lg:col-span-7">
            <ConflictPanel
              conflicts={brief.conflicts}
              onHighlightQuote={(quote, label, description) =>
                setConflictHighlight({
                  quote,
                  status: "CLASH",
                  label,
                  reason: description,
                })
              }
              onToggleResolve={(id, resolved, note) => {
                const target = brief.conflicts.find((c) => c.id === id);
                applyBriefUpdate(
                  {
                    conflicts: brief.conflicts.map((c) =>
                      c.id === id
                        ? { ...c, resolved, resolutionNote: note }
                        : c
                    ),
                  },
                  {
                    action: resolved ? "conflict_resolved" : "conflict_reopened",
                    target: target?.title || "Conflict",
                    detail: note,
                  }
                );
                showToast(resolved ? "Conflict resolved" : "Conflict reopened");
              }}
            />
          </div>
        </div>
      )}

      {activeTab === "questions" && (
        <QuestionsPanel
          questions={brief.questions}
          projectTitle={brief.projectTitle}
          clientName={brief.clientName || "Client"}
          onJumpToRequirementCode={handleJumpToRequirementCode}
          onChange={(nextQuestions) =>
            applyBriefUpdate({ questions: nextQuestions })
          }
        />
      )}

      {activeTab === "brief" && (
        <FinalBriefView
          brief={brief}
          onUpdateBrief={(patch, logEntry) => applyBriefUpdate(patch, logEntry)}
          onSaveBrief={handleSave}
          saving={saving}
        />
      )}
    </AppShell>
  );
}
