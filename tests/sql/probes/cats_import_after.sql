-- CC-6: the import of a cat programme's records, with made-up ones (the real ones are never in this repo).
--   tests/sql/rehearse.sh --before ops/cats-import/import.sql --before ops/cats-import/prove.sql --after tests/sql/probes/cats_import_after.sql
-- Contract: docs/plans/CC-6-contract.md. One check per line of CI01 to CI06.
do $t$
declare
  c text := 'testvillecats'; o text := 'testvillecatsb'; n int := 0; v jsonb; msg text; s text; st text; act text;
  want jsonb := '{"areas": 2, "stations": 3, "cats": 5, "vet_visits": 2}';
  u uuid := '00000000-0000-4000-8000-0000000cc611';
  good jsonb := $j${
    "areas": [{"line": 2, "name": " North  "}, {"line": 3, "name": "South"}],
    "stations": [
      {"line": 2, "num": "3", "area": "North", "lat": "24.5301", "lng": "54.4301", "private": "no", "landmark": "By the made-up tree"},
      {"line": 3, "num": "7", "area": "South", "lat": "24.5411", "lng": "54.4411", "private": "yes", "landmark": "A made-up garden", "access_notes": "Ring first\nThen wait"},
      {"line": 5, "num": "12", "area": "South", "lat": "24.5522", "lng": "54.4522", "private": "yes"}],
    "cats": [
      {"line": 2, "old_id": "T-1", "name": "Teapot", "coat": "tartan", "sex": "female", "area": "North", "station": "3", "confirmed": "yes",
       "ear_tip": "present", "ear_side": "left", "tnvr": "returned", "tnvr_on": "2026-02-10", "story": "Naps a lot"},
      {"line": 3, "old_id": "T-2", "coat": "black", "station": "7", "status": "missing", "status_on": "2026-03-01", "status_source": "a made-up note"},
      {"line": 4, "old_id": "T-3", "name": "Kettle", "area": "South"},
      {"line": 5, "name": "Sau\u200bcer", "area": "South", "station": "12"},
      {"line": 6, "old_id": "T-5", "name": "Spoon"}],
    "vet_visits": [
      {"line": 2, "cats": "T-1; T-2;T-1", "visited_on": "2026-02-10", "done": "sterilisation;vaccination", "vaccine": "rabies", "next_due": "2027-02-10", "clinic": "Made-up Vet"},
      {"line": 3, "cats": "T-3", "visited_on": "2026-04-01", "done": "deworming", "shared": "yes", "invoice_no": "INV-1"}]}$j$;
  bad jsonb := $j${
    "problems": ["areas.csv: planted by the script"],
    "areas": [{"line": 2, "name": "North"}, {"line": 3, "name": "north"}, {"line": 4}],
    "stations": [
      {"line": 2, "num": "1", "area": "North", "private": "yes"},
      {"line": 3, "num": "1", "area": "West", "lat": "54.43", "lng": "24.53", "private": "maybe"},
      {"line": 4, "num": "0", "area": "North", "lat": "24,53", "lng": "54.43"}],
    "cats": [
      {"line": 2, "old_id": "B-1", "sex": "Female", "area": "Nowhere"},
      {"line": 3, "old_id": "b-1", "name": "N/A", "status_on": "01/02/2026", "ear_side": "left"},
      {"line": 4, "old_id": "B-3", "name": "Fork", "station": "99", "tnvr_on": "2999-01-01"},
      {"line": 5, "old_id": "B-4", "name": "A name that is much longer than forty characters"}],
    "vet_visits": [
      {"line": 2, "cats": "B-3;NOBODY", "visited_on": "2026-02-30", "done": "haircut"},
      {"line": 3, "cats": "B-3", "visited_on": "2026-02-10", "done": "vaccination", "next_due": "2026-02-10", "doc_url": "http://example.com/x"},
      {"line": 4, "visited_on": "2026-02-10", "done": "checkup", "vaccine_name": "Something", "shared": "yes"}]}$j$;
