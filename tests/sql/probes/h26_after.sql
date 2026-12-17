-- Probe (H26 contract rows 1, 2 and 8), right AFTER the H26 migration in the same paste as h26_before.sql.
-- Names no community. Gives the real community a probe resident and switches Events on for it only for the length of
-- the probe (switched back before it ends, so s53 / s54's "nothing switched on" checks still hold). Rolled back.
-- NEVER run outside a build_dryrun.sh paste: it refuses to run without the harness's temp table.
do $g$ begin
  if to_regclass('pg_temp.jc_test_modules_before') is null or to_regclass('pg_temp.h26_before') is null then
    raise exception 'PROBE REFUSED: run only inside a build_dryrun.sh paste, after h26_before.sql (rolled back)'; end if;
end $g$;
do $p$
declare
  b record; r record; v jsonb; snap jsonb; ev jsonb; k int := 0; v_new text[]; f text;
  u uuid := '00000000-0000-4000-8000-000000026101';
  v_code text := 'H26-' || upper(substr(md5(random()::text), 1, 12));  -- throwaway, never a fixed string in the repo
begin
  select * into b from h26_before;
  select * into r from h26_before_rest;

  -- H26P01 the event: Halloween look, Arabic title, still archived homes event, same id / slug / dates
  select to_jsonb(e) into ev from jc_events e where e.id = b.id;
  if ev ->> 'look' <> 'halloween' or ev ->> 'title_ar' <> 'الهالوين 2026' or ev ->> 'status' <> 'archived'
     or ev ->> 'kind' <> 'homes' or ev ->> 'slug' <> 'halloween-2026'
     or (ev - 'look' - 'title_ar' - 'payload_schema') <> (b.ev_row - 'look' - 'title_ar' - 'payload_schema') then
    raise exception 'PROBE FAIL H26P01 event row: %', ev - 'payload_schema';
  end if;
  k := k + 1;

  -- H26P02 the same three questions; each keeps its type, required flag and values, and gains EN + AR labels for
  -- the question and exactly one per answer
  if (select count(*) from jsonb_object_keys(ev -> 'payload_schema' -> 'fields')) <> 3 then
    raise exception 'PROBE FAIL H26P02 fields: %', ev -> 'payload_schema'; end if;
  foreach f in array array['treats', 'handout', 'entrance'] loop
    v := ev -> 'payload_schema' -> 'fields' -> f;
    if v -> 'values' <> b.ev_row -> 'payload_schema' -> 'fields' -> f -> 'values'
       or v ->> 'type' <> 'enum' or not (v ->> 'required')::boolean
       or (select count(*) from jsonb_object_keys(v -> 'labels_en')) <> jsonb_array_length(v -> 'values')
       or (select count(*) from jsonb_object_keys(v -> 'labels_ar')) <> jsonb_array_length(v -> 'values')
       or coalesce(v ->> 'label_en', '') = '' or coalesce(v ->> 'label_ar', '') = ''
       or exists (select 1 from jsonb_array_elements_text(v -> 'values') x
                   where coalesce(v -> 'labels_en' ->> x, '') = '' or coalesce(v -> 'labels_ar' ->> x, '') = '') then
      raise exception 'PROBE FAIL H26P02 question %: %', f, v;
    end if;
  end loop;
  k := k + 1;

  -- H26P03 the snapshot = before + exactly three keys: one upcoming village at 0, apartment 0, teal pumpkin 22
  select snapshot into snap from jc_event_stats where event_id = b.id;
  select array_agg(key) into v_new from jsonb_object_keys(snap -> 'by_village') key
   where not (b.snapshot -> 'by_village') ? key;
  if coalesce(array_length(v_new, 1), 0) <> 1 or snap -> 'by_village' ->> v_new[1] <> '0'
     or not exists (select 1 from jc_villages where community_id = b.community_id and key = v_new[1] and status = 'upcoming')
     or snap -> 'by_type' ->> 'apartment' <> '0' or b.snapshot -> 'by_type' ? 'apartment'
     or snap -> 'legacy' ->> 'non_food_offered' <> '22' or b.snapshot -> 'legacy' ? 'non_food_offered'
     or (snap #- array['by_village', v_new[1]] #- '{by_type,apartment}' #- '{legacy,non_food_offered}') <> b.snapshot then
    raise exception 'PROBE FAIL H26P03 snapshot: new villages %, snapshot %', v_new, snap;
  end if;
  k := k + 1;

  -- H26P04 every total, as recorded in halloween-2026-final.md
  if (snap ->> 'homes')::int <> 124 or (snap ->> 'done')::int <> 33
     or (select array_agg(x::int order by x::int) from jsonb_each_text(snap -> 'by_village') t(kk, x)) <> array[0, 2, 21, 26, 31, 44]
     or snap -> 'by_type' <> '{"villa": 96, "townhouse": 28, "apartment": 0}'
     or snap -> 'payload' <> '{"treats": {"candy": 102, "both": 19, "non_food": 3}, "handout": {"door": 86, "self_serve": 38},
                               "entrance": {"front": 111, "garden": 8, "both": 5}}'
     or (snap -> 'legacy' ->> 'entries_total')::int <> 127 or (snap -> 'legacy' ->> 'removed')::int <> 3
     or (snap -> 'legacy' ->> 'peak_snapshot_homes')::int <> 128
     or snap -> 'legacy' -> 'signup_window' <> '["2026-10-04", "2026-10-31"]'
     or snap -> 'legacy' -> 'traffic' <> '{"unique_visitors": 355, "map_loads": 4947, "peak_visitors": 175, "peak_hour": "17:00"}' then
    raise exception 'PROBE FAIL H26P04 totals: %', snap;
  end if;
  k := k + 1;

  -- H26P05 totals only: aggregate keys only, and no resident, entry, log or stats row written
  if exists (select 1 from jsonb_object_keys(snap) x
              where x not in ('homes', 'done', 'by_village', 'by_type', 'supply', 'payload', 'legacy'))
     or exists (select 1 from jsonb_object_keys(snap -> 'legacy') x
                 where x not in ('entries_total', 'removed', 'peak_snapshot_homes', 'signup_window', 'traffic',
                                 'non_food_offered', 'source')) then
    raise exception 'PROBE FAIL H26P05 snapshot keys: %', snap;
  end if;
  if (select count(*) from jc_event_entries) <> r.entries or (select count(*) from jc_homes) <> r.homes
     or (select count(*) from jc_accounts) <> r.accounts or (select count(*) from jc_admin_log) <> r.admin_log
     or (select count(*) from jc_event_stats) <> r.stats
     or (select count(*) from jc_event_entries where event_id = b.id) <> 0 then
    raise exception 'PROBE FAIL H26P05 rows written';
  end if;
  k := k + 2;

  -- H26P06 nothing else changed: every other event, every community's switches
  if (select md5(coalesce(string_agg(to_jsonb(e)::text, ',' order by e.id), '')) from jc_events e where e.id <> b.id)
       <> r.other_events
     or (select md5(string_agg(id || modules::text, ',' order by id)) from jc_communities) <> r.modules
     or (select md5(coalesce(string_agg(event_id || snapshot::text || source || taken_at::text, ',' order by event_id), ''))
           from jc_event_stats where event_id <> b.id) <> r.other_stats then
    raise exception 'PROBE FAIL H26P06 other events, stats or switches changed';
  end if;
  k := k + 1;

  -- H26P07 a member of the real community with Events on (probe only) and no sign-up sees it in the list and
  -- gets its numbers: no sign-up of their own, no entries, no error
  insert into auth.users (id, email) values (u, 'resident@h26.probe.test');
  perform jc_code_set(b.community_id, 'join', v_code);
  update jc_communities set modules = jsonb_set(modules, '{events}', coalesce(modules -> 'events', '{}') || '{"enabled": true}')
   where id = b.community_id;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform jc_join(b.community_id, v_code);
  select e into v from jsonb_array_elements(jc_events_list()) e where e ->> 'id' = b.id::text;
  if v is null or v ->> 'status' <> 'archived' or (v ->> 'homes_in')::int <> 124 or v ->> 'look' <> 'halloween'
     or v ->> 'title_ar' <> 'الهالوين 2026' or v ->> 'my_status' is not null then
    raise exception 'PROBE FAIL H26P07 list: %', v;
  end if;
  v := jc_event_get(b.id);
  if (v -> 'stats' ->> 'homes')::int <> 124 or v -> 'stats' <> snap or v -> 'mine' <> 'null'::jsonb
     or v -> 'entries' <> 'null'::jsonb or v -> 'event' ->> 'look' <> 'halloween' then
    raise exception 'PROBE FAIL H26P07 get: mine %, entries %, stats %', v -> 'mine', v -> 'entries', v -> 'stats';
  end if;
  k := k + 2;
  execute 'reset role';
  perform set_config('request.jwt.claims', '{}', true);
  update jc_communities c set modules = m.modules from jc_test_modules_before m where m.id = c.id and c.id = b.community_id;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 'h26_after: % checks passed', k;
end
$p$;
