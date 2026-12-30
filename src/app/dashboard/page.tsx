"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderOpen,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { ReadinessRing } from "@/components/ReadinessRing";
import { useToast } from "@/components/ToastProvider";
import { EXAMPLE_BAKERY_REQUEST, EXAMPLE_NEGATION_REQUEST } from "@/lib/constants";
import { computeDashboardStats } from "@/lib/scoring";
import { deleteBrief, listBriefs } from "@/lib/storage";
import type { BriefRecord } from "@/lib/types";
import { formatBriefNumber, formatRelativeDate, truncateText } from "@/lib/utils";

export default function DashboardPage() {
  const { showToast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [storageSource, setStorageSource] = useState<"supabase" | "local">("local");
  const [loading, setLoading] = useState(true);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    setLoading(true);
    listBriefs().then((result) => {
      if (!active) return;
      setBriefs(result.briefs);
      setStorageSource(result.source);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const stats = computeDashboardStats(briefs);

  const handleDelete = async (id: string, title: string) => {
    await deleteBrief(id);
    setBriefs((prev) => prev.filter((b) => b.id !== id));
    setPendingDeleteId(null);
    showToast("Brief deleted", { description: title, type: "info" });
  };

  return (
    <AppShell
      title="Dashboard"
      subtitle="Live metrics computed strictly from your verified project briefs."
      actions={
        <Link href="/analyze" className="btn-primary py-2 text-xs sm:text-sm">
          <FilePlus2 className="h-4 w-4" /> Create New Brief
        </Link>
      }
    >
      {/* Real Stats Row (No Fake Data) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Briefs",
            value: stats.totalBriefs,
            helper: storageSource === "supabase" ? "Synced with Supabase" : "Saved in browser",
            icon: FolderOpen,
            color: "text-teal-400 border-teal-400/25 bg-teal-500/10",
          },
          {
            label: "Approved Requirements",
            value: stats.approvedRequirements,
            helper: "Locked into final scope",
            icon: CheckCircle2,
            color: "text-emerald-400 border-emerald-400/25 bg-emerald-500/10",
          },
          {
            label: "Pending / TBC Items",
            value: stats.pendingRequirements,
            helper: "Awaiting human review",
            icon: Clock,
            color: "text-amber-400 border-amber-400/25 bg-amber-500/10",
          },
          {
            label: "Unresolved Conflicts",
            value: stats.unresolvedConflicts,
            helper: "Scope, budget, or deadline clashes",
            icon: AlertOctagon,
            color: "text-rose-400 border-rose-400/25 bg-rose-500/10",
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="surface-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-white">
                    {loading ? "—" : metric.value}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border ${metric.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{metric.helper}</p>
            </div>
          );
        })}
      </div>

      {/* Quick Start Actions */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="surface-card flex flex-col justify-between overflow-hidden lg:col-span-2">
          <div className="relative h-32 w-full overflow-hidden bg-navy-850 sm:h-36">
            <Image
              src="/images/hero-workspace.jpg"
              alt="Web designer workspace with wireframe brief and laptop"
              fill
              sizes="(max-width: 1024px) 100vw, 66vw"
              className="object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
            <div className="absolute bottom-3 left-5 inline-flex items-center gap-1.5 rounded-full border border-[#5eead4]/40 bg-[#14233C]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#FAF8F4] backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-[#5eead4]" /> Quick Start Workspace
            </div>
          </div>
          <div className="p-5">
            <h2 className="text-lg font-bold text-white">
              Verify a client message in under 30 seconds
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Paste a messy email or load one of the built-in test cases to inspect
              verbatim evidence linking, negation safety, and conflict detection.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link href="/analyze" className="btn-primary py-2 text-xs">
                Paste Client Request <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/analyze?sample=bakery" className="btn-secondary py-2 text-xs">
                Bakery Request
              </Link>
              <Link href="/analyze?sample=clothing" className="btn-secondary py-2 text-xs">
                Clothing Demo
              </Link>
              <Link href="/analyze?sample=oakwood" className="btn-secondary py-2 text-xs">
                Oakwood Studio
              </Link>
              <Link href="/analyze?sample=negation" className="btn-secondary py-2 text-xs">
                Negation Case
              </Link>
            </div>
          </div>
        </div>

        <div className="surface-card flex flex-col justify-between p-5">
          <div>
            <h3 className="text-sm font-bold text-white">
              Included Test Cases
            </h3>
            <div className="mt-3 space-y-2.5 text-xs text-slate-400">
              <div className="rounded-lg border border-slate-800 bg-navy-950/70 p-2.5">
                <p className="font-semibold text-teal-300">1. Bakery Request</p>
                <p className="mt-0.5 line-clamp-2">{EXAMPLE_BAKERY_REQUEST}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/70 p-2.5">
                <p className="font-semibold text-violet-300">
                  2. Negative Exclusion
                </p>
                <p className="mt-0.5 line-clamp-2">{EXAMPLE_NEGATION_REQUEST}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Projects */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Recent Projects</h2>
            <p className="text-xs text-slate-400">
              {briefs.length === 0
                ? "Your saved briefs will appear here once you analyze a request."
                : `Showing ${Math.min(6, briefs.length)} of ${briefs.length} saved brief${briefs.length === 1 ? "" : "s"}.`}
            </p>
          </div>
          {briefs.length > 0 && (
            <Link href="/history" className="btn-ghost text-xs">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60"
              />
            ))}
          </div>
        ) : briefs.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center p-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-400/25 bg-teal-500/10 text-teal-400">
              <FilePlus2 className="h-7 w-7" />
            </div>
            <h3 className="text-base font-bold text-white">
              No verified briefs yet
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-400">
              We never display fabricated dashboard statistics. Analyze your
              first client message — or try the bakery example — to populate
              your real workspace metrics.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/analyze?sample=bakery" className="btn-primary">
                Try Bakery Example <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/analyze" className="btn-secondary">
                Paste Custom Request
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {briefs.slice(0, 6).map((brief) => {
              const approvedCount = brief.requirements.filter(
                (r) => r.approvalStatus === "approved"
              ).length;
              const openConflicts = brief.conflicts.filter((c) => !c.resolved).length;

              return (
                <div
                  key={brief.id}
                  className="surface-card flex items-start justify-between gap-4 p-5 transition-all hover:border-teal-400/35"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
                        No. {formatBriefNumber(brief.briefNumber)}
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
                      <span className="text-[11px] text-slate-500">
                        {brief.clientName && brief.clientName !== "Client"
                          ? `${brief.clientName} · `
                          : ""}
                        {formatRelativeDate(brief.updatedAt)}
                      </span>
                    </div>

                    <Link
                      href={`/briefs/${brief.id}`}
                      className="mt-2 block truncate text-base font-bold text-white hover:text-teal-300"
                    >
                      {brief.projectTitle}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {truncateText(brief.originalRequest, 120)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span>
                        <strong className="text-emerald-300">{approvedCount}</strong>{" "}
                        / {brief.requirements.length} approved
                      </span>
                      <span>
                        <strong
                          className={
                            openConflicts > 0 ? "text-rose-300" : "text-teal-300"
                          }
                        >
                          {openConflicts}
                        </strong>{" "}
                        conflicts
                      </span>
                      <Link
                        href={`/briefs/${brief.id}`}
                        className="ml-auto inline-flex items-center gap-1 font-semibold text-teal-400 hover:text-teal-300"
                      >
                        Open Workspace <ArrowRight className="h-3 w-3" />
                      </Link>
                      {pendingDeleteId === brief.id ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px]">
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
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(brief.id)}
                          className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                          aria-label={`Delete ${brief.projectTitle}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <ReadinessRing score={brief.readinessScore} size={68} label="Ready" />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
