-- =============================================================================
-- BriefReady — Supabase PostgreSQL Schema
-- Team 404 Founders (Dhruv Prajapati & Jay Prajapati) · CodePulse Round 2
-- =============================================================================
-- Run this script inside the Supabase SQL Editor (Project -> SQL Editor -> New).
-- No mandatory user login is required for the Round 2 hackathon demo.
-- =============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.briefs (
  id                    text primary key,
  project_title         text not null,
  project_overview      text not null default '',
  original_request      text not null,
  client_intent_summary text not null default '',
  requirements          jsonb not null default '[]'::jsonb,
  conflicts             jsonb not null default '[]'::jsonb,
  questions             jsonb not null default '[]'::jsonb,
  deliverables          jsonb not null default '[]'::jsonb,
  pipeline_stages       jsonb not null default '[]'::jsonb,
  analysis_mode         text not null default 'demo' check (analysis_mode in ('gemini', 'demo')),
  model_used            text not null default 'gemini-2.5-flash',
  demo_reason           text,
  readiness_score       integer not null default 50 check (readiness_score >= 0 and readiness_score <= 100),
  final_brief_notes     text not null default '',
  brief_status          text not null default 'in_review'
                        check (brief_status in ('draft', 'in_review', 'partially_approved', 'approved')),
  final_brief_markdown  text not null default '',
  brief_number          integer not null default 1,
  client_name           text not null default 'Client',
  source_type           text not null default 'email' check (source_type in ('email', 'message', 'notes')),
  project_type          text not null default 'auto' check (project_type in ('auto', 'ecommerce', 'portfolio', 'business', 'saas')),
  final_objective       text not null default '',
  final_confirmed_scope text not null default '',
  final_assumptions     text not null default '',
  final_timeline        text not null default '',
  final_open_questions  text not null default '',
  revision              integer not null default 1,
  is_locked_approved    boolean not null default false,
  approved_at           timestamptz,
  decision_log          jsonb not null default '[]'::jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Non-breaking migration helpers for existing Round 2 deployments
alter table public.briefs add column if not exists brief_number integer not null default 1;
alter table public.briefs add column if not exists client_name text not null default 'Client';
alter table public.briefs add column if not exists source_type text not null default 'email';
alter table public.briefs add column if not exists project_type text not null default 'auto';
alter table public.briefs add column if not exists final_objective text not null default '';
alter table public.briefs add column if not exists final_confirmed_scope text not null default '';
alter table public.briefs add column if not exists final_assumptions text not null default '';
alter table public.briefs add column if not exists final_timeline text not null default '';
alter table public.briefs add column if not exists final_open_questions text not null default '';
alter table public.briefs add column if not exists revision integer not null default 1;
alter table public.briefs add column if not exists is_locked_approved boolean not null default false;
alter table public.briefs add column if not exists approved_at timestamptz;
alter table public.briefs add column if not exists decision_log jsonb not null default '[]'::jsonb;

-- Indexes for fast dashboard queries & history sorting
create index if not exists idx_briefs_updated_at on public.briefs (updated_at desc);
create index if not exists idx_briefs_status on public.briefs (brief_status);

-- Auto-update updated_at timestamp on edits
create or replace function public.set_briefs_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_briefs_updated_at on public.briefs;
create trigger trg_briefs_updated_at
before update on public.briefs
for each row
execute function public.set_briefs_updated_at();

-- Enable Row-Level Security (RLS)
alter table public.briefs enable row level security;

-- Hackathon Round 2 Demo Policy (allows frictionless testing without login).
-- For production multi-tenant deployment, replace these with auth.uid() checks.
drop policy if exists "Allow demo read briefs" on public.briefs;
create policy "Allow demo read briefs"
  on public.briefs for select
  using (true);

drop policy if exists "Allow demo insert briefs" on public.briefs;
create policy "Allow demo insert briefs"
  on public.briefs for insert
  with check (true);

drop policy if exists "Allow demo update briefs" on public.briefs;
create policy "Allow demo update briefs"
  on public.briefs for update
  using (true)
  with check (true);

drop policy if exists "Allow demo delete briefs" on public.briefs;
create policy "Allow demo delete briefs"
  on public.briefs for delete
  using (true);
