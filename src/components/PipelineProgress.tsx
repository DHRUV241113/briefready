"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { PIPELINE_STAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function PipelineProgress({ activeStage }: { activeStage: number }) {
  return (
    <div className="surface-card p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Running 8-Stage Verification Pipeline
          </h3>
          <p className="text-xs text-slate-400">
            Auditing verbatim quotes, negations, conflicts, and missing scope...
          </p>
        </div>
        <Loader2 className="h-5 w-5 animate-spin text-teal-400" />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {PIPELINE_STAGES.map((stage) => {
          const isDone = stage.stage < activeStage;
          const isCurrent = stage.stage === activeStage;
          const isHumanNext = stage.stage >= 7 && activeStage >= 6 && !isDone && !isCurrent;

          return (
            <div
              key={stage.key}
              className={cn(
                "rounded-xl border p-3 transition-all duration-300",
                isDone
                  ? "border-teal-400/40 bg-teal-500/10"
                  : isCurrent
                    ? "border-teal-400/70 bg-teal-500/15 shadow-lg shadow-teal-500/10"
                    : "border-slate-800 bg-navy-950/60 opacity-65"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                  Step {stage.stage}
                </span>
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                ) : isCurrent ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-300" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-slate-700" />
                )}
              </div>
              <p className="mt-1.5 text-xs font-semibold text-white">
                {stage.shortLabel}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                {isHumanNext ? "Ready right after generation." : stage.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
