"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { FileText, Quote, SearchX, ShieldCheck, ShieldAlert } from "lucide-react";
import { STATUS_META } from "@/lib/constants";
import type { Requirement, RequirementStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RequirementStatusBadge } from "./StatusBadge";

interface HighlightTarget {
  quote: string | null;
  status: RequirementStatus;
  label: string;
  reason?: string;
  lineStart?: number;
  lineEnd?: number;
  isInferredMissing?: boolean;
  evidenceVerified?: boolean;
}

interface SourceHighlighterProps {
  originalRequest: string;
  requirements: Requirement[];
  selectedRequirementId: string | null;
  customHighlight?: HighlightTarget | null;
  onSelectRequirement?: (reqId: string) => void;
}

function findSpan(
  text: string,
  quote: string | null | undefined
): { start: number; end: number } | null {
  if (!quote) return null;
  const cleaned = quote.trim();
  if (cleaned.length < 2) return null;

  let idx = text.indexOf(cleaned);
  if (idx !== -1) return { start: idx, end: idx + cleaned.length };

  idx = text.toLowerCase().indexOf(cleaned.toLowerCase());
  if (idx !== -1) return { start: idx, end: idx + cleaned.length };

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const match = text.match(new RegExp(escaped.join("\\s+"), "i"));
    if (match && match.index !== undefined) {
      return { start: match.index, end: match.index + match[0].length };
    }
  }
  return null;
}

