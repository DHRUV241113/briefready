"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Building2,
  ClipboardPaste,
  Eraser,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DocumentDropzone } from "@/components/DocumentDropzone";
import { PipelineProgress } from "@/components/PipelineProgress";
import { useToast } from "@/components/ToastProvider";
import {
  EXAMPLE_BAKERY_REQUEST,
  EXAMPLE_CLOTHING_REQUEST,
  EXAMPLE_NEGATION_REQUEST,
  EXAMPLE_OAKWOOD_REQUEST,
} from "@/lib/constants";
import {
  getProjectTypeOption,
  PROJECT_TYPES,
  SOURCE_TYPE_OPTIONS,
  type ProjectType,
  type SourceType,
} from "@/lib/project-types";
import { upsertLocalBrief } from "@/lib/storage";
import type { AnalyzeResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_CHARS = 30000;

function AnalyzeFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [clientRequest, setClientRequest] = useState("");
  const [projectHint, setProjectHint] = useState("");
  const [clientName, setClientName] = useState("");
  const [sourceType, setSourceType] = useState<SourceType>("email");
  const [projectType, setProjectType] = useState<ProjectType>("auto");
  const [submitting, setSubmitting] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const sample = searchParams.get("sample");
    if (sample === "bakery") {
      setClientRequest(EXAMPLE_BAKERY_REQUEST);
      setProjectHint("Bakery Website & Cake Ordering");
      setClientName("Sweet Crumb Bakery");
      setSourceType("message");
      setProjectType("ecommerce");
    } else if (sample === "negation") {
      setClientRequest(EXAMPLE_NEGATION_REQUEST);
      setProjectHint("Architecture Studio Portfolio");
      setClientName("Minimal Studio");
      setSourceType("email");
      setProjectType("portfolio");
    } else if (sample === "clothing") {
      setClientRequest(EXAMPLE_CLOTHING_REQUEST);
      setProjectHint("Clothing Business Product Website");
      setClientName("Harbor Apparel");
      setSourceType("message");
      setProjectType("ecommerce");
    } else if (sample === "oakwood") {
      setClientRequest(EXAMPLE_OAKWOOD_REQUEST);
      setProjectHint("Oakwood Architecture Website Redesign");
      setClientName("Oakwood Studio");
      setSourceType("email");
      setProjectType("portfolio");
    }
  }, [searchParams]);

  const activeChecklist = getProjectTypeOption(projectType);
  const wordCount = clientRequest.trim()
    ? clientRequest.trim().split(/\s+/).length
    : 0;
  const lineCount = clientRequest.trim()
    ? clientRequest.split(/\r?\n/).length
    : 0;

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast("Clipboard is empty", { type: "warning" });
        return;
      }
      setClientRequest(text.slice(0, MAX_CHARS));
      setErrorMsg(null);
      showToast("Client request pasted from clipboard");
    } catch {
      showToast("Paste blocked by browser", {
        description: "Click inside the text box and press Ctrl+V / Cmd+V.",
        type: "info",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = clientRequest.trim();
    if (trimmed.length < 8) {
      setErrorMsg(
        "Please enter at least 8 characters describing a client request."
      );
      return;
    }

    setSubmitting(true);
    setActiveStage(1);

    const stageTimer = window.setInterval(() => {
      setActiveStage((prev) => (prev < 6 ? prev + 1 : prev));
    }, 480);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequest: trimmed,
          projectHint: projectHint.trim() || undefined,
          clientName: clientName.trim() || undefined,
          sourceType,
          projectType,
        }),
      });

      const text = await res.text();
      let data: unknown = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        throw new Error("Server returned an unexpected response. Please try again.");
      }

      if (!res.ok) {
        const errObj = data as { error?: string } | null;
        throw new Error(errObj?.error || "Analysis request failed.");
      }

      const payload = data as AnalyzeResponse;
      window.clearInterval(stageTimer);
      setActiveStage(8);

      upsertLocalBrief(payload.brief);

      if (payload.warnings?.length) {
        showToast("Analysis complete with notices", {
          description: payload.warnings[0],
          type: "warning",
          durationMs: 5000,
        });
      } else {
        showToast(
          payload.brief.analysisMode === "gemini"
            ? "Verified Brief generated with Gemini AI"
            : "Verified Brief generated (Demo Mode)",
          {
            description: `${payload.brief.requirements.length} items extracted, ${payload.brief.conflicts.length} conflict(s) detected.`,
          }
        );
      }

      router.push(`/briefs/${payload.brief.id}`);
    } catch (err) {
      window.clearInterval(stageTimer);
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing the request.";
      setErrorMsg(message);
      setSubmitting(false);
      setActiveStage(0);
      showToast("Analysis failed", { description: message, type: "error" });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Privacy Reminder Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs text-amber-100/90">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <p className="leading-relaxed">
          <strong className="text-amber-300">Privacy reminder:</strong> Please
          remove personal client information (full names, phone numbers, email
          addresses, passwords, or payment details) before submitting a request.
        </p>
      </div>

      {/* Main Input Card */}
      <form onSubmit={handleSubmit} className="surface-card space-y-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Analyze Your Client Request
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Select a project type for tailored missing-info checklists, then
              paste raw email, WhatsApp, or discovery notes verbatim.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setClientRequest(EXAMPLE_BAKERY_REQUEST);
                setProjectHint("Bakery Website & Cake Ordering");
                setClientName("Sweet Crumb Bakery");
                setSourceType("message");
                setProjectType("ecommerce");
                setErrorMsg(null);
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              <Store className="h-3.5 w-3.5 text-teal-400" />
              Bakery Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setClientRequest(EXAMPLE_CLOTHING_REQUEST);
                setProjectHint("Clothing Business Product Website");
                setClientName("Harbor Apparel");
                setSourceType("message");
                setProjectType("ecommerce");
                setErrorMsg(null);
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-sky-400" />
              Clothing Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setClientRequest(EXAMPLE_OAKWOOD_REQUEST);
                setProjectHint("Oakwood Architecture Website Redesign");
                setClientName("Oakwood Studio");
                setSourceType("email");
                setProjectType("portfolio");
                setErrorMsg(null);
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              <Building2 className="h-3.5 w-3.5 text-amber-400" />
              Oakwood Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setClientRequest(EXAMPLE_NEGATION_REQUEST);
                setProjectHint("Architecture Studio Portfolio");
                setClientName("Minimal Studio");
                setSourceType("email");
                setProjectType("portfolio");
                setErrorMsg(null);
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              <Ban className="h-3.5 w-3.5 text-violet-400" />
              Negation Test
            </button>
          </div>
        </div>

        {/* Context Intelligence: Project Type Selector & Live Checklist */}
        <fieldset disabled={submitting} className="space-y-3">
          <legend className="text-xs font-medium text-slate-300">
            Project Type &amp; Missing-Info Checklist
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {PROJECT_TYPES.map((opt) => {
              const active = projectType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProjectType(opt.id)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all",
                    active
                      ? "border-teal-400/60 bg-teal-500/15 text-white"
                      : "border-slate-800 bg-navy-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  )}
                >
                  <span className="block text-xs font-bold">{opt.shortLabel}</span>
                  <span className="mt-1 block text-[11px] leading-snug text-slate-400">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-800/80 bg-navy-950/50 px-3.5 py-2 text-[11px] text-slate-400">
            <span className="font-mono font-semibold text-teal-300">
              {activeChecklist.shortLabel} Checklist:
            </span>
            {activeChecklist.checklist.map((item) => (
              <span key={item}>· {item}</span>
            ))}
          </div>
        </fieldset>

        {/* Project metadata row */}
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="project-hint"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Project Title{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="project-hint"
              type="text"
              value={projectHint}
              onChange={(e) => setProjectHint(e.target.value)}
              maxLength={120}
              disabled={submitting}
              placeholder="e.g., Sweet Crumb Bakery Redesign"
              className="input-field"
            />
          </div>

          <div>
            <label
              htmlFor="client-name"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Client / Organization{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              maxLength={120}
              disabled={submitting}
              placeholder="e.g., Oakwood Studio"
              className="input-field"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Source Format
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-700/80 bg-navy-950/90 p-1">
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => setSourceType(opt.id)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors",
                    sourceType === opt.id
                      ? "bg-teal-500/20 text-teal-200"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Document Upload (PDF / DOCX / TXT / MD / EML) */}
        <DocumentDropzone
          disabled={submitting}
          onExtracted={(doc) => {
            setClientRequest(doc.text.slice(0, MAX_CHARS));
            setErrorMsg(null);
            if (!projectHint.trim()) {
              const cleanedTitle = doc.fileName
                .replace(/\.[^.]+$/, "")
                .replace(/[_-]+/g, " ")
                .trim()
                .slice(0, 80);
              if (cleanedTitle.length >= 3) setProjectHint(cleanedTitle);
            }
            if (doc.fileType === "eml") setSourceType("email");
            else if (doc.fileType === "pdf" || doc.fileType === "docx") {
              setSourceType("notes");
            }
            showToast(`Imported ${doc.fileName}`, {
              description: doc.warnings[0]
                ? doc.warnings[0]
                : `${doc.wordCount.toLocaleString()} words loaded — click Generate Verified Brief when ready.`,
              type: doc.warnings.length > 0 ? "warning" : "success",
            });
          }}
        />

        {/* Textarea */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="client-request"
              className="text-xs font-medium text-slate-300"
            >
              Raw Client Message
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePaste}
                disabled={submitting}
                className="btn-ghost py-1 text-xs text-teal-300 hover:text-teal-200"
              >
                <ClipboardPaste className="h-3.5 w-3.5" /> Paste Request
              </button>
              <button
                type="button"
                onClick={() => {
                  setClientRequest("");
                  setProjectHint("");
                  setClientName("");
                  setErrorMsg(null);
                }}
                disabled={
                  submitting || (!clientRequest && !projectHint && !clientName)
                }
                className="btn-ghost py-1 text-xs"
              >
                <Eraser className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
          </div>

          <textarea
            id="client-request"
            rows={9}
            value={clientRequest}
            onChange={(e) => {
              setClientRequest(e.target.value.slice(0, MAX_CHARS));
              if (errorMsg) setErrorMsg(null);
            }}
            disabled={submitting}
            placeholder="Paste your client's email, chat message, or meeting notes verbatim..."
            className="input-field resize-y font-sans text-sm leading-relaxed sm:text-[15px]"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Tip: Negative statements like &ldquo;We don&apos;t need online
              payments&rdquo; are preserved as explicit exclusions.
            </span>
            <span
              className={cn(
                "font-mono tabular-nums",
                clientRequest.length > MAX_CHARS * 0.9
                  ? "text-amber-300"
                  : "text-slate-400"
              )}
            >
              {wordCount} words · {lineCount} lines ·{" "}
              {clientRequest.length.toLocaleString()} /{" "}
              {MAX_CHARS.toLocaleString()} chars
            </span>
          </div>
        </div>

        {/* Inline Validation Error */}
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-400">
            Runs Steps 1–6 automatically, then opens Human Review, Evidence
            Inspector &amp; Brief Builder.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full px-6 py-3 text-sm sm:w-auto"
          >
            <Sparkles className="h-4 w-4" />
            {submitting ? "Verifying Request..." : "Generate Verified Brief"}
          </button>
        </div>
      </form>

      {/* Live 8-Stage Pipeline Stepper */}
      {submitting && <PipelineProgress activeStage={activeStage} />}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <AppShell
      title="New Brief Analysis"
      subtitle="Convert a raw client email, chat, or discovery note into a verified, evidence-backed project brief."
    >
      <Suspense
        fallback={
          <div className="mx-auto h-80 max-w-5xl animate-pulse rounded-2xl border border-slate-800 bg-navy-900/60" />
        }
      >
        <AnalyzeFormInner />
      </Suspense>
    </AppShell>
  );
}
