"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FilePlus2, Lock, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { ReadinessRing } from "@/components/ReadinessRing";
import { useToast } from "@/components/ToastProvider";
import { deleteBrief, listBriefs } from "@/lib/storage";
import type { BriefRecord } from "@/lib/types";
import { formatBriefNumber, formatFullDate, truncateText } from "@/lib/utils";

export default function HistoryPage() {
  const { showToast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "gemini" | "demo">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "in_review" | "approved">("all");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    setLoading(true);
    listBriefs().then((res) => {
      if (!active) return;
      setBriefs(res.briefs);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return briefs.filter((b) => {
      if (modeFilter !== "all" && b.analysisMode !== modeFilter) return false;
      const isApproved = b.isLockedApproved || b.briefStatus === "approved";
      if (statusFilter === "approved" && !isApproved) return false;
      if (statusFilter === "in_review" && isApproved) return false;
      if (!q) return true;
      return (
        b.projectTitle.toLowerCase().includes(q) ||
        (b.clientName || "").toLowerCase().includes(q) ||
        b.originalRequest.toLowerCase().includes(q)
      );
    });
  }, [briefs, query, modeFilter, statusFilter]);

  const handleDelete = async (id: string, title: string) => {
    await deleteBrief(id);
    setBriefs((prev) => prev.filter((b) => b.id !== id));
    setPendingDeleteId(null);
    showToast("Brief deleted", { description: title, type: "info" });
  };

  return (
    <AppShell
      title="Saved Briefs"
      subtitle="Search, filter, reopen, or safely remove your verified project briefs."
      actions={
        <Link href="/analyze" className="btn-primary py-2 text-xs">
          <FilePlus2 className="h-4 w-4" /> New Brief
        </Link>
      }
    >
      {/* Search & Filters */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title, client name, or request text..."
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex gap-1">
            {(
              [
                { id: "all", label: "All Status" },
                { id: "in_review", label: "In Review" },
                { id: "approved", label: "Approved" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  statusFilter === s.id
                    ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                    : "border-slate-800 bg-navy-900 text-slate-400 hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1">
            {(["all", "gemini", "demo"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                  modeFilter === m
                    ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                    : "border-slate-800 bg-navy-900 text-slate-400 hover:text-white"
                }`}
              >
                {m === "all" ? "All Modes" : m === "gemini" ? "Gemini AI" : "Demo"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center p-12 text-center">
          <h3 className="text-base font-bold text-white">
            {briefs.length === 0 ? "No saved briefs yet" : "No matching briefs"}
          </h3>
          <p className="mt-1.5 text-sm text-slate-400">
            {briefs.length === 0
              ? "Analyze your first client request to build your verified brief history."
              : "Try clearing your search or changing the status/mode filter."}
          </p>
          {briefs.length === 0 && (
            <Link href="/analyze?sample=bakery" className="btn-primary mt-5">
              Analyze Bakery Example <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((brief) => {
            const approved = brief.requirements.filter(
              (r) => r.approvalStatus === "approved"
            ).length;
            const unresolved = brief.conflicts.filter((c) => !c.resolved).length;
            const isPendingDelete = pendingDeleteId === brief.id;

            return (
              <div
                key={brief.id}
                className="surface-card flex flex-col justify-between gap-4 p-5 transition-all hover:border-teal-400/35 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
                      No. {formatBriefNumber(brief.briefNumber)} · Rev.{" "}
                      {String(brief.revision || 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        brief.analysisMode === "gemini"
                          ? "border-teal-400/35 bg-teal-500/10 text-teal-300"
                          : "border-amber-400/35 bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      {brief.analysisMode === "gemini" ? "Gemini AI" : "Demo Mode"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-navy-950 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                      {brief.isLockedApproved && (
                        <Lock className="h-2.5 w-2.5 text-emerald-400" />
                      )}
                      {brief.isLockedApproved
                        ? "Approved"
                        : brief.briefStatus.replace(/_/g, " ")}
                    </span>
                    <span className="text-slate-500">
                      {brief.clientName && brief.clientName !== "Client"
                        ? `${brief.clientName} · `
                        : ""}
                      Updated {formatFullDate(brief.updatedAt)}
                    </span>
                  </div>

                  <Link
                    href={`/briefs/${brief.id}`}
                    className="block truncate text-base font-bold text-white hover:text-teal-300"
                  >
                    {brief.projectTitle}
                  </Link>
                  <p className="line-clamp-1 text-xs text-slate-400">
                    {truncateText(brief.originalRequest, 140)}
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-400">
                    <span>
                      <strong className="text-emerald-300">{approved}</strong>/
                      {brief.requirements.length} approved
                    </span>
                    <span>
                      <strong
                        className={
                          unresolved > 0 ? "text-rose-300" : "text-teal-300"
                        }
                      >
                        {unresolved}
                      </strong>{" "}
                      unresolved conflicts
                    </span>
                    <span>
                      <strong className="text-slate-200">
                        {brief.questions.length}
                      </strong>{" "}
                      questions
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <ReadinessRing
                    score={brief.readinessScore}
                    size={62}
                    label="Score"
                  />
                  <div className="flex flex-col gap-1.5">
                    <Link
                      href={`/briefs/${brief.id}`}
                      className="btn-primary py-2 text-xs"
                    >
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {isPendingDelete ? (
                      <div className="flex items-center justify-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleDelete(brief.id, brief.projectTitle)}
                          className="font-semibold text-rose-300 hover:underline"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(brief.id)}
                        className="btn-ghost py-1.5 text-xs text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