export function SourceHighlighter({
  originalRequest,
  requirements,
  selectedRequirementId,
  customHighlight,
  onSelectRequirement,
}: SourceHighlighterProps) {
  const activeMarkRef = useRef<HTMLElement | null>(null);

  const selectedReq = useMemo(
    () => requirements.find((r) => r.id === selectedRequirementId) ?? null,
    [requirements, selectedRequirementId]
  );

  const activeTarget: HighlightTarget | null = useMemo(() => {
    if (customHighlight) return customHighlight;
    if (!selectedReq) return null;
    return {
      quote: selectedReq.evidenceQuote,
      status: selectedReq.status,
      label: selectedReq.title,
      reason: selectedReq.classificationReason,
      lineStart: selectedReq.lineStart,
      lineEnd: selectedReq.lineEnd,
      isInferredMissing: selectedReq.isInferredMissing,
      evidenceVerified: selectedReq.evidenceVerified,
    };
  }, [customHighlight, selectedReq]);

  const renderedSegments = useMemo(() => {
    const activeSpan = activeTarget
      ? findSpan(originalRequest, activeTarget.quote)
      : null;

    if (activeSpan) {
      return [
        { text: originalRequest.slice(0, activeSpan.start), active: false, status: null, reqId: null },
        {
          text: originalRequest.slice(activeSpan.start, activeSpan.end),
          active: true,
          status: activeTarget!.status,
          reqId: selectedReq?.id ?? null,
        },
        { text: originalRequest.slice(activeSpan.end), active: false, status: null, reqId: null },
      ];
    }

    // No single active quote selected — show subtle clickable underlines for verified quotes
    const spans: Array<{ start: number; end: number; status: RequirementStatus; reqId: string }> = [];
    for (const r of requirements) {
      if (r.status === "MISSING" || !r.evidenceQuote) continue;
      const span = findSpan(originalRequest, r.evidenceQuote);
      if (!span) continue;
      const overlaps = spans.some(
        (existing) => span.start < existing.end && span.end > existing.start
      );
      if (!overlaps) {
        spans.push({ ...span, status: r.status, reqId: r.id });
      }
    }
    spans.sort((a, b) => a.start - b.start);

    if (spans.length === 0) {
      return [{ text: originalRequest, active: false, status: null, reqId: null }];
    }

    const parts: Array<{
      text: string;
      active: boolean;
      status: RequirementStatus | null;
      reqId: string | null;
    }> = [];
    let cursor = 0;
    for (const span of spans) {
      if (span.start > cursor) {
        parts.push({
          text: originalRequest.slice(cursor, span.start),
          active: false,
          status: null,
          reqId: null,
        });
      }
      parts.push({
        text: originalRequest.slice(span.start, span.end),
        active: false,
        status: span.status,
        reqId: span.reqId,
      });
      cursor = span.end;
    }
    if (cursor < originalRequest.length) {
      parts.push({
        text: originalRequest.slice(cursor),
        active: false,
        status: null,
        reqId: null,
      });
    }
    return parts;
  }, [originalRequest, requirements, activeTarget, selectedReq]);

  useEffect(() => {
    if (activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedRequirementId, customHighlight]);

  return (
    <div className="surface-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-teal-400" />
          <h3 className="text-sm font-semibold text-white">
            Original Client Request
          </h3>
        </div>
        <span className="rounded-full border border-slate-700 bg-navy-950 px-2 py-0.5 font-mono text-[10px] text-slate-400">
          VERBATIM SOURCE
        </span>
      </div>

      {/* Original Text with Highlights */}
      <div className="max-h-[340px] overflow-y-auto px-4 py-4 text-sm leading-7 text-slate-200 lg:max-h-[420px]">
        <p className="whitespace-pre-wrap">
          {renderedSegments.map((seg, idx) => {
            if (seg.active && seg.status) {
              return (
                <mark
                  key={idx}
                  ref={activeMarkRef}
                  className={cn(
                    "rounded px-1 py-0.5 font-medium transition-all",
                    STATUS_META[seg.status].highlight
                  )}
                >
                  {seg.text}
                </mark>
              );
            }

            if (seg.reqId && seg.status) {
              const underline =
                seg.status === "CONFIRMED"
                  ? "decoration-teal-400/70 hover:bg-teal-400/15"
                  : seg.status === "UNCLEAR"
                    ? "decoration-amber-400/70 hover:bg-amber-400/15"
                    : "decoration-rose-400/70 hover:bg-rose-400/15";

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectRequirement?.(seg.reqId!)}
                  className={cn(
                    "inline rounded px-0.5 text-left underline decoration-2 underline-offset-4 transition-colors",
                    underline
                  )}
                  title="Click to inspect this linked requirement"
                >
                  {seg.text}
                </button>
              );
            }

            return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
          })}
        </p>
      </div>

      {/* Active Evidence Explanation Drawer */}
      <div className="border-t border-slate-800/80 bg-navy-950/75 p-4">
        {!activeTarget ? (
          <div className="flex items-start gap-2.5 text-xs text-slate-400">
            <Quote className="mt-0.5 h-4 w-4 shrink-0 text-teal-400/80" />
            <p>
              Select any requirement or click an underlined phrase above to
              highlight its exact source quotation and see why it received its
              classification.
            </p>
          </div>
        ) : activeTarget.status === "MISSING" || !activeTarget.quote ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <RequirementStatusBadge status={activeTarget.status} size="xs" />
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                <SearchX className="h-3 w-3" />
                Inferred Missing Item
              </span>
            </div>
            <p className="text-xs font-semibold text-white">{activeTarget.label}</p>
            <p className="text-xs text-slate-300">
              No supporting quotation exists in the original client request.
              BriefReady intentionally refuses to invent evidence for absent
              decisions.
            </p>
            {activeTarget.reason && (
              <p className="text-[11px] text-slate-400">
                <strong className="text-slate-300">Why flagged:</strong>{" "}
                {activeTarget.reason}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <RequirementStatusBadge status={activeTarget.status} size="xs" />
              {activeTarget.evidenceVerified ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Exact Quote Verified
                  {activeTarget.lineStart && activeTarget.lineStart > 0
                    ? ` · L${String(activeTarget.lineStart).padStart(2, "0")}${
                        activeTarget.lineEnd && activeTarget.lineEnd > activeTarget.lineStart
                          ? `–${String(activeTarget.lineEnd).padStart(2, "0")}`
                          : ""
                      }`
                    : ""}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Check Quote Manually
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-white">{activeTarget.label}</p>
            <blockquote className="rounded-lg border-l-2 border-teal-400/70 bg-navy-900 px-3 py-2 font-mono text-[11px] text-slate-200">
              &ldquo;{activeTarget.quote}&rdquo;
            </blockquote>
            {activeTarget.reason && (
              <p className="text-[11px] text-slate-400">
                <strong className="text-slate-300">Classification reason:</strong>{" "}
                {activeTarget.reason}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-800/80 px-4 py-2.5 text-[10px] font-medium text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-teal-400" /> Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Unclear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" /> Clash
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" /> Missing (no quote)
        </span>
      </div>
    </div>
  );
}
