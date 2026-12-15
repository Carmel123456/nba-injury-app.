-- Run in the existing Supabase SQL Editor. No writes, keys, player rows or quota calls.
begin read only;
set local statement_timeout='10s';
with required(tbl,cols) as (values
 ('push_subscriptions','endpoint keys enabled notification_mode favorite_teams favorite_players event_types frequency quiet_hours_enabled updated_at'),
 ('injury_history','id player_id player_name team injury_type status medical_update expected_return event_type recorded_at'),
 ('translation_cache','source_hash source_text translated_text'),
 ('nba_news','source_id source_name reporter original_url original_title original_summary image_url published_at category is_breaking hebrew_title hebrew_summary'),
 ('arena_draft_events','id asset_id event_type effective_date source_url evidence created_at'),
 ('arena_draft_assets','id draft_year round kind original_team holder_team terms source_url source_date verified_at status updated_at')
)
select tbl,
 array(select col from unnest(string_to_array(cols,' ')) col where not exists
 (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=tbl and c.column_name=col)) missing,
 cl.relrowsecurity rls,
 has_table_privilege('anon',cl.oid,'SELECT') anon_read,
 has_table_privilege('authenticated',cl.oid,'SELECT') signed_in_read,
 has_table_privilege('service_role',cl.oid,'SELECT') service_read,
 has_table_privilege('service_role',cl.oid,'INSERT') service_insert,
 has_table_privilege('service_role',cl.oid,'UPDATE') service_update,
 has_table_privilege('service_role',cl.oid,'DELETE') service_delete
from required left join pg_class cl on cl.oid=to_regclass('public.'||tbl)
order by tbl;
select table_name,column_name,data_type,column_default,is_identity
from information_schema.columns where table_schema='public' and
 ((table_name='push_subscriptions' and column_name in ('keys','arena_preferences')) or
 (table_name='injury_history' and column_name in ('id','recorded_at')));
select tablename,indexdef from pg_indexes where schemaname='public'
and tablename in ('push_subscriptions','translation_cache','injury_history','nba_news');
select p.proname,pg_get_function_identity_arguments(p.oid) parameters,
 pg_get_function_result(p.oid) result_type,
 has_function_privilege('service_role',p.oid,'EXECUTE') service_execute,
 has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') signed_in_execute
from pg_proc p where pronamespace='public'::regnamespace
and proname in ('reserve_translation_quota','reserve_news_ai_request');
select pg_size_pretty(pg_database_size(current_database())) database_size;
commit;
