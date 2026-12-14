-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- PV2a — Pets profile v2, the database half (plan docs/plans/PV2-plan.md §3; contract docs/plans/PV2a-contract.md).
-- Pet data only: no new personal data and no new audience (the new keys reach exactly who reads a pet card today).
--
-- jc_pets + 10 columns, all optional (nullable or defaulted, so every existing row is valid at once):
--   breed          text 1–40                         free text (cleaned with jc_clean_line on save)
--   sex            female | male | unknown           = jc_cats.sex (default unknown)
--   sterilised     yes | no | unknown                = jc_cats.sterilised (default unknown); shown as Neutered / Spayed
--   birth_year     1990–2100                         "about N years old" stores the year only (counts up by itself)
--   birth_month    1–12, needs birth_year
--   birth_day      1–31, needs birth_month, a real date. birth_day null = an "about" / partial age; set = a birthday
--   size           small | medium | large            dog and cat only (CHECK with species)
--   prompts        jsonb array, ≤ 2 of {"k","t"}     k in known_for / fav_spot / anything_for (distinct), t 1–80 chars
--   good_to_know   text[] ⊆ 6 keys                   Wanderer stays the existing `wanderer` boolean
--   personality    text[] ⊆ 16 keys, ≤ 4             which badges fit which species is an app rule (PV2c), not here
-- jc_pet_prompts_ok(jsonb)   NEW internal, immutable: the prompts CHECK. No grants (default privileges revoke).
-- jc_pet_save(p_pet, p_fields)  body replaced from live: accepts the 10 new keys. SAME SIGNATURE (cached pages call
--                            it). Each key is applied only when present, so an old app's 5-key save changes nothing new.
--                            Arrays de-duplicated; a species change to bird / rabbit / other clears size; a birth date
--                            later than today (community time zone) is refused; every bad value → BAD_FIELDS.
-- jc_pet_card(p_pet, p_viewer_home)  body replaced from live: + the 10 keys. Same signature, same audience.
--
-- Rollback, in this order: 1. `create or replace` jc_pet_save with the body from 20261104000000_s4_pets.sql and
-- jc_pet_card with the body from 20261119140000_pets_admin_missing.sql (the new columns' data is lost in step 2); 2. alter table jc_pets drop constraint jc_pets_pv2_* (7), drop column
-- breed, sex, sterilised, birth_year, birth_month, birth_day, size, prompts, good_to_know, personality;
-- 3. drop function jc_pet_prompts_ok(jsonb).

set local lock_timeout = '5s';

-- ---------- 1. the prompts check (immutable: used by a CHECK constraint) ----------
create function public.jc_pet_prompts_ok(p jsonb) returns boolean
language sql immutable set search_path = public, pg_temp
as $$
  select case when p is null or jsonb_typeof(p) <> 'array' then false
              when jsonb_array_length(p) > 2 then false
              else not exists (
                     select 1 from jsonb_array_elements(p) e
                      -- CASE, not OR: jsonb_object_keys raises on a scalar, and OR has no promised order (db review M1)
                      where case when jsonb_typeof(e) <> 'object' then true
                                 else (select count(*) from jsonb_object_keys(e)) <> 2
                                      or jsonb_typeof(e -> 'k') is distinct from 'string'
                                      or jsonb_typeof(e -> 't') is distinct from 'string'
                                      or e ->> 'k' not in ('known_for', 'fav_spot', 'anything_for')
                                      or char_length(e ->> 't') not between 1 and 80 end)
                   and (select count(distinct e ->> 'k') from jsonb_array_elements(p) e) = jsonb_array_length(p)
         end
$$;
revoke all on function public.jc_pet_prompts_ok(jsonb) from public, anon, authenticated;

-- ---------- 2. columns + checks ----------
alter table public.jc_pets
  add column breed        text,
  add column sex          text not null default 'unknown',
  add column sterilised   text not null default 'unknown',
  add column birth_year   smallint,
  add column birth_month  smallint,
  add column birth_day    smallint,
  add column size         text,
  add column prompts      jsonb not null default '[]',
  add column good_to_know text[] not null default '{}',
  add column personality  text[] not null default '{}';

alter table public.jc_pets
  add constraint jc_pets_pv2_breed check (breed is null or char_length(breed) between 1 and 40),
  add constraint jc_pets_pv2_sex check (sex in ('female', 'male', 'unknown') and sterilised in ('yes', 'no', 'unknown')),
  -- a date that exists: the day is compared with the month's last day (make_date only ever sees day 1, never raises)
  add constraint jc_pets_pv2_birth check (
    (birth_year is null or birth_year between 1990 and 2100)
    and (birth_month is null or (birth_year is not null and birth_month between 1 and 12))
    and (birth_day is null or (birth_month is not null and birth_day between 1 and 31
         and case when birth_year between 1990 and 2100 and birth_month between 1 and 12
                  then birth_day <= extract(day from make_date(birth_year, birth_month, 1) + interval '1 month - 1 day')
                  else false end))),
  add constraint jc_pets_pv2_size check (size is null or (size in ('small', 'medium', 'large') and species in ('dog', 'cat'))),
  add constraint jc_pets_pv2_prompts check (jc_pet_prompts_ok(prompts)),
  add constraint jc_pets_pv2_good check (good_to_know <@ array['no_feed', 'ask_first', 'escape', 'good_dogs', 'good_cats', 'good_kids']
                                         and array_position(good_to_know, null) is null),
  add constraint jc_pets_pv2_personality check (
    personality <@ array['social', 'playful', 'zoomies', 'beach', 'bird_watch', 'velcro', 'night_owl', 'rescue',
                         'couch', 'foodie', 'chatter', 'sun', 'fetch', 'boss', 'water', 'gentle']
    and array_position(personality, null) is null and cardinality(personality) <= 4);

-- ---------- 3. jc_pet_save: body from live + PV2 keys (signature unchanged) ----------
create or replace function public.jc_pet_save(p_pet uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_id uuid := p_pet; p public.jc_pets%rowtype;
        v_species text; v_y int; v_m int; v_d int; v_today date;
        v_prompts jsonb; v_good text[]; v_pers text[];
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'pets');
  if v_home is null then raise exception 'NO_HOME'; end if;
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(p_fields) k
                 where k not in ('species', 'name', 'description', 'wanderer', 'microchipped',
                                 'breed', 'sex', 'sterilised', 'birth_year', 'birth_month', 'birth_day',   -- PV2
                                 'size', 'prompts', 'good_to_know', 'personality'))
     or (p_fields ? 'species' and jsonb_typeof(p_fields -> 'species') <> 'string')
     or (p_fields ? 'name' and (jsonb_typeof(p_fields -> 'name') <> 'string' or jc_clean_line(p_fields ->> 'name') is null))
     or (p_fields ? 'wanderer' and jsonb_typeof(p_fields -> 'wanderer') <> 'boolean')
     or (p_fields ? 'microchipped' and jsonb_typeof(p_fields -> 'microchipped') <> 'boolean')
     or char_length(p_fields ->> 'description') > 400
     or octet_length(p_fields::text) > 8192                                  -- PV2: bounded work before any unnest (security M1)
     -- PV2: shapes (values are the table CHECKs' job; a check_violation below becomes BAD_FIELDS)
     or (p_fields ? 'breed' and jsonb_typeof(p_fields -> 'breed') not in ('string', 'null'))
     or (p_fields ? 'sex' and jsonb_typeof(p_fields -> 'sex') <> 'string')
     or (p_fields ? 'sterilised' and jsonb_typeof(p_fields -> 'sterilised') <> 'string')
     or (p_fields ? 'size' and jsonb_typeof(p_fields -> 'size') not in ('string', 'null'))
     or exists (select 1 from unnest(array['birth_year', 'birth_month', 'birth_day']) b
                 where p_fields ? b and not (jsonb_typeof(p_fields -> b) = 'null'
                       or (jsonb_typeof(p_fields -> b) = 'number' and (p_fields ->> b) ~ '^[0-9]{1,4}$')))
     or (p_fields ? 'prompts' and jsonb_typeof(p_fields -> 'prompts') <> 'array')
     or exists (select 1 from unnest(array['good_to_know', 'personality']) b
                 where p_fields ? b and jsonb_typeof(p_fields -> b) <> 'array') then
    raise exception 'BAD_FIELDS';
  end if;
  -- PV2: element shapes and counts, now that every array is known to be an array (security M1, db review M1)
  if (p_fields ? 'prompts' and (jsonb_array_length(p_fields -> 'prompts') > 2
        or exists (select 1 from jsonb_array_elements(p_fields -> 'prompts') e where jsonb_typeof(e) <> 'object')))
     or (p_fields ? 'good_to_know' and jsonb_array_length(p_fields -> 'good_to_know') > 6)
     or (p_fields ? 'personality' and jsonb_array_length(p_fields -> 'personality') > 16)
     or exists (select 1 from unnest(array['good_to_know', 'personality']) b
                 where p_fields ? b
                   and exists (select 1 from jsonb_array_elements(p_fields -> b) e where jsonb_typeof(e) <> 'string')) then
    raise exception 'BAD_FIELDS';
  end if;
  -- PV2: fill-ins cleaned (a line, no control characters); arrays de-duplicated, first-seen order kept
  if p_fields ? 'prompts' then
    select coalesce(jsonb_agg(case when jsonb_typeof(e) = 'object' and jsonb_typeof(e -> 't') = 'string'
                                   then e || jsonb_build_object('t', jc_clean_line(e ->> 't')) else e end order by i), '[]'::jsonb)
      into v_prompts from jsonb_array_elements(p_fields -> 'prompts') with ordinality x(e, i);
    -- an emptied text would read as a missing "t" → refused, never stored as {"k": …, "t": null}
    if exists (select 1 from jsonb_array_elements(v_prompts) e where e -> 't' = 'null'::jsonb) then raise exception 'BAD_FIELDS'; end if;
  end if;
  if p_fields ? 'good_to_know' then
    select coalesce(array_agg(v order by i), '{}') into v_good
      from (select v, min(i) i from jsonb_array_elements_text(p_fields -> 'good_to_know') with ordinality x(v, i) group by v) s;
  end if;
  if p_fields ? 'personality' then
    select coalesce(array_agg(v order by i), '{}') into v_pers
      from (select v, min(i) i from jsonb_array_elements_text(p_fields -> 'personality') with ordinality x(v, i) group by v) s;
  end if;
  begin
    if v_id is null then
      if not p_fields ? 'name' or not p_fields ? 'species' then raise exception 'BAD_FIELDS'; end if;
      perform 1 from jc_homes where id = v_home for update;  -- serializes the cap check
      perform jc_home_hold(v_user, v_home);
      if (select count(*) from jc_pets where home_id = v_home and status = 'active') >= 10 then
        raise exception 'TOO_MANY_PETS';
      end if;
      insert into jc_pets (community_id, kind, home_id, species, name, created_by, updated_by)
      values (v_comm, 'owned', v_home, p_fields ->> 'species', jc_clean_line(p_fields ->> 'name'), v_user, v_user)
      returning id into v_id;
      select * into p from jc_pets where id = v_id;
    else
      p := jc_pet_manage(v_id);
      if p.kind <> 'owned' then raise exception 'NOT_FOUND'; end if;
    end if;
    -- PV2: the age as it will be after this save; not later than today where the community lives
    v_species := coalesce(p_fields ->> 'species', p.species);
    v_y := case when p_fields ? 'birth_year' then (p_fields ->> 'birth_year')::int else p.birth_year end;
    v_m := case when p_fields ? 'birth_month' then (p_fields ->> 'birth_month')::int else p.birth_month end;
    v_d := case when p_fields ? 'birth_day' then (p_fields ->> 'birth_day')::int else p.birth_day end;
    select (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date into v_today from jc_communities c where c.id = v_comm;
    if v_y is not null then
      if v_y not between 1990 and 2100 or (v_m is not null and v_m not between 1 and 12)
         or (v_d is not null and (v_m is null or v_d not between 1 and 31)) then raise exception 'BAD_FIELDS'; end if;
      if v_d is not null and v_d > extract(day from make_date(v_y, v_m, 1) + interval '1 month - 1 day') then
        raise exception 'BAD_FIELDS';                                       -- 31 February and the like
      end if;
      if make_date(v_y, coalesce(v_m, 1), coalesce(v_d, 1)) > v_today then raise exception 'BAD_FIELDS'; end if;
    end if;
    -- a size given for a bird / rabbit / other is refused (CHECK); a species change there clears the old one
    if p_fields ? 'size' and p_fields -> 'size' <> 'null'::jsonb and v_species not in ('dog', 'cat') then
      raise exception 'BAD_FIELDS';
    end if;
    update jc_pets set
      species      = coalesce(p_fields ->> 'species', species),
      name         = coalesce(jc_clean_line(p_fields ->> 'name'), name),
      description  = case when p_fields ? 'description' then jc_clean_text(p_fields ->> 'description') else description end,
      wanderer     = coalesce((p_fields ->> 'wanderer')::boolean, wanderer),
      microchipped = coalesce((p_fields ->> 'microchipped')::boolean, microchipped),
      -- PV2
      breed        = case when p_fields ? 'breed' then jc_clean_line(p_fields ->> 'breed') else breed end,
      sex          = coalesce(p_fields ->> 'sex', sex),
      sterilised   = coalesce(p_fields ->> 'sterilised', sterilised),
      birth_year   = v_y, birth_month = v_m, birth_day = v_d,
      size         = case when v_species not in ('dog', 'cat') then null
                          when p_fields ? 'size' then p_fields ->> 'size' else size end,
      prompts      = coalesce(v_prompts, prompts),
      good_to_know = coalesce(v_good, good_to_know),
      personality  = coalesce(v_pers, personality),
      updated_at = now(), updated_by = v_user
     where id = v_id;
  exception when check_violation or not_null_violation or numeric_value_out_of_range then raise exception 'BAD_FIELDS';
  end;
  return jc_pet_card(v_id, v_home);
end;
$$;

-- ---------- 4. jc_pet_card: body from live + PV2 keys (signature unchanged) ----------
create or replace function public.jc_pet_card(p_pet uuid, p_viewer_home uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'species', p.species, 'name', p.name,
    'description', p.description, 'wanderer', p.wanderer, 'microchipped', p.microchipped,
    'missing', p.missing, 'missing_since', p.missing_since, 'last_seen_note', p.last_seen_note,
    -- PETS ADMIN MISSING: only the pet's own household learns the Pets team marked it
    'missing_by_team', case when p.home_id is not null and p.home_id = p_viewer_home then p.missing_by_team end,
    'care_state', p.care_state, 'photo_path', p.photo_path,
    'mine', p.home_id is not null and p.home_id = p_viewer_home,
    'home', case when h.id is not null then
                   jsonb_build_object('village', h.village_key, 'type', h.home_type,
                                      'building', h.building, 'number', h.number_raw) end,
    'territory', p.territory,
    'territory_lat', p.territory_lat, 'territory_lng', p.territory_lng,
    'care', case when p.kind = 'stray' then p.care end,
    'last_seen', (select jsonb_build_object('lat', s.lat, 'lng', s.lng, 'at', s.seen_at)            -- R5b-2b-0
                    from jc_pet_sightings s
                   where s.pet_id = p.id and not s.hidden and s.lat is not null and s.seen_at >= vis.since
                   order by s.seen_at desc limit 1),
    'last_seen_at', (select max(s.seen_at) from jc_pet_sightings s                                  -- R5b-2b-0
                      where s.pet_id = p.id and not s.hidden and s.seen_at >= vis.since))
  || jsonb_build_object(                                                                             -- PV2
    'breed', p.breed, 'sex', p.sex, 'sterilised', p.sterilised,
    'birth_year', p.birth_year, 'birth_month', p.birth_month, 'birth_day', p.birth_day,
    'size', p.size, 'prompts', p.prompts,
    'good_to_know', to_jsonb(p.good_to_know), 'personality', to_jsonb(p.personality))
  from jc_pets p
  left join jc_homes h on h.id = p.home_id
  cross join lateral (select jc_pet_sight_from(p.id, p_viewer_home) as since) vis
  where p.id = p_pet;
$function$;
