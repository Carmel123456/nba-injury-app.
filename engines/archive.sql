-- Optional. Apply only after review on an isolated Supabase project.
create table if not exists public.arena_salary_daily (
 effective_date date primary key,
 observed_at timestamptz not null,
 source_url text not null check (source_url='https://jjnba.com/contracts/'),
 schema_version integer not null check (schema_version=1),
 verification text not null check (verification='estimate'),
 facts jsonb not null check(jsonb_typeof(facts)='array' and jsonb_array_length(facts) between 1 and 30 and octet_length(facts::text)<=32768)
);
alter table public.arena_salary_daily enable row level security;
revoke all on public.arena_salary_daily from public,anon,authenticated;
grant select,insert,update,delete on public.arena_salary_daily to service_role;

create or replace function public.arena_save_salary_daily(payload jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare
 effective date:=(payload->>'effectiveAt')::date;
 observed timestamptz:=(payload->>'observedAt')::timestamptz;
 affected integer;
begin
 if effective is null or effective not between current_date-29 and current_date
  or observed is null or observed>now()+interval '5 minutes' or observed::date<effective
 then raise exception 'Outside retention period'; end if;
 insert into public.arena_salary_daily as prior
 (effective_date,observed_at,source_url,schema_version,verification,facts)
 values(effective,observed,payload->>'source',(payload->>'schemaVersion')::integer,payload->>'verification',payload->'teams')
 on conflict(effective_date) do update set observed_at=excluded.observed_at,facts=excluded.facts
 where prior.observed_at<excluded.observed_at and prior.facts is distinct from excluded.facts;
 get diagnostics affected=row_count;
 delete from public.arena_salary_daily where effective_date<current_date-29;
 return affected;
end $$;
revoke execute on function public.arena_save_salary_daily(jsonb) from public,anon,authenticated;
grant execute on function public.arena_save_salary_daily(jsonb) to service_role;
