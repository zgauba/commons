-- IM-3 — Cats road incidents (DB only).
-- Done-when (docs/plans/IM-3-contract.md): row 1 IN01 add + refusals + rate limit · row 2 IN02 killed → Deceased ·
-- row 3 IN03 edit / hide / admin log · row 4 IN04 programme reads · row 5 IN05 residents · row 6 IN06 account deletion.
-- Own communities (testville42, testville42b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004201';  -- community admin (community code)
  co uuid := '00000000-0000-4000-8000-000000004202';  -- Cats coordinator
  vo uuid := '00000000-0000-4000-8000-000000004203';  -- Cats volunteer ("Vee")
  r2 uuid := '00000000-0000-4000-8000-000000004204';  -- resident
  v2 uuid := '00000000-0000-4000-8000-000000004205';  -- second volunteer ("Wren"), deletes their account in IN06
  v jsonb; x jsonb; k int := 0; n int; s text; tok text; e text; d date; tz text := 'Asia/Dubai';
  a1 uuid; st1 uuid; cat1 uuid; cat2 uuid; cat3 uuid; cat4 uuid; cat6 uuid; cat7 uuid; catx uuid; catm uuid;
  iother uuid; ifirst uuid; i1 uuid; i2 uuid; i3 uuid; i4 uuid; i5 uuid; i6 uuid; ih uuid; iw uuid; iold uuid;
  long201 text := repeat('d', 201); long501 text := repeat('n', 501);
begin
  execute $f$create function pg_temp.s42_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s42_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s42_ids(j jsonb) returns uuid[] language sql as
    $b$ select coalesce(array_agg((e ->> 'id')::uuid), '{}') from jsonb_array_elements(j) e $b$$f$;
  execute 'grant execute on function pg_temp.s42_as(uuid), pg_temp.s42_err(text), pg_temp.s42_ids(jsonb) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s42.test'), (co, 'co@s42.test'), (vo, 'vo@s42.test'),
    (r2, 'r2@s42.test'), (v2, 'v2@s42.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville42', 'Testville 42', 24.53, 54.43, '{"cats": {"enabled": true}}'),
    ('testville42b', 'Testville 42b', 24.53, 54.43, '{"cats": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville42', 'north', 'North');
  perform jc_code_set('testville42', 'join', 'S42-JOIN-CODE-01');
  perform jc_code_set('testville42', 'community', 'S42-COMMUNITY-01');

  execute 'set local role authenticated';
  perform pg_temp.s42_as(c1); perform jc_join('testville42', 'S42-JOIN-CODE-01'); perform jc_admin_unlock('S42-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  foreach s in array array[co::text, vo::text, r2::text, v2::text] loop
    perform pg_temp.s42_as(s::uuid); perform jc_join('testville42', 'S42-JOIN-CODE-01');
  end loop;
  foreach s in array array['cats:' || co, 'cats_vol:' || vo, 'cats_vol:' || v2] loop
    perform pg_temp.s42_as(c1);
    tok := jc_module_admin_link_create(split_part(s, ':', 1)) ->> 'token';
    perform pg_temp.s42_as(split_part(s, ':', 2)::uuid);
    perform jc_module_admin_accept(tok);
  end loop;
  execute 'reset role';

  update jc_accounts set display_name = 'Vee' where user_id = vo;
  update jc_accounts set display_name = 'Wren' where user_id = v2;
  insert into jc_cat_areas (community_id, name) values ('testville42', 'Site') returning id into a1;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark)
    values ('testville42', 1, a1, 24.5, 54.4, 'Gate') returning id into st1;
  insert into jc_cats (community_id, num, name) values ('testville42', 1, 'Tom') returning id into cat1;
  insert into jc_cats (community_id, num, name) values ('testville42', 2, 'Bea') returning id into cat2;
  insert into jc_cats (community_id, num, name) values ('testville42', 3, 'Cid') returning id into cat3;
  insert into jc_cats (community_id, num, name) values ('testville42', 4, 'Dot') returning id into cat4;
  insert into jc_cats (community_id, num, name) values ('testville42', 6, 'Fig') returning id into cat6;
  insert into jc_cats (community_id, num, name) values ('testville42', 7, 'Gus') returning id into cat7;
  insert into jc_cats (community_id, num, name) values ('testville42', 8, 'Old') returning id into catm;
  update jc_cats set merged_into = cat1, merged_at = now() where id = catm;
  insert into jc_cats (community_id, num, name) values ('testville42b', 1, 'Away') returning id into catx;

  -- ---------- IN01 add (row 1) ----------
  execute 'set local role authenticated';
  perform pg_temp.s42_as(vo);
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.512345678, 'lng', 54.412345678, 'outcome', 'injured',
         'description', 'Ginger tom', 'note', 'Limping', 'happened_at', now() - interval '2 days'));
  i1 := (v #>> '{incident,id}')::uuid;
  if v -> 'incident' @> jsonb_build_object('kind', 'incident', 'outcome', 'injured', 'description', 'Ginger tom',
       'note', 'Limping', 'by', 'Vee', 'mine', true, 'hidden', false, 'edited', false, 'can_edit', false, 'can_hide', true,
       'can_mark_deceased', false, 'lat', 24.512345678) is not true then
    raise exception 'FAIL IN01a volunteer entry: %', v; end if;
  perform pg_temp.s42_as(co);                                    -- coordinator, cat from the register, back to 2024
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.52, 'lng', 54.42, 'outcome', 'near_miss', 'cat_id', cat1,
         'happened_at', '2024-03-01T10:00:00+04:00'));
  iold := (v #>> '{incident,id}')::uuid;
  if v -> 'incident' @> jsonb_build_object('outcome', 'near_miss', 'cat', jsonb_build_object('id', cat1, 'name', 'Tom'),
       'can_edit', true) is not true then raise exception 'FAIL IN01b coordinator entry: %', v; end if;
  execute 'reset role';
  if (select (logged_by, community_id) from jc_cat_incidents where id = i1) is distinct from (vo, 'testville42'::text) then
    raise exception 'FAIL IN01c stored reporter'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'jc_cat_incidents'
              and column_name like '%name%') then raise exception 'FAIL IN01d a name column exists'; end if;
  k := k + 4;

  execute 'set local role authenticated';
  perform pg_temp.s42_as(vo);
  foreach s in array array[
    '{"outcome": "injured", "description": "x"}|NO_PIN',
    '{"outcome": "injured", "description": "x", "lat": null, "lng": null}|NO_PIN',
    '{"outcome": "injured", "description": "x", "lat": 24.5}|BAD_FIELDS',
    '{"outcome": "injured", "description": "x", "lat": "24.5", "lng": "54.4"}|BAD_FIELDS',
    '{"outcome": "injured", "description": "x", "lat": 24.5, "lng": null}|BAD_FIELDS',
    '{"outcome": "injured", "description": "x", "lat": 91, "lng": 54.4}|BAD_FIELDS',
    '{"outcome": "injured", "description": "x", "lat": 1e400, "lng": 54.4}|BAD_FIELDS',
    '{"outcome": "dead", "description": "x", "lat": 24.5, "lng": 54.4}|BAD_OUTCOME',
    '{"description": "x", "lat": 24.5, "lng": 54.4}|BAD_OUTCOME',
    '{"outcome": null, "description": "x", "lat": 24.5, "lng": 54.4}|BAD_OUTCOME',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4}|NO_CAT',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "note": "only a note"}|NO_CAT',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "cat_id": "' || catm || '"}|BAD_CAT',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "cat_id": "' || catx || '"}|BAD_CAT',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "cat_id": "nope"}|BAD_FIELDS',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "' || (now() + interval '1 hour') || '"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "' || (now() - interval '15 days') || '"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "not a date"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "yesterday"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "now"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "' || ((now() at time zone 'Asia/Dubai')::date - 1) || '"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "2026-12-01T10:00:00"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "' || (now() + interval '6 minutes') || '"}|BAD_DATE',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "' || long201 || '"}|BAD_FIELDS',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "note": "' || long501 || '"}|BAD_FIELDS',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "photo": "a.jpg"}|BAD_FIELDS',
    '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": 5}|BAD_FIELDS',
    '"not an object"|BAD_FIELDS'] loop
    e := pg_temp.s42_err(format('select jc_cat_incident_add(%L::jsonb)', split_part(s, '|', 1)));
    if e is distinct from split_part(s, '|', 2) then
      raise exception 'FAIL IN01e % → % (want %)', split_part(s, '|', 1), e, split_part(s, '|', 2); end if;
    k := k + 1;
  end loop;
  -- edges a volunteer may use: 13 days 23 hours back, 4 minutes ahead, Z and +0400 offsets
  foreach s in array array[(now() - interval '13 days 23 hours')::text, (now() + interval '4 minutes')::text,
                           to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                           to_char(now() at time zone 'Asia/Dubai', 'YYYY-MM-DD"T"HH24:MI') || '+0400'] loop
    v := jc_cat_incident_add(jsonb_build_object('lat', 24.5, 'lng', 54.4, 'outcome', 'near_miss', 'description', 'edge',
           'happened_at', s));
    if v #>> '{incident,kind}' is distinct from 'incident' then raise exception 'FAIL IN01k date % refused', s; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s42_as(co);                                    -- coordinators: nothing before 2024-01-01 (Dubai)
  e := pg_temp.s42_err(format('select jc_cat_incident_add(%L::jsonb)',
         '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x", "happened_at": "2023-12-31T23:59:00+04:00"}'));
  if e is distinct from 'BAD_DATE' then raise exception 'FAIL IN01f coordinator before 2024: %', e; end if;
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.5, 'lng', 54.4, 'outcome', 'injured', 'description', 'x',
         'happened_at', '2024-01-01T00:00:00+04:00'));          -- the first allowed moment
  ifirst := (v #>> '{incident,id}')::uuid;
  if v #>> '{incident,kind}' is distinct from 'incident' then raise exception 'FAIL IN01g 2024-01-01 refused'; end if;
  perform pg_temp.s42_as(r2);
  e := pg_temp.s42_err(format('select jc_cat_incident_add(%L::jsonb)', '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x"}'));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL IN01h resident logs: %', e; end if;
  k := k + 3;

  -- ---------- IN02 killed + register cat (row 2) ----------
  d := (now() at time zone tz)::date - 1;                        -- 01:30 Dubai = 21:30 UTC the day before
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.53, 'lng', 54.43, 'outcome', 'killed', 'cat_id', cat2,
         'happened_at', (d + time '01:30') at time zone tz));
  i2 := (v #>> '{incident,id}')::uuid;
  if (v #>> '{incident,can_mark_deceased}')::boolean is not false or v #>> '{incident,cat,status}' is distinct from 'deceased' then
    raise exception 'FAIL IN02a coordinator killed entry: %', v; end if;
  execute 'reset role';
  if (select (status, status_on, status_source) from jc_cats where id = cat2) is distinct from ('deceased'::text, d, 'Road incident'::text) then
    raise exception 'FAIL IN02b cat2 status: %', (select row(status, status_on, status_source) from jc_cats where id = cat2); end if;
  if (select count(*) from jc_cat_status_log where cat_id = cat2) <> 1 then raise exception 'FAIL IN02c cat2 status entries'; end if;
  k := k + 3;

  execute 'set local role authenticated';
  perform pg_temp.s42_as(vo);                                    -- a volunteer's "killed" never changes the cat
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.54, 'lng', 54.44, 'outcome', 'killed', 'cat_id', cat3,
         'happened_at', now() - interval '3 days'));
  i3 := (v #>> '{incident,id}')::uuid;
  if (v #>> '{incident,can_mark_deceased}')::boolean is not false then raise exception 'FAIL IN02d volunteer sees the button'; end if;
  execute 'reset role';
  if (select status from jc_cats where id = cat3) <> 'community' or exists (select 1 from jc_cat_status_log where cat_id = cat3)
     or exists (select 1 from jc_admin_log where action = 'cat_save' and target::text like '%' || cat3 || '%') then
    raise exception 'FAIL IN02e volunteer changed cat3'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  x := (select e0 from jsonb_array_elements(jc_cat_activity(null, null, 'incident', null, null) -> 'items') e0 where e0 ->> 'id' = i3::text);
  if (x ->> 'can_mark_deceased')::boolean is not true then raise exception 'FAIL IN02f coordinator has no button: %', x; end if;
  perform pg_temp.s42_as(vo);
  if pg_temp.s42_err(format('select jc_cat_incident_mark_deceased(%L)', i3)) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN02g volunteer marks deceased'; end if;
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_mark_deceased(i3);
  if (v #>> '{incident,can_mark_deceased}')::boolean is not false then raise exception 'FAIL IN02h button after marking'; end if;
  v := jc_cat_incident_mark_deceased(i3);                       -- again: no second entry
  if pg_temp.s42_err(format('select jc_cat_incident_mark_deceased(%L)', i1)) is distinct from 'NOT_KILLED' then
    raise exception 'FAIL IN02i injured marked deceased'; end if;
  execute 'reset role';
  if (select (status, status_source, status_on) from jc_cats where id = cat3)
       is distinct from ('deceased'::text, 'Road incident'::text, ((now() - interval '3 days') at time zone 'Asia/Dubai')::date)
     or (select count(*) from jc_cat_status_log where cat_id = cat3) <> 1
     or (select (source, logged_by) from jc_cat_status_log where cat_id = cat3) is distinct from ('Road incident'::text, co) then
    raise exception 'FAIL IN02j cat3 after marking twice'; end if;
  k := k + 6;

  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  perform jc_cat_incident_add(jsonb_build_object('lat', 24.53, 'lng', 54.43, 'outcome', 'killed', 'cat_id', cat2));  -- already Deceased
  perform jc_cat_incident_add(jsonb_build_object('lat', 24.53, 'lng', 54.43, 'outcome', 'injured', 'cat_id', cat4));
  perform jc_cat_incident_add(jsonb_build_object('lat', 24.53, 'lng', 54.43, 'outcome', 'near_miss', 'cat_id', cat4));
  perform pg_temp.s42_as(vo);                                    -- merged afterwards: marking reaches the cat it became
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.55, 'lng', 54.45, 'outcome', 'killed', 'cat_id', cat6));
  i6 := (v #>> '{incident,id}')::uuid;
  execute 'reset role';
  update jc_cats set merged_into = cat7, merged_at = now() where id = cat6;
  if (select count(*) from jc_cat_status_log where cat_id = cat2) <> 1 then raise exception 'FAIL IN02k cat2 second entry'; end if;
  if (select status from jc_cats where id = cat4) <> 'community' or exists (select 1 from jc_cat_status_log where cat_id = cat4) then
    raise exception 'FAIL IN02l injured / near miss changed cat4'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  perform jc_cat_incident_mark_deceased(i6);
  execute 'reset role';
  if (select status from jc_cats where id = cat7) <> 'deceased' or (select status from jc_cats where id = cat6) = 'deceased' then
    raise exception 'FAIL IN02m merged cat: the cat it became is marked'; end if;
  k := k + 3;
  -- security L1: a hidden "killed" entry can't mark its cat, and shows no button
  execute 'set local role authenticated';
  perform pg_temp.s42_as(vo);
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.57, 'lng', 54.47, 'outcome', 'killed', 'cat_id', cat4));
  ih := (v #>> '{incident,id}')::uuid;
  perform pg_temp.s42_as(co);
  v := jc_cat_log_hide('incident', ih, true);
  if (v #>> '{incident,can_mark_deceased}')::boolean is not false then raise exception 'FAIL IN02n button on a hidden entry'; end if;
  if pg_temp.s42_err(format('select jc_cat_incident_mark_deceased(%L)', ih)) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL IN02o hidden entry marks its cat'; end if;
  execute 'reset role';
  if (select status from jc_cats where id = cat4) <> 'community' then raise exception 'FAIL IN02p cat4 changed'; end if;
  k := k + 3;

  -- ---------- IN03 edit / hide / admin log (row 3) ----------
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_edit(i1, jsonb_build_object('note', 'Taken to vet', 'outcome', 'killed'));
  if v -> 'incident' @> '{"note": "Taken to vet", "outcome": "killed", "edited": true, "description": "Ginger tom"}'::jsonb is not true then
    raise exception 'FAIL IN03a edit: %', v; end if;
  execute 'reset role';
  select target into x from jc_admin_log where community_id = 'testville42' and action = 'cat_incident_edit' order by id desc limit 1;
  if x is distinct from jsonb_build_object('id', i1, 'fields', jsonb_build_array('note', 'outcome')) then
    raise exception 'FAIL IN03b edit log entry: %', x; end if;
  if (select edited_by from jc_cat_incidents where id = i1) is distinct from co then raise exception 'FAIL IN03c edited_by'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_edit(i1, jsonb_build_object('happened_at', '2024-02-01T09:00:00+04:00', 'lat', 24.6, 'lng', 54.6));
  if (v #>> '{incident,lat}')::numeric <> 24.6 then raise exception 'FAIL IN03d coordinator back-dates + moves: %', v; end if;
  foreach s in array array[
    '{"lat": null, "lng": null}|NO_PIN', '{"outcome": "dead"}|BAD_OUTCOME', '{"description": null}|NO_CAT',
    '{"happened_at": "2023-06-01T00:00:00Z"}|BAD_DATE', '{"happened_at": ""}|BAD_DATE', '{"cat_id": "' || catm || '"}|BAD_CAT',
    '{"photo": "x"}|BAD_FIELDS', '{"lat": 24.5}|BAD_FIELDS', '{}|BAD_FIELDS',
    '{"happened_at": "yesterday"}|BAD_DATE'] loop
    e := pg_temp.s42_err(format('select jc_cat_incident_edit(%L, %L::jsonb)', i1, split_part(s, '|', 1)));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL IN03e edit % → % (want %)', split_part(s, '|', 1), e, split_part(s, '|', 2); end if;
    k := k + 1;
  end loop;
  v := jc_cat_incident_edit(i6, '{"note": "Found by the gate"}'::jsonb);   -- its cat (cat6) was merged since: a note fix still works
  if v #>> '{incident,note}' is distinct from 'Found by the gate' or v #>> '{incident,cat,id}' is distinct from cat7::text then
    raise exception 'FAIL IN03p note edit after a merge: %', v; end if;
  k := k + 1;
  if pg_temp.s42_err(format('select jc_cat_incident_edit(%L, %L::jsonb)', gen_random_uuid(), '{"note": "x"}')) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL IN03f unknown id'; end if;
  perform pg_temp.s42_as(vo);
  if pg_temp.s42_err(format('select jc_cat_incident_edit(%L, %L::jsonb)', i1, '{"note": "mine"}')) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN03g volunteer edits own'; end if;
  perform pg_temp.s42_as(r2);
  if pg_temp.s42_err(format('select jc_cat_incident_edit(%L, %L::jsonb)', i1, '{"note": "x"}')) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN03h resident edits'; end if;
  k := k + 6;

  -- hide: a volunteer hides / shows their own (24 h); never a coordinator's hide; never another's entry
  perform pg_temp.s42_as(vo);
  v := jc_cat_log_hide('incident', i3, true);
  if (v #>> '{incident,hidden}')::boolean is not true then raise exception 'FAIL IN03i volunteer hides own: %', v; end if;
  v := jc_cat_log_hide('incident', i3, false);
  if (v #>> '{incident,hidden}')::boolean is not false then raise exception 'FAIL IN03j volunteer shows own'; end if;
  if pg_temp.s42_err(format('select jc_cat_log_hide(%L, %L, true)', 'incident', i2)) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN03k volunteer hides a coordinator''s entry'; end if;
  perform pg_temp.s42_as(co);
  perform jc_cat_log_hide('incident', i3, true);
  perform pg_temp.s42_as(vo);
  if pg_temp.s42_err(format('select jc_cat_log_hide(%L, %L, false)', 'incident', i3)) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN03l volunteer undoes a coordinator hide'; end if;
  execute 'reset role';
  update jc_cat_incidents set logged_at = now() - interval '25 hours' where id = i1;
  execute 'set local role authenticated';
  if pg_temp.s42_err(format('select jc_cat_log_hide(%L, %L, true)', 'incident', i1)) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL IN03m volunteer hides own after 24 h'; end if;
  execute 'reset role';
  if exists (select 1 from jc_admin_log where community_id = 'testville42' and action in ('cat_incident_edit', 'cat_log_hide')
              and (target::text ~* 'vet|ginger|limping|tom')) then
    raise exception 'FAIL IN03n admin log holds entry text'; end if;
  if (select count(*) from jc_admin_log where community_id = 'testville42' and action = 'cat_log_hide'
       and target ->> 'kind' = 'incident' and target ->> 'id' = i3::text) <> 3 then
    raise exception 'FAIL IN03o hide log entries'; end if;
  k := k + 7;

  -- ---------- IN04 programme reads (row 4) ----------
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  perform jc_cat_sighting_add(jsonb_build_object('cat_id', cat1, 'station_id', st1));
  v := jc_cat_activity(null, null, null, null, null);
  if not (i2 = any (pg_temp.s42_ids(v -> 'items')) and i3 = any (pg_temp.s42_ids(v -> 'items'))) then
    raise exception 'FAIL IN04a full list lacks incidents'; end if;
  if exists (select 1 from jsonb_array_elements(jc_cat_activity(null, null, 'incident', null, null) -> 'items') e0
              where e0 ->> 'kind' <> 'incident') then raise exception 'FAIL IN04b incident filter mixes kinds'; end if;
  if not (i3 = any (pg_temp.s42_ids(jc_cat_activity(null, cat3, null, null, null) -> 'items'))) then
    raise exception 'FAIL IN04c cat list'; end if;
  if not (i6 = any (pg_temp.s42_ids(jc_cat_activity(null, cat7, null, null, null) -> 'items'))) then
    raise exception 'FAIL IN04d merged cat list'; end if;
  if exists (select 1 from jsonb_array_elements(jc_cat_activity(st1, null, null, null, null) -> 'items') e0
              where e0 ->> 'kind' = 'incident') then raise exception 'FAIL IN04e incident in a station list'; end if;
  x := (select e0 from jsonb_array_elements(jc_cat_activity(null, null, 'incident', null, null) -> 'items') e0 where e0 ->> 'id' = i1::text);
  if x ->> 'by' is distinct from 'Vee' or not (x ? 'lat' and x ? 'note' and x ? 'outcome' and x ? 'happened_at') then
    raise exception 'FAIL IN04f entry fields: %', x; end if;
  k := k + 6;
  -- hidden (i3, hidden by the coordinator): coordinator and author see it in Activity; another volunteer doesn't
  if not (i3 = any (pg_temp.s42_ids(jc_cat_activity(null, null, 'incident', null, null) -> 'items'))) then
    raise exception 'FAIL IN04g coordinator lost the hidden entry'; end if;
  perform pg_temp.s42_as(vo);
  if not (i3 = any (pg_temp.s42_ids(jc_cat_activity(null, null, 'incident', null, null) -> 'items'))) then
    raise exception 'FAIL IN04h author lost own hidden entry'; end if;
  perform pg_temp.s42_as(v2);
  if i3 = any (pg_temp.s42_ids(jc_cat_activity(null, null, 'incident', null, null) -> 'items')) then
    raise exception 'FAIL IN04i hidden entry shown to another volunteer'; end if;
  -- the map: period, hidden never, volunteers may read
  v := jc_cat_incident_points(30);
  if i3 = any (pg_temp.s42_ids(v -> 'points')) then raise exception 'FAIL IN04j hidden on the map'; end if;
  if not (i2 = any (pg_temp.s42_ids(v -> 'points'))) or iold = any (pg_temp.s42_ids(v -> 'points'))
     or (v ->> 'truncated')::boolean is not false then raise exception 'FAIL IN04k 30-day map: %', v; end if;
  if not (iold = any (pg_temp.s42_ids(jc_cat_incident_points(null) -> 'points'))) then raise exception 'FAIL IN04l all-time map'; end if;
  x := (select e0 from jsonb_array_elements(v -> 'points') e0 where e0 ->> 'id' = i2::text);
  if x @> jsonb_build_object('outcome', 'killed', 'cat', jsonb_build_object('id', cat2)) is not true then
    raise exception 'FAIL IN04m point fields: %', x; end if;
  if pg_temp.s42_err('select jc_cat_incident_points(7)') is distinct from 'BAD_FIELDS' then raise exception 'FAIL IN04n period 7'; end if;
  k := k + 8;

  -- ---------- IN05 residents (row 5) ----------
  execute 'reset role';
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description)
    values ('testville42b', now(), 10.12345, 20.12345, 'killed', 'elsewhere') returning id into iother;
  -- code review M2: another community's incident is out of reach of every programme function
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  foreach s in array array[format('select jc_cat_incident_edit(%L, %L::jsonb)', iother, '{"note": "x"}'),
                           format('select jc_cat_incident_mark_deceased(%L)', iother),
                           format('select jc_cat_log_hide(%L, %L, true)', 'incident', iother)] loop
    if pg_temp.s42_err(s) is distinct from 'NOT_FOUND' then raise exception 'FAIL IN05t other community: % → %', s, pg_temp.s42_err(s); end if;
    k := k + 1;
  end loop;
  if iother = any (pg_temp.s42_ids(jc_cat_activity(null, null, 'incident', null, null) -> 'items'))
     or iother = any (pg_temp.s42_ids(jc_cat_incident_points(null) -> 'points')) then
    raise exception 'FAIL IN05u other community in Activity or on the map'; end if;
  k := k + 1;
  execute 'reset role';
  execute 'set local role authenticated';
  perform pg_temp.s42_as(r2);
  v := jc_cat_incidents_public(null);
  if exists (select 1 from jsonb_array_elements(v -> 'items') e0
              where (select array_agg(k0 order by k0) from jsonb_object_keys(e0) k0) <> array['day', 'lat', 'lng', 'outcome']) then
    raise exception 'FAIL IN05a resident keys: %', v; end if;
  execute 'reset role';
  n := (select count(*) from jc_cat_incidents where community_id = 'testville42' and hidden_at is null);
  execute 'set local role authenticated';
  if jsonb_array_length(v -> 'items') <> n then
    raise exception 'FAIL IN05b % items, % visible incidents (hidden shown, or another community)', jsonb_array_length(v -> 'items'), n; end if;
  if exists (select 1 from jsonb_array_elements(v -> 'items') e0 where (e0 ->> 'lat')::numeric between 10 and 11) then
    raise exception 'FAIL IN05c another community''s incident'; end if;
  if not exists (select 1 from jsonb_array_elements(v -> 'items') e0
                  where e0 ->> 'day' = d::text and e0 ->> 'outcome' = 'killed' and (e0 ->> 'lat')::numeric = 24.53) then
    raise exception 'FAIL IN05d 01:30 Dubai keeps its local day %', d; end if;
  if exists (select 1 from jsonb_array_elements(v -> 'items') e0 where e0 ->> 'lat' ~ '\.\d{5,}' or e0 ->> 'lng' ~ '\.\d{5,}') then
    raise exception 'FAIL IN05e pins not rounded'; end if;
  perform pg_temp.s42_as(co);                                   -- the 24.512345678 pin, moved by IN03d to 24.6: add one more
  perform jc_cat_incident_add(jsonb_build_object('lat', 24.512345678, 'lng', 54.412345678, 'outcome', 'near_miss', 'description', 'x'));
  perform pg_temp.s42_as(r2);
  if not exists (select 1 from jsonb_array_elements(jc_cat_incidents_public(30) -> 'items') e0
                  where (e0 ->> 'lat')::numeric = 24.5123 and (e0 ->> 'lng')::numeric = 54.4123) then
    raise exception 'FAIL IN05f rounding to 4 places'; end if;
  if exists (select 1 from jsonb_array_elements(jc_cat_incidents_public(30) -> 'items') e0 where e0 ->> 'day' < '2024-06-01') then
    raise exception 'FAIL IN05g 30-day period'; end if;
  if pg_temp.s42_err('select jc_cat_incidents_public(7)') is distinct from 'BAD_FIELDS' then raise exception 'FAIL IN05h period 7'; end if;
  k := k + 8;
  -- gap 1: same day → ordered by outcome, lat, lng, never by time; days newest first
  execute 'reset role';
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description) values
    ('testville42', (((now() at time zone tz)::date - 5) + time '08:00') at time zone tz, 24.8001, 54.8, 'injured', 'ord a'),
    ('testville42', (((now() at time zone tz)::date - 5) + time '20:00') at time zone tz, 24.8002, 54.8, 'injured', 'ord b'),
    ('testville42', (((now() at time zone tz)::date - 6) + time '23:00') at time zone tz, 24.8003, 54.8, 'injured', 'ord c'),
  -- gap 3: 60 and 200 days back
    ('testville42', now() - interval '60 days', 24.9001, 54.9, 'killed', 'sixty'),
    ('testville42', now() - interval '200 days', 24.9002, 54.9, 'killed', 'two hundred');
  execute 'set local role authenticated';
  v := jc_cat_incidents_public(null);
  if (select array_agg((e0 ->> 'lat')::numeric order by o) from jsonb_array_elements(v -> 'items') with ordinality t(e0, o)
       where (e0 ->> 'lat')::numeric between 24.8 and 24.81) is distinct from array[24.8001, 24.8002, 24.8003]::numeric[] then
    raise exception 'FAIL IN05p resident order (same day by lat, not time; newest day first)'; end if;
  if exists (select 1 from jsonb_array_elements(v -> 'items') with ordinality t(e0, o)
              join jsonb_array_elements(v -> 'items') with ordinality t2(e1, o1) on o1 = o + 1
             where e1 ->> 'day' > e0 ->> 'day') then raise exception 'FAIL IN05q days not newest first'; end if;
  foreach s in array array['30|0|0', '90|1|0', '365|1|1'] loop
    v := jc_cat_incidents_public(split_part(s, '|', 1)::int);
    if (select count(*) from jsonb_array_elements(v -> 'items') e0 where (e0 ->> 'lat')::numeric = 24.9001) <> split_part(s, '|', 2)::int
       or (select count(*) from jsonb_array_elements(v -> 'items') e0 where (e0 ->> 'lat')::numeric = 24.9002) <> split_part(s, '|', 3)::int then
      raise exception 'FAIL IN05r resident % days', split_part(s, '|', 1); end if;
    k := k + 1;
  end loop;
  perform pg_temp.s42_as(co);
  foreach s in array array['30|0|0', '90|1|0', '365|1|1'] loop
    v := jc_cat_incident_points(split_part(s, '|', 1)::int);
    if (select count(*) from jsonb_array_elements(v -> 'points') e0 where (e0 ->> 'lat')::numeric = 24.9001) <> split_part(s, '|', 2)::int
       or (select count(*) from jsonb_array_elements(v -> 'points') e0 where (e0 ->> 'lat')::numeric = 24.9002) <> split_part(s, '|', 3)::int then
      raise exception 'FAIL IN04p map % days', split_part(s, '|', 1); end if;
    k := k + 1;
  end loop;
  perform pg_temp.s42_as(r2);
  k := k + 2;
  -- security M1: the period starts at local midnight — a pin leaves it at a day boundary, never at its own time
  execute 'reset role';
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description) values
    ('testville42', (((now() at time zone tz)::date - 30) + time '00:00:30') at time zone tz, 24.7001, 54.7, 'injured', 'edge in'),
    ('testville42', (((now() at time zone tz)::date - 31) + time '23:59:30') at time zone tz, 24.7002, 54.7, 'injured', 'edge out');
  select id into i4 from jc_cat_incidents where community_id = 'testville42' and description = 'edge in';
  select id into i5 from jc_cat_incidents where community_id = 'testville42' and description = 'edge out';
  execute 'set local role authenticated';
  v := jc_cat_incidents_public(30);
  if not exists (select 1 from jsonb_array_elements(v -> 'items') e0 where (e0 ->> 'lat')::numeric = 24.7001)
     or exists (select 1 from jsonb_array_elements(v -> 'items') e0 where (e0 ->> 'lat')::numeric = 24.7002) then
    raise exception 'FAIL IN05n resident 30-day window is not cut at local midnight'; end if;
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_points(30);
  if not (i4 = any (pg_temp.s42_ids(v -> 'points'))) or i5 = any (pg_temp.s42_ids(v -> 'points')) then
    raise exception 'FAIL IN05o map 30-day window is not cut at local midnight'; end if;
  perform pg_temp.s42_as(r2);
  k := k + 2;
  -- every other incident function refuses a resident; anon can call none of them
  foreach s in array array[
    format('select jc_cat_incident_add(%L::jsonb)', '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x"}'),
    format('select jc_cat_incident_edit(%L, %L::jsonb)', i1, '{"note": "x"}'),
    format('select jc_cat_incident_mark_deceased(%L)', i2),
    'select jc_cat_incident_points(null)',
    'select jc_cat_activity(null, null, ''incident'', null, null)',
    format('select jc_cat_log_hide(%L, %L, true)', 'incident', i1)] loop
    if pg_temp.s42_err(s) is distinct from 'NOT_ADMIN' then raise exception 'FAIL IN05i resident: % → %', s, pg_temp.s42_err(s); end if;
    k := k + 1;
  end loop;
  execute 'reset role';
  if exists (select 1 from unnest(array['jc_cat_incident_add(jsonb)', 'jc_cat_incident_edit(uuid, jsonb)',
               'jc_cat_incident_mark_deceased(uuid)', 'jc_cat_incident_points(integer)', 'jc_cat_incidents_public(integer)']) f
              where has_function_privilege('anon', 'public.' || f, 'execute')) then raise exception 'FAIL IN05j anon can call'; end if;
  if has_function_privilege('authenticated', 'public.jc_cat_incident_check(jsonb, text, boolean, public.jc_cat_incidents)', 'execute')
     or has_function_privilege('authenticated', 'public.jc_cat_incident_deceased(public.jc_cat_incidents)', 'execute')
     or has_function_privilege('authenticated', 'public.jc_cat_log_json(text, uuid, boolean, uuid)', 'execute') then
    raise exception 'FAIL IN05k an internal function is callable'; end if;
  update jc_communities set modules = '{"cats": {"enabled": false}}' where id = 'testville42';
  execute 'set local role authenticated';
  perform pg_temp.s42_as(r2);
  if pg_temp.s42_err('select jc_cat_incidents_public(null)') is distinct from 'MODULE_OFF' then raise exception 'FAIL IN05l module off'; end if;
  execute 'reset role';
  update jc_communities set modules = '{"cats": {"enabled": true}}' where id = 'testville42';
  k := k + 3;

  -- ---------- IN06 account deletion (row 6) ----------
  execute 'set local role authenticated';
  perform pg_temp.s42_as(v2);
  v := jc_cat_incident_add(jsonb_build_object('lat', 24.56, 'lng', 54.46, 'outcome', 'injured', 'description', 'Black cat'));
  iw := (v #>> '{incident,id}')::uuid;
  if v #>> '{incident,by}' is distinct from 'Wren' then raise exception 'FAIL IN06a name before: %', v; end if;
  perform jc_account_delete('DELETE');
  perform pg_temp.s42_as(co);
  x := (select e0 from jsonb_array_elements(jc_cat_activity(null, null, 'incident', null, null) -> 'items') e0 where e0 ->> 'id' = iw::text);
  if x is null or x -> 'by' <> 'null'::jsonb then raise exception 'FAIL IN06b after deletion: %', x; end if;
  execute 'reset role';
  if (select logged_by from jc_cat_incidents where id = iw) is not null then raise exception 'FAIL IN06c logged_by kept'; end if;
  if (select to_jsonb(i)::text from jc_cat_incidents i where id = iw) ~* 'wren' then raise exception 'FAIL IN06d name in the row'; end if;
  k := k + 4;

  -- ---------- IN01 rate limit: incidents share the Cats bucket (60 an hour) ----------
  update jc_rate set n = 60, window_start = now() where user_id = vo and bucket = 'cat_log';
  if not found then raise exception 'FAIL IN01i no cat_log bucket for the volunteer'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(vo);
  e := pg_temp.s42_err(format('select jc_cat_incident_add(%L::jsonb)', '{"outcome": "injured", "lat": 24.5, "lng": 54.4, "description": "x"}'));
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL IN01j 61st entry: %', e; end if;
  execute 'reset role';
  k := k + 2;

  -- ---------- IN04/IN05 caps: exactly 2,000 → all, not truncated; 2,001 → 2,000 + truncated, the oldest left out ----------
  n := 2000 - (select count(*) from jc_cat_incidents where community_id = 'testville42' and hidden_at is null);
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description)
    select 'testville42', now() - make_interval(secs => g), 24.5, 54.5, 'near_miss', 'bulk' from generate_series(1, n) g;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_points(null);
  if jsonb_array_length(v -> 'points') <> 2000 or (v ->> 'truncated')::boolean is not false or not (ifirst = any (pg_temp.s42_ids(v -> 'points'))) then
    raise exception 'FAIL IN04q exactly 2,000: % points, truncated %', jsonb_array_length(v -> 'points'), v ->> 'truncated'; end if;
  perform pg_temp.s42_as(r2);
  if jsonb_array_length(jc_cat_incidents_public(null) -> 'items') <> 2000 or (jc_cat_incidents_public(null) ->> 'truncated')::boolean is not false then
    raise exception 'FAIL IN05s resident exactly 2,000'; end if;
  execute 'reset role';
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description)
    values ('testville42', now(), 24.5, 54.5, 'near_miss', 'bulk');
  k := k + 2;
  execute 'set local role authenticated';
  perform pg_temp.s42_as(co);
  v := jc_cat_incident_points(null);
  if ifirst = any (pg_temp.s42_ids(v -> 'points')) then raise exception 'FAIL IN04r the oldest (2024-01-01 00:00) not the one left out'; end if;
  k := k + 1;
  if jsonb_array_length(v -> 'points') <> 2000 or (v ->> 'truncated')::boolean is not true then
    raise exception 'FAIL IN04o map cap: % points, truncated %', jsonb_array_length(v -> 'points'), v ->> 'truncated'; end if;
  perform pg_temp.s42_as(r2);
  v := jc_cat_incidents_public(null);
  if jsonb_array_length(v -> 'items') <> 2000 or (v ->> 'truncated')::boolean is not true then
    raise exception 'FAIL IN05m resident cap'; end if;
  execute 'reset role';
  k := k + 2;                                                    -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's42_cat_incidents: % checks passed', k;
end
$t$;
