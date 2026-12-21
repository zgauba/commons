-- ME — masked email beside names on the event admins list and the Cats station people picker.
-- Done-when (docs/plans/ME-contract.md): row 1 ME01 · row 2 ME02 · row 3 ME03 · row 4 ME04. ME01 / ME02 fail on the
-- functions live before ME (no email_masked key).
-- Own community (testville48) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004801';  -- community admin (community code)
  e1 uuid := '00000000-0000-4000-8000-000000004802';  -- event admin, display name "Omar"
  e2 uuid := '00000000-0000-4000-8000-000000004803';  -- event admin, no display name
  co uuid := '00000000-0000-4000-8000-000000004804';  -- Cats coordinator, display name "Cora"
  vo uuid := '00000000-0000-4000-8000-000000004805';  -- Cats volunteer, no display name
  pa uuid := '00000000-0000-4000-8000-000000004806';  -- Pets admin by invite
  ev uuid := '00000000-0000-4000-8000-000000004807';  -- Events admin by the AG-1 events role (RE-2: was the shared events code)
  r1 uuid := '00000000-0000-4000-8000-000000004808';  -- resident
  ev_a uuid; a1 uuid; v jsonb; x jsonb; k int := 0; s text; tok text; m_e1 text; m_e2 text; m_co text; m_vo text;
