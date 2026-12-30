import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4 text-slate-100">
      <div className="surface-card max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-400/35 bg-teal-500/15 text-teal-400">
          <Compass className="h-6 w-6" />
        </div>
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
          404 · Page Not Found
        </p>
        <h1 className="text-xl font-bold text-white">
          This route isn&apos;t in the brief
        </h1>
        <p className="text-sm text-slate-400">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/dashboard" className="btn-primary py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Go to Dashboard
          </Link>
          <Link href="/analyze" className="btn-secondary py-2 text-xs">
            New Brief
          </Link>
        </div>
      </div>
    </div>
  );
}
