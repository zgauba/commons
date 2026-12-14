-- PV2a — Pets profile v2, database half (migration 20261214160000_pv2_pets_profile).
-- Done-when (docs/plans/PV2a-contract.md): row 1 PV01–PV03 · row 2 PV04 · row 3 PV05 · row 4 PV06–PV07.
-- Own community (testville51) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  o1 uuid := '00000000-0000-4000-8000-000000005101';  -- owner (home 1)
  o2 uuid := '00000000-0000-4000-8000-000000005102';  -- neighbour (home 2)
  ad uuid := '00000000-0000-4000-8000-000000005103';  -- Pets admin (no home)
  kz uuid := '00000000-0000-4000-8000-000000005104';  -- owner in testville51b (time zone UTC+14)
  v jsonb; w jsonb; x jsonb; k int := 0; msg text; f text; h1 text; h2 text; n int;
  v_rex uuid; v_bo uuid; v_plain uuid; v_bun uuid;
  v_today date := (now() at time zone 'Asia/Dubai')::date;
  v_b40 text := repeat('b', 40); v_t80 text := repeat('t', 80);
  v_bad text[];
begin
  execute $f$create function pg_temp.s51_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s51_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- the PV2 columns (and the old ones) of one pet, as one text: "changes nothing" = same text before and after
  execute $f$create function pg_temp.s51_row(p uuid) returns text language sql security definer set search_path = public, pg_temp as
    $b$ select md5(row(species, name, description, wanderer, microchipped, breed, sex, sterilised, birth_year, birth_month,
                       birth_day, size, prompts, good_to_know, personality)::text) from jc_pets where id = p $b$$f$;
  execute 'grant execute on function pg_temp.s51_as(uuid), pg_temp.s51_err(text), pg_temp.s51_row(uuid) to authenticated';

  -- ---------- fixtures ----------
  insert into auth.users (id, email) values (o1, 'o1@s51.test'), (o2, 'o2@s51.test'), (ad, 'ad@s51.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville51', 'Testville 51', 24.53, 54.43, '{"pets": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville51', 'north', 'North');
  perform jc_code_set('testville51', 'join', 'S51-JOIN-CODE-01');

  execute 'set local role authenticated';
  perform pg_temp.s51_as(o2); perform jc_join('testville51', 'S51-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '2');
  perform pg_temp.s51_as(ad); perform jc_join('testville51', 'S51-JOIN-CODE-01'); perform pg_temp.jc_test_role(ad, 'pets');
  perform pg_temp.s51_as(o1); perform jc_join('testville51', 'S51-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '1');

  -- ---------- PV01 every new field saved and read back (row 1) ----------
  v := jc_pet_save(null, jsonb_build_object('species', 'dog', 'name', 'Rex', 'breed', '  Saluki ', 'sex', 'male',
         'sterilised', 'yes', 'birth_year', 2022, 'birth_month', 3, 'birth_day', 14, 'size', 'large',
         'prompts', '[{"k": "known_for", "t": "Carrying a ball everywhere"}, {"k": "fav_spot", "t": "The mangrove walk"}]'::jsonb,
         'good_to_know', '["ask_first", "good_dogs", "good_kids"]'::jsonb,
         'personality', '["playful", "beach", "foodie", "velcro"]'::jsonb));
  v_rex := (v ->> 'id')::uuid;
  if v ->> 'breed' <> 'Saluki' or v ->> 'sex' <> 'male' or v ->> 'sterilised' <> 'yes'
     or (v ->> 'birth_year')::int <> 2022 or (v ->> 'birth_month')::int <> 3 or (v ->> 'birth_day')::int <> 14
     or v ->> 'size' <> 'large'
     or v -> 'prompts' <> '[{"k": "known_for", "t": "Carrying a ball everywhere"}, {"k": "fav_spot", "t": "The mangrove walk"}]'::jsonb
     or v -> 'good_to_know' <> '["ask_first", "good_dogs", "good_kids"]'::jsonb
     or v -> 'personality' <> '["playful", "beach", "foodie", "velcro"]'::jsonb then
    raise exception 'FAIL PV01a save card: %', v; end if;
  w := jc_pet_get(v_rex);
  if w - 'sightings' - 'care_log' - 'last_seen' - 'last_seen_at' is distinct from v - 'last_seen' - 'last_seen_at' then
    raise exception 'FAIL PV01b jc_pet_get differs: % vs %', w, v; end if;
  select e.value into x from jsonb_array_elements(jc_pets_list('all')) e where e.value ->> 'id' = v_rex::text;
  if x is null or x -> 'prompts' <> v -> 'prompts' or x -> 'personality' <> v -> 'personality'
     or x ->> 'breed' <> 'Saluki' or (x ->> 'birth_day')::int <> 14 then
    raise exception 'FAIL PV01c jc_pets_list: %', x; end if;
  k := k + 3;

  -- ---------- PV02 a pet with none of them reads the defaults (row 1) ----------
  v := jc_pet_save(null, '{"species": "cat", "name": "Plain"}');
  v_plain := (v ->> 'id')::uuid;
  if v ->> 'sex' <> 'unknown' or v ->> 'sterilised' <> 'unknown' or v -> 'breed' <> 'null'::jsonb
     or v -> 'birth_year' <> 'null'::jsonb or v -> 'birth_month' <> 'null'::jsonb or v -> 'birth_day' <> 'null'::jsonb
     or v -> 'size' <> 'null'::jsonb or v -> 'prompts' <> '[]'::jsonb or v -> 'good_to_know' <> '[]'::jsonb
     or v -> 'personality' <> '[]'::jsonb then
    raise exception 'FAIL PV02 defaults: %', v; end if;
  k := k + 1;

  -- ---------- PV03 every allowed value and shape (row 1) ----------
  v := jc_pet_save(null, '{"species": "cat", "name": "Bo", "sex": "female", "sterilised": "no", "birth_year": 2022}');
  v_bo := (v ->> 'id')::uuid;
  if v ->> 'sex' <> 'female' or v ->> 'sterilised' <> 'no' or (v ->> 'birth_year')::int <> 2022
     or v -> 'birth_month' <> 'null'::jsonb or v -> 'birth_day' <> 'null'::jsonb then
    raise exception 'FAIL PV03a female / no / about-age: %', v; end if;
  v := jc_pet_save(v_bo, '{"birth_year": 2021, "birth_month": 7, "birth_day": null}');
  if (v ->> 'birth_year')::int <> 2021 or (v ->> 'birth_month')::int <> 7 or v -> 'birth_day' <> 'null'::jsonb then
    raise exception 'FAIL PV03b year + month: %', v; end if;
  foreach f in array array['small', 'medium', 'large'] loop
    v := jc_pet_save(v_bo, jsonb_build_object('size', f));
    if v ->> 'size' <> f then raise exception 'FAIL PV03c cat size %: %', f, v; end if;
  end loop;
  v := jc_pet_save(v_rex, '{"sex": "unknown", "sterilised": "unknown"}');      -- unknown saved explicitly, from male / yes
  if v ->> 'sex' <> 'unknown' or v ->> 'sterilised' <> 'unknown' then raise exception 'FAIL PV03d unknown: %', v; end if;
  v := jc_pet_save(v_rex, '{"sex": "male", "sterilised": "yes"}');
  v := jc_pet_save(v_bo, jsonb_build_object('breed', v_b40,
         'prompts', jsonb_build_array(jsonb_build_object('k', 'anything_for', 't', v_t80))));
  if v ->> 'breed' <> v_b40 or v -> 'prompts' <> jsonb_build_array(jsonb_build_object('k', 'anything_for', 't', v_t80)) then
    raise exception 'FAIL PV03e 40-char breed / 80-char anything_for: %', v; end if;
  v := jc_pet_save(v_bo, '{"good_to_know": ["no_feed", "ask_first", "escape", "good_dogs", "good_cats", "good_kids"]}');
  if v -> 'good_to_know' <> '["no_feed", "ask_first", "escape", "good_dogs", "good_cats", "good_kids"]'::jsonb then
    raise exception 'FAIL PV03f all 6 Good to know: %', v; end if;
  foreach x in array array['["social", "playful", "zoomies", "beach"]', '["bird_watch", "velcro", "night_owl", "rescue"]',
                           '["couch", "foodie", "chatter", "sun"]', '["fetch", "boss", "water", "gentle"]']::jsonb[] loop
    v := jc_pet_save(v_bo, jsonb_build_object('personality', x));
    if v -> 'personality' <> x then raise exception 'FAIL PV03g personality %: %', x, v; end if;
    k := k + 1;
  end loop;
  k := k + 6 + 3;

  -- ---------- PV04 every bad value: BAD_FIELDS, nothing changed (row 2) ----------
  h1 := pg_temp.s51_row(v_rex);
  foreach f in array array[
      '{"sex": "x"}', '{"sterilised": "maybe"}', '{"size": "huge"}', '{"sex": 1}',
      '{"species": "bird", "size": "small"}', '{"species": "rabbit", "size": "small"}', '{"species": "other", "size": "small"}',
      '{"prompts": [{"k": "known_for", "t": "a"}, {"k": "fav_spot", "t": "b"}, {"k": "anything_for", "t": "c"}]}',
      '{"prompts": [{"k": "known_for", "t": "' || repeat('t', 81) || '"}]}',
      '{"prompts": [{"k": "known_for", "t": "   "}]}',
      '{"prompts": [{"k": "known_for", "t": ""}]}',
      '{"prompts": [{"k": "known_for", "t": "a"}, {"k": "known_for", "t": "b"}]}',
      '{"prompts": [{"k": "nickname", "t": "a"}]}',
      '{"personality": ["social", "playful", "zoomies", "beach", "couch"]}',
      '{"good_to_know": ["wanderer"]}', '{"personality": ["grumpy"]}',
      '{"birth_year": ' || (extract(year from v_today)::int + 1) || '}',
      '{"birth_year": ' || extract(year from v_today + 1)::int || ', "birth_month": ' || extract(month from v_today + 1)::int
        || ', "birth_day": ' || extract(day from v_today + 1)::int || '}',
      '{"birth_year": 2023, "birth_month": 2, "birth_day": 31}',
      '{"birth_year": 2023, "birth_month": null, "birth_day": 5}',
      '{"birth_year": null, "birth_month": 5, "birth_day": null}',
      '{"breed": "' || repeat('b', 41) || '"}',
      -- db / security review: shapes that must never reach a raw error
      '{"prompts": [1]}', '{"prompts": ["x"]}', '{"prompts": [null]}', '{"prompts": [[]]}', '{"prompts": {"k": "known_for"}}',
      '{"good_to_know": "escape"}', '{"personality": [1]}', '{"personality": [null]}', '{"good_to_know": [["escape"]]}',
      '{"birth_year": "2022"}', '{"birth_year": 2022.5}', '{"birth_year": -1}',
      '{"birth_year": 2023, "birth_month": 4, "birth_day": 31}', '{"birth_year": 2023, "birth_month": 2, "birth_day": 29}',
      '{"good_to_know": ["escape", "escape", "escape", "escape", "escape", "escape", "escape"]}',
      '{"description": "' || repeat('d', 300) || '", "prompts": [{"k": "known_for", "t": "' || repeat('x', 8000) || '"}]}'] loop
    msg := pg_temp.s51_err(format('select jc_pet_save(%L, %L)', v_rex, f));
    if msg is distinct from 'BAD_FIELDS' then raise exception 'FAIL PV04 % → %', f, msg; end if;
    if pg_temp.s51_row(v_rex) <> h1 then raise exception 'FAIL PV04 % changed the pet', f; end if;
    k := k + 1;
  end loop;
  -- a refused new pet isn't created either
  execute 'reset role';
  select count(*) into n from jc_pets where community_id = 'testville51';
  execute 'set local role authenticated';
  msg := pg_temp.s51_err($q$select jc_pet_save(null, '{"species": "bird", "name": "Tweet", "size": "small"}')$q$);
  execute 'reset role';
  if msg is distinct from 'BAD_FIELDS' or (select count(*) from jc_pets where community_id = 'testville51') <> n then
    raise exception 'FAIL PV04z refused add left a row: %', msg; end if;
  execute 'set local role authenticated';
  k := k + 1;

  -- ---------- PV05 an old app's 5-key save; signatures and grants unchanged (row 3) ----------
  v := jc_pet_get(v_rex);
  w := jc_pet_save(v_rex, '{"species": "dog", "name": "Rex", "description": "Red collar", "wanderer": true, "microchipped": true}');
  if w ->> 'description' <> 'Red collar' or (w ->> 'wanderer')::boolean is not true
     or (select jsonb_object_agg(key, value) from jsonb_each(w) where key in ('breed', 'sex', 'sterilised', 'birth_year',
           'birth_month', 'birth_day', 'size', 'prompts', 'good_to_know', 'personality'))
        is distinct from (select jsonb_object_agg(key, value) from jsonb_each(v) where key in ('breed', 'sex', 'sterilised',
           'birth_year', 'birth_month', 'birth_day', 'size', 'prompts', 'good_to_know', 'personality')) then
    raise exception 'FAIL PV05a old-app save touched new fields: % vs %', w, v; end if;
  execute 'reset role';
  if pg_get_function_identity_arguments('public.jc_pet_save(uuid, jsonb)'::regprocedure) <> 'p_pet uuid, p_fields jsonb'
     or pg_get_function_identity_arguments('public.jc_pet_card(uuid, uuid)'::regprocedure) <> 'p_pet uuid, p_viewer_home uuid'
     or (select count(*) from pg_proc where proname in ('jc_pet_save', 'jc_pet_card') and pronamespace = 'public'::regnamespace) <> 2 then
    raise exception 'FAIL PV05b signatures changed'; end if;
  if not has_function_privilege('authenticated', 'public.jc_pet_save(uuid, jsonb)', 'execute')
     or has_function_privilege('anon', 'public.jc_pet_save(uuid, jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.jc_pet_card(uuid, uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.jc_pet_prompts_ok(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.jc_pet_prompts_ok(jsonb)', 'execute') then
    raise exception 'FAIL PV05c grants'; end if;
  execute 'set local role authenticated';
  k := k + 3;

  -- ---------- PV06 a species change clears size (row 4) ----------
  perform pg_temp.s51_as(o1);
  v := jc_pet_save(v_rex, '{"size": "large"}');
  v := jc_pet_save(v_rex, '{"species": "bird"}');
  if v ->> 'species' <> 'bird' or v -> 'size' <> 'null'::jsonb then raise exception 'FAIL PV06a dog → bird: %', v; end if;
  v := jc_pet_save(v_bo, '{"species": "rabbit"}');
  if v -> 'size' <> 'null'::jsonb then raise exception 'FAIL PV06b cat → rabbit: %', v; end if;
  v := jc_pet_save(null, '{"species": "dog", "name": "Bun", "size": "medium"}');
  v_bun := (v ->> 'id')::uuid;
  v := jc_pet_save(v_bun, '{"species": "other"}');
  if v -> 'size' <> 'null'::jsonb then raise exception 'FAIL PV06c dog → other: %', v; end if;
  k := k + 3;

  -- ---------- PV07 repeats stored once; neighbour refused; admin reads the same (row 4) ----------
  v := jc_pet_save(v_plain, '{"good_to_know": ["escape", "escape", "no_feed"], "personality": ["sun", "sun", "boss", "sun"]}');
  if v -> 'good_to_know' <> '["escape", "no_feed"]'::jsonb or v -> 'personality' <> '["sun", "boss"]'::jsonb then
    raise exception 'FAIL PV07a de-duplication: %', v; end if;
  -- five repeats of two keys are two keys: allowed (the cap counts what's stored)
  v := jc_pet_save(v_plain, '{"personality": ["sun", "boss", "sun", "boss", "sun"]}');
  if v -> 'personality' <> '["sun", "boss"]'::jsonb then raise exception 'FAIL PV07b repeats under the cap: %', v; end if;
  w := jc_pet_get(v_plain);
  perform pg_temp.s51_as(o2);
  h2 := pg_temp.s51_row(v_plain);
  msg := pg_temp.s51_err(format('select jc_pet_save(%L, %L)', v_plain, '{"breed": "Hacked"}'));
  if msg is distinct from 'NOT_FOUND' or pg_temp.s51_row(v_plain) <> h2 then raise exception 'FAIL PV07c neighbour: %', msg; end if;
  x := jc_pet_get(v_plain);
  perform pg_temp.s51_as(ad);
  v := jc_pet_get(v_plain);
  for f in select unnest(array['breed', 'sex', 'sterilised', 'birth_year', 'birth_month', 'birth_day', 'size', 'prompts',
                               'good_to_know', 'personality']) loop
    if v -> f is distinct from w -> f or x -> f is distinct from w -> f then
      raise exception 'FAIL PV07d % differs: owner % neighbour % admin %', f, w -> f, x -> f, v -> f; end if;
  end loop;
  k := k + 4;

  -- ---------- PV08 edge dates accepted; size on an existing bird; the community's own time zone (rows 1, 2) ----------
  perform pg_temp.s51_as(o1);
  v := jc_pet_save(v_plain, jsonb_build_object('birth_year', extract(year from v_today)::int,
         'birth_month', extract(month from v_today)::int, 'birth_day', extract(day from v_today)::int));
  if (v ->> 'birth_day')::int <> extract(day from v_today)::int then raise exception 'FAIL PV08a today refused: %', v; end if;
  v := jc_pet_save(v_plain, '{"birth_year": 2024, "birth_month": 2, "birth_day": 29}');
  if (v ->> 'birth_day')::int <> 29 then raise exception 'FAIL PV08b 29 Feb 2024 refused: %', v; end if;
  msg := pg_temp.s51_err(format('select jc_pet_save(%L, %L)', v_rex, '{"size": "small"}'));   -- Rex is a bird since PV06
  if msg is distinct from 'BAD_FIELDS' then raise exception 'FAIL PV08c size on an existing bird: %', msg; end if;
  execute 'reset role';
  insert into auth.users (id, email) values (kz, 'kz@s51.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules, tz) values
    ('testville51b', 'Testville 51b', 1.87, -157.4, '{"pets": {"enabled": true}}', 'Pacific/Kiritimati');
  insert into jc_villages (community_id, key, name_en) values ('testville51b', 'north', 'North');
  perform jc_code_set('testville51b', 'join', 'S51-JOIN-CODE-02');
  execute 'set local role authenticated';
  perform pg_temp.s51_as(kz); perform jc_join('testville51b', 'S51-JOIN-CODE-02'); perform jc_home_claim('north', 'villa', null, '5');
  -- "today" where that community lives (UTC+14: a calendar day ahead of UTC for ten hours a day)
  v := jc_pet_save(null, jsonb_build_object('species', 'cat', 'name', 'Kiri',
         'birth_year', extract(year from (now() at time zone 'Pacific/Kiritimati'))::int,
         'birth_month', extract(month from (now() at time zone 'Pacific/Kiritimati'))::int,
         'birth_day', extract(day from (now() at time zone 'Pacific/Kiritimati'))::int));
  if v ->> 'name' <> 'Kiri' then raise exception 'FAIL PV08d today in the community''s zone refused: %', v; end if;
  msg := pg_temp.s51_err(format('select jc_pet_save(%L, %L)', v ->> 'id', jsonb_build_object(
         'birth_year', extract(year from (now() at time zone 'Pacific/Kiritimati') + interval '1 day')::int,
         'birth_month', extract(month from (now() at time zone 'Pacific/Kiritimati') + interval '1 day')::int,
         'birth_day', extract(day from (now() at time zone 'Pacific/Kiritimati') + interval '1 day')::int)));
  if msg is distinct from 'BAD_FIELDS' then raise exception 'FAIL PV08e tomorrow in the community''s zone: %', msg; end if;
  k := k + 5;

  -- ---------- PV09 the table CHECKs on their own (direct writes as the owner role; 23514 = check_violation) ----------
  execute 'reset role';
  foreach f in array array[
      'birth_month = 2, birth_year = 2023, birth_day = 31', 'birth_year = 2023, birth_month = null, birth_day = 5',
      'birth_year = null, birth_month = 3, birth_day = null', 'birth_year = 1989', 'birth_year = 2023, birth_month = 13',
      'breed = repeat(''b'', 41)', 'breed = ''''', 'sex = ''x''', 'sterilised = ''maybe''',
      'species = ''bird'', size = ''small''', 'species = ''dog'', size = ''huge''',
      'prompts = ''[{"k": "known_for", "t": "a"}, {"k": "fav_spot", "t": "b"}, {"k": "anything_for", "t": "c"}]''',
      'prompts = ''[{"k": "known_for", "t": "a"}, {"k": "known_for", "t": "b"}]''', 'prompts = ''[1]''',
      'prompts = ''[{"k": "known_for", "t": "a", "x": 1}]''', 'prompts = ''{}''',
      'good_to_know = array[''wanderer'']', 'good_to_know = array[null]::text[]',
      'personality = array[''social'', ''playful'', ''zoomies'', ''beach'', ''couch'']', 'personality = array[null]::text[]'] loop
    msg := null;
    begin
      execute format('update jc_pets set %s where id = %L', f, v_bo);
    exception when others then msg := sqlstate;
    end;
    if msg is distinct from '23514' then raise exception 'FAIL PV09 CHECK let through or raised %: %', msg, f; end if;
    k := k + 1;
  end loop;
  -- the helper answers false, never an error
  if jc_pet_prompts_ok(null) or jc_pet_prompts_ok('1') or jc_pet_prompts_ok('{}') or jc_pet_prompts_ok('[1]')
     or jc_pet_prompts_ok('"x"') or jc_pet_prompts_ok('[[]]') or not jc_pet_prompts_ok('[]') then
    raise exception 'FAIL PV09z jc_pet_prompts_ok'; end if;
  k := k + 1;

  execute 'reset role';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's51_pv2_pets_profile: % checks passed', k;
end
$t$;
