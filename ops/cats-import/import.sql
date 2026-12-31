-- CC-6: the one-time load of a cat programme's records, and its undo. Temporary functions only: this file changes nothing
-- by itself and leaves nothing behind in the database. cats-import.mjs adds the data (from a private folder) and sends it.
-- FOR: JubailCommons (qrpxfssdeeuzmsmlbtbu), never SignalPost. Not a migration: a migration file would be public.
-- Contract: docs/plans/CC-6-contract.md. The rules are those of jc_cat_area_save, jc_cat_station_save, jc_cat_save and
-- jc_cat_vet_add, which need a signed-in coordinator and so can't be called here. If one of them changes, change this too.
--
-- The data: { "areas": [row…], "stations": […], "cats": […], "vet_visits": […], "problems": ["…"] }. A row is its columns as
-- text (blank = null) and "line", its line in the file. "problems" is what the script already found wrong with the files.

create temp table ci_rows (file text, line int, r jsonb, id uuid default gen_random_uuid()) on commit drop;
create temp table ci_text (file text, col text, max int, lines boolean) on commit drop;       -- lines: may hold line breaks
create temp table ci_choice (file text, col text, allowed text[], needed boolean) on commit drop;
insert into ci_text values
  ('areas', 'name', 40, false),
  ('stations', 'area', 40, false), ('stations', 'landmark', 120, false), ('stations', 'access_notes', 400, true),
  ('cats', 'old_id', 40, false), ('cats', 'name', 40, false), ('cats', 'coat', 120, false), ('cats', 'area', 40, false),
  ('cats', 'status_source', 120, false), ('cats', 'sterilised_source', 120, false), ('cats', 'tnvr_place', 120, false),
  ('cats', 'story', 1000, true),
  ('vet_visits', 'clinic', 120, false), ('vet_visits', 'vaccine_name', 80, false), ('vet_visits', 'invoice_no', 60, false),
  ('vet_visits', 'note', 500, true);
insert into ci_choice values
  ('stations', 'private', '{yes,no}', true),
  ('cats', 'sex', '{female,male,unknown}', false),
  ('cats', 'life_stage', '{kitten,adult,senior,unknown}', false),
  ('cats', 'confirmed', '{yes,no}', false),
  ('cats', 'status', '{community,clinic,foster,adopted,transferred,missing,deceased,unknown}', false),
  ('cats', 'ear_tip', '{present,absent,unclear}', false),
  ('cats', 'ear_side', '{left,right}', false),
  ('cats', 'sterilised', '{yes,no,unknown}', false),
  ('cats', 'tnvr', '{none,needed,booked,captured,clinic,returned}', false),
  ('vet_visits', 'vaccine', '{rabies,core,other}', false),
  ('vet_visits', 'shared', '{yes,no}', false);

create or replace function pg_temp.ci_date(p text) returns date language plpgsql immutable as $f$
begin
  if p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then return null;
end $f$;

create or replace function pg_temp.ci_list(p text) returns text[] language sql stable as
$f$ select coalesce(array_agg(distinct x), '{}') from (select jc_clean_line(u) x from unnest(string_to_array(p, ';')) u) y where x is not null $f$;

