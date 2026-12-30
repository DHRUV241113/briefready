"use client";

import { useState } from "react";
import {
  AlertOctagon,
  ArrowLeftRight,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import type { Conflict } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ImpactBadge } from "./StatusBadge";

interface ConflictPanelProps {
  conflicts: Conflict[];
  onToggleResolve: (id: string, resolved: boolean, note: string) => void;
  onHighlightQuote?: (quote: string | null, label: string, description: string) => void;
}

export function ConflictPanel({
  conflicts,
  onToggleResolve,
  onHighlightQuote,
}: ConflictPanelProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (conflicts.length === 0) {
    return (
      <div className="surface-card flex flex-col items-center justify-center p-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/10 text-teal-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-white">
          No Direct Conflicts Detected
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          BriefReady found no contradictory budget, timeline, design, or feature
          constraints inside this client request.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {conflicts.map((conflict) => {
        const draftNote =
          notes[conflict.id] !== undefined
            ? notes[conflict.id]
            : conflict.resolutionNote;

        return (
          <div
            key={conflict.id}
            className={cn(
              "rounded-2xl border p-5 transition-all",
              conflict.resolved
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-rose-400/35 bg-navy-900/90"
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {conflict.resolved ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Resolved
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-rose-300">
                      <AlertOctagon className="h-3 w-3" /> Conflict Detected
                    </span>
                  )}
                  <ImpactBadge level={conflict.severity} />
                </div>
                <h4 className="text-base font-bold text-white">
                  {conflict.title}
                </h4>
              </div>

              <div className="flex flex-wrap gap-1">
                {conflict.impactAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium capitalize text-slate-300"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {conflict.description}
            </p>

            {/* Side-by-side colliding statements */}
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
              <button
                type="button"
                onClick={() =>
                  conflict.quoteA &&
                  onHighlightQuote?.(
                    conflict.quoteA,
                    `${conflict.title} (Side A)`,
                    conflict.description
                  )
                }
                className={cn(
                  "rounded-xl border border-slate-800 bg-navy-950/80 p-3.5 text-left transition-colors",
                  conflict.quoteA && "hover:border-rose-400/45"
                )}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Statement A
                </span>
                <p className="mt-1 text-xs font-medium text-white">
                  {conflict.statementA}
                </p>
                {conflict.quoteA && (
                  <p className="mt-2 font-mono text-[11px] text-rose-300/90">
                    &ldquo;{conflict.quoteA}&rdquo;
                  </p>
                )}
              </button>

              <div className="flex items-center justify-center text-rose-400/80">
                <ArrowLeftRight className="h-4 w-4 rotate-90 md:rotate-0" />
              </div>

              <button
                type="button"
                onClick={() =>
                  conflict.quoteB &&
                  onHighlightQuote?.(
                    conflict.quoteB,
                    `${conflict.title} (Side B)`,
                    conflict.description
                  )
                }
                className={cn(
                  "rounded-xl border border-slate-800 bg-navy-950/80 p-3.5 text-left transition-colors",
                  conflict.quoteB && "hover:border-rose-400/45"
                )}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Statement B
                </span>
                <p className="mt-1 text-xs font-medium text-white">
                  {conflict.statementB}
                </p>
                {conflict.quoteB && (
                  <p className="mt-2 font-mono text-[11px] text-rose-300/90">
                    &ldquo;{conflict.quoteB}&rdquo;
                  </p>
                )}
              </button>
            </div>

            {/* Recommendation */}
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-teal-500/25 bg-teal-500/5 p-3">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <div className="text-xs text-slate-200">
                <span className="font-semibold text-teal-300">
                  Recommended resolution:{" "}
                </span>
                {conflict.recommendation}
              </div>
            </div>

            {/* Resolution Controls */}
            <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-800/80 pt-3.5 sm:flex-row sm:items-center">
              <input
                type="text"
                value={draftNote}
                onChange={(e) =>
                  setNotes((prev) => ({ ...prev, [conflict.id]: e.target.value }))
                }
                placeholder="Optional agreed resolution note (e.g., Phase 2 for live GPS tracking)..."
                className="input-field flex-1 py-2 text-xs"
              />
              {conflict.resolved ? (
                <button
                  type="button"
                  onClick={() => onToggleResolve(conflict.id, false, draftNote)}
                  className="btn-secondary shrink-0 py-2 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reopen
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onToggleResolve(
                      conflict.id,
                      true,
                      draftNote.trim() || conflict.recommendation
                    )
                  }
                  className="btn-primary shrink-0 py-2 text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