begin
  insert into auth.users (id, email) values (u, 'coordinator@cc6b.test');
  insert into jc_communities (id, name_en, map_lat, map_lng) values (c, 'Testville Cats', 24.53, 54.43);
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values (o, 'Testville Cats B', 24.53, 54.43, '{"cats": {"enabled": true}}');
  if (select modules ? 'cats' from jc_communities where id = c) then raise exception 'FAIL CI00 a new community has the Cats switch already'; end if;
  insert into jc_cat_areas (community_id, name) values (o, 'Elsewhere');
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) select o, 1, id, 24.5, 54.4 from jc_cat_areas where community_id = o;
  insert into jc_cats (community_id, num, name) values (o, 1, 'Neighbour');
  insert into jc_cat_status_log (cat_id, status) select id, status from jc_cats where community_id = o;

  -- ---------- CI01 the whole way: load, both views, never twice, undo ----------
  v := pg_temp.cats_import_prove(c, good, want, false);
  if v <> '{"areas": 2, "stations": 3, "cats": 5, "status_log": 5, "vet_visits": 2, "vet_cats": 3, "module_added": 1}' then raise exception 'FAIL CI01 counts: %', v; end if;
  n := n + 1;

  -- ---------- CI02 bad files: every problem in all four files at once, nothing loaded ----------
  st := pg_temp.ci_state(c, false);
  msg := pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', c, bad, want));
  foreach s in array array['planted by the script', 'areas.csv line 3: the area "north" is there twice', 'areas.csv line 4: name is blank',
      'stations.csv line 2: no map pin', 'stations.csv line 3: station number 1 is there twice', 'stations.csv line 3: the area "West" is not in areas.csv',
      'stations.csv line 3: the pin is far', 'stations.csv line 3: private is "maybe"', 'stations.csv line 4: num is "0"', 'stations.csv line 4: lat or lng is not a number',
      'stations.csv line 4: private is blank', 'cats.csv line 2: name and coat are both blank', 'cats.csv line 2: sex is "Female"', 'cats.csv line 2: the area "Nowhere"',
      'cats.csv line 3: old_id "b-1" is there twice', 'cats.csv line 3: name says "N/A"', 'cats.csv line 3: status_on is "01/02/2026"', 'cats.csv line 3: ear_side',
      'cats.csv line 4: station "99"', 'cats.csv line 4: tnvr_on is before 2000 or in the future', 'cats.csv line 5: name is 48 characters',
      'vet_visits.csv line 2: no cat has the old_id "NOBODY"', 'vet_visits.csv line 2: visited_on is "2026-02-30"', 'vet_visits.csv line 2: done has "haircut"',
      'vet_visits.csv line 3: vaccine must be filled', 'vet_visits.csv line 3: next_due', 'vet_visits.csv line 3: doc_url',
      'vet_visits.csv line 4: cats is blank', 'vet_visits.csv line 4: vaccine_name', 'vet_visits.csv line 4: shared is yes'] loop
    if strpos(coalesce(msg, ''), s) = 0 then raise exception 'FAIL CI02 not reported: % in %', s, msg; end if;
    n := n + 1;
  end loop;
  if msg not like 'PROBLEMS: 30 found, nothing was loaded%' then raise exception 'FAIL CI02 the number of problems: %', msg; end if;
  -- a cat in one area with its station in another
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', c, jsonb_set(good, '{cats,0,area}', '"South"'), want))
       not like E'PROBLEMS: 1 found%\ncats.csv line 2: station 3 is in another area than the cat' then raise exception 'FAIL CI02 area and station disagree'; end if;
  if pg_temp.ci_state(c, false) <> st then raise exception 'FAIL CI02 something was loaded'; end if;
  n := n + 3;

  -- ---------- CI03 the counts: not what was agreed, or a row that never arrived → nothing stays ----------
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', c, good, want || '{"cats": 6}')) not like 'COUNT_MISMATCH: agreed%' then raise exception 'FAIL CI03 not the agreed number'; end if;
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, null)', c, good)) not like 'COUNT_MISMATCH: agreed%' then raise exception 'FAIL CI03 no agreed number'; end if;
  create function pg_temp.ci_swallow() returns trigger language plpgsql as 'begin return case when new.status = ''missing'' then null else new end; end';
  create trigger ci_swallow before insert on jc_cat_status_log for each row execute function pg_temp.ci_swallow();
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', c, good, want)) not like 'COUNT_MISMATCH: in the files%' then raise exception 'FAIL CI03 a lost row was not noticed'; end if;
  drop trigger ci_swallow on jc_cat_status_log;
  if pg_temp.ci_state(c, false) <> st then raise exception 'FAIL CI03 something stayed'; end if;
  if pg_temp.ci_err(format('select pg_temp.cats_import(%L, %L, %L)', 'nosuchplace', good, want)) not like 'NO_COMMUNITY%'
     or pg_temp.ci_err(format('select pg_temp.cats_import(null, %L, %L)', good, want)) not like 'NO_COMMUNITY%' then raise exception 'FAIL CI03 no community named'; end if;
  n := n + 5;

  -- ---------- CI04 what lands in the tables: numbers in file order, cleaned text, defaults ----------
  perform pg_temp.cats_import(c, good, want);
  select jsonb_agg(concat_ws('|', k.num, k.old_id, k.name, a.name, s.num, k.confirmed, k.status, k.sex, k.ear_side, k.created_by) order by k.num) into v
    from jc_cats k left join jc_cat_areas a on a.id = k.area_id left join jc_cat_stations s on s.id = k.station_id where k.community_id = c;
  if v <> '["1|T-1|Teapot|North|3|t|community|female|left", "2|T-2|South|7|f|missing|unknown", "3|T-3|Kettle|South|f|community|unknown", "4|Saucer|South|12|f|community|unknown", "5|T-5|Spoon|f|community|unknown"]' then
    raise exception 'FAIL CI04 cats: %', v; end if;
  if (select access_notes from jc_cat_stations where community_id = c and num = 7) <> E'Ring first\nThen wait' then raise exception 'FAIL CI04 line breaks in the notes'; end if;
  if not exists (select 1 from jc_cat_status_log l join jc_cats k on k.id = l.cat_id where k.community_id = c and l.status = 'missing' and l.status_on = '2026-03-01' and l.source = 'a made-up note') then
    raise exception 'FAIL CI04 the first status'; end if;
  n := n + 3;

  -- ---------- CI05 the undo refuses once anything was done with the records, and then removes nothing ----------
  -- the import was yesterday (everything in this test shares one now())
  update jc_admin_log set at = now() - interval '1 day' where community_id = c;
  update jc_cat_areas set created_at = now() - interval '1 day' where community_id = c;
  update jc_cat_stations set created_at = now() - interval '1 day', updated_at = now() - interval '1 day', located_at = now() - interval '1 day' where community_id = c;
  update jc_cats set created_at = now() - interval '1 day', updated_at = now() - interval '1 day' where community_id = c;
  update jc_cat_status_log set logged_at = now() - interval '1 day' where cat_id in (select id from jc_cats where community_id = c);
  update jc_cat_vet_visits set logged_at = now() - interval '1 day' where community_id = c;
  insert into jc_accounts (user_id, community_id) values (u, c);
  insert into jc_module_admins (user_id, community_id, scope) values (u, c, 'cats');
  grant execute on function pg_temp.ci_as(uuid) to authenticated;
  foreach act in array array[
      format('select jc_cat_station_save(%L, %L)', (select id from jc_cat_stations where community_id = c and num = 7), '{"lat": 24.5412, "lng": 54.4412}'),
      format('select jc_cat_save(%L, %L)', (select id from jc_cats where community_id = c and num = 1), '{"confirmed": false}'),
      format('select jc_cat_area_save(%L, %L, null)', (select id from jc_cat_areas where community_id = c and name = 'North'), 'North Side'),
      'select jc_cat_save(null, ''{"name": "Newcomer"}'')',
      format('select jc_cat_sighting_add(%L)', jsonb_build_object('cat_id', (select id from jc_cats where community_id = c and num = 1),
             'station_id', (select id from jc_cat_stations where community_id = c and num = 3))),
      format('select jc_cat_visit_add(%L, %L)', (select id from jc_cat_stations where community_id = c and num = 3), '{"food": true}'),
      format('select jc_cat_photo_begin(%L, %L)', (select id from jc_cats where community_id = c and num = 1), 'jpg')] loop
    begin
      update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'true') where id = c;
      set local role authenticated; perform pg_temp.ci_as(u);
      execute act;
      reset role; perform pg_temp.ci_as(null);
      update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'false') where id = c;
      st := pg_temp.ci_state(c, false);
      msg := pg_temp.ci_err(format('select pg_temp.cats_import_undo(%L)', c));
      if msg not like 'LATER_WORK%' then raise exception 'FAIL CI05 after "%": %', left(act, 30), msg; end if;
      if pg_temp.ci_state(c, false) <> st then raise exception 'FAIL CI05 a refused undo removed something'; end if;
      raise exception 'CI05 ok';                                       -- takes this one step back
    exception when others then if sqlerrm <> 'CI05 ok' then raise; end if;
    end;
    n := n + 1;
  end loop;

  -- a change by hand in the database leaves no line in the admin log: the row's own time gives it away
  begin
    update jc_cat_stations set lat = 24.5413, updated_at = now() where community_id = c and num = 7;
    if pg_temp.ci_err(format('select pg_temp.cats_import_undo(%L)', c)) not like 'LATER_WORK%' then raise exception 'FAIL CI05 a change by hand'; end if;
    raise exception 'CI05 ok';
  exception when others then if sqlerrm <> 'CI05 ok' then raise; end if;
  end;
  n := n + 1;

  -- ---------- CI06 untouched, a day later: undone, and it can be loaded again ----------
  perform pg_temp.cats_import_undo(c);
  if exists (select 1 from jsonb_each_text(pg_temp.cats_import_counts(c)) where value <> '0') or (select modules ? 'cats' from jc_communities where id = c) then
    raise exception 'FAIL CI06 something is left'; end if;
  -- a switch that was there before the import stays after the undo
  update jc_communities set modules = modules || '{"cats": {"enabled": false}}' where id = c;
  if pg_temp.cats_import(c, good, want) -> 'module_added' <> '0' then raise exception 'FAIL CI06 again'; end if;
  perform pg_temp.cats_import_undo(c);
  if not (select modules ? 'cats' from jc_communities where id = c) then raise exception 'FAIL CI06 the switch went'; end if;
  n := n + 3;

  perform set_config('jc_test.checks', n::text, true);
end
$t$;
