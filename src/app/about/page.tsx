import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  APP_HEADLINE,
  APP_NAME,
  APP_TAGLINE,
  HACKATHON_NAME,
  PIPELINE_STAGES,
  TEAM_MEMBERS,
  TEAM_NAME,
} from "@/lib/constants";

const STACK = [
  {
    name: "Next.js 15 (App Router)",
    role: "Full-stack React framework & secure server-side API routes",
    icon: Layers,
  },
  {
    name: "TypeScript (Strict)",
    role: "End-to-end static typing across UI, API, and brief schemas",
    icon: Code2,
  },
  {
    name: "Tailwind CSS",
    role: "Warm Editorial Light & Dark Navy dual theme with responsive mobile layouts",
    icon: Sparkles,
  },
  {
    name: "Google Gemini API",
    role: "Server-side structured JSON extraction, 404 fallback chain & conflict audit",
    icon: Cpu,
  },
  {
    name: "PDF & Document Engine",
    role: "Zero-dependency .PDF/.DOCX/.TXT upload parsing & direct multi-page PDF export",
    icon: ShieldCheck,
  },
  {
    name: "Supabase (PostgreSQL)",
    role: "Optional cloud persistence with local browser fallback for judges",
    icon: Database,
  },
];

export default function AboutPage() {
  return (
    <AppShell
      title={`About ${APP_NAME}`}
      subtitle={`${APP_TAGLINE} — ${HACKATHON_NAME} submission by Team ${TEAM_NAME}.`}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Project & Team Hero Card */}
        <section className="surface-card bg-gradient-to-br from-navy-900 via-navy-850 to-teal-950/35 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
                {HACKATHON_NAME}
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-white">
                {APP_NAME} — {APP_HEADLINE}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                BriefReady is an AI-powered requirement verification platform
                built for freelance web designers. Unlike generic AI chatbots
                that smooth over gaps, BriefReady audits client emails and chats
                against an 8-stage evidence-first pipeline — preserving negative
                statements, flagging budget/scope conflicts, linking verbatim
                quotations, and enforcing human approval before scope is locked.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-slate-700/80 bg-navy-950/80 p-5 text-sm">
              <div className="flex items-center gap-2 font-bold text-teal-300">
                <Users className="h-4 w-4" /> Team {TEAM_NAME}
              </div>
              <ul className="mt-3 space-y-1.5 text-slate-200">
                {TEAM_MEMBERS.map((member) => (
                  <li key={member} className="font-medium">
                    • {member}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] text-slate-400">{HACKATHON_NAME}</p>
            </div>
          </div>

          <div className="relative mt-6 aspect-[21/8] w-full overflow-hidden rounded-2xl border border-slate-700/70 bg-navy-950">
            <Image
              src="/images/studio-collaboration.jpg"
              alt="Design team reviewing structured wireframe sketches in natural daylight"
              fill
              sizes="(max-width: 1024px) 100vw, 960px"
              className="object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
            <p className="absolute bottom-3 left-4 rounded px-2.5 py-1 font-mono text-[11px] font-medium bg-black/55 text-[#FAF8F4]">
              Evidence-first scope alignment before design &amp; development begin
            </p>
          </div>
        </section>

        {/* Tech Stack */}
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-white">Technology Stack</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STACK.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.name} className="surface-card p-5">
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-teal-400/25 bg-teal-500/10 text-teal-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h4 className="text-sm font-bold text-white">{item.name}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.role}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8-Stage Pipeline */}
        <section className="surface-card p-6">
          <h3 className="text-lg font-bold text-white">
            8-Stage Requirement Verification Pipeline
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Deterministic quote verification &amp; readiness scoring guard every
            LLM output.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.key}
                className="rounded-xl border border-slate-800 bg-navy-950/70 p-3.5"
              >
                <span className="font-mono text-[10px] font-bold text-teal-400">
                  STEP {stage.stage}
                </span>
                <p className="mt-1 text-xs font-bold text-white">
                  {stage.shortLabel}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Configuration Instructions */}
        <section id="configuration" className="surface-card space-y-4 p-6">
          <h3 className="text-lg font-bold text-white">
            API &amp; Database Configuration
          </h3>
          <p className="text-sm text-slate-300">
            BriefReady runs out of the box in clearly labeled{" "}
            <strong className="text-amber-300">Demo Mode</strong> with browser
            storage so judges never hit a login wall or missing-key error. Add
            environment variables in <code className="rounded bg-navy-950 px-1.5 py-0.5 font-mono text-xs text-teal-300">.env.local</code>{" "}
            or Render to enable live Gemini AI and Supabase cloud sync:
          </p>
          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-navy-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
{`GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional Supabase cloud persistence
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here`}
          </pre>
          <p className="text-xs text-slate-400">
            All API keys stay strictly server-side inside{" "}
            <code className="font-mono text-slate-300">/api/analyze</code> and
            are never exposed to the browser bundle. Run{" "}
            <code className="font-mono text-slate-300">supabase/schema.sql</code>{" "}
            in your Supabase SQL Editor to create the{" "}
            <code className="font-mono text-slate-300">briefs</code> table.
          </p>
        </section>

        {/* Round 3 Architecture Roadmap */}
        <section className="surface-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">
                CodePulse Round 3 Readiness
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Typed evaluation contracts are already scaffolded in{" "}
                <code className="font-mono text-teal-300">
                  src/lib/evaluation/types.ts
                </code>{" "}
                and documented in{" "}
                <code className="font-mono text-teal-300">
                  docs/round3-readiness.md
                </code>
                .
              </p>
            </div>
            <Link href="/analyze" className="btn-primary py-2 text-xs">
              Try BriefReady <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                num: "01",
                title: "25+ Messy Client Test Suite",
                desc: "Golden benchmark dataset spanning email, WhatsApp, Slack, and call notes with negation traps.",
              },
              {
                num: "02",
                title: "AI Comparison & Accuracy",
                desc: "Automated citation-grounding %, negation preservation %, conflict recall, and latency metrics.",
              },
              {
                num: "03",
                title: "Privacy & Error Auditing",
                desc: "Automated PII pre-flight scanner (emails, phones, cards) and structured error telemetry.",
              },
            ].map((item) => (
              <div
                key={item.num}
                className="rounded-xl border border-slate-800 bg-navy-950/70 p-4"
              >
                <span className="font-mono text-[10px] font-bold text-teal-400">
                  ROUND 3 · {item.num}
                </span>
                <h4 className="mt-1 text-sm font-semibold text-white">
                  {item.title}
                </h4>
                <p className="mt-1 text-xs text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
