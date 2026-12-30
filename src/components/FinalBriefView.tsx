"use client";

import React, { useState } from "react";
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileCode2,
  FileDown,
  History,
  Lock,
  Plus,
  Printer,
  Save,
  Sparkles,
  Square,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  buildCompleteBriefMarkdown,
  copyToClipboard,
  downloadJsonFile,
  downloadMarkdownFile,
  exportBriefAsPdf,
  formatQuestionsForCopy,
} from "@/lib/export";
import { downloadBriefPdfFile } from "@/lib/pdf-generator";
import type { BriefRecord, DraftBriefSections } from "@/lib/types";
import { cn, formatBriefNumber, formatFullDate, generateId } from "@/lib/utils";
import { ImpactBadge, RequirementStatusBadge } from "./StatusBadge";
import { useToast } from "./ToastProvider";

interface FinalBriefViewProps {
  brief: BriefRecord;
  onUpdateBrief: (
    patch: Partial<BriefRecord>,
    logEntry?: {
      action:
        | "brief_drafted"
        | "brief_approved"
        | "brief_reopened";
      target: string;
      detail?: string;
    }
  ) => void;
  onSaveBrief: () => Promise<void>;
  saving?: boolean;
}

export function FinalBriefView({
  brief,
  onUpdateBrief,
  onSaveBrief,
  saving = false,
}: FinalBriefViewProps) {
  const { showToast } = useToast();
  const [newDeliverable, setNewDeliverable] = useState("");
  const [copiedFull, setCopiedFull] = useState(false);
  const [drafting, setDrafting] = useState(false);

  const isLocked = Boolean(brief.isLockedApproved);
  const approved = brief.requirements.filter((r) => r.approvalStatus === "approved");
  const unclear = brief.requirements.filter(
    (r) =>
      r.approvalStatus !== "approved" &&
      r.approvalStatus !== "rejected" &&
      (r.status === "UNCLEAR" || r.approvalStatus === "tbc")
  );
  const missing = brief.requirements.filter(
    (r) =>
      r.status === "MISSING" &&
      r.approvalStatus !== "approved" &&
      r.approvalStatus !== "rejected"
  );
  const unresolvedConflicts = brief.conflicts.filter((c) => !c.resolved);

  const handleCopyFull = async () => {
    const ok = await copyToClipboard(buildCompleteBriefMarkdown(brief));
    if (ok) {
      setCopiedFull(true);
      showToast("Complete brief copied", {
        description: "Reflects all your latest edits, approvals, and deliverables.",
      });
      setTimeout(() => setCopiedFull(false), 1800);
    }
  };

  const handleCopySection = async (title: string, body: string) => {
    const ok = await copyToClipboard(`## ${title}\n${body}`);
    if (ok) showToast(`${title} copied`);
  };

  const handleDirectPdfDownload = () => {
    try {
      // Use a native hidden form POST to /api/export-pdf so browsers receive a
      // genuine HTTP Content-Type: application/pdf + Content-Disposition: attachment
      // response. Works reliably on desktop, Android Chrome, iOS Safari, and WebViews
      // without blob: URLs or blank popup tabs.
      const form = document.createElement("form");
      form.method = "POST";
      form.action = "/api/export-pdf";
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify(brief);
      form.appendChild(input);

      document.body.appendChild(form);
      form.submit();
      window.setTimeout(() => form.remove(), 2_000);

      showToast("Downloading PDF...", {
        description: "Multi-page verified project brief with Client Sign-Off block.",
      });
    } catch (err) {
      // Fallback to client-side PDF binary download if native form submit throws
      try {
        const filename = downloadBriefPdfFile(brief);
        showToast(`Downloaded ${filename}`, {
          description: "Multi-page verified project brief with Client Sign-Off block.",
        });
      } catch (fallbackErr) {
        console.error("[BriefReady PDF]", err, fallbackErr);
        showToast("Direct PDF download failed", {
          description:
            fallbackErr instanceof Error
              ? `${fallbackErr.message} — try Print -> Save as PDF as a fallback.`
              : "Use Print -> Save as PDF as a fallback.",
          type: "error",
        });
      }
    }
  };

  const handlePrintPreview = () => {
    const opened = exportBriefAsPdf(brief);
    if (!opened) {
      showToast("Print preview unavailable", {
        description: "Use Download PDF instead — it saves the PDF directly!",
        type: "warning",
      });
    } else {
      showToast("Print dialog ready", {
        description: "Choose 'Save as PDF' in your browser print dialog.",
        type: "info",
      });
    }
  };

  const handleDraftWithAI = async () => {
    setDrafting(true);
    try {
      const res = await fetch("/api/draft-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: brief.projectTitle,
          clientName: brief.clientName || "Client",
          summary: brief.projectOverview,
          requirements: brief.requirements,
          conflicts: brief.conflicts,
          questions: brief.questions,
        }),
      });
      const text = await res.text();
      let data: { error?: string; mode?: string; warning?: string; sections?: DraftBriefSections } | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        throw new Error("Server returned an unexpected response. Please try again.");
      }
      if (!res.ok || !data?.sections) throw new Error(data?.error || "Could not draft brief.");
      const sections = data.sections;
      onUpdateBrief(
        {
          finalObjective: sections.finalObjective,
          finalConfirmedScope: sections.finalConfirmedScope,
          finalAssumptions: sections.finalAssumptions,
          finalTimeline: sections.finalTimeline,
          finalOpenQuestions: sections.finalOpenQuestions,
        },
        {
          action: "brief_drafted",
          target: `Drafted via ${data.mode === "gemini" ? "Gemini AI" : "Grounded Drafter"}`,
          detail: `${approved.length} approved item(s) incorporated`,
        }
      );
      showToast(
        data.mode === "gemini"
          ? "Editorial brief drafted with Gemini AI"
          : "Grounded brief drafted from reviewed items",
        {
          description: data.warning || "Review and edit sections before sign-off.",
          type: data.warning ? "warning" : "success",
        }
      );
    } catch (err) {
      showToast("Drafting failed", {
        description: err instanceof Error ? err.message : "Please try again.",
        type: "error",
      });
    } finally {
      setDrafting(false);
    }
  };

  const handleToggleLockApproval = () => {
    if (isLocked) {
      const nextRev = (brief.revision || 1) + 1;
      onUpdateBrief(
        {
          isLockedApproved: false,
          revision: nextRev,
          approvedAt: null,
        },
        {
          action: "brief_reopened",
          target: `Reopened as Rev. ${String(nextRev).padStart(2, "0")}`,
          detail: "Unlocked brief sections for revision.",
        }
      );
      showToast(`Brief reopened as Rev. ${String(nextRev).padStart(2, "0")}`, {
        type: "info",
      });
    } else {
      const now = new Date().toISOString();
      onUpdateBrief(
        {
          isLockedApproved: true,
          approvedAt: now,
        },
        {
          action: "brief_approved",
          target: `Locked Rev. ${String(brief.revision || 1).padStart(2, "0")}`,
          detail: `${approved.length} approved requirement(s), ${unresolvedConflicts.length} open conflict(s)`,
        }
      );
      showToast("Brief locked as Approved", {
        description:
          unresolvedConflicts.length > 0
            ? `Warning: ${unresolvedConflicts.length} conflict(s) remain open.`
            : "Ready to export and share for client sign-off.",
        type: unresolvedConflicts.length > 0 ? "warning" : "success",
      });
    }
  };

  const addDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeliverable.trim() || isLocked) return;
    onUpdateBrief({
      deliverables: [
        ...brief.deliverables,
        {
          id: generateId("del"),
          title: newDeliverable.trim(),
          completed: false,
          category: "core",
        },
      ],
    });
    setNewDeliverable("");
    showToast("Deliverable added");
  };

  return (
    <div className="space-y-5">
      {/* Export & Lifecycle Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-white">
              Final Verified Project Brief
            </h3>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
              No. {formatBriefNumber(brief.briefNumber)} · Rev.{" "}
              {String(brief.revision || 1).padStart(2, "0")}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                <Lock className="h-3 w-3" /> Locked Approved
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Only human-approved items enter Locked Scope. Synthesize editorial
            prose anytime, then lock for client sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLocked && (
            <button
              type="button"
              onClick={handleDraftWithAI}
              disabled={drafting}
              className="btn-secondary py-2 text-xs"
            >
              <Sparkles
                className={cn("h-3.5 w-3.5 text-teal-400", drafting && "animate-pulse")}
              />
              {drafting ? "Drafting..." : "Draft Editorial Brief"}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleLockApproval}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all",
              isLocked
                ? "border-amber-400/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                : "border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            )}
          >
            {isLocked ? (
              <>
                <Unlock className="h-3.5 w-3.5" /> Reopen Revision
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> Lock Approved
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onSaveBrief}
            disabled={saving}
            className="btn-secondary py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={handleCopyFull}
            className="btn-secondary py-2 text-xs"
          >
            {copiedFull ? (
              <Check className="h-3.5 w-3.5 text-teal-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy Brief
          </button>
          <button
            type="button"
            onClick={() => {
              downloadMarkdownFile(brief);
              showToast("Markdown brief downloaded");
            }}
            className="btn-secondary py-2 text-xs"
            title="Download Markdown (.md)"
          >
            <FileDown className="h-3.5 w-3.5" /> .MD
          </button>
          <button
            type="button"
            onClick={() => {
              downloadJsonFile(brief);
              showToast("Structured JSON brief downloaded");
            }}
            className="btn-secondary py-2 text-xs"
            title="Download structured JSON data"
          >
            <FileCode2 className="h-3.5 w-3.5" /> .JSON
          </button>
          <button
            type="button"
            onClick={handlePrintPreview}
            className="btn-secondary py-2 text-xs"
            title="Open browser print preview"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={handleDirectPdfDownload}
            className="btn-primary py-2 text-xs"
            title="Download verified PDF file directly"
          >
            <Download className="h-3.5 w-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {/* 1. Overview & Client Metadata */}
      <section className="surface-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-teal-300">
            1. Project Overview &amp; Objectives
          </h4>
          <button
            type="button"
            onClick={() =>
              handleCopySection(
                "Project Overview",
                `${brief.projectTitle} (Prepared for ${brief.clientName || "Client"})\n\n${brief.projectOverview}\n\n${brief.finalObjective || ""}`
              )
            }
            className="btn-ghost py-1 text-xs"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Project Title
            </label>
            <input
              type="text"
              disabled={isLocked}
              value={brief.projectTitle}
              onChange={(e) => onUpdateBrief({ projectTitle: e.target.value })}
              className="input-field font-semibold disabled:opacity-65"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Prepared For (Client Name)
            </label>
            <input
              type="text"
              disabled={isLocked}
              value={brief.clientName || ""}
              onChange={(e) => onUpdateBrief({ clientName: e.target.value })}
              className="input-field disabled:opacity-65"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-400">
            Overview Summary (editable)
          </label>
          <textarea
            rows={3}
            disabled={isLocked}
            value={brief.projectOverview}
            onChange={(e) => onUpdateBrief({ projectOverview: e.target.value })}
            className="input-field leading-relaxed disabled:opacity-65"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-400">
            Editorial Project Objective
          </label>
          <textarea
            rows={2}
            disabled={isLocked}
            value={brief.finalObjective || ""}
            onChange={(e) => onUpdateBrief({ finalObjective: e.target.value })}
            placeholder="Click 'Draft Editorial Brief' or write the core project objective..."
            className="input-field leading-relaxed disabled:opacity-65"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-400">
            Additional Scope Notes / Payment Terms
          </label>
          <textarea
            rows={2}
            disabled={isLocked}
            value={brief.finalBriefNotes}
            onChange={(e) => onUpdateBrief({ finalBriefNotes: e.target.value })}
            placeholder="e.g., 50% upfront deposit, 2 revision rounds included, third-party hosting billed to client."
            className="input-field disabled:opacity-65"
          />
        </div>
      </section>

      {/* 2. AI-Drafted Editorial Sections (Assumptions, Timeline, Scope) */}
      <section className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-teal-300">
            2. Scope Boundaries &amp; Timeline
          </h4>
          <span className="text-[11px] text-slate-400">
            Grounded strictly in your reviewed items
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Assumptions &amp; Out-of-Scope Protections
            </label>
            <textarea
              rows={5}
              disabled={isLocked}
              value={brief.finalAssumptions || ""}
              onChange={(e) => onUpdateBrief({ finalAssumptions: e.target.value })}
              placeholder="- TBC items and unapproved requests stay outside locked scope..."
              className="input-field font-mono text-xs leading-relaxed disabled:opacity-65"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Timeline &amp; Milestones
            </label>
            <textarea
              rows={5}
              disabled={isLocked}
              value={brief.finalTimeline || ""}
              onChange={(e) => onUpdateBrief({ finalTimeline: e.target.value })}
              placeholder="- Phase 1: Confirm open questions & freeze scope..."
              className="input-field font-mono text-xs leading-relaxed disabled:opacity-65"
            />
          </div>
        </div>
      </section>

      {/* 3. Approved Requirements (Locked Scope) */}
      <section className="surface-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
            3. Approved Requirements — Locked Scope ({approved.length})
          </h4>
          <button
            type="button"
            onClick={() =>
              handleCopySection(
                "Approved Requirements",
                approved.length === 0
                  ? "_None approved yet._"
                  : approved
                      .map(
                        (r) =>
                          `- [${r.code || "REQ"}] ${r.title}${r.isNegation ? " [EXCLUSION]" : ""}: ${r.explanation}`
                      )
                      .join("\n")
              )
            }
            className="btn-ghost py-1 text-xs"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>

        {approved.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 bg-navy-950/60 p-4 text-xs text-slate-400">
            No requirements approved yet. Switch to{" "}
            <strong className="text-slate-200">Review Requirements</strong> or{" "}
            <strong className="text-slate-200">Evidence Inspector</strong> and
            click <strong className="text-emerald-300">Approve</strong> to move
            verified items into locked scope.
          </p>
        ) : (
          <ul className="space-y-2">
            {approved.map((r) => (
              <li
                key={r.id}
                className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {r.code && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
                      {r.code}
                    </span>
                  )}
                  <RequirementStatusBadge status={r.status} size="xs" />
                  <span className="text-sm font-semibold text-white">
                    {r.title}
                  </span>
                  {r.isNegation && (
                    <span className="rounded border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-violet-300">
                      Exclusion
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-300">{r.explanation}</p>
                {r.evidenceQuote && (
                  <p className="mt-1 font-mono text-[11px] text-teal-300/80">
                    &ldquo;{r.evidenceQuote}&rdquo;
                    {r.lineStart > 0 && ` (L${String(r.lineStart).padStart(2, "0")})`}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Unclear / Missing / Conflicts Snapshot */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="surface-card space-y-2.5 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Unclear / TBC ({unclear.length})
          </h4>
          {unclear.length === 0 ? (
            <p className="text-xs text-slate-500">None remaining.</p>
          ) : (
            <ul className="space-y-2">
              {unclear.map((r) => (
                <li key={r.id} className="text-xs text-slate-300">
                  <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                    {r.code}
                  </span>
                  <span className="font-semibold text-white">{r.title}</span>
                  <span className="ml-1.5 text-[10px] uppercase text-amber-300">
                    [TBC]
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-card space-y-2.5 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300">
            Missing Info ({missing.length})
          </h4>
          {missing.length === 0 ? (
            <p className="text-xs text-slate-500">No missing items open.</p>
          ) : (
            <ul className="space-y-2">
              {missing.map((r) => (
                <li key={r.id} className="text-xs text-slate-300">
                  <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                    {r.code}
                  </span>
                  <span className="font-semibold text-white">{r.title}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-card space-y-2.5 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Unresolved Conflicts ({unresolvedConflicts.length})
          </h4>
          {unresolvedConflicts.length === 0 ? (
            <p className="text-xs text-slate-500">No unresolved conflicts.</p>
          ) : (
            <ul className="space-y-2">
              {unresolvedConflicts.map((c) => (
                <li key={c.id} className="text-xs text-slate-300">
                  <span className="font-semibold text-white">{c.title}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 4. Interactive Deliverables Checklist */}
      <section className="surface-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-teal-300">
            4. Deliverables Checklist (
            {brief.deliverables.filter((d) => d.completed).length}/
            {brief.deliverables.length})
          </h4>
          <button
            type="button"
            onClick={() =>
              handleCopySection(
                "Deliverables Checklist",
                brief.deliverables
                  .map((d) => `- [${d.completed ? "x" : " "}] ${d.title}`)
                  .join("\n")
              )
            }
            className="btn-ghost py-1 text-xs"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>

        <ul className="space-y-2">
          {brief.deliverables.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-navy-950/60 px-3 py-2.5"
            >
              <button
                type="button"
                onClick={() =>
                  onUpdateBrief({
                    deliverables: brief.deliverables.map((item) =>
                      item.id === d.id
                        ? { ...item, completed: !item.completed }
                        : item
                    ),
                  })
                }
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                {d.completed ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-teal-400" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-slate-500" />
                )}
                <span
                  className={cn(
                    "text-sm",
                    d.completed
                      ? "text-slate-400 line-through"
                      : "text-slate-100"
                  )}
                >
                  {d.title}
                </span>
                {d.category === "conditional" && (
                  <span className="shrink-0 rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                    TBC
                  </span>
                )}
              </button>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBrief({
                      deliverables: brief.deliverables.filter(
                        (item) => item.id !== d.id
                      ),
                    })
                  }
                  className="rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                  aria-label="Remove deliverable"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>

        {!isLocked && (
          <form onSubmit={addDeliverable} className="flex gap-2">
            <input
              type="text"
              value={newDeliverable}
              onChange={(e) => setNewDeliverable(e.target.value)}
              placeholder="Add a new deliverable..."
              className="input-field flex-1 py-2 text-xs"
            />
            <button type="submit" className="btn-secondary py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>
        )}
      </section>

      {/* 5. Client Clarification Questions */}
      <section className="surface-card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-teal-300">
            5. Client Clarification Questions ({brief.questions.length})
          </h4>
          <button
            type="button"
            onClick={() =>
              handleCopySection(
                "Client Clarification Questions",
                formatQuestionsForCopy(brief.questions)
              )
            }
            className="btn-ghost py-1 text-xs"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
        <ol className="space-y-2">
          {brief.questions.map((q, idx) => (
            <li
              key={q.id}
              className="flex flex-wrap items-start gap-2 rounded-lg border border-slate-800 bg-navy-950/50 px-3 py-2 text-xs"
            >
              <span className="font-mono font-bold text-teal-400">
                {idx + 1}.
              </span>
              <ImpactBadge level={q.priority} />
              <span className="flex-1 text-slate-200">{q.question}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 6. Decision Tracking Audit Log */}
      {brief.decisionLog && brief.decisionLog.length > 0 && (
        <section className="surface-card space-y-3 p-5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-teal-400" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              6. Decision Log ({brief.decisionLog.length})
            </h4>
          </div>
          <ul className="max-h-56 divide-y divide-slate-800/60 overflow-y-auto text-xs">
            {brief.decisionLog.slice(0, 20).map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] uppercase text-teal-300 mr-2">
                    {entry.action.replace(/_/g, " ")}
                  </span>
                  <span className="font-medium text-white">{entry.target}</span>
                  {entry.detail && (
                    <span className="ml-2 text-slate-400">— {entry.detail}</span>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-500">
                  {formatFullDate(entry.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Original Client Request (Verbatim) */}
      <section className="surface-card space-y-2.5 p-5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Original Client Request (Preserved Verbatim)
          </h4>
          <button
            type="button"
            onClick={() =>
              handleCopySection("Original Client Request", brief.originalRequest)
            }
            className="btn-ghost py-1 text-xs"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
        <pre className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-navy-950/90 p-4 font-mono text-xs leading-relaxed text-slate-300">
          {brief.originalRequest}
        </pre>
      </section>
    </div>
  );
}
