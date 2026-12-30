# BriefReady — Agree Scope. Then Build.

> **Turning Client Requests Into Verified Project Briefs.**
>
> **Hackathon:** CodePulse – Round 2  
> **Team:** 404 Founders  
> **Members:** Dhruv Prajapati & Jay Prajapati

BriefReady is an AI-powered requirement verification platform built for freelance web designers. It converts vague client emails and chat messages into **evidence-backed, conflict-checked, human-approved project briefs** — preventing misunderstandings, hidden scope traps, and unpaid rework before development begins.

---

## Core Differentiation

Unlike generic AI chatbots that summarize text and quietly fill in missing gaps with assumptions, **BriefReady enforces epistemic honesty**:

1. **8-Stage Verification Pipeline**
   - `STEP 1 – ANALYSE`: Understand the complete client request and intent.
   - `STEP 2 – EXTRACT`: Break statements into atomic requirements and exclusions.
   - `STEP 3 – LINK EVIDENCE`: Link every requirement to an **exact verbatim quotation** (deterministically verified in code).
   - `STEP 4 – FIND CONFLICTS`: Detect tight budgets vs. expensive features, impossible deadlines, and contradictory requests.
   - `STEP 5 – RANK IMPACT`: Classify impact (`Critical` / `High` / `Medium` / `Low`) across budget, timeline, scope, design, and technical risk.
   - `STEP 6 – ASK CLIENT`: Generate specific, prioritized clarification questions ready to copy into email or WhatsApp.
   - `STEP 7 – HUMAN REVIEW`: Approve, reject, edit, add, remove, or mark items as **TBC**.
   - `STEP 8 – BUILD BRIEF`: Assemble the sign-off-ready project brief where **only human-approved items enter Locked Scope**.
2. **4 Requirement Categories**: `CONFIRMED`, `UNCLEAR`, `MISSING` (no invented quote!), and `CLASH`.
3. **Negation-Safe Extraction**: Statements like *"We don't need online payments."* are explicitly preserved as **Exclusions**, never inverted into requested features.
4. **Interactive Source Evidence Highlighting**: Click any requirement or conflict statement to highlight its exact supporting quotation inside the original client request.
5. **Deterministic Readiness Score (0–100)**: Transparent weighted score computed in TypeScript (never guessed by the LLM) that updates live as you approve items and resolve conflicts.
6. **Zero-Friction Judge Demo**: Works immediately with **no mandatory login** and includes a clearly labeled **Demo Mode** fallback if `GEMINI_API_KEY` is not yet configured.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 |
| Language | TypeScript (`strict: true`) |
| Styling | Tailwind CSS (Dark Navy + Teal SaaS theme) |
| Icons | Lucide React |
| AI Engine | Google Gemini API (`gemini-2.5-flash` via secure server-side route `/api/analyze`) |
| Validation | Zod (request, AI JSON output, and persistence payload schemas) |
| Database | Supabase PostgreSQL (optional — gracefully falls back to browser `localStorage`) |
| Deployment | Vercel (`vercel.json` included) |

---

## Project Folder Structure

```text
briefcode/
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── vercel.json
├── README.md
├── docs/
│   └── round3-readiness.md
├── supabase/
│   └── schema.sql
└── src/
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── page.tsx                  # Landing Page ("Agree Scope. Then Build.")
    │   ├── dashboard/page.tsx        # Real-metrics Dashboard & Recent Projects
    │   ├── analyze/page.tsx          # Client Request Input + 8-Stage Progress
    │   ├── briefs/[id]/page.tsx      # Split-View Review Workspace & Export
    │   ├── history/page.tsx          # Searchable Saved Briefs History
    │   ├── about/page.tsx            # Team 404 Founders, Stack & Config Guide
    │   └── api/
    │       ├── analyze/route.ts      # Server-side Gemini pipeline + Demo fallback
    │       ├── health/route.ts       # Safe env status endpoint (no secrets exposed)
    │       └── briefs/
    │           ├── route.ts          # GET / POST Supabase briefs
    │           └── [id]/route.ts     # GET / PATCH / DELETE single brief
    ├── components/
    │   ├── AppShell.tsx              # Responsive sidebar navigation + status indicator
    │   ├── ConflictPanel.tsx         # Side-by-side conflicts & resolution workflow
    │   ├── FinalBriefView.tsx        # Editable brief, deliverables checklist, PDF/MD/Copy
    │   ├── Logo.tsx                  # BriefReady SVG logo & wordmark
    │   ├── PipelineProgress.tsx      # Live 8-stage pipeline stepper
    │   ├── QuestionsPanel.tsx        # Prioritized questions + Copy Questions
    │   ├── ReadinessRing.tsx         # Deterministic 0–100 SVG score ring
    │   ├── RequirementCard.tsx       # Approve / TBC / Reject / Edit / Delete card
    │   ├── SourceHighlighter.tsx     # Verbatim source quote highlighter
    │   ├── StatusBadge.tsx           # Status, Approval & Impact badges
    │   └── ToastProvider.tsx         # Toast notifications
    └── lib/
        ├── constants.ts              # Sample requests, pipeline steps, status styles
        ├── export.ts                 # Markdown, Copy Questions & Print-to-PDF export
        ├── scoring.ts                # Deterministic Readiness Score & dashboard stats
        ├── storage.ts                # Unified Supabase + localStorage persistence
        ├── supabase.ts               # Server-side Supabase client & row mappers
        ├── types.ts                  # Zod schemas & TypeScript types
        ├── utils.ts                  # Shared formatting & ID helpers
        ├── analyzer/
        │   ├── demo-engine.ts        # Intelligent Demo Mode analyzer (incl. negation safety)
        │   ├── evidence.ts           # Deterministic verbatim quote & negation verifier
        │   ├── gemini.ts             # Server-side Gemini REST client + JSON extraction
        │   └── prompt.ts             # Anti-hallucination system & user prompts
        └── evaluation/
            └── types.ts              # Round 3 benchmark, metrics & privacy audit contracts
```