-- Reads the data into ci_rows, cleaned as the app cleans it, and returns every problem in it, all files at once.
create or replace function pg_temp.cats_import_problems(p_comm text, p_in jsonb) returns text[] language plpgsql as $f$
declare v_today date; v_lat double precision; v_lng double precision; v_out text[];
begin
  select (now() at time zone tz)::date, map_lat, map_lng into v_today, v_lat, v_lng from jc_communities where id = p_comm;
  if not found then raise exception 'NO_COMMUNITY: there is no community with this id'; end if;
  delete from ci_rows where true;
  insert into ci_rows (file, line, r)
  select f, (x ->> 'line')::int, x - 'line'
    from unnest(array['areas', 'stations', 'cats', 'vet_visits']) f, jsonb_array_elements(coalesce(p_in -> f, '[]')) x;
  update ci_rows t set r = r || (select jsonb_object_agg(s.col, case when s.lines then jc_clean_text(t.r ->> s.col) else jc_clean_line(t.r ->> s.col) end)
                                   from ci_text s where s.file = t.file) where true;

  with p (file, line, msg) as (
    -- every file: lengths, fixed words, dates
    select t.file, t.line, format('%s is %s characters long, the most is %s', s.col, char_length(t.r ->> s.col), s.max)
      from ci_rows t join ci_text s using (file) where char_length(t.r ->> s.col) > s.max
    union all
    select t.file, t.line, format('%s says "%s": leave the cell blank when it is not known', s.col, t.r ->> s.col)
      from ci_rows t join ci_text s using (file) where lower(t.r ->> s.col) in ('n/a', 'na', '-', 'unknown')
    union all
    select t.file, t.line, format('%s is "%s", it must be one of: %s', c.col, t.r ->> c.col, array_to_string(c.allowed, ', '))
      from ci_rows t join ci_choice c using (file) where t.r ->> c.col <> all (c.allowed)
    union all
    select t.file, t.line, format('%s is blank, it must be one of: %s', c.col, array_to_string(c.allowed, ', '))
      from ci_rows t join ci_choice c using (file) where c.needed and t.r ->> c.col is null
    union all
    select t.file, t.line, format('%s is "%s", not a date like 2026-03-14', d.col, t.r ->> d.col)
      from ci_rows t join (values ('cats', 'status_on'), ('cats', 'tnvr_on'), ('vet_visits', 'visited_on'), ('vet_visits', 'next_due')) d (file, col) using (file)
     where t.r ->> d.col is not null and pg_temp.ci_date(t.r ->> d.col) is null
    union all
    select t.file, t.line, format('%s is before 2000 or in the future', d.col)
      from ci_rows t join (values ('cats', 'status_on'), ('cats', 'tnvr_on'), ('vet_visits', 'visited_on')) d (file, col) using (file)
     where pg_temp.ci_date(t.r ->> d.col) not between date '2000-01-01' and v_today
    -- areas
    union all
    select file, line, 'name is blank' from ci_rows where file = 'areas' and r ->> 'name' is null
    union all
    select file, line, format('the area "%s" is there twice', r ->> 'name')
      from (select *, row_number() over (partition by lower(r ->> 'name') order by line) n from ci_rows where file = 'areas' and r ->> 'name' is not null) x where n > 1
    -- stations
    union all
    select file, line, format('num is %s, it must be a whole number from 1 to 9999', coalesce('"' || (r ->> 'num') || '"', 'blank'))
      from ci_rows where file = 'stations' and coalesce(r ->> 'num', '') !~ '^[1-9]\d{0,3}$'
    union all
    select file, line, format('station number %s is there twice', r ->> 'num')
      from (select *, row_number() over (partition by r ->> 'num' order by line) n from ci_rows where file = 'stations' and r ->> 'num' is not null) x where n > 1
    union all
    select file, line, 'no map pin: lat or lng is blank'
      from ci_rows where file = 'stations' and (r ->> 'lat' is null or r ->> 'lng' is null)
    union all
    select file, line, 'lat or lng is not a number like 24.5401'
      from ci_rows where file = 'stations' and ((r ->> 'lat') !~ '^-?\d{1,3}(\.\d{1,15})?$' or (r ->> 'lng') !~ '^-?\d{1,3}(\.\d{1,15})?$')
    union all   -- tighter than the app, which takes any spot on earth: catches lat and lng the wrong way round
    select file, line, 'the pin is far from this community (are lat and lng the wrong way round?)'
      from ci_rows where file = 'stations' and (r ->> 'lat') ~ '^-?\d{1,3}(\.\d{1,15})?$' and (r ->> 'lng') ~ '^-?\d{1,3}(\.\d{1,15})?$'
       and greatest(abs((r ->> 'lat')::float8 - v_lat), abs((r ->> 'lng')::float8 - v_lng)) > 0.2
    -- a station and a cat: the area is one of areas.csv
    union all
    select file, line, case when r ->> 'area' is null then 'area is blank' else format('the area "%s" is not in areas.csv', r ->> 'area') end
      from ci_rows t where (file = 'stations' or (file = 'cats' and r ->> 'area' is not null))
       and not exists (select 1 from ci_rows a where a.file = 'areas' and a.r ->> 'name' = t.r ->> 'area')
    -- cats
    union all
    select file, line, 'name and coat are both blank: a cat needs one of them'
      from ci_rows where file = 'cats' and r ->> 'name' is null and r ->> 'coat' is null
    union all
    select file, line, format('old_id "%s" is there twice', r ->> 'old_id')
      from (select *, row_number() over (partition by lower(r ->> 'old_id') order by line) n from ci_rows where file = 'cats' and r ->> 'old_id' is not null) x where n > 1
    union all
    select file, line, format('station "%s" is not in stations.csv', r ->> 'station')
      from ci_rows t where file = 'cats' and r ->> 'station' is not null
       and not exists (select 1 from ci_rows s where s.file = 'stations' and s.r ->> 'num' = t.r ->> 'station')
    union all
    select t.file, t.line, format('station %s is in another area than the cat', t.r ->> 'station')
      from ci_rows t join ci_rows s on s.file = 'stations' and s.r ->> 'num' = t.r ->> 'station'
     where t.file = 'cats' and t.r ->> 'area' <> s.r ->> 'area'
    union all
    select file, line, 'ear_side is only for a cat whose ear_tip is present'
      from ci_rows where file = 'cats' and r ->> 'ear_side' is not null and r ->> 'ear_tip' is distinct from 'present'
    -- vet visits
    union all
    select file, line, format('%s is blank', c) from ci_rows, unnest(array['cats', 'visited_on', 'done']) c
     where file = 'vet_visits' and (case when c = 'visited_on' then r ->> c is null else cardinality(pg_temp.ci_list(r ->> c)) = 0 end)
    union all
    select file, line, format('no cat has the old_id "%s"', c) from ci_rows, unnest(pg_temp.ci_list(r ->> 'cats')) c
     where file = 'vet_visits' and not exists (select 1 from ci_rows k where k.file = 'cats' and k.r ->> 'old_id' = c)
    union all
    select file, line, 'more than 60 cats on one visit' from ci_rows where file = 'vet_visits' and cardinality(pg_temp.ci_list(r ->> 'cats')) > 60
    union all
    select file, line, format('done has "%s", which is not one of its words', d) from ci_rows, unnest(pg_temp.ci_list(r ->> 'done')) d
     where file = 'vet_visits' and d <> all ('{checkup,sterilisation,vaccination,deworming,parasites,treatment,surgery,microchip,other}')
    union all
    select file, line, 'vaccine must be filled when done has vaccination, and only then'
      from ci_rows where file = 'vet_visits' and (r ->> 'vaccine' is not null) <> ('vaccination' = any (pg_temp.ci_list(r ->> 'done')))
    union all
    select file, line, 'vaccine_name is only for a visit with a vaccine'
      from ci_rows where file = 'vet_visits' and r ->> 'vaccine_name' is not null and r ->> 'vaccine' is null
    union all
    select file, line, 'next_due must be after visited_on, at most 5 years later'
      from ci_rows where file = 'vet_visits' and (pg_temp.ci_date(r ->> 'next_due') <= pg_temp.ci_date(r ->> 'visited_on')
        or pg_temp.ci_date(r ->> 'next_due') > pg_temp.ci_date(r ->> 'visited_on') + interval '5 years')
    union all
    select file, line, 'doc_url is not a Google Drive or Google Docs link'
      from ci_rows where file = 'vet_visits' and (char_length(btrim(r ->> 'doc_url')) > 500 or btrim(r ->> 'doc_url')
        !~ '^https://(drive\.google\.com/(file/d/|open\?id=|drive/(u/[0-9]+/)?folders/)|docs\.google\.com/(document|spreadsheets|presentation)/d/)[^[:space:]<>"''\\]*$')
    union all
    select file, line, 'shared is yes, but there is no invoice_no or doc_url to share'
      from ci_rows where file = 'vet_visits' and r ->> 'shared' = 'yes' and r ->> 'invoice_no' is null and r ->> 'doc_url' is null
    -- how many the app allows
    union all
    select m.file, null, format('%s rows, the most is %s', count(*), m.most)
      from ci_rows join (values ('areas', 50), ('stations', 200), ('cats', 2000)) m (file, most) using (file) group by m.file, m.most having count(*) > m.most
  )
  select array_agg(coalesce(msg_out, '') order by o, line nulls first, msg_out) into v_out from (
    select array_position(array['areas', 'stations', 'cats', 'vet_visits'], file) o, line,
           file || '.csv' || coalesce(' line ' || line, '') || ': ' || msg as msg_out from p
    union all
    select 0, null, x from jsonb_array_elements_text(coalesce(p_in -> 'problems', '[]')) x) y;
  return coalesce(v_out, '{}');
