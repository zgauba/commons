-- Probe (AAC contract row 4): another community already holds feedback when s11_feedback runs.
-- 3 rows unread and not yet emailed, 1 read 400 days ago (due for the purge). Own community `probefb`, never a real one.
-- Not part of build_dryrun.sh; put it in front of a paste by hand, e.g.
--   { echo "begin;"; cat tests/sql/probes/foreign_feedback.sql tests/sql/01_fixtures.sql tests/sql/s11_feedback.test.sql \
--       tests/sql/probes/foreign_feedback_after.sql tests/sql/zz_finish.sql; }
-- Rolls back with the paste (zz_finish always raises).
insert into jc_communities (id, name_en, map_lat, map_lng, modules)
values ('probefb', 'Probe FB', 24.53, 54.43, '{"events": {"enabled": true}}');
insert into jc_feedback (community_id, home_label, kind, body, created_at) values
  ('probefb', 'Villa 1 · Probe', 'idea',    'probe one',   now() - interval '3 days'),
  ('probefb', 'Villa 2 · Probe', 'problem', 'probe two',   now() - interval '2 days'),
  ('probefb', null,              'other',   'probe three', now() - interval '1 day');
insert into jc_feedback (community_id, kind, body, created_at, read_at, notified_at)
values ('probefb', 'other', 'probe old read', now() - interval '420 days', now() - interval '400 days', now() - interval '419 days');