---

## Local Setup Instructions

### Prerequisites
- Node.js 18+ (Node 20 LTS recommended)
- npm 9+

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Optional for Demo, Required for Live AI / Cloud DB)
```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
# Google Gemini API (server-side only — get a key at https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash

# Optional Supabase Cloud Persistence
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

> **Note:** If `GEMINI_API_KEY` is omitted, BriefReady automatically runs in clearly labeled **Demo Mode** so every page and workflow remains fully testable.

### 3. Set Up Supabase Database (Optional)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**.
3. Paste and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
4. Copy your Project URL and Anon Key into `.env.local` (and Vercel env vars).

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Typecheck & Production Build
```bash
npm run typecheck
npm run build
npm start
```

---

## Built-In Demo Test Cases

### Test Case 1 — Bakery Request (Scope, Budget & Timeline Clash)
> *"Hey! Need a clean modern website for our bakery ASAP—maybe by next Friday? Should show our menu, online cake orders, and feel cozy like our shop. Budget is tight so keep it simple. Also please include live delivery tracking and we will send the final photos after you finish the design review on Tuesday."*

Expected classification:
- **CONFIRMED:** Bakery website, Menu display, Online cake orders
- **CLASH:** Live delivery tracking vs. tight budget; Next Friday launch vs. post-Tuesday photo handoff
- **UNCLEAR:** ASAP / next Friday, "cozy like our shop", "keep it simple", photo handoff timing
- **MISSING:** Payment method, Revision terms, Exact budget, Delivery tracking provider / implementation details

### Test Case 2 — Negative Statement Preservation
> *"We don't need online payments or user accounts."*

BriefReady marks these as **`CONFIRMED`** with an **`EXCLUSION`** badge (`isNegation: true`), ensuring excluded features never sneak into locked scope.

---

## Deploying to Vercel

1. Push this repository to GitHub (see below).
2. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repo.
3. Add environment variables in **Settings → Environment Variables**:
   - `GEMINI_API_KEY` (required for live Gemini AI)
   - `GEMINI_MODEL` (`gemini-2.5-flash`)
   - `NEXT_PUBLIC_SUPABASE_URL` (optional)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (optional)
4. Click **Deploy**. Vercel detects Next.js automatically and uses `vercel.json`.

---

## Publishing to GitHub

```bash
git init
git add .
git commit -m "feat: BriefReady CodePulse Round 2 MVP by Team 404 Founders"
git branch -M main
git remote add origin https://github.com/<your-username>/briefready.git
git push -u origin main
```

---

## Security & Privacy Notes

- `GEMINI_API_KEY` is read strictly on the server inside `src/app/api/analyze/route.ts` and `src/lib/analyzer/gemini.ts`. It is never bundled into client JavaScript.
- API responses redact key values if provider error bodies echo them.
- All incoming requests and AI JSON responses are validated with **Zod**.
- Users are reminded to remove personal client contact/payment info before submitting.
- See [`docs/round3-readiness.md`](./docs/round3-readiness.md) for the planned Round 3 evaluation harness and privacy audit pipeline.

---

**Agree Scope. Then Build.** — *Team 404 Founders (Dhruv Prajapati & Jay Prajapati)*
