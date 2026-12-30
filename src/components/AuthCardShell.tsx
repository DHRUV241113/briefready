import type React from "react";
import Link from "next/link";
import { Logo } from "./Logo";
import { ThemeToggleButton } from "./AppShell";

export function AuthCardShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-navy-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-navy-950/95">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Logo href="/" size="md" showSubtitle />
          <div className="flex items-center gap-2.5">
            <Link
              href="/analyze?sample=bakery"
              className="btn-ghost py-2 text-xs"
            >
              Demo Mode
            </Link>
            <ThemeToggleButton compact />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md space-y-5">
          <div className="surface-card p-6 sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {title}
              </h1>
              <p className="text-sm text-slate-400">{subtitle}</p>
            </div>
            {children}
          </div>
          {footer && (
            <div className="text-center text-xs text-slate-400">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
