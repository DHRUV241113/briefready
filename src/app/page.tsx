import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggleButton } from "@/components/AppShell";
import {
  HACKATHON_NAME,
  PIPELINE_STAGES,
  TEAM_MEMBERS,
  TEAM_NAME,
} from "@/lib/constants";

const SPECIMEN_ROWS = [
  {
    code: "R-01",
    title: "Launch two weeks before mid-October Architecture Fair",
    status: "Confirmed · L03",
    tone: "text-teal-400",
  },
  {
    code: "R-05",
    title: "Direct 20-minute intro call scheduling integration",
    status: "Unclear · L07",
    tone: "text-amber-400",
  },
  {
    code: "R-06",
    title: "Digital PDF guidebook checkout vs. pre-fair launch deadline",
    status: "Clash · L07",
    tone: "text-rose-400",
  },
  {
    code: "R-07",
    title: "CMS platform preference and internal editing ownership",
    status: "Missing · No quote",
    tone: "text-sky-400",
  },
];

const WORKFLOW_CASES = [
  {
    src: "/images/hero-workspace.jpg",
    alt: "Minimalist web designer desk with laptop, wireframe sketch, and brass pen",
    meta: "Case 01 · E-Commerce Clash",
    title: "Bakery Website & Live Tracking",
    body: "Catches tight budget vs. real-time delivery tracking and late photo handoff before quoting.",
    href: "/analyze?sample=bakery",
    cta: "Test bakery case",
  },
  {
    src: "/images/studio-collaboration.jpg",
    alt: "Two designers reviewing printed wireframe sketches together in daylight",
    meta: "Case 02 · Client Sign-Off",
    title: "Oakwood Architecture Redesign",
    body: "Links 13-line email citations verbatim, flags optional PDF checkout, and prepares a sign-off PDF.",
    href: "/analyze?sample=oakwood",
    cta: "Open Oakwood brief",
  },
  {
    src: "/images/brief-desk-studio.jpg",
    alt: "Limestone desk with handwritten project brief wireframe notes and navy fountain pen",
    meta: "Case 03 · Checklist Audit",
    title: "Clothing Store Lookbook Demo",
    body: "Flags missing checkout, SKU variants, product photography readiness, and CMS ownership.",
    href: "/analyze?sample=clothing",
    cta: "Run clothing demo",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Responsive Editorial Top Bar (desktop inline + mobile visible strip) */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
          <Logo href="/" size="lg" editorial />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex"
          >
            <a href="#method" className="transition-colors hover:text-teal-400">
              Method
            </a>
            <Link
              href="/analyze?sample=oakwood"
              className="transition-colors hover:text-teal-400"
            >
              Sample Brief
            </Link>
            <Link
              href="/dashboard"
              className="transition-colors hover:text-teal-400"
            >
              Dashboard
            </Link>
            <Link
              href="/history"
              className="transition-colors hover:text-teal-400"
            >
              Archive
            </Link>
            <Link
              href="/about"
              className="transition-colors hover:text-teal-400"
            >
              About
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggleButton compact />
            <Link
              href="/login"
              className="hidden rounded-[3px] border border-slate-700/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/50 hover:text-white sm:inline-flex"
            >
              Sign In
            </Link>
            <Link
              href="/analyze"
              className="editorial-nav-btn inline-flex items-center gap-1.5 rounded-[3px] bg-teal-500 px-3 py-2 text-xs font-medium text-navy-950 transition-colors hover:bg-teal-400 whitespace-nowrap sm:px-4 sm:text-sm"
            >
              Open Workspace
            </Link>
          </div>
        </div>

        {/* Mobile Category Navigation Strip — always visible on phones */}
        <nav
          aria-label="Mobile categories"
          className="no-scrollbar flex items-center gap-3.5 overflow-x-auto border-t border-slate-800/70 px-3.5 py-2.5 text-[11px] font-medium text-slate-300 md:hidden"
        >
          <Link
            href="/login"
            className="shrink-0 whitespace-nowrap font-semibold text-teal-400 transition-colors hover:underline"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            Register
          </Link>
          <a
            href="#method"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            Method
          </a>
          <Link
            href="/analyze?sample=oakwood"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            Sample Brief
          </Link>
          <Link
            href="/dashboard"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            Dashboard
          </Link>
          <Link
            href="/history"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            Archive
          </Link>
          <Link
            href="/about"
            className="shrink-0 whitespace-nowrap transition-colors hover:text-teal-400"
          >
            About
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[1160px] px-6">
        {/* Editorial Hero Split — Clean 50/50 Layout */}
        <section className="border-b border-slate-800/80 py-14 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6">
              <p className="mb-5 font-mono text-xs tracking-[0.06em] text-slate-400">
                Project Clarification for Freelance Web Designers
              </p>

              <h1
                className="mb-6 font-display font-medium leading-[1.06] tracking-tight text-white"
                style={{ fontSize: "clamp(2.55rem, 4.5vw, 3.85rem)" }}
              >
                Turn vague client messages into verified project briefs.
              </h1>

              <p className="mb-9 max-w-[50ch] text-[16px] leading-[1.68] text-slate-300">
                Paste an unstructured client email or chat message. BriefReady
                separates Confirmed, Unclear, Missing, and Clash requirements,
                checks every quote verbatim against the source text, ranks
                unanswered questions, and prepares an editable brief for
                sign-off.
              </p>

              <div className="flex flex-wrap items-center gap-6">
                <Link
                  href="/analyze"
                  className="btn-primary px-6 py-3 text-sm"
                >
                  Open Request Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/analyze?sample=clothing"
                  className="border-b border-slate-500 pb-0.5 text-sm font-medium text-slate-200 transition-colors hover:border-teal-400 hover:text-teal-400"
                >
                  Try clothing site demo
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure>
                <div className="relative aspect-[4/3] w-full overflow-hidden border border-slate-800/80 bg-navy-850">
                  <Image
                    src="/images/brief-desk-studio.jpg"
                    alt="Warm alabaster project brief beside a navy fountain pen and linen notebook on a limestone desk"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-display italic">
                    Fig. 1 — Source-verified scope preparation before kickoff
                  </span>
                  <span className="font-mono tracking-[0.06em]">
                    TEAM {TEAM_NAME.toUpperCase()}
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Three Disciplined Steps */}
        <section
          id="method"
          className="scroll-mt-28 border-b border-slate-800/80 py-20"
        >
          <div className="mb-14 max-w-2xl">
            <p className="mb-3 font-mono text-xs tracking-[0.06em] text-slate-400">
              The Clarification Method
            </p>
            <h2 className="font-display text-3xl font-medium leading-tight text-white sm:text-[2.25rem]">
              Three disciplined steps between an initial inquiry and a signed
              proposal.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
            {[
              {
                step: "01. Extract & Classify",
                title: "Separate facts from assumptions",
                body: "Every stated goal, exclusion, integration, and missing checklist detail is sorted into Confirmed, Unclear, Missing, or Clash — keeping human approval strictly separate from extraction.",
              },
              {
                step: "02. Inspect Evidence",
                title: "Verify exact quotes and intent",
                body: "The dual-check Evidence Inspector pairs exact line-numbered substring verification with semantic support checks, highlighting matching passages directly inside the client's original message.",
              },
              {
                step: "03. Deliver & Export",
                title: "Publish a print-ready project brief",
                body: "Copy prioritized client questions as a ready-to-send email, synthesize editorial sections from reviewed items, lock revisions for approval, and export clean Sign-Off PDFs or Markdown.",
              },
            ].map((item) => (
              <article
                key={item.step}
                className="border-t border-slate-700/80 pt-5"
              >
                <span className="mb-4 block font-mono text-xs text-teal-400">
                  {item.step}
                </span>
                <h3 className="mb-3 font-display text-xl font-medium text-white">
                  {item.title}
                </h3>
                <p className="text-[15px] leading-[1.66] text-slate-300">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Specimen Brief Preview Strip */}
        <section className="border-b border-slate-800/80 py-20">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="mb-3 font-mono text-xs tracking-[0.06em] text-slate-400">
                Specimen Brief · Ready To Test
              </p>
              <h2 className="mb-4 font-display text-2xl font-medium leading-snug text-white sm:text-3xl">
                Oakwood Architecture Website Redesign
              </h2>
              <p className="mb-6 text-[15px] leading-[1.66] text-slate-300">
                See how a four-paragraph client email becomes 9 classified
                requirements, a flagged launch-date conflict, 5 prioritized
                clarification questions, and a formatted brief with verbatim
                line citations.
              </p>
              <div className="flex flex-wrap items-center gap-6">
                <Link
                  href="/analyze?sample=oakwood"
                  className="inline-flex items-center gap-2 text-sm font-medium text-teal-400 transition-colors hover:underline"
                >
                  Inspect full analysis <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/history"
                  className="text-sm font-medium text-slate-400 transition-colors hover:text-white"
                >
                  Open your archive
                </Link>
              </div>
            </div>

            <div className="border-t border-slate-800/80 lg:col-span-7">
              {SPECIMEN_ROWS.map((row) => (
                <div
                  key={row.code}
                  className="flex items-baseline justify-between gap-4 border-b border-slate-800/80 py-4 text-sm"
                >
                  <span className="font-medium text-white">
                    <span className="mr-3 font-mono text-xs text-slate-400">
                      {row.code}
                    </span>
                    {row.title}
                  </span>
                  <span className={`shrink-0 font-mono text-xs ${row.tone}`}>
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Real Client Workflows (3 Editorial Photographs) */}
        <section className="border-b border-slate-800/80 py-20">
          <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="mb-3 font-mono text-xs tracking-[0.06em] text-slate-400">
                Interactive Case Studies
              </p>
              <h2 className="font-display text-3xl font-medium leading-tight text-white">
                Built for real freelance client scenarios.
              </h2>
            </div>
            <Link
              href="/analyze?sample=negation"
              className="border-b border-slate-500 pb-0.5 text-sm font-medium text-slate-200 transition-colors hover:border-teal-400 hover:text-teal-400 self-start sm:self-auto"
            >
              Test negation safety case
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {WORKFLOW_CASES.map((item) => (
              <Link key={item.title} href={item.href} className="group block">
                <div className="relative mb-4 aspect-[16/10] w-full overflow-hidden border border-slate-800/80 bg-navy-850">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    loading="eager"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mb-1.5 font-mono text-[11px] text-slate-400">
                  {item.meta}
                </p>
                <h3 className="mb-1.5 font-display text-xl font-medium text-white group-hover:text-teal-400">
                  {item.title}
                </h3>
                <p className="mb-3 text-sm leading-relaxed text-slate-300">
                  {item.body}
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400">
                  {item.cta} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* 8-Stage Pipeline Ledger */}
        <section className="py-20">
          <div className="mb-10 max-w-2xl">
            <p className="mb-3 font-mono text-xs tracking-[0.06em] text-slate-400">
              8-Stage Verification Engine
            </p>
            <h2 className="font-display text-2xl font-medium leading-tight text-white sm:text-3xl">
              Epistemic honesty at every stage — never a generic chatbot summary.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-x-10 gap-y-6 border-t border-slate-800/80 pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => (
              <div key={stage.key} className="border-b border-slate-800/70 pb-5">
                <span className="font-mono text-[11px] text-teal-400">
                  0{stage.stage}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-medium text-white">
                  {stage.shortLabel}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Quiet Editorial Footer */}
        <footer className="flex flex-col items-start justify-between gap-4 border-t border-slate-800/80 py-10 text-xs text-slate-400 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="font-display text-base font-medium text-white">
              BriefReady
            </span>
            <span>·</span>
            <span className="font-mono">
              TEAM {TEAM_NAME.toUpperCase()}
            </span>
            <span>·</span>
            <span>{HACKATHON_NAME}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>{TEAM_MEMBERS.join(" & ")}</span>
            <span>·</span>
            <Link href="/analyze" className="text-teal-400 hover:underline">
              Open workspace
            </Link>
            <Link href="/about" className="hover:text-white">
              About &amp; Stack
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