begin
  execute $f$create function pg_temp.s48_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s48_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s48_as(uuid), pg_temp.s48_err(text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s48.test'), (e1, 'Omar.One@S48.test'), (e2, 'e2@s48.test'),
    (co, 'co@s48.test'), (vo, 'vo@s48.test'), (pa, 'pa@s48.test'), (ev, 'ev@s48.test'), (r1, 'r1@s48.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville48', 'Testville 48', 24.53, 54.43, '{"events": {"enabled": true}, "pets": {"enabled": true}, "cats": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville48', 'north', 'North');
  perform jc_code_set('testville48', 'join', 'S48-JOIN-CODE-01');
  perform jc_code_set('testville48', 'community', 'S48-COMMUNITY-01');
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema)
  values ('testville48', 'event-a', 'Event A', 'live', true, '{"fields": {}}') returning id into ev_a;
  -- jc_mask_email is not granted to authenticated: work out the expected masks here, as postgres
  m_e1 := jc_mask_email('Omar.One@S48.test'); m_e2 := jc_mask_email('e2@s48.test');
  m_co := jc_mask_email('co@s48.test');       m_vo := jc_mask_email('vo@s48.test');

  execute 'set local role authenticated';
  perform pg_temp.s48_as(c1); perform jc_join('testville48', 'S48-JOIN-CODE-01'); perform jc_admin_unlock('S48-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  foreach s in array array[e1::text, e2::text, co::text, vo::text, pa::text, ev::text, r1::text] loop
    perform pg_temp.s48_as(s::uuid); perform jc_join('testville48', 'S48-JOIN-CODE-01');
  end loop;
  perform pg_temp.s48_as(e1); perform jc_display_name_set('Omar');
  perform pg_temp.s48_as(co); perform jc_display_name_set('Cora');
  perform pg_temp.s48_as(ev); perform pg_temp.jc_test_role(ev, 'events');
  foreach s in array array[e1::text, e2::text] loop                       -- two event admins of event A
    perform pg_temp.s48_as(c1); tok := jc_event_admin_link_create(ev_a) ->> 'token';
    perform pg_temp.s48_as(s::uuid); perform jc_event_admin_accept(tok);
  end loop;
  foreach s in array array['cats:' || co, 'cats_vol:' || vo, 'pets:' || pa] loop
    perform pg_temp.s48_as(c1); tok := jc_module_admin_link_create(split_part(s, ':', 1)) ->> 'token';
    perform pg_temp.s48_as(split_part(s, ':', 2)::uuid); perform jc_module_admin_accept(tok);
  end loop;

  -- a station with people (the unnamed volunteer as feeder), so ME03a sees a filled station people list
  perform pg_temp.s48_as(co);
  a1 := (jc_cat_area_save(null, 'Souk', null) #>> '{areas,0,id}')::uuid;
  v := jc_cat_station_save(null, jsonb_build_object('area_id', a1, 'lat', 24.5301, 'lng', 54.4301, 'private', false));
  perform jc_cat_station_save((v #>> '{stations,0,id}')::uuid, jsonb_build_object('people', jsonb_build_array(
    jsonb_build_object('user_id', co, 'role', 'lead'), jsonb_build_object('user_id', vo, 'role', 'feeder'))));

  -- ---------- ME01 event admins list: email_masked per admin (row 1) ----------
  perform pg_temp.s48_as(c1);
  v := jc_event_admins_list(ev_a);
  if jsonb_array_length(v -> 'admins') <> 2 then raise exception 'FAIL ME01a admins: %', v; end if;
  select a into x from jsonb_array_elements(v -> 'admins') a where (a ->> 'user_id')::uuid = e1;
  if x ->> 'name' <> 'Omar' or x ->> 'email_masked' is distinct from m_e1 then
    raise exception 'FAIL ME01b named admin: %', x; end if;
  select a into x from jsonb_array_elements(v -> 'admins') a where (a ->> 'user_id')::uuid = e2;
  if x ->> 'email_masked' is distinct from m_e2 or x ->> 'name' <> x ->> 'email_masked' then
    raise exception 'FAIL ME01c unnamed admin: %', x; end if;
  if v::text like '%Omar.One%' or v::text like '%e2@s48%' then raise exception 'FAIL ME01d full email: %', v; end if;
  k := k + 4;

  -- ---------- ME02 Cats picker: email_masked per person, coordinators and community admins (row 2) ----------
  foreach s in array array[co::text, c1::text] loop
    perform pg_temp.s48_as(s::uuid);
    v := jc_cat_programme();
    if jsonb_array_length(v -> 'people') <> 2 then raise exception 'FAIL ME02a picker (%): %', s, v -> 'people'; end if;
    select p into x from jsonb_array_elements(v -> 'people') p where (p ->> 'user_id')::uuid = co;
    if x ->> 'name' <> 'Cora' or x ->> 'email_masked' is distinct from m_co then
      raise exception 'FAIL ME02b named person (%): %', s, x; end if;
    select p into x from jsonb_array_elements(v -> 'people') p where (p ->> 'user_id')::uuid = vo;
    if x ->> 'email_masked' is distinct from m_vo or x ->> 'name' <> x ->> 'email_masked' then
      raise exception 'FAIL ME02c unnamed person (%): %', s, x; end if;
    k := k + 3;
  end loop;

  -- ---------- ME03 no email for volunteers or residents; others can't read the event list (row 3) ----------
  perform pg_temp.s48_as(vo);
  v := jc_cat_programme();
  if v::text like '%@%' or v::text like '%email_masked%' or jsonb_array_length(v -> 'people') <> 0
     or jsonb_array_length(v #> '{stations,0,people}') <> 2
     or exists (select 1 from jsonb_array_elements(v #> '{stations,0,people}') p where p ? 'user_id' or p ? 'email_masked') then
    raise exception 'FAIL ME03a volunteer sees an email or id: %', v; end if;
  perform pg_temp.s48_as(r1);
  if pg_temp.s48_err('select jc_cat_programme()') is distinct from 'NOT_ADMIN' then raise exception 'FAIL ME03b resident reads the programme'; end if;
  foreach s in array array[pa::text, ev::text, e1::text, r1::text, co::text] loop
    perform pg_temp.s48_as(s::uuid);
    if pg_temp.s48_err(format('select jc_event_admins_list(%L)', ev_a)) is distinct from 'NOT_ADMIN' then
      raise exception 'FAIL ME03c % reads the event admins list', s; end if;
  end loop;
  k := k + 7;

  -- ---------- ME04 same signatures, every old key still there (row 4) ----------
  perform pg_temp.s48_as(c1);
  v := jc_event_admins_list(ev_a);
  if (select array_agg(key order by key) from jsonb_object_keys(v -> 'admins' -> 0) key)
     is distinct from array['building', 'email_masked', 'granted_at', 'name', 'number', 'type', 'user_id', 'village'] then
    raise exception 'FAIL ME04a admin keys: %', v -> 'admins' -> 0; end if;
  if (select array_agg(key order by key) from jsonb_object_keys(v) key) is distinct from array['admins', 'links'] then
    raise exception 'FAIL ME04b list keys: %', v; end if;
  v := jc_cat_programme();
  if (select array_agg(key order by key) from jsonb_object_keys(v -> 'people' -> 0) key)
     is distinct from array['email_masked', 'name', 'scope', 'user_id'] then
    raise exception 'FAIL ME04c picker keys: %', v -> 'people' -> 0; end if;
  if (select array_agg(key order by key) from jsonb_object_keys(v) key) is distinct from array['areas', 'can_edit', 'people', 'stations'] then
    raise exception 'FAIL ME04d programme keys: %', v; end if;
  execute 'reset role';
  if (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')->' || pg_get_function_result(p.oid)
                        || ' definer=' || p.prosecdef || ' vol=' || p.provolatile::text || ' ' || array_to_string(p.proconfig, ','), ' | ' order by p.proname)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('jc_cat_programme', 'jc_event_admins_list'))
     is distinct from 'jc_cat_programme()->jsonb definer=true vol=s search_path=public, pg_temp | '
                   || 'jc_event_admins_list(p_event uuid)->jsonb definer=true vol=v search_path=public, pg_temp' then
    raise exception 'FAIL ME04e signatures changed'; end if;
  if not has_function_privilege('authenticated', 'public.jc_event_admins_list(uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_cat_programme()', 'execute')
     or has_function_privilege('anon', 'public.jc_event_admins_list(uuid)', 'execute')
     or has_function_privilege('anon', 'public.jc_cat_programme()', 'execute') then
    raise exception 'FAIL ME04f grants changed'; end if;
  k := k + 6;

  perform set_config('request.jwt.claims', '', true);
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's48_masked_email_lists: % checks passed', k;
end
$t$;
