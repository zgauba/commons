-- Probe (H26 contract rows 1 and 8), BEFORE the H26 migration: records the archived halloween-2026 event that S2
-- seeded in the real community, its stats snapshot, every other event, every community's switches and the resident
-- tables' row counts, so h26_after.sql can prove the migration changed only what the contract allows.
-- Names no community (build_dryrun.sh refuses test files that do): the row is found by slug + manual stats.
-- Not part of the suite; run it around the migration by hand, e.g.
--   { echo "begin;"; tests/sql/build_dryrun.sh tests/sql/probes/h26_before.sql \
--       supabase/commons/migrations/20261217120000_h26_halloween_past.sql tests/sql/probes/h26_after.sql; }
-- Rolls back with the paste (zz_finish always raises). Run live after the apply, it has nothing to compare: use the
-- live SELECTs in the PR instead. NEVER run these probes outside that paste: h26_after.sql gives the real community a
-- probe account and a throwaway join code and switches its Events on. Both probes refuse to run without the harness.
do $g$ begin
  if to_regclass('pg_temp.jc_test_modules_before') is null then
    raise exception 'PROBE REFUSED: run only inside a build_dryrun.sh paste (rolled back)'; end if;
end $g$;
create temp table h26_before on commit drop as
select ev.id, ev.community_id, to_jsonb(ev) as ev_row, st.snapshot
  from jc_events ev join jc_event_stats st on st.event_id = ev.id
 where ev.slug = 'halloween-2026' and ev.status = 'archived' and st.source = 'manual' and st.snapshot ? 'legacy';
do $p$
begin
  if (select count(*) from h26_before) <> 1 then
    raise exception 'PROBE FAIL H26B: expected 1 seeded halloween-2026 event, found %', (select count(*) from h26_before);
  end if;
end
$p$;
create temp table h26_before_rest on commit drop as
select (select md5(coalesce(string_agg(to_jsonb(e)::text, ',' order by e.id), '')) from jc_events e
         where e.id <> (select id from h26_before)) as other_events,
       (select md5(string_agg(id || modules::text, ',' order by id)) from jc_communities) as modules,
       (select count(*) from jc_event_entries) as entries, (select count(*) from jc_homes) as homes,
       (select count(*) from jc_accounts) as accounts, (select count(*) from jc_admin_log) as admin_log,
       (select count(*) from jc_event_stats) as stats,
       (select md5(coalesce(string_agg(event_id || snapshot::text || source || taken_at::text, ',' order by event_id), ''))
          from jc_event_stats where event_id <> (select id from h26_before)) as other_stats;
