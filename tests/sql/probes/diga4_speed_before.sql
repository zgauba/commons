-- DIG-a4 row 19, part 1: does a morning for 1,000 readers fit? Not part of the suite. It uses DIG-a3's made-up community, so that file comes first; on
-- its own, on the copy (it runs next to the suite, so nothing else should be running there). The lines with TIME are the result:
--   tests/sql/rehearse.sh --before tests/sql/probes/diga3_speed_before.sql --before tests/sql/probes/diga4_speed_before.sql --after tests/sql/probes/diga4_speed_after.sql supabase/commons/migrations/20261229230000_diga4_digest_run.sql
-- All 1,000 on Daily, the most work a morning can have.
update public.jc_digest_prefs set how = 'daily', confirmed_at = now() - interval '5 days' where community_id = 'testville90';
