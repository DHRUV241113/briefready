"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4 text-slate-100">
      <div className="surface-card max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-white">Something went wrong</h1>
        <p className="text-sm text-slate-400">
          {error.message || "An unexpected error occurred while loading BriefReady."}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button type="button" onClick={reset} className="btn-primary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> Try Again
          </button>
          <Link href="/" className="btn-secondary py-2 text-xs">
            <Home className="h-3.5 w-3.5" /> Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
