-- H26 — a hand-recorded past event with no Commons sign-ups (contract docs/plans/H26-contract.md, rows 2 and 8).
-- Own community (testville61): an archived homes event whose only numbers are a manual stats snapshot with legacy
-- totals (traffic, sign-ups, teal pumpkin, zero rows), as S2 + H26 left Halloween 2026. A member who never signed up
-- sees it under Past with the snapshot's homes count and gets the whole snapshot back unchanged.
-- The real row itself is checked by tests/sql/probes/h26_before.sql + h26_after.sql. Run via build_dryrun.sh.

do $t$
declare
  r1 uuid := '00000000-0000-4000-8000-000000006101';  -- resident, no home, never signed up
  ev_id uuid; v jsonb; snap jsonb; k int := 0; v_err text;
begin
  execute $f$create function pg_temp.s61_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s61_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s61_as(uuid), pg_temp.s61_err(text) to authenticated';

  insert into auth.users (id, email) values (r1, 'r1@s61.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville61', 'Testville 61', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en, status) values
    ('testville61', 'north', 'North', 'delivered'), ('testville61', 'later', 'Later', 'upcoming');
  perform jc_code_set('testville61', 'join', 'S61-JOIN-CODE-01');

  insert into jc_events (community_id, slug, title_en, title_ar, kind, look, starts_at, ends_at, status, archived_at,
                         signups_open, payload_schema)
  values ('testville61', 'fright-night', 'Fright Night', 'ليلة', 'homes', 'halloween', '2026-10-31 00:00+04',
          '2026-10-31 23:59+04', 'archived', '2026-11-03 00:00+04', false,
          '{"fields": {"treats": {"type": "enum", "values": ["candy", "both"], "required": true,
                       "label_en": "What?", "label_ar": "ماذا؟", "labels_en": {"candy": "Candy", "both": "Both"},
                       "labels_ar": {"candy": "حلوى", "both": "الاثنان"}}}}')
  returning id into ev_id;
  snap := '{"homes": 9, "done": 2, "by_village": {"north": 9, "later": 0}, "by_type": {"villa": 9, "apartment": 0},
            "supply": {}, "payload": {"treats": {"candy": 7, "both": 2}},
            "legacy": {"entries_total": 10, "removed": 1, "peak_snapshot_homes": 10,
                       "signup_window": ["2026-10-04", "2026-10-31"], "non_food_offered": 2,
                       "traffic": {"unique_visitors": 30, "map_loads": 400, "peak_hour": "17:00", "peak_visitors": 12},
                       "source": "hand-recorded"}}';
  insert into jc_event_stats (event_id, community_id, snapshot, source) values (ev_id, 'testville61', snap, 'manual');

  execute 'set local role authenticated';
  perform pg_temp.s61_as(r1); perform jc_join('testville61', 'S61-JOIN-CODE-01');

  -- H01 Past list: archived, homes from the snapshot, the look and Arabic title, no sign-up of mine
  select e into v from jsonb_array_elements(jc_events_list()) e where e ->> 'slug' = 'fright-night';
  if v ->> 'status' <> 'archived' or (v ->> 'homes_in')::int <> 9 or v ->> 'look' <> 'halloween'
     or v ->> 'title_ar' <> 'ليلة' or v ->> 'my_status' is not null then
    raise exception 'FAIL H01 list: %', v; end if;
  k := k + 1;

  -- H02 the numbers: the whole snapshot back unchanged (legacy and zero rows included), no sign-up, no entries
  v := jc_event_get(ev_id);
  if v -> 'stats' <> snap then raise exception 'FAIL H02a stats: %', v -> 'stats'; end if;
  if v -> 'mine' <> 'null'::jsonb or v -> 'entries' <> 'null'::jsonb then
    raise exception 'FAIL H02b mine %, entries %', v -> 'mine', v -> 'entries'; end if;
  if v -> 'event' -> 'payload_schema' -> 'fields' -> 'treats' ->> 'label_ar' <> 'ماذا؟' then
    raise exception 'FAIL H02c labels: %', v -> 'event' -> 'payload_schema'; end if;
  k := k + 3;

  -- H03 the stats RPC agrees (manual source named), and an archived event takes no sign-up
  if (jc_event_stats_get(ev_id) - 'source') <> snap or jc_event_stats_get(ev_id) ->> 'source' <> 'manual' then
    raise exception 'FAIL H03a stats_get'; end if;
  v_err := pg_temp.s61_err(format('select jc_event_signup(%L, %L)', ev_id, '{"treats": "candy"}'));
  if v_err is null then raise exception 'FAIL H03b an archived event took a sign-up'; end if;
  k := k + 2;

  -- H05 totals only: what a member gets back has aggregate keys only (no unit, pin, name or token), and the
  -- event has no entry, home or account rows of its own
  if exists (select 1 from jsonb_object_keys(v -> 'stats') x
              where x not in ('homes', 'done', 'by_village', 'by_type', 'supply', 'payload', 'legacy'))
     or exists (select 1 from jsonb_object_keys(v -> 'stats' -> 'legacy') x
                 where x not in ('entries_total', 'removed', 'peak_snapshot_homes', 'signup_window', 'traffic',
                                 'non_food_offered', 'source')) then
    raise exception 'FAIL H05a keys: %', v -> 'stats'; end if;
  execute 'reset role';
  if (select count(*) from jc_event_entries where event_id = ev_id) <> 0
     or (select count(*) from jc_homes where community_id = 'testville61') <> 0 then
    raise exception 'FAIL H05b rows'; end if;
  execute 'set local role authenticated';
  k := k + 2;

  -- H04 Events off: nothing is shown (the state Jubail is in until launch)
  execute 'reset role';
  update jc_communities set modules = '{"events": {"enabled": false}}' where id = 'testville61';
  execute 'set local role authenticated';
  perform pg_temp.s61_as(r1);
  v_err := pg_temp.s61_err('select jc_events_list()');
  if v_err is distinct from 'MODULE_OFF' then raise exception 'FAIL H04 events off: %', v_err; end if;
  k := k + 1;

  execute 'reset role';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's61_h26_halloween_past: % checks passed', k;
end
$t$;
