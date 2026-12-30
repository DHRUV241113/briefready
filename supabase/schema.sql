-- =============================================================================
-- BriefReady — Hardened Supabase PostgreSQL Schema
-- Team 404 Founders (Dhruv Prajapati & Jay Prajapati) · CodePulse Round 2
-- =============================================================================
-- Run this script inside Supabase SQL Editor (Project -> SQL Editor -> New).
-- Idempotent & safe to re-run on existing Round 2 databases.
-- =============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.briefs (
  id                    text primary key check (id ~ '^[a-zA-Z0-9_-]{3,80}$'),
  owner_id              uuid null,
  project_title         text not null check (char_length(project_title) between 1 and 160),
  project_overview      text not null default '' check (char_length(project_overview) <= 3000),
  original_request      text not null check (char_length(original_request) between 1 and 30000),
  client_intent_summary text not null default '' check (char_length(client_intent_summary) <= 1500),
  requirements          jsonb not null default '[]'::jsonb check (jsonb_typeof(requirements) = 'array'),
  conflicts             jsonb not null default '[]'::jsonb check (jsonb_typeof(conflicts) = 'array'),
  questions             jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  deliverables          jsonb not null default '[]'::jsonb check (jsonb_typeof(deliverables) = 'array'),
  pipeline_stages       jsonb not null default '[]'::jsonb check (jsonb_typeof(pipeline_stages) = 'array'),
  analysis_mode         text not null default 'demo' check (analysis_mode in ('gemini', 'demo')),
  model_used            text not null default 'gemini-2.5-flash' check (char_length(model_used) <= 100),
  demo_reason           text check (demo_reason is null or char_length(demo_reason) <= 600),
  readiness_score       integer not null default 50 check (readiness_score >= 0 and readiness_score <= 100),
  final_brief_notes     text not null default '' check (char_length(final_brief_notes) <= 8000),
  brief_status          text not null default 'in_review'
                        check (brief_status in ('draft', 'in_review', 'partially_approved', 'approved')),
  final_brief_markdown  text not null default '' check (char_length(final_brief_markdown) <= 100000),
  brief_number          integer not null default 1 check (brief_number >= 1),
  client_name           text not null default 'Client' check (char_length(client_name) <= 120),
  source_type           text not null default 'email' check (source_type in ('email', 'message', 'notes')),
  project_type          text not null default 'auto' check (project_type in ('auto', 'ecommerce', 'portfolio', 'business', 'saas')),
  final_objective       text not null default '' check (char_length(final_objective) <= 8000),
  final_confirmed_scope text not null default '' check (char_length(final_confirmed_scope) <= 12000),
  final_assumptions     text not null default '' check (char_length(final_assumptions) <= 8000),
  final_timeline        text not null default '' check (char_length(final_timeline) <= 6000),
  final_open_questions  text not null default '' check (char_length(final_open_questions) <= 8000),
  revision              integer not null default 1 check (revision >= 1),
  is_locked_approved    boolean not null default false,
  approved_at           timestamptz,
  decision_log          jsonb not null default '[]'::jsonb check (jsonb_typeof(decision_log) = 'array'),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Non-breaking migrations for earlier deployments
alter table public.briefs add column if not exists owner_id uuid null;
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

-- Safe constraint enforcement on migrated tables
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_briefs_source_type') then
    alter table public.briefs
      add constraint chk_briefs_source_type check (source_type in ('email', 'message', 'notes'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_briefs_project_type') then
    alter table public.briefs
      add constraint chk_briefs_project_type check (project_type in ('auto', 'ecommerce', 'portfolio', 'business', 'saas'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_briefs_revision_pos') then
    alter table public.briefs
      add constraint chk_briefs_revision_pos check (revision >= 1);
  end if;
end $$;

-- Indexes for fast queries, status filtering & multi-tenant owner lookups
create index if not exists idx_briefs_updated_at on public.briefs (updated_at desc);
create index if not exists idx_briefs_status on public.briefs (brief_status);
create index if not exists idx_briefs_owner_id on public.briefs (owner_id);

-- Auto-update updated_at timestamp on edits
create or replace function public.set_briefs_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  new.created_at = old.created_at;
  new.original_request = old.original_request;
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

-- Hackathon Round 2 Demo Policy (login-free judge testing).
-- IMPORTANT: For production multi-user deployment, comment out the demo block
-- below and uncomment the strict auth.uid() policies right beneath it.
drop policy if exists "Allow demo read briefs" on public.briefs;
create policy "Allow demo read briefs"
  on public.briefs for select
  using (true);

drop policy if exists "Allow demo insert briefs" on public.briefs;
create policy "Allow demo insert briefs"
  on public.briefs for insert
  with check (char_length(id) >= 3 and char_length(original_request) >= 8);

drop policy if exists "Allow demo update briefs" on public.briefs;
create policy "Allow demo update briefs"
  on public.briefs for update
  using (true)
  with check (char_length(id) >= 3);

drop policy if exists "Allow demo delete briefs" on public.briefs;
create policy "Allow demo delete briefs"
  on public.briefs for delete
  using (true);

-- =============================================================================
-- PRODUCTION STRICT MULTI-TENANT RLS (enable once Supabase Auth is turned on)
-- =============================================================================
-- drop policy if exists "Allow demo read briefs" on public.briefs;
-- drop policy if exists "Allow demo insert briefs" on public.briefs;
-- drop policy if exists "Allow demo update briefs" on public.briefs;
-- drop policy if exists "Allow demo delete briefs" on public.briefs;
--
-- create policy "Owner read own briefs"
--   on public.briefs for select
--   using (auth.uid() = owner_id);
-- create policy "Owner insert own briefs"
--   on public.briefs for insert
--   with check (auth.uid() = owner_id);
-- create policy "Owner update own briefs"
--   on public.briefs for update
--   using (auth.uid() = owner_id)
--   with check (auth.uid() = owner_id);
-- create policy "Owner delete own briefs"
--   on public.briefs for delete
--   using (auth.uid() = owner_id);
