"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  FilePlus2,
  FolderClock,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { Logo } from "./Logo";
import { useTheme } from "./ThemeProvider";
import { useAuth } from "./AuthProvider";
import { HACKATHON_NAME, TEAM_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface HealthState {
  geminiConfigured: boolean;
  supabaseConfigured: boolean;
  model: string;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/analyze", label: "Analyze Request", icon: FilePlus2 },
  { href: "/history", label: "Saved Briefs", icon: FolderClock },
  { href: "/about", label: "About & Stack", icon: Info },
];

export function ThemeToggleButton({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[4px] border border-slate-700/80 bg-navy-850 text-slate-300 transition-colors hover:border-teal-400/50 hover:text-white",
        compact ? "h-9 w-9 p-0" : "px-3 py-2 text-xs font-medium"
      )}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      title={`Switch to ${theme === "dark" ? "Editorial Light" : "Dark Navy"} theme`}
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-amber-300" />
      ) : (
        <Moon className="h-4 w-4 text-teal-400" />
      )}
      {!compact && <span>{theme === "dark" ? "Light" : "Dark"}</span>}
    </button>
  );
}

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading: authLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [health, setHealth] = useState<HealthState | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setHealth({
            geminiConfigured: Boolean(data.geminiConfigured),
            supabaseConfigured: Boolean(data.supabaseConfigured),
            model: String(data.model || ""),
          });
        }
      })
      .catch(() => {
        // Silent fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-4 py-5">
          <Logo href="/" size="md" showSubtitle />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 pb-4">
          <Link
            href="/analyze"
            onClick={() => setMobileOpen(false)}
            className="btn-primary w-full"
          >
            <Sparkles className="h-4 w-4" />
            New Verified Brief
          </Link>
        </div>

        <nav className="space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/history" && pathname.startsWith("/briefs/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "border border-teal-400/25 bg-teal-500/15 text-teal-300 shadow-inner"
                    : "border border-transparent text-slate-400 hover:bg-navy-800/80 hover:text-slate-100"
                )}
              >
                <Icon className={cn("h-4 w-4", active && "text-teal-400")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Environment status footer */}
      <div className="space-y-3 border-t border-slate-800/80 p-4">
        <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
            System Status
          </div>
          <div className="mt-2 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">AI Engine</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  health?.geminiConfigured ? "text-teal-300" : "text-amber-300"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    health?.geminiConfigured ? "bg-teal-400" : "bg-amber-400"
                  )}
                />
                {health === null
                  ? "Checking..."
                  : health.geminiConfigured
                    ? "Gemini Live"
                    : "Demo Mode"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Storage</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    health?.supabaseConfigured ? "bg-teal-400" : "bg-sky-400"
                  )}
                />
                {health === null
                  ? "Checking..."
                  : health.supabaseConfigured
                    ? "Supabase DB"
                    : "Browser Local"}
              </span>
            </div>
          </div>
        </div>
        <div className="px-1 text-[11px] text-slate-500">
          <p className="font-medium text-slate-400">Team {TEAM_NAME}</p>
          <p>{HACKATHON_NAME}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-navy-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-800/80 bg-navy-900/95 backdrop-blur-md lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-72 border-r border-slate-800 bg-navy-900 shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-navy-950/85 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-800 bg-navy-900 p-2 text-slate-300 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="truncate text-xs text-slate-400 sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {health && !health.geminiConfigured && (
              <Link
                href="/about#configuration"
                className="hidden items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Demo Mode Active
              </Link>
            )}
            <ThemeToggleButton compact />
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-700/80 bg-navy-850 px-2.5 py-2 text-xs font-medium text-slate-200 hover:border-teal-400/50 hover:text-white"
                  aria-expanded={profileOpen}
                  aria-label="Open profile menu"
                >
                  <User className="h-3.5 w-3.5 text-teal-400" />
                  <span className="hidden max-w-[120px] truncate sm:inline">
                    {user.fullName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-52 rounded-lg border border-slate-800 bg-navy-900 p-1.5 shadow-xl">
                    <div className="border-b border-slate-800/80 px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {user.fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/account"
                      onClick={() => setProfileOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-navy-800"
                    >
                      <Settings className="h-3.5 w-3.5 text-teal-400" />
                      Account Settings
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : authLoading ? null : (
              <Link
                href="/login"
                className="btn-secondary py-2 text-xs"
              >
                <LogIn className="h-3.5 w-3.5 text-teal-400" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}
            {actions}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
