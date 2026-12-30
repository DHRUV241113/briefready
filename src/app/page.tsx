import Image from "next/image";
import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  FileCheck2,
  MessageSquareText,
  Quote,
  SearchX,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggleButton } from "@/components/AppShell";
import {
  APP_HEADLINE,
  APP_TAGLINE,
  HACKATHON_NAME,
  PIPELINE_STAGES,
  TEAM_MEMBERS,
  TEAM_NAME,
} from "@/lib/constants";

const FEATURES = [
  {
    icon: Quote,
    title: "Exact Source Evidence Highlighting",
    description:
      "Every Confirmed, Unclear, or Clash requirement links back to a verbatim quote inside the original client message. Missing items are never hallucinated.",
  },
  {
    icon: Ban,
    title: "Negation-Safe Extraction",
    description:
      "When a client says “We don’t need online payments,” BriefReady records an explicit exclusion instead of accidentally adding a payment gateway to your quote.",
  },
  {
    icon: AlertOctagon,
    title: "Conflict & Risk Detection",
    description:
      "Spots tight budgets colliding with expensive features, unrealistic deadlines, and late asset dependencies before you commit to a price.",
  },
  {
    icon: MessageSquareText,
    title: "Prioritized Client Questions",
    description:
      "Automatically generates Critical, High, and Medium clarification questions formatted and ready to copy-paste straight into email or WhatsApp.",
  },
  {
    icon: UserCheck,
    title: "Human Approval Scope Gate",
    description:
      "Approve, reject, edit, or mark each requirement as TBC. Only human-approved requirements enter the locked final project scope.",
  },
  {
    icon: FileCheck2,
    title: "Sign-Off Ready Export Suite",
    description:
      "Copy the complete brief or individual sections, check off deliverables, save to Supabase or browser storage, and export crisp PDFs or Markdown.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Logo href="/" size="md" showSubtitle />

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
            <a href="#problem" className="transition-colors hover:text-teal-300">
              Problem
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-teal-300">
              How It Works
            </a>
            <a href="#features" className="transition-colors hover:text-teal-300">
              Features
            </a>
            <Link href="/dashboard" className="transition-colors hover:text-teal-300">
              Dashboard
            </Link>
            <Link href="/about" className="transition-colors hover:text-teal-300">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggleButton compact />
            <Link href="/dashboard" className="btn-ghost hidden sm:inline-flex">
              Dashboard
            </Link>
            <Link href="/analyze" className="btn-primary">
              Try BriefReady <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70 bg-hero-radial">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern bg-grid-sm opacity-35" />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1.5 text-xs font-semibold text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                {HACKATHON_NAME} · Team {TEAM_NAME}
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[64px] lg:leading-[1.06]">
                {APP_HEADLINE.split("Then")[0]}
                <span className="bg-gradient-to-r from-teal-300 via-teal-400 to-sky-400 bg-clip-text text-transparent">
                  Then Build.
                </span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                <strong className="text-white">{APP_TAGLINE}</strong>{" "}
                BriefReady turns messy client emails and chat threads into
                evidence-backed, conflict-checked, human-approved project briefs
                — built specifically for freelance web designers tired of unpaid
                rework.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/analyze" className="btn-primary px-6 py-3 text-base">
                  Try BriefReady Free <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/dashboard" className="btn-secondary px-6 py-3 text-base">
                  View Dashboard
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal-400" />
                  No login required to test
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  Gemini AI + Zod validation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  Demo Mode fallback included
                </span>
              </div>
            </div>

            {/* Interactive-Style Visual Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-teal-400/25 bg-navy-900/90 p-5 shadow-2xl shadow-teal-950/50 backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-teal-400/80" />
                  </div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                    Evidence Verification Preview
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-slate-800 bg-navy-950/90 p-3.5 text-xs leading-relaxed text-slate-300">
                  &ldquo;Need a{" "}
                  <span className="rounded bg-teal-400/20 px-1 text-teal-200">
                    clean modern website for our bakery
                  </span>{" "}
                  <span className="rounded bg-amber-400/20 px-1 text-amber-200">
                    ASAP—maybe by next Friday?
                  </span>{" "}
                  ...{" "}
                  <span className="rounded bg-rose-400/20 px-1 text-rose-200">
                    Budget is tight
                  </span>{" "}
                  so keep it simple. Also include{" "}
                  <span className="rounded bg-rose-400/20 px-1 text-rose-200">
                    live delivery tracking
                  </span>
                  .&rdquo;
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex items-start gap-2.5 rounded-xl border border-teal-400/25 bg-teal-500/10 p-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-teal-300">
                        Confirmed
                      </p>
                      <p className="text-xs text-slate-200">
                        Bakery website, menu display &amp; online cake orders.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                        Unclear
                      </p>
                      <p className="text-xs text-slate-200">
                        &ldquo;ASAP / next Friday&rdquo;, &ldquo;cozy&rdquo;, and
                        late photo handoff after Tuesday.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3">
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-rose-300">
                        Clash Detected
                      </p>
                      <p className="text-xs text-slate-200">
                        Tight budget collides with live delivery tracking scope.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-sky-400/25 bg-sky-500/10 p-3">
                    <SearchX className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-sky-300">
                        Missing (No Quote)
                      </p>
                      <p className="text-xs text-slate-200">
                        Payment method, exact budget, revision terms &amp;
                        tracking provider.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real-World Studio Visual Showcase */}
      <section className="border-b border-slate-800/70 bg-navy-900/35 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
                Real Client Workflows
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                From messy inquiry to sign-off ready scope.
              </h2>
            </div>
            <Link href="/analyze" className="btn-secondary shrink-0">
              Try Your Own Request <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                src: "/images/hero-workspace.jpg",
                alt: "Minimalist web designer desk at dusk with laptop, wireframe sketch, and brass pen",
                tag: "Case 01 · E-Commerce Clash",
                title: "Bakery Website & Live Tracking",
                body: "Catches tight budget vs. real-time delivery tracking and late photo handoff before quoting.",
                href: "/analyze?sample=bakery",
                cta: "Test Bakery Case",
              },
              {
                src: "/images/studio-collaboration.jpg",
                alt: "Two designers reviewing printed wireframe sketches together in a daylight studio",
                tag: "Case 02 · Client Sign-Off",
                title: "Oakwood Architecture Redesign",
                body: "Extracts 13-line email citations, flags optional PDF checkout, and prepares a client approval PDF.",
                href: "/analyze?sample=oakwood",
                cta: "Open Oakwood Brief",
              },
              {
                src: "/images/brief-desk-studio.jpg",
                alt: "Limestone desk with handwritten project brief wireframe notes and navy fountain pen",
                tag: "Case 03 · Checklist Audit",
                title: "Clothing Store Lookbook Demo",
                body: "Flags missing SKU counts, checkout decisions, photography readiness, and CMS ownership automatically.",
                href: "/analyze?sample=clothing",
                cta: "Run Clothing Demo",
              },
            ].map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group surface-card flex flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:border-teal-400/45"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-navy-850">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 rounded-full border border-teal-400/35 bg-navy-950/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-300 backdrop-blur-sm">
                    {item.tag}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-base font-bold text-white group-hover:text-teal-300">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400">
                    {item.body}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400">
                    {item.cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section id="problem" className="border-b border-slate-800/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
              The Pre-Kickoff Problem
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Generic AI summarizes what was said. It hides what will break your
              project.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-400">
              Freelance web designers lose days to unpaid rework because client
              emails blend real goals with vague adjectives, silent assumptions,
              and impossible constraints.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Hidden Scope Traps",
                body: "One casual phrase like “also add live delivery tracking” can double development hours if it slips past your quote unchallenged.",
                accent: "border-rose-400/25",
              },
              {
                title: "Fluent Hallucinations",
                body: "Chatbots smooth over gaps with polite boilerplate — making a half-baked request look ready to build when budget and terms are missing.",
                accent: "border-amber-400/25",
              },
              {
                title: "No Evidence Trail",
                body: "Without exact quotes tied to every decision, scope disputes turn into awkward “I thought you meant...” email threads mid-project.",
                accent: "border-sky-400/25",
              },
            ].map((item) => (
              <div
                key={item.title}
                className={`rounded-2xl border bg-navy-900/75 p-6 ${item.accent}`}
              >
                <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works — 8-Stage Pipeline */}
      <section id="how-it-works" className="border-b border-slate-800/70 bg-navy-900/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
                8-Stage Verification Engine
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                How BriefReady Works
              </h2>
            </div>
            <Link href="/analyze" className="btn-secondary shrink-0">
              Run the Bakery Sample <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.key}
                className="group rounded-2xl border border-slate-800 bg-navy-900/80 p-5 transition-all hover:border-teal-400/40"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-400">
                    0{stage.stage}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-700 transition-colors group-hover:bg-teal-400" />
                </div>
                <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-white">
                  {stage.shortLabel}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
              Built For Real Client Work
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Specialized requirement verification — not a generic chatbot.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="surface-card p-6 transition-all hover:border-teal-400/35"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-teal-400/25 bg-teal-500/10 text-teal-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Bottom CTA */}
          <div className="mt-16 rounded-3xl border border-teal-400/25 bg-gradient-to-br from-navy-900 via-navy-850 to-teal-950/40 p-8 text-center sm:p-12">
            <h2 className="text-2xl font-bold text-white sm:text-4xl">
              Ready to audit your next client request?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
              Paste a real email or test our built-in bakery request and watch
              BriefReady extract evidence, flag conflicts, and generate a
              sign-off-ready project brief.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/analyze?sample=bakery" className="btn-primary px-6 py-3">
                Try Bakery Sample <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/analyze?sample=oakwood" className="btn-secondary px-6 py-3">
                Oakwood Studio Brief
              </Link>
              <Link href="/analyze?sample=clothing" className="btn-secondary px-6 py-3">
                Clothing Site Demo
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-navy-950 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-2">
            <Logo href="/" size="sm" />
            <p className="text-xs text-slate-400">
              {APP_HEADLINE} · {HACKATHON_NAME}
            </p>
          </div>
          <div className="text-xs text-slate-400 sm:text-right">
            <p className="font-semibold text-slate-200">
              Built by Team {TEAM_NAME}
            </p>
            <p className="mt-0.5">{TEAM_MEMBERS.join(" & ")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
