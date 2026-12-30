# BriefReady — Agree Scope. Then Build.

> **Turning Client Requests Into Verified Project Briefs.**
>
> **Live App:** https://briefready-nl5z.onrender.com/  
> **Repository:** https://github.com/DHRUV241113/briefready  
> **Hackathon:** CodePulse – Round 2  
> **Team:** 404 Founders (Dhruv Prajapati & Jay Prajapati)

BriefReady is an AI-powered requirement verification platform built for freelance web designers. It converts vague client emails, chat messages, and uploaded documents into **evidence-backed, conflict-checked, human-approved project briefs** — preventing misunderstandings, hidden scope traps, and unpaid rework before development begins.

---

## Core Capabilities

1. **8-Stage Verification Pipeline**
   - `STEP 1 – ANALYSE` → `STEP 2 – EXTRACT` → `STEP 3 – LINK EVIDENCE` → `STEP 4 – FIND CONFLICTS` → `STEP 5 – RANK IMPACT` → `STEP 6 – ASK CLIENT` → `STEP 7 – HUMAN REVIEW` → `STEP 8 – BUILD BRIEF`.
2. **4 Epistemic Statuses**: `CONFIRMED`, `UNCLEAR`, `MISSING` (no invented quote), and `CLASH` (budget/scope/timeline contradictions).
3. **Negation-Safe Extraction**: Statements like *"We don't need online payments."* stay `CONFIRMED` with an **`EXCLUSION`** badge (`isNegation: true`).
4. **Dual-Check Line-Numbered Evidence Inspector**: Verifies every non-`MISSING` quote verbatim against the source message with `L01` line anchors, semantic support checks, manual overrides, and persistent reviewer notes.
5. **Context-Aware Intake & Document Upload**: 4 one-click presets (**Bakery**, **Clothing**, **Oakwood Studio**, **Negation Test**), domain checklists (`Auto`, `E-Commerce`, `Portfolio`, `Service Site`, `SaaS Site`), and zero-dependency **`.PDF`, `.DOCX`, `.TXT`, `.MD`, `.EML`, `.CSV` text extraction** (5 MB limit).
6. **Direct PDF, Print, Markdown & JSON Export**: Zero-dependency server-streamed **multi-page A4 `.PDF` attachment** (`POST /api/export-pdf`, includes Client Sign-Off block), hidden-iframe **`Print`**, **`.MD`**, **`.JSON`**, and **Copy Brief**.
7. **Authentication & Security (Login-First Gate)**:
   - Dual-provider auth: **Supabase Auth** (when env vars configured) or built-in server-side **`scryptSync` + HMAC-SHA256 HttpOnly cookie** fallback (`AUTH_SESSION_SECRET`).
   - Full flows: **Login**, **Register** (strength meter, confirm password, Terms checkbox), **Forgot Password**, **Reset Password**, **Email Verification**, and **Account Settings** (`/account`).
   - **Login-First Pop-up Modal** intercepts any unauthenticated click on app options, redirects straight back to the clicked option after sign-in, and enforces `middleware.ts` + HTTP `401` across protected pages and API routes.
   - Per-user `localStorage` namespacing + PostgreSQL **Row Level Security (`auth.uid() = owner_id`)** in `supabase/schema.sql`.
8. **Deterministic Readiness Score (0–100)** & **Editorial Dual Theme** (Warm Editorial Light default with `Newsreader` serif + Dark Navy/Teal toggle).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `15.5.31` (App Router) + React `19.0.0` |
| Language | TypeScript (`strict: true`) |
| Styling | Tailwind CSS `3.4.17` (Warm Editorial Light + Dark Navy/Teal) |
| AI Engine | Google Gemini API (`gemini-3.5-flash-lite` default + 404 fallback chain + Demo Mode fallback) |
| Auth & Security | Supabase Auth / `scryptSync` + HMAC-SHA256 HttpOnly cookies, Edge middleware, rate limiting, Zod validation |
| Documents & Export | Zero-dependency `node:zlib` `.pdf`/`.docx` parser + pure TypeScript PDF 1.4 generator |
| Database | Supabase PostgreSQL (`profiles` + `briefs` with RLS) + user-scoped `localStorage` fallback |
| Hosting | Live on **Render** (`render.yaml`, Node 20); `netlify.toml` & `vercel.json` also included |

---

## Project Structure