end $f$;

create or replace function pg_temp.cats_import_counts(p_comm text) returns jsonb language sql stable as $f$
  select jsonb_build_object(
    'areas', (select count(*) from jc_cat_areas where community_id = p_comm),
    'stations', (select count(*) from jc_cat_stations where community_id = p_comm),
    'cats', (select count(*) from jc_cats where community_id = p_comm),
    'status_log', (select count(*) from jc_cat_status_log l join jc_cats k on k.id = l.cat_id where k.community_id = p_comm),
    'vet_visits', (select count(*) from jc_cat_vet_visits where community_id = p_comm),
    'vet_cats', (select count(*) from jc_cat_vet_cats c join jc_cat_vet_visits v on v.id = c.visit_id where v.community_id = p_comm)) $f$;

-- p_expect: how many of each were agreed, e.g. {"areas": 4, "stations": 20, "cats": 46, "vet_visits": 10}
create or replace function pg_temp.cats_import(p_comm text, p_in jsonb, p_expect jsonb) returns jsonb language plpgsql as $f$
declare v_mods jsonb; v_problems text[]; v_want jsonb; v_got jsonb; v_zero jsonb;
begin
  if p_comm = 'e2e' then raise exception 'TEST_COMMUNITY: real records never go into the test community'; end if;
  select modules into v_mods from jc_communities where id = p_comm for no key update;
  if not found then raise exception 'NO_COMMUNITY: there is no community with this id'; end if;
  if v_mods -> 'cats' ->> 'enabled' = 'true' then raise exception 'CATS_ON: Cats is switched on here, so people would see the records arrive'; end if;
  -- the locks the app's own functions take before they give out a number
  perform pg_advisory_xact_lock(hashtext(x), hashtext(p_comm)) from unnest(array['jc_cat_area', 'jc_cat_station_num', 'jc_cat_num']) x;
  v_got := pg_temp.cats_import_counts(p_comm);
  if exists (select 1 from jsonb_each_text(v_got) where value <> '0') then raise exception 'ALREADY_LOADED: this community has cat records: %', v_got; end if;

  v_problems := pg_temp.cats_import_problems(p_comm, p_in);
  if cardinality(v_problems) > 0 then
    raise exception E'PROBLEMS: % found, nothing was loaded\n%', cardinality(v_problems), array_to_string(v_problems, E'\n'); end if;

  insert into jc_cat_areas (id, community_id, name, created_at)
  select id, p_comm, r ->> 'name', now() from ci_rows where file = 'areas' order by line;

  insert into jc_cat_stations (id, community_id, num, area_id, lat, lng, private, landmark, access_notes, located_at, created_at, updated_at)
  select s.id, p_comm, (s.r ->> 'num')::int, a.id, (s.r ->> 'lat')::float8, (s.r ->> 'lng')::float8, s.r ->> 'private' = 'yes',
         s.r ->> 'landmark', s.r ->> 'access_notes', now(), now(), now()
    from ci_rows s join ci_rows a on a.file = 'areas' and a.r ->> 'name' = s.r ->> 'area' where s.file = 'stations';

  insert into jc_cats (id, community_id, num, old_id, name, coat, sex, life_stage, area_id, station_id, confirmed, status, status_on, status_source,
                       ear_tip, ear_side, sterilised, sterilised_source, tnvr, tnvr_on, tnvr_place, story, created_at, updated_at)
  select k.id, p_comm, row_number() over (order by k.line), k.r ->> 'old_id', k.r ->> 'name', k.r ->> 'coat',
         coalesce(k.r ->> 'sex', 'unknown'), coalesce(k.r ->> 'life_stage', 'unknown'),
         coalesce(a.id, sa.id), s.id,                                              -- no area but a station: the station's area
         coalesce(k.r ->> 'confirmed', 'no') = 'yes', coalesce(k.r ->> 'status', 'community'), (k.r ->> 'status_on')::date, k.r ->> 'status_source',
         coalesce(k.r ->> 'ear_tip', 'unclear'), k.r ->> 'ear_side', coalesce(k.r ->> 'sterilised', 'unknown'), k.r ->> 'sterilised_source',
         coalesce(k.r ->> 'tnvr', 'none'), (k.r ->> 'tnvr_on')::date, k.r ->> 'tnvr_place', k.r ->> 'story', now(), now()
    from ci_rows k
    left join ci_rows a on a.file = 'areas' and a.r ->> 'name' = k.r ->> 'area'
    left join ci_rows s on s.file = 'stations' and s.r ->> 'num' = k.r ->> 'station'
    left join ci_rows sa on sa.file = 'areas' and sa.r ->> 'name' = s.r ->> 'area'
   where k.file = 'cats';

  insert into jc_cat_status_log (cat_id, status, status_on, source, logged_at)
  select id, status, status_on, status_source, now() from jc_cats where community_id = p_comm;

  -- no account did this. The name is there because the app shows a visit with neither as "a former volunteer"
  insert into jc_cat_vet_visits (id, community_id, visited_on, clinic, done, vaccine, vaccine_name, next_due, invoice_no, doc_url, shared, note, logged_at, logged_name)
  select id, p_comm, (r ->> 'visited_on')::date, r ->> 'clinic', pg_temp.ci_list(r ->> 'done'), r ->> 'vaccine', r ->> 'vaccine_name', (r ->> 'next_due')::date,
         r ->> 'invoice_no', btrim(r ->> 'doc_url'), coalesce(r ->> 'shared', 'no') = 'yes', r ->> 'note', now(), 'Imported from the programme''s records'
    from ci_rows where file = 'vet_visits';
  insert into jc_cat_vet_cats (visit_id, cat_id)
  select v.id, k.id from ci_rows v cross join unnest(pg_temp.ci_list(v.r ->> 'cats')) c
    join ci_rows k on k.file = 'cats' and k.r ->> 'old_id' = c where v.file = 'vet_visits';

  -- what is in the tables = what is in the files = what was agreed
  select jsonb_build_object('areas', count(*) filter (where file = 'areas'), 'stations', count(*) filter (where file = 'stations'),
           'cats', count(*) filter (where file = 'cats'), 'status_log', count(*) filter (where file = 'cats'),
           'vet_visits', count(*) filter (where file = 'vet_visits'),
           'vet_cats', coalesce(sum(cardinality(pg_temp.ci_list(r ->> 'cats'))) filter (where file = 'vet_visits'), 0)) into v_want from ci_rows;
  v_got := pg_temp.cats_import_counts(p_comm);
  if v_got is distinct from v_want then raise exception 'COUNT_MISMATCH: in the files %, loaded %', v_want, v_got; end if;
  if (v_got - 'status_log' - 'vet_cats') is distinct from p_expect then raise exception 'COUNT_MISMATCH: agreed %, loaded %', p_expect, v_got; end if;

  if not v_mods ? 'cats' then
    update jc_communities set modules = modules || '{"cats": {"enabled": false}}' where id = p_comm;
  end if;
  v_got := v_got || jsonb_build_object('module_added', case when v_mods ? 'cats' then 0 else 1 end);
  perform jc_admin_log_add(p_comm, 'cat_import', v_got);
  return v_got;
