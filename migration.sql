-- Optional. Review and run separately before enabling ARENA_PREFERENCES.
begin;
set local lock_timeout = '3s';
alter table public.push_subscriptions
  add column if not exists arena_preferences jsonb;
commit;