```text
briefcode/
├── .env.example
├── .gitignore
├── netlify.toml
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── render.yaml
├── tailwind.config.ts
├── tsconfig.json
├── vercel.json
├── public/images/                    # Studio editorial photographs
├── docs/round3-readiness.md
├── BRIEFREADY_ROUND_2_SUBMISSION/    # Round 2 PDF report & summary
├── supabase/schema.sql               # Hardened briefs + profiles schema & strict RLS
└── src/
    ├── middleware.ts                 # Edge route protection (/analyze, /dashboard, /history, /briefs, /account)
    ├── app/
    │   ├── page.tsx                  # Editorial landing page + mobile nav strip
    │   ├── login/page.tsx            # Sign in
    │   ├── register/page.tsx         # Create account + strength meter + verification
    │   ├── forgot-password/page.tsx  # Reset request (anti-enumeration)
    │   ├── reset-password/page.tsx   # Token/hash reset + expiry handling
    │   ├── verify-email/page.tsx     # Email verification confirmation
    │   ├── account/page.tsx          # Profile & password management
    │   ├── dashboard/page.tsx        # Live metrics & recent projects (2-step delete)
    │   ├── analyze/page.tsx          # Intake + presets + DocumentDropzone + stepper
    │   ├── briefs/[id]/page.tsx      # Review, Inspector, Conflicts, Questions, Export
    │   ├── history/page.tsx          # Searchable archive with status/mode filters
    │   ├── about/page.tsx            # Team, stack, configuration & Round 3 roadmap
    │   └── api/                      # 16 Node.js route handlers
    │       ├── analyze/route.ts
    │       ├── draft-brief/route.ts
    │       ├── extract-document/route.ts
    │       ├── export-pdf/route.ts
    │       ├── health/route.ts
    │       ├── briefs/route.ts & briefs/[id]/route.ts
    │       └── auth/ (register, login, logout, me, forgot-password, reset-password, verify-email, profile, callback)
    ├── components/
    │   ├── AppShell.tsx, AuthProvider.tsx, AuthGateModal.tsx, AuthCardShell.tsx
    │   ├── DocumentDropzone.tsx, EvidenceInspector.tsx, FinalBriefView.tsx
    │   ├── ConflictPanel.tsx, QuestionsPanel.tsx, RequirementCard.tsx
    │   └── SourceHighlighter.tsx, ReadinessRing.tsx, PipelineProgress.tsx, StatusBadge.tsx, ThemeProvider.tsx, ToastProvider.tsx, Logo.tsx
    └── lib/
        ├── auth.ts, auth-store.ts, auth-types.ts
        ├── document-parser.ts, pdf-generator.ts, export.ts
        ├── project-types.ts, scoring.ts, security.ts, storage.ts, supabase.ts, types.ts, constants.ts, utils.ts
        ├── analyzer/ (demo-engine.ts, evidence.ts, gemini.ts, prompt.ts)
        └── evaluation/types.ts
```

---

## Local Setup & Commands

```bash
npm install
cp .env.example .env.local   # Optional — works out of the box with Demo Mode & local auth
npm run dev                  # http://localhost:3000
```

Verification commands:
```bash
npm run typecheck
npm run lint
npm run build
npm audit
```

### Environment Variables (Render / `.env.local`)
```env
# AI Engine (server-side only)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional Supabase Auth & PostgreSQL (run supabase/schema.sql first)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# Local auth session persistence (recommended when Supabase is not configured)
AUTH_SESSION_SECRET=replace_with_a_long_random_hex_secret
NEXT_PUBLIC_APP_URL=https://briefready-nl5z.onrender.com
```

---

## Security Highlights

- All API keys stay strictly server-side with automatic secret redaction in logs/errors.
- Per-IP sliding-window rate limits (`429`) and `Content-Length` caps (`413`) on API routes.
- HTTP security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy`, `HSTS`) in `next.config.ts`.
- HttpOnly, SameSite=Lax, Secure session cookies with `scryptSync`, `timingSafeEqual`, and single-use SHA-256 verification/reset tokens.
- Server-side `isLockedApproved` lock (`409 Conflict`), immutable `createdAt`/`originalRequest`/`owner_id`, and strict Zod validation.
- Patched dependencies (`next@15.5.31`, `@supabase/supabase-js@2.121.0`, `eslint@9.39.5`).

---

**Agree Scope. Then Build.** — *Team 404 Founders (Dhruv Prajapati & Jay Prajapati)*