end $f$;

-- Takes the whole import out again. Only while Cats is off and nobody has touched the records since: every row carries the
-- moment of the import (the transaction's now()), and so does its line in the admin log.
create or replace function pg_temp.cats_import_undo(p_comm text) returns jsonb language plpgsql as $f$
declare v_mods jsonb; l record; v_got jsonb; v_later text[];
begin
  select modules into v_mods from jc_communities where id = p_comm for no key update;
  if not found then raise exception 'NO_COMMUNITY: there is no community with this id'; end if;
  perform pg_advisory_xact_lock(hashtext(x), hashtext(p_comm)) from unnest(array['jc_cat_area', 'jc_cat_station_num', 'jc_cat_num', 'jc_cat_merge']) x;
  select id, action, at, target into l from jc_admin_log
   where community_id = p_comm and action in ('cat_import', 'cat_import_undo') order by id desc limit 1;
  if l.action is distinct from 'cat_import' then raise exception 'NOTHING_TO_UNDO: no import is in place here'; end if;
  if v_mods -> 'cats' ->> 'enabled' = 'true' then raise exception 'CATS_ON: Cats is switched on here. Switch it off first'; end if;

  select array_agg(n || ' ' || what) into v_later from (
    select count(*) n, 'areas, stations, cats or vet visits added or changed' what from (
      select 1 from jc_cat_areas where community_id = p_comm and (created_at <> l.at or archived_at is not null)
      union all select 1 from jc_cat_stations where community_id = p_comm and (created_at <> l.at or updated_at <> l.at)
      union all select 1 from jc_cats where community_id = p_comm and (created_at <> l.at or updated_at <> l.at or merged_into is not null)
      union all select 1 from jc_cat_status_log s join jc_cats k on k.id = s.cat_id where k.community_id = p_comm and s.logged_at <> l.at
      union all select 1 from jc_cat_vet_visits where community_id = p_comm and (logged_at <> l.at or hidden_at is not null)) a
    union all select count(*), 'changes in the admin log' from jc_admin_log where community_id = p_comm and id > l.id and action like 'cat\_%' and action not like 'cat\_protocol\_%'
    union all select count(*), 'feeding visits' from jc_cat_visits where community_id = p_comm
    union all select count(*), 'sightings' from jc_cat_sightings where community_id = p_comm
    union all select count(*), 'road incidents' from jc_cat_incidents where community_id = p_comm
    union all select count(*), 'merges' from jc_cat_merges where community_id = p_comm
    union all select count(*), 'cat photos' from jc_pet_photos where community_id = p_comm and cat_id is not null
    union all select count(*), 'stray reports tied to a cat' from jc_stray_reports where community_id = p_comm and cat_id is not null
    union all select count(*), 'people on stations' from jc_cat_station_people p join jc_cat_stations s on s.id = p.station_id where s.community_id = p_comm
    union all select count(*), 'station moves' from jc_cat_station_moves m join jc_cat_stations s on s.id = m.station_id where s.community_id = p_comm) x where n > 0;
  if v_later is not null then raise exception 'LATER_WORK: the records were used since the import, so nothing was removed: %', array_to_string(v_later, ', '); end if;

  v_got := pg_temp.cats_import_counts(p_comm);
  if v_got is distinct from (l.target - 'module_added') then raise exception 'LATER_WORK: % were loaded, % are there now', l.target - 'module_added', v_got; end if;
  delete from jc_cat_vet_cats where visit_id in (select id from jc_cat_vet_visits where community_id = p_comm);
  delete from jc_cat_vet_visits where community_id = p_comm;
  delete from jc_cat_status_log where cat_id in (select id from jc_cats where community_id = p_comm);
  delete from jc_cats where community_id = p_comm;
  delete from jc_cat_stations where community_id = p_comm;
  delete from jc_cat_areas where community_id = p_comm;
  if l.target -> 'module_added' = '1' then
    update jc_communities set modules = modules - 'cats' where id = p_comm and modules -> 'cats' = '{"enabled": false}';
  end if;
  perform jc_admin_log_add(p_comm, 'cat_import_undo', v_got);
  return v_got;
end $f$;
