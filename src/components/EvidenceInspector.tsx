"use client";

import React, { useEffect, useState } from "react";
import {
  Ban,
  Check,
  FileSearch,
  HelpCircle,
  Save,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  classifySemanticSupport,
  locateQuoteWithLines,
  splitLineForHighlight,
} from "@/lib/analyzer/evidence";
import type {
  ApprovalStatus,
  Requirement,
  RequirementStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ApprovalStatusBadge,
  ImpactBadge,
  RequirementStatusBadge,
} from "./StatusBadge";
import { useToast } from "./ToastProvider";

interface EvidenceInspectorProps {
  originalRequest: string;
  requirements: Requirement[];
  selectedRequirementId: string | null;
  onSelectRequirement: (id: string) => void;
  onUpdateRequirement: (id: string, patch: Partial<Requirement>, logAction?: string) => void;
}

export function EvidenceInspector({
  originalRequest,
  requirements,
  selectedRequirementId,
  onSelectRequirement,
  onUpdateRequirement,
}: EvidenceInspectorProps) {
  const { showToast } = useToast();
  const activeReq =
    requirements.find((r) => r.id === selectedRequirementId) ??
    requirements[0] ??
    null;

  const [noteDraft, setNoteDraft] = useState(activeReq?.designerNote || "");

  useEffect(() => {
    setNoteDraft(activeReq?.designerNote || "");
  }, [activeReq?.id, activeReq?.designerNote]);

  if (!activeReq) {
    return (
      <div className="surface-card p-12 text-center text-sm text-slate-400">
        No extracted requirements available to inspect.
      </div>
    );
  }

  const lines = originalRequest.split(/\r?\n/);
  const exactCheck = locateQuoteWithLines(originalRequest, activeReq.evidenceQuote);
  const semanticCheck = classifySemanticSupport(
    activeReq.status,
    activeReq.evidenceQuote,
    exactCheck.verified
  );

  const handleSaveNote = () => {
    onUpdateRequirement(
      activeReq.id,
      { designerNote: noteDraft.trim() },
      "Note updated"
    );
    showToast("Reviewer note saved", {
      description: `${activeReq.code || "Requirement"} note updated.`,
    });
  };

  return (
    <section aria-label="Evidence inspector" className="grid items-start gap-6 lg:grid-cols-12">
      {/* Sidebar Requirement List */}
      <aside className="surface-card overflow-hidden lg:col-span-4">
        <div className="border-b border-slate-800/80 px-4 py-3">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-400">
            Select Requirement To Verify
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {requirements.filter((r) => r.evidenceVerified).length} of{" "}
            {requirements.length} linked to verbatim quotes
          </p>
        </div>

        <div className="max-h-[600px] divide-y divide-slate-800/70 overflow-y-auto">
          {requirements.map((req, idx) => {
            const isActive = req.id === activeReq.id;
            const displayCode = req.code || `R-${String(idx + 1).padStart(2, "0")}`;
            return (
              <button
                key={req.id}
                type="button"
                onClick={() => onSelectRequirement(req.id)}
                className={cn(
                  "w-full px-4 py-3.5 text-left transition-colors",
                  isActive
                    ? "bg-teal-500/10 ring-1 ring-inset ring-teal-400/35"
                    : "hover:bg-navy-850/70"
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-slate-400">
                    {displayCode}
                    {req.lineStart > 0 ? ` · L${String(req.lineStart).padStart(2, "0")}` : ""}
                  </span>
                  <RequirementStatusBadge status={req.status} size="xs" />
                </div>
                <p className="text-xs font-semibold leading-snug text-white">
                  {req.title}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span>{req.category || "Scope"}</span>
                  <span className="capitalize">{req.approvalStatus}</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Dual-Check Verification Panel */}
      <div className="surface-card overflow-hidden lg:col-span-8">
        {/* Header */}
        <div className="border-b border-slate-800/80 bg-navy-850/80 px-5 py-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
              <FileSearch className="h-3.5 w-3.5 text-teal-400" />
              <span className="font-semibold text-teal-300">
                {activeReq.code || "REQ"}
              </span>
              <span>·</span>
              <span>{activeReq.category || "Scope"}</span>
              <ImpactBadge level={activeReq.impact} />
              {activeReq.isNegation && (
                <span className="rounded border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-violet-300">
                  Exclusion
                </span>
              )}
            </div>
            <ApprovalStatusBadge status={activeReq.approvalStatus} />
          </div>
          <h3 className="text-lg font-bold leading-snug text-white">
            {activeReq.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {activeReq.explanation}
          </p>
        </div>

        <div className="space-y-6 p-5">
          {/* Dual Verification Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-navy-950/75 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Exact Quotation Verification
                </span>
                {exactCheck.verified ? (
                  <ShieldCheck className="h-4 w-4 text-teal-400" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                )}
              </div>
              <p
                className={cn(
                  "mt-1.5 text-sm font-bold",
                  exactCheck.verified ? "text-teal-300" : "text-rose-300"
                )}
              >
                {exactCheck.matchLabel}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {exactCheck.verified
                  ? `Located verbatim on line ${String(exactCheck.lineStart).padStart(2, "0")}${
                      exactCheck.lineEnd > exactCheck.lineStart
                        ? `–${String(exactCheck.lineEnd).padStart(2, "0")}`
                        : ""
                    } of the original client request.`
                  : "No matching verbatim substring exists inside the original client message."}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-navy-950/75 p-4">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Semantic Support Verification
              </span>
              <p
                className={cn(
                  "mt-1.5 text-sm font-bold",
                  semanticCheck.level === "explicit"
                    ? "text-teal-300"
                    : semanticCheck.level === "conditional"
                      ? "text-amber-300"
                      : "text-rose-300"
                )}
              >
                {semanticCheck.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {semanticCheck.detail}
              </p>
            </div>
          </div>

          {/* Line-Numbered Highlighted Client Request */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Original Client Request (Line-Numbered)
              </h4>
              {exactCheck.verified && activeReq.evidenceQuote && (
                <span className="text-[11px] text-teal-300">
                  Highlighted phrase linked to {activeReq.code || "item"}
                </span>
              )}
            </div>

            <div className="max-h-[300px] divide-y divide-slate-800/50 overflow-y-auto rounded-xl border border-slate-800 bg-navy-950/80">
              {lines.map((line, index) => {
                const lineNo = index + 1;
                const segments = splitLineForHighlight(line, activeReq.evidenceQuote);
                const lineHasMatch = segments.some((s) => s.highlighted);
                return (
                  <div
                    key={lineNo}
                    className={cn(
                      "flex items-baseline gap-3 px-3.5 py-2 text-xs leading-relaxed sm:text-sm",
                      lineHasMatch
                        ? "bg-teal-500/10 text-white"
                        : "text-slate-300"
                    )}
                  >
                    <span className="w-7 shrink-0 select-none font-mono text-[11px] tabular-nums text-slate-500">
                      L{String(lineNo).padStart(2, "0")}
                    </span>
                    <span className="whitespace-pre-wrap break-words">
                      {line === ""
                        ? "\u00A0"
                        : segments.map((seg, i) =>
                            seg.highlighted ? (
                              <mark
                                key={i}
                                className={cn(
                                  "rounded px-1 py-0.5 font-medium",
                                  activeReq.status === "CONFIRMED"
                                    ? "bg-teal-400/30 text-teal-100 ring-1 ring-teal-400/60"
                                    : activeReq.status === "CLASH"
                                      ? "bg-rose-400/30 text-rose-100 ring-1 ring-rose-400/60"
                                      : "bg-amber-400/30 text-amber-100 ring-1 ring-amber-400/60"
                                )}
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <React.Fragment key={i}>{seg.text}</React.Fragment>
                            )
                          )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Classification Override & Approval Gate */}
          <div className="space-y-4 border-t border-slate-800/80 pt-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Classification Override
                </span>
                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-navy-950 p-1">
                  {(["CONFIRMED", "UNCLEAR", "MISSING", "CLASH"] as RequirementStatus[]).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          const updatedExact = locateQuoteWithLines(
                            originalRequest,
                            status === "MISSING" ? null : activeReq.evidenceQuote
                          );
                          const updatedSemantic = classifySemanticSupport(
                            status,
                            status === "MISSING" ? null : activeReq.evidenceQuote,
                            updatedExact.verified
                          );
                          onUpdateRequirement(activeReq.id, {
                            status,
                            evidenceVerified:
                              status === "MISSING" ? false : updatedExact.verified,
                            isInferredMissing:
                              status === "MISSING" || !updatedExact.verified,
                            semanticSupport: updatedSemantic.level,
                            semanticLabel: updatedSemantic.label,
                            semanticDetail: updatedSemantic.detail,
                          });
                        }}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                          activeReq.status === status
                            ? "bg-teal-500/20 text-teal-200 ring-1 ring-teal-400/40"
                            : "text-slate-400 hover:text-white"
                        )}
                      >
                        {status}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <span className="mb-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Human Approval Gate
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { value: "approved", label: "Approve", icon: Check },
                      { value: "tbc", label: "TBC", icon: HelpCircle },
                      { value: "rejected", label: "Reject", icon: Ban },
                    ] as Array<{
                      value: ApprovalStatus;
                      label: string;
                      icon: React.ComponentType<{ className?: string }>;
                    }>
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = activeReq.approvalStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onUpdateRequirement(activeReq.id, {
                            approvalStatus: opt.value,
                          })
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
                          active && opt.value === "approved"
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                            : active && opt.value === "tbc"
                              ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                              : active && opt.value === "rejected"
                                ? "border-slate-500 bg-slate-700/60 text-white"
                                : "border-slate-700 bg-navy-950 text-slate-300 hover:border-teal-400/50 hover:text-white"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Persistent Reviewer Note */}
            <div>
              <label
                htmlFor="inspector-reviewer-note"
                className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Designer Reviewer Note
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="inspector-reviewer-note"
                  type="text"
                  maxLength={1500}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Record scope boundary, client follow-up, or pricing note..."
                  className="input-field flex-1 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSaveNote}
                  className="btn-secondary shrink-0 py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Save Note
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
