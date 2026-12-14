-- Apply manually in Supabase SQL editor. No public write access.
create table if not exists public.arena_draft_assets (
 id text primary key,
 draft_year integer not null check (draft_year between 2027 and 2100),
 round integer not null check (round in (1,2)),
 kind text not null check (kind in ('pick','swap','conditional')),
 original_team text not null,
 holder_team text not null,
 terms jsonb not null default '{}'::jsonb,
 source_url text not null check (source_url like 'https://%'),
 source_date date not null,
 verified_at timestamptz,
 status text not null default 'pending' check (status in ('pending','verified','superseded','resolved')),
 updated_at timestamptz not null default now()
);
create index if not exists arena_draft_holder_idx on public.arena_draft_assets(holder_team,draft_year);
create table if not exists public.arena_draft_events (
 id text primary key,
 asset_id text not null references public.arena_draft_assets(id),
 event_type text not null check (event_type in ('baseline','transfer','amendment','resolution')),
 effective_date date not null,
 source_url text not null check (source_url like 'https://%'),
 evidence jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.arena_draft_assets enable row level security;
alter table public.arena_draft_events enable row level security;
revoke all on public.arena_draft_assets, public.arena_draft_events from anon, authenticated;
grant select,insert,update on public.arena_draft_assets to service_role;
grant select,insert on public.arena_draft_events to service_role;
