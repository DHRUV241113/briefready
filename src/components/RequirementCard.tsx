"use client";

import React, { useState } from "react";
import {
  Ban,
  Check,
  Edit3,
  FileSearch,
  HelpCircle,
  Quote,
  Save,
  SearchX,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import type {
  ApprovalStatus,
  ImpactLevel,
  Requirement,
  RequirementStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ApprovalStatusBadge,
  ImpactBadge,
  RequirementStatusBadge,
} from "./StatusBadge";

interface RequirementCardProps {
  requirement: Requirement;
  isSelected: boolean;
  onSelect: () => void;
  onInspect?: () => void;
  onApprovalChange: (status: ApprovalStatus) => void;
  onUpdate: (patch: Partial<Requirement>) => void;
  onDelete: () => void;
}

export function RequirementCard({
  requirement,
  isSelected,
  onSelect,
  onInspect,
  onApprovalChange,
  onUpdate,
  onDelete,
}: RequirementCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(requirement.title);
  const [draftExplanation, setDraftExplanation] = useState(requirement.explanation);
  const [draftStatus, setDraftStatus] = useState<RequirementStatus>(requirement.status);
  const [draftImpact, setDraftImpact] = useState<ImpactLevel>(requirement.impact);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    onUpdate({
      title: draftTitle.trim(),
      explanation: draftExplanation.trim() || requirement.explanation,
      status: draftStatus,
      impact: draftImpact,
    });
    setEditing(false);
  };

  return (
    <article
      onClick={() => {
        if (!editing) onSelect();
      }}
      className={cn(
        "group cursor-pointer rounded-xl border p-4 transition-all duration-200",
        isSelected
          ? "border-teal-400/65 bg-navy-850 shadow-lg shadow-teal-500/10"
          : "border-slate-800/90 bg-navy-900/75 hover:border-slate-700 hover:bg-navy-850/70",
        requirement.approvalStatus === "rejected" && "opacity-60"
      )}
    >
      {editing ? (
        <form onSubmit={handleSave} className="space-y-3" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="input-field py-2 text-sm font-medium"
            placeholder="Requirement title"
            required
          />
          <textarea
            rows={2}
            value={draftExplanation}
            onChange={(e) => setDraftExplanation(e.target.value)}
            className="input-field py-2 text-xs"
            placeholder="Explanation and scope impact"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value as RequirementStatus)}
              className="input-field py-1.5 text-xs"
            >
              <option value="CONFIRMED">Confirmed</option>
              <option value="UNCLEAR">Unclear</option>
              <option value="MISSING">Missing</option>
              <option value="CLASH">Clash</option>
            </select>
            <select
              value={draftImpact}
              onChange={(e) => setDraftImpact(e.target.value as ImpactLevel)}
              className="input-field py-1.5 text-xs"
            >
              <option value="Critical">Critical Impact</option>
              <option value="High">High Impact</option>
              <option value="Medium">Medium Impact</option>
              <option value="Low">Low Impact</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraftTitle(requirement.title);
                setDraftExplanation(requirement.explanation);
                setDraftStatus(requirement.status);
                setDraftImpact(requirement.impact);
                setEditing(false);
              }}
              className="btn-ghost py-1.5 text-xs"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
            <button type="submit" className="btn-primary py-1.5 text-xs">
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Badges row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {requirement.code && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
                  {requirement.code}
                </span>
              )}
              <RequirementStatusBadge status={requirement.status} size="xs" />
              <ImpactBadge level={requirement.impact} />
              {requirement.category && (
                <span className="hidden rounded border border-slate-700/70 bg-navy-950 px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline">
                  {requirement.category}
                </span>
              )}
              {requirement.isNegation && (
                <span className="inline-flex items-center rounded-md border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                  Exclusion
                </span>
              )}
              {requirement.createdBy === "ai" &&
                requirement.status !== "MISSING" &&
                !requirement.evidenceVerified && (
                  <span className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Unverified Quote
                  </span>
                )}
              {requirement.createdBy === "user" && (
                <span className="inline-flex items-center rounded-md border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  Added
                </span>
              )}
            </div>
            <ApprovalStatusBadge status={requirement.approvalStatus} />
          </div>

          {/* Title & explanation */}
          <h4 className="mt-2.5 text-sm font-semibold text-white">
            {requirement.title}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {requirement.explanation}
          </p>

          {/* Evidence quote or inferred missing marker */}
          {requirement.evidenceQuote ? (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-800 bg-navy-950/70 px-3 py-2">
              <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400/80" />
              <span className="flex-1 font-mono text-[11px] leading-relaxed text-slate-300">
                &ldquo;{requirement.evidenceQuote}&rdquo;
              </span>
              {requirement.lineStart > 0 && (
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  L{String(requirement.lineStart).padStart(2, "0")}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-dashed border-sky-400/30 bg-sky-500/5 px-3 py-1.5 text-[11px] text-sky-300/90">
              <SearchX className="h-3.5 w-3.5 shrink-0" />
              Inferred missing item — no supporting quotation in original text
            </div>
          )}

          {requirement.designerNote && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-400/20 bg-amber-500/5 px-3 py-1.5 text-[11px] text-amber-200/90">
              <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
              <span>{requirement.designerNote}</span>
            </div>
          )}

          {/* Impact areas */}
          {requirement.impactAreas.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {requirement.impactAreas.map((area) => (
                <span
                  key={area}
                  className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-400"
                >
                  {area}
                </span>
              ))}
            </div>
          )}

          {/* Action bar */}
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onApprovalChange("approved")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all",
                  requirement.approvalStatus === "approved"
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                    : "border-slate-700 bg-navy-950 text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300"
                )}
              >
                <Check className="h-3 w-3" /> Approve
              </button>
              <button
                type="button"
                onClick={() => onApprovalChange("tbc")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all",
                  requirement.approvalStatus === "tbc"
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                    : "border-slate-700 bg-navy-950 text-slate-300 hover:border-amber-400/50 hover:text-amber-300"
                )}
              >
                <HelpCircle className="h-3 w-3" /> TBC
              </button>
              <button
                type="button"
                onClick={() => onApprovalChange("rejected")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all",
                  requirement.approvalStatus === "rejected"
                    ? "border-slate-500 bg-slate-700/60 text-white"
                    : "border-slate-700 bg-navy-950 text-slate-400 hover:border-rose-400/50 hover:text-rose-300"
                )}
              >
                <Ban className="h-3 w-3" /> Reject
              </button>
            </div>

            <div className="flex items-center gap-1">
              {onInspect && (
                <button
                  type="button"
                  onClick={onInspect}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-teal-300 hover:bg-teal-500/15"
                  title="Open in Evidence Inspector"
                >
                  <FileSearch className="h-3.5 w-3.5" /> Inspect
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                title="Edit requirement"
                aria-label="Edit requirement"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                title="Delete requirement"
                aria-label="Delete requirement"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
