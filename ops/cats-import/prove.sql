-- CC-6: proves an import on the rehearsal copy, never on live: load, read it back as the app does, refuse a second load, undo.
-- Used twice: by tests/sql/probes/cats_import_after.sql with made-up records, by cats-import.mjs rehearse with the real ones.
-- Needs import.sql before it. Every failure starts with FAIL; a value from the data is never in the messages written here.

create or replace function pg_temp.ci_as(u uuid) returns void language sql as
$f$ select set_config('request.jwt.claims', coalesce(json_build_object('sub', u, 'role', 'authenticated')::text, '{}'), true) $f$;

-- 'no error' and not null: null would slip through every "not like" below
create or replace function pg_temp.ci_err(q text) returns text language plpgsql as
$f$ begin execute q; return 'no error'; exception when others then return sqlerrm; end $f$;

-- a fingerprint of the cat records and switches of one community, or of all the others
create or replace function pg_temp.ci_state(p_comm text, p_others boolean) returns text language plpgsql as $f$
declare t text; v text; v_all text := '';
begin
  foreach t in array array['jc_cat_areas', 'jc_cat_stations', 'jc_cats', 'jc_cat_vet_visits', 'jc_cat_visits', 'jc_cat_sightings', 'jc_cat_incidents',
                           'jc_cat_protocols', 'jc_pet_photos'] loop
    execute format('select coalesce(string_agg(x::text, chr(10) order by x::text), '''') from %I x where (community_id = $1) <> $2', t) into v using p_comm, p_others;
    v_all := v_all || t || v;
  end loop;
  select v_all || coalesce(string_agg(l::text, chr(10) order by l::text), '') into v_all
    from jc_cat_status_log l join jc_cats k on k.id = l.cat_id where (k.community_id = p_comm) <> p_others;
  select v_all || coalesce(string_agg(l::text, chr(10) order by l::text), '') into v_all
    from jc_cat_vet_cats l join jc_cats k on k.id = l.cat_id where (k.community_id = p_comm) <> p_others;
  select v_all || coalesce(string_agg(c.id || c.modules::text, chr(10) order by c.id), '') into v_all from jc_communities c where (c.id = p_comm) <> p_others;
  return md5(v_all);
end $f$;

create or replace function pg_temp.cats_import_prove(p_comm text, p_in jsonb, p_expect jsonb, p_sample boolean) returns jsonb language plpgsql as $f$
declare
  u_res uuid := '00000000-0000-4000-8000-0000000cc601'; u_co uuid := '00000000-0000-4000-8000-0000000cc602';
  v_before text; v_others text; v_got jsonb; v_res jsonb; v_prog jsonb; v_reg jsonb; v_act jsonb; v_mods jsonb; v_priv int; s record; x jsonb;
begin
  select modules into v_mods from jc_communities where id = p_comm;
  v_before := pg_temp.ci_state(p_comm, false); v_others := pg_temp.ci_state(p_comm, true);

  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', 'e2e', p_in, p_expect)) not like 'TEST_COMMUNITY%' then raise exception 'FAIL the test community was not refused'; end if;
  v_got := pg_temp.cats_import(p_comm, p_in, p_expect);
  if (pg_temp.cats_import_counts(p_comm) - 'status_log' - 'vet_cats') is distinct from p_expect then raise exception 'FAIL the counts'; end if;
  if pg_temp.ci_state(p_comm, true) <> v_others then raise exception 'FAIL another community changed'; end if;
  if exists (select 1 from jc_cats k where community_id = p_comm and (select count(*) from jc_cat_status_log l where l.cat_id = k.id and l.status = k.status) <> 1)
     or (select max(num) from jc_cats where community_id = p_comm) <> (p_expect ->> 'cats')::int then raise exception 'FAIL a cat without its first status, or its number'; end if;

  -- the admin log: one line, only numbers, nobody's name
  select target into x from jc_admin_log where community_id = p_comm and action = 'cat_import' and actor is null order by id desc limit 1;
  if x is distinct from v_got or exists (select 1 from jsonb_each(x) where jsonb_typeof(value) <> 'number') then raise exception 'FAIL the admin log is not counts only'; end if;

  -- Cats is off, and every other switch is as it was
  if (select modules -> 'cats' ->> 'enabled' from jc_communities where id = p_comm) is distinct from 'false'
     or (select modules - 'cats' from jc_communities where id = p_comm) is distinct from v_mods - 'cats' then raise exception 'FAIL Cats is not off, or another switch moved'; end if;
  insert into auth.users (id, email) values (u_res, 'resident@cc6.test'), (u_co, 'coordinator@cc6.test');
  insert into jc_accounts (user_id, community_id) values (u_res, p_comm), (u_co, p_comm);
  insert into jc_module_admins (user_id, community_id, scope) values (u_co, p_comm, 'cats');
  execute 'grant execute on function pg_temp.ci_as(uuid), pg_temp.ci_err(text) to authenticated';
  execute 'set local role authenticated'; perform pg_temp.ci_as(u_res);
  if pg_temp.ci_err('select jc_cats_public()') is distinct from 'MODULE_OFF' or pg_temp.ci_err('select jc_cat_places()') is distinct from 'MODULE_OFF' then
    raise exception 'FAIL a resident can read the records while Cats is off'; end if;

  -- what everyone would read once it is switched on (only here, on the copy)
  execute 'reset role'; update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'true') where id = p_comm;
  execute 'set local role authenticated'; perform pg_temp.ci_as(u_res);
  v_res := jsonb_build_object('cats', jc_cats_public() -> 'cats', 'places', jc_cat_places(), 'incidents', jc_cat_incidents_public(null), 'pages', jc_cat_protocols_public());
  foreach x in array array['"jc_cat_programme()"', '"jc_cat_register()"', '"jc_cat_activity(null, null, null, null, null)"', '"jc_cat_map_points(null)"', '"jc_cat_incident_points(null)"']::jsonb[] loop
    if pg_temp.ci_err('select ' || (x #>> '{}')) is distinct from 'NOT_ADMIN' then raise exception 'FAIL a resident can call %', x; end if;
  end loop;
  perform pg_temp.ci_as(u_co);
  v_prog := jc_cat_programme(); v_reg := jc_cat_register(); v_act := jc_cat_activity(null, null, 'vet', null, null);
  execute 'reset role'; perform pg_temp.ci_as(null);

  select count(*) into v_priv from jsonb_array_elements(p_in -> 'stations') y where y ->> 'private' = 'yes';
  if (select count(*) from jc_cat_stations t join jsonb_array_elements(p_in -> 'stations') y on y ->> 'num' = t.num::text and (y ->> 'private' = 'yes') = t.private
       where t.community_id = p_comm) <> (p_expect ->> 'stations')::int then raise exception 'FAIL private in the file and in the table differ'; end if;
  if jsonb_array_length(v_res -> 'cats') is distinct from (p_expect ->> 'cats')::int
     or jsonb_array_length(v_res #> '{places,stations}') is distinct from (p_expect ->> 'stations')::int - v_priv then raise exception 'FAIL what a resident reads: wrong number of cats or stations'; end if;
  for s in select * from jc_cat_stations where community_id = p_comm and private loop
    if strpos(v_res::text, s.id::text) > 0 or v_res::text ~ (replace(s.lat::text, '.', '\.') || '(?!\d)') or v_res::text ~ (replace(s.lng::text, '.', '\.') || '(?!\d)')
       or strpos(v_res::text, trim('"' from to_jsonb(s.landmark)::text)) > 0 or strpos(v_res::text, trim('"' from to_jsonb(s.access_notes)::text)) > 0 then
      raise exception 'FAIL private station % reaches a resident', s.num; end if;
  end loop;
  -- a cat tells a resident its area at most: exactly these keys, so never its station or where a fact came from
  if exists (select 1 from jsonb_array_elements(v_res -> 'cats') c, jsonb_object_keys(c) k
              where k <> all (array['id', 'code', 'name', 'sex', 'life_stage', 'coat', 'confirmed', 'story', 'status', 'ear_tip', 'sterilised', 'area', 'photos', 'vaccinated', 'invoices'])) then
    raise exception 'FAIL a resident reads more of a cat than they should'; end if;

  -- the programme reads everything, with nobody as its author
  if jsonb_array_length(v_prog -> 'stations') is distinct from (p_expect ->> 'stations')::int or jsonb_array_length(v_reg -> 'cats') is distinct from (p_expect ->> 'cats')::int
     or (select count(*) from jsonb_array_elements(v_prog -> 'stations') y where y -> 'private' = 'true') <> v_priv
     or jsonb_array_length(v_act -> 'items') is distinct from least((p_expect ->> 'vet_visits')::int, 50)
     or exists (select 1 from jsonb_array_elements(v_act -> 'items') y where y -> 'former' is distinct from 'false' or y ->> 'by' is distinct from 'the programme''s records') then
    raise exception 'FAIL what the programme reads'; end if;
  if p_sample then      -- rehearse.sh passes on lines that start with TIME
    -- the same 3 cats and 3 stations in both views; one of the stations is private, a stand-in pin if there is one
    raise notice 'TIME sample: % stations, % of them private', p_expect ->> 'stations', v_priv;
    for s in select id::text, 'cat ' || num as what from jc_cats where community_id = p_comm and num <= 3 order by num loop
      raise notice 'TIME sample, %, the programme: %', s.what, (select c from jsonb_array_elements(v_reg -> 'cats') c where c ->> 'id' = s.id);
      raise notice 'TIME sample, %, a resident: %', s.what, coalesce((select c from jsonb_array_elements(v_res -> 'cats') c where c ->> 'id' = s.id)::text, 'NOT SHOWN');
    end loop;
    for s in select id::text, 'station ' || num as what from (select *, row_number() over (partition by private order by access_notes like 'PLACEHOLDER PIN%' desc nulls last, num) as n
               from jc_cat_stations where community_id = p_comm) t where n <= case when private then 1 else 2 end order by private desc, num loop
      raise notice 'TIME sample, %, the programme: %', s.what, (select c from jsonb_array_elements(v_prog -> 'stations') c where c ->> 'id' = s.id);
      raise notice 'TIME sample, %, a resident: %', s.what, coalesce((select c from jsonb_array_elements(v_res #> '{places,stations}') c where c ->> 'id' = s.id)::text, 'NOT SHOWN');
    end loop;
  end if;

  -- while Cats is on: neither again nor undone. Off again: still not twice
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', p_comm, p_in, p_expect)) not like 'CATS_ON%'
     or pg_temp.ci_err(format('select pg_temp.cats_import_undo(%L)', p_comm)) not like 'CATS_ON%' then raise exception 'FAIL loaded or undone while Cats is on'; end if;
  update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'false') where id = p_comm;
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', p_comm, p_in, p_expect)) not like 'ALREADY_LOADED%' then raise exception 'FAIL loaded twice'; end if;

  if pg_temp.cats_import_undo(p_comm) is distinct from v_got - 'module_added' then raise exception 'FAIL the undo counts'; end if;
  if pg_temp.ci_state(p_comm, false) <> v_before or pg_temp.ci_state(p_comm, true) <> v_others then raise exception 'FAIL not as it was before the import'; end if;
  if pg_temp.ci_err(format('select pg_temp.cats_import_undo(%L)', p_comm)) not like 'NOTHING_TO_UNDO%' then raise exception 'FAIL undone twice'; end if;
  delete from auth.users where id in (u_res, u_co);
  return v_got;
end $f$;
