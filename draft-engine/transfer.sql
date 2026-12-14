-- Optional service-only RPC on the existing tables. No automatic application.
create or replace function public.arena_record_transfer(
 event_key text, asset_key text, prior text, recipient text,
 effective date, reference_url text, evidence_ref text, expected_version timestamptz
) returns boolean language plpgsql security invoker set search_path='' as $$
declare
 a public.arena_draft_assets%rowtype;
 old_event public.arena_draft_events%rowtype;
 details jsonb;
begin
 if nullif(trim(event_key),'') is null or nullif(trim(evidence_ref),'') is null
 or reference_url is null or reference_url !~ '^https://[^/ ]+/.+'
 or effective is null or effective>current_date or recipient is null or prior=recipient
 or recipient !~ '^(ATL|BOS|BKN|CHA|CHI|CLE|DAL|DEN|DET|GSW|HOU|IND|LAC|LAL|MEM|MIA|MIL|MIN|NOP|NYK|OKC|ORL|PHI|PHX|POR|SAC|SAS|TOR|UTA|WAS)$'
 then raise exception 'Invalid evidence or team'; end if;
 select * into strict a from public.arena_draft_assets where id=asset_key for update;
 details:=jsonb_build_object('from',prior,'to',recipient,'reference',evidence_ref);
 select * into old_event from public.arena_draft_events where id=event_key;
 if found then
  if old_event.asset_id=asset_key and old_event.event_type='transfer' and old_event.evidence=details
   and old_event.effective_date=effective and old_event.source_url=reference_url then return false; end if;
  raise exception 'Event key collision';
 end if;
 if a.updated_at is distinct from expected_version or a.holder_team is distinct from prior
 or a.status<>'verified' or a.verified_at is null or effective<a.source_date
 then raise exception 'Ownership review required'; end if;
 insert into public.arena_draft_events(id,asset_id,event_type,effective_date,source_url,evidence)
 values(event_key,asset_key,'transfer',effective,reference_url,details);
 update public.arena_draft_assets set holder_team=recipient,updated_at=clock_timestamp(),
 source_url=reference_url,source_date=effective,verified_at=null,status='pending' where id=asset_key;
 return true;
end $$;
revoke execute on function public.arena_record_transfer(text,text,text,text,date,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.arena_record_transfer(text,text,text,text,date,text,text,timestamptz) to service_role;
