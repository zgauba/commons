-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost (hrdmhifeynnokzjqtlsa).
-- CMP-a — The Community map shows places, not just homes: the database part (contract docs/plans/CMP-contract.md
-- rows 1–4; plan docs/plans/CMP-plan.md §4). Rehearsed in the lane; applied live only at integration. Apply as ONE
-- transaction.
--
-- 1. Tables (RLS on, zero policies, no grant to anon / authenticated: functions only)
--    jc_places          a place of a community: group + kind (pair checked by jc_place_kind_ok), EN / AR name and
--                       note, optional pin (within 15 km of the community's map centre), status (open, unconfirmed,
--                       coming, closed_now), status_at (from when residents' reports count), checked_at (last "it's
--                       open" / admin check), admin-only source / evidence / ref / updated_by. ≤ 1 000 a community.
--    jc_place_reports   a home's report on a place: the home (never the person), the choice, the date, the optional
--                       note (details) and pin (pin), to_check (in Places to Check until an admin acts).
-- 2. Internal helpers (no client role): jc_place_kinds, jc_place_kind_ok, jc_place_km, jc_place_fields,
--    jc_place_write, jc_place_json.
-- 3. Residents (authenticated, module `community` on, else MODULE_OFF):
--    jc_places_list()                                      every place of the caller's community (resident shape)
--    jc_place_report(p_place, p_kind, p_note, p_lat, p_lng) → {place, outcome}; NO_HOME, NOT_FOUND, RATE_LIMITED
--                                                          (detail = the date it may report again), BAD_FIELDS
--    Two homes count only if both reported at or after status_at and within 180 days. When reports change a status,
--    status_at becomes the earliest of the reports that changed it, so those reports keep counting afterwards.
-- 4. Community admins (jc_assert_admin('community'); work while the module is off; every place write logs one
--    admin-log row per place, target {place: id} only):
--    jc_admin_places_list()                                {places, checks, stale}
--    jc_admin_place_save(p_id, p_place, p_seen)            create (p_id null) / update; STALE; TOO_MANY (1 001st)
--    jc_admin_places_import(p_rows)                        ≤ 500 rows, all-or-nothing, `ref` upsert → {added, updated};
--                                                          a bad row → BAD_FIELDS detail '<row (1-based)>:<field>'
--    jc_admin_place_remove(p_id)
--    jc_admin_place_check(p_place, p_action, p_report)     keep_closed / reopen / keep / use_pin / keep_pin / dismiss
--    jc_admin_places_still_open(p_ids)                     Mark All Still Open
--    jc_admin_community_homes_set(p_on)                    modules.community.homes (missing = on)
--    A NEW place whose source is `developer` is stored unconfirmed when Open is sent (form and import); `coming` stays.
--    The form sends the whole place every save (an omitted optional key, ref included, is cleared, as Info pages do);
--    an import UPDATE changes only the keys its row has.
--    Retention: every place report goes 180 days after it was made, also one still in Places to Check.
-- 5. Replaced bodies (LIVE definitions read 2026-12-20 with pg_get_functiondef + the lines marked CMP; signatures,
--    volatility, SECURITY DEFINER, search_path and grants unchanged). At integration, re-read the live bodies and
--    rebuild these two if another lane changed them first (FBR may add a step to records_retention):
--    jc_directory_list:              '[]' when modules.community.homes is false.
--    jc_private.records_retention:   + step e, place reports older than 180 days.
-- 6. Data: none. No community gets places or a homes flag; the flag is set only by jc_admin_community_homes_set.
--
-- Rollback (pre-launch, ONE transaction, in this order):
--   (1) drop function public.jc_admin_community_homes_set(boolean), public.jc_admin_places_still_open(uuid[]),
--       public.jc_admin_place_check(uuid, text, uuid), public.jc_admin_place_remove(uuid),
--       public.jc_admin_places_import(jsonb), public.jc_admin_place_save(uuid, jsonb, timestamptz),
--       public.jc_admin_places_list(), public.jc_place_report(uuid, text, text, double precision, double precision),
--       public.jc_places_list(), public.jc_place_json(public.jc_places, boolean, uuid, text),
--       public.jc_place_write(text, uuid, jsonb, boolean), public.jc_place_fields(jsonb, text),
--       public.jc_place_km(double precision, double precision, double precision, double precision),
--       public.jc_place_kind_ok(text, text), public.jc_place_kinds();
--   (2) drop table public.jc_place_reports, public.jc_places;
--   (3) take the LIVE bodies of jc_directory_list and jc_private.records_retention (pg_get_functiondef) and remove only
--       the lines marked CMP; never restore an older file's body over steps another lane added since;
--   (4) update jc_communities set modules = jsonb_set(modules, '{community}', (modules -> 'community') - 'homes')
--        where jsonb_typeof(modules -> 'community') = 'object' and modules -> 'community' ? 'homes';
--   (5) delete from supabase_migrations.schema_migrations where version = '20261221130000'.
--   Admin-log rows ('place_save', 'place_import', 'place_remove', 'place_check', 'place_still_open', 'homes_set')
--   stay as history.

-- ---------- 1. tables ----------
create table public.jc_places (
  id            uuid primary key default gen_random_uuid(),
  community_id  text not null references public.jc_communities(id),
  grp           text not null check (grp in ('shops', 'food', 'sport', 'parks', 'faith', 'schools', 'marina', 'transport')),
  kind          text not null check (char_length(kind) between 1 and 30),
  name_en       text not null check (char_length(name_en) between 1 and 60),
  name_ar       text check (name_ar is null or char_length(name_ar) between 1 and 60),
  note_en       text check (note_en is null or char_length(note_en) between 1 and 200),
  note_ar       text check (note_ar is null or char_length(note_ar) between 1 and 200),
  lat           double precision check (lat between -90 and 90),
  lng           double precision check (lng between -180 and 180),
  status        text not null default 'unconfirmed' check (status in ('open', 'unconfirmed', 'coming', 'closed_now')),
  status_at     timestamptz not null default now(),
  checked_at    timestamptz,
  source        text check (source is null or source in ('operator', 'developer', 'press', 'resident', 'site_visit')),
  evidence      text check (evidence is null or char_length(evidence) between 1 and 300),
  ref           text check (ref is null or char_length(ref) between 1 and 60),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id) on delete set null,
  check ((lat is null) = (lng is null)),
  unique (id, community_id),
  unique (community_id, ref)
);
alter table public.jc_places enable row level security;
revoke all on table public.jc_places from public, anon, authenticated;
create index jc_places_community on public.jc_places (community_id, grp, name_en);

create table public.jc_place_reports (
  id            uuid primary key default gen_random_uuid(),
  place_id      uuid not null,
  community_id  text not null,
  home_id       uuid not null,
  kind          text not null check (kind in ('open', 'temp_closed', 'closed_good', 'never', 'details', 'pin')),
  note          text check (note is null or (kind = 'details' and char_length(note) between 1 and 200)),
  lat           double precision check (lat between -90 and 90),
  lng           double precision check (lng between -180 and 180),
  created_at    timestamptz not null default now(),
  to_check      boolean not null default false,
  foreign key (place_id, community_id) references public.jc_places(id, community_id) on delete cascade,
  foreign key (home_id, community_id) references public.jc_homes(id, community_id) on delete cascade,
  check ((lat is null) = (lng is null)),
  check ((kind = 'pin') = (lat is not null))
);
alter table public.jc_place_reports enable row level security;
revoke all on table public.jc_place_reports from public, anon, authenticated;
create index jc_place_reports_place on public.jc_place_reports (place_id, created_at);
create index jc_place_reports_home on public.jc_place_reports (home_id, created_at);
create index jc_place_reports_check on public.jc_place_reports (community_id, place_id) where to_check;

-- ---------- 2. internal helpers (no client role) ----------
-- The kind list (contract "Decided (Claude)" C1), one place in the database: group → kinds. `other` in every group.
create function public.jc_place_kinds() returns jsonb
language sql immutable set search_path = public, pg_temp
as $$
  select '{"shops":     ["supermarket", "pharmacy", "shop", "clinic", "salon", "laundry", "atm", "other"],
           "food":      ["restaurant", "cafe", "other"],
           "sport":     ["gym", "court", "pitch", "pool", "track", "other"],
           "parks":     ["park", "playground", "dog_park", "skate_park", "other"],
           "faith":     ["mosque", "community_centre", "other"],
           "schools":   ["school", "nursery", "other"],
           "marina":    ["marina", "beach", "other"],
           "transport": ["bus_stop", "parking", "ev_charging", "other"]}'::jsonb;
$$;

create function public.jc_place_kind_ok(p_grp text, p_kind text) returns boolean
language sql immutable set search_path = public, pg_temp
as $$
  select coalesce(jc_place_kinds() -> p_grp ? p_kind, false);
$$;

-- Only ever WIDEN the kind list: narrowing it would leave stored rows failing this check on a dump / restore.
alter table public.jc_places add constraint jc_places_kind_ok check (jc_place_kind_ok(grp, kind));

-- Great-circle distance in km (haversine).
create function public.jc_place_km(a_lat double precision, a_lng double precision,
                                   b_lat double precision, b_lng double precision) returns double precision
language sql immutable set search_path = public, pg_temp
as $$
  select 2 * 6371 * asin(least(1, sqrt(
           power(sin(radians(b_lat - a_lat) / 2), 2)
           + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2))));
$$;

-- An admin's place object → the normalised fields, or BAD_FIELDS with the field's name as the detail.
-- Keys: group, kind, name_en (1–60, required), name_ar (≤ 60), note_en / note_ar (≤ 200), lat / lng (numbers, both or
-- neither, within 15 km of the community's map centre; field 'pin'), status, source, evidence (≤ 300), ref (≤ 60),
-- checked_on ('YYYY-MM-DD', not in the future). Unknown keys → 'place'. Status defaults to unconfirmed.
create function public.jc_place_fields(p jsonb, p_comm text) returns jsonb
language plpgsql stable set search_path = public, pg_temp
as $$
declare
  v_grp text; v_kind text; v_status text; v_source text; v_lat double precision; v_lng double precision;
  v_checked date; c record;
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 4000 then
    raise exception 'BAD_FIELDS' using detail = 'place';
  end if;
  if exists (select 1 from jsonb_object_keys(p) kk
              where kk not in ('group', 'kind', 'name_en', 'name_ar', 'note_en', 'note_ar', 'lat', 'lng', 'status',
                               'source', 'evidence', 'ref', 'checked_on')) then
    raise exception 'BAD_FIELDS' using detail = 'place';
  end if;
  v_grp := jc_info_text(p, 'group', 20, true);
  if not (jc_place_kinds() ? v_grp) then raise exception 'BAD_FIELDS' using detail = 'group'; end if;
  v_kind := jc_info_text(p, 'kind', 30, true);
  if not jc_place_kind_ok(v_grp, v_kind) then raise exception 'BAD_FIELDS' using detail = 'kind'; end if;
  v_status := coalesce(jc_info_text(p, 'status', 20, false), 'unconfirmed');
  if v_status not in ('open', 'unconfirmed', 'coming', 'closed_now') then
    raise exception 'BAD_FIELDS' using detail = 'status';
  end if;
  v_source := jc_info_text(p, 'source', 20, false);
  if v_source is not null and v_source not in ('operator', 'developer', 'press', 'resident', 'site_visit') then
    raise exception 'BAD_FIELDS' using detail = 'source';
  end if;
  -- the pin: both numbers or both absent / null
  if (jsonb_typeof(p -> 'lat') is distinct from 'number' and coalesce(jsonb_typeof(p -> 'lat'), 'null') <> 'null')
     or (jsonb_typeof(p -> 'lng') is distinct from 'number' and coalesce(jsonb_typeof(p -> 'lng'), 'null') <> 'null')
     or ((coalesce(jsonb_typeof(p -> 'lat'), 'null') = 'number')
         <> (coalesce(jsonb_typeof(p -> 'lng'), 'null') = 'number')) then   -- review M1: an absent key is NULL, not false
    raise exception 'BAD_FIELDS' using detail = 'pin';
  end if;
  if jsonb_typeof(p -> 'lat') = 'number' then
    -- range-checked as numeric first: 1e400 would otherwise raise a raw cast error (review L1 / database 8)
    if abs((p ->> 'lat')::numeric) > 90 or abs((p ->> 'lng')::numeric) > 180 then
      raise exception 'BAD_FIELDS' using detail = 'pin';
    end if;
    v_lat := (p ->> 'lat')::double precision; v_lng := (p ->> 'lng')::double precision;
    select map_lat, map_lng into c from jc_communities where id = p_comm;
    if coalesce(jc_place_km(c.map_lat, c.map_lng, v_lat, v_lng) > 15, true) then
      raise exception 'BAD_FIELDS' using detail = 'pin';
    end if;
    v_lat := round(v_lat::numeric, 6); v_lng := round(v_lng::numeric, 6);
  end if;
  if jsonb_typeof(p -> 'checked_on') = 'string' then
    begin
      if (p ->> 'checked_on') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'x'; end if;
      v_checked := (p ->> 'checked_on')::date;
    exception when others then raise exception 'BAD_FIELDS' using detail = 'checked_on';
    end;
    if v_checked > (now() at time zone 'UTC')::date + 1 then raise exception 'BAD_FIELDS' using detail = 'checked_on'; end if;
  elsif coalesce(jsonb_typeof(p -> 'checked_on'), 'null') <> 'null' then
    raise exception 'BAD_FIELDS' using detail = 'checked_on';
  end if;
  return jsonb_build_object(
    'grp', v_grp, 'kind', v_kind,
    'name_en', jc_info_text(p, 'name_en', 60, true), 'name_ar', jc_info_text(p, 'name_ar', 60, false),
    'note_en', jc_info_text(p, 'note_en', 200, false), 'note_ar', jc_info_text(p, 'note_ar', 200, false),
    'lat', v_lat, 'lng', v_lng, 'status', v_status, 'source', v_source,
    'evidence', jc_info_text(p, 'evidence', 300, false), 'ref', jc_info_text(p, 'ref', 60, false),
    'checked_on', v_checked);
end;
$$;

-- Insert (p_id null) or update one place from jc_place_fields' output. The caller holds the locks and has checked the
-- community. Developer rule: a NEW place whose source is developer is stored unconfirmed when open is sent (form and
-- import); on an import UPDATE a developer row sent as open keeps the stored status (only an admin's form, p_import
-- false, sets an existing place open).
create function public.jc_place_write(p_comm text, p_id uuid, f jsonb, p_import boolean) returns public.jc_places
language plpgsql set search_path = public, pg_temp
as $$
declare pl public.jc_places; v_status text := f ->> 'status'; v_checked timestamptz;
begin
  v_checked := ((f ->> 'checked_on')::date)::timestamp at time zone 'UTC';   -- not the session TimeZone (review 6)
  if p_id is null then
    if f ->> 'source' = 'developer' and v_status = 'open' then v_status := 'unconfirmed'; end if;
    insert into jc_places (community_id, grp, kind, name_en, name_ar, note_en, note_ar, lat, lng, status, status_at,
                           checked_at, source, evidence, ref, updated_at, updated_by)
    values (p_comm, f ->> 'grp', f ->> 'kind', f ->> 'name_en', f ->> 'name_ar', f ->> 'note_en', f ->> 'note_ar',
            (f ->> 'lat')::double precision, (f ->> 'lng')::double precision, v_status, clock_timestamp(),
            coalesce(v_checked, case when v_status = 'open' then now() end),
            f ->> 'source', f ->> 'evidence', f ->> 'ref', clock_timestamp(), auth.uid())
    returning * into pl;
    return pl;
  end if;
  select * into pl from jc_places where id = p_id and community_id = p_comm;
  if p_import and f ->> 'source' = 'developer' and v_status = 'open' then v_status := pl.status; end if;
  update jc_places
     set grp = f ->> 'grp', kind = f ->> 'kind', name_en = f ->> 'name_en', name_ar = f ->> 'name_ar',
         note_en = f ->> 'note_en', note_ar = f ->> 'note_ar',
         lat = (f ->> 'lat')::double precision, lng = (f ->> 'lng')::double precision,
         status = v_status,
         status_at = case when status is distinct from v_status then clock_timestamp() else status_at end,
         checked_at = coalesce(v_checked,
                               case when v_status = 'open' and status is distinct from 'open' then now() end, checked_at),
         source = f ->> 'source', evidence = f ->> 'evidence', ref = f ->> 'ref',
         updated_at = clock_timestamp(), updated_by = auth.uid()
   where id = p_id
  returning * into pl;
  return pl;
end;
$$;

-- A place as json. Resident shape (p_admin false): id, group, kind, names, notes, lat / lng, status, checked (month,
-- 'YYYY-MM', community time), open_count / open_last and closed_count / closed_last (distinct homes that said "open" /
-- "temporarily closed" at or after status_at and within 180 days; latest date), again_on (date p_home may report this
-- place again; null when it may now or has no home). Never source, evidence, ref, updated_by or a home.
-- Admin shape (p_admin): + source, evidence, ref, status_at, checked_at, created_at, updated_at.
create function public.jc_place_json(p public.jc_places, p_admin boolean, p_home uuid, p_tz text) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  with r as (
    select kind, count(distinct home_id) n, max(created_at) last_at
      from jc_place_reports
     where place_id = p.id and kind in ('open', 'temp_closed')
       and created_at >= p.status_at and created_at > now() - interval '180 days'
     group by kind)
  select jsonb_build_object(
           'id', p.id, 'group', p.grp, 'kind', p.kind, 'name_en', p.name_en, 'name_ar', p.name_ar,
           'note_en', p.note_en, 'note_ar', p.note_ar, 'lat', p.lat, 'lng', p.lng, 'status', p.status,
           'checked', to_char(p.checked_at at time zone p_tz, 'YYYY-MM'),
           'open_count', coalesce((select n from r where kind = 'open'), 0),
           'open_last', (select (last_at at time zone p_tz)::date from r where kind = 'open'),
           'closed_count', coalesce((select n from r where kind = 'temp_closed'), 0),
           'closed_last', (select (last_at at time zone p_tz)::date from r where kind = 'temp_closed'),
           'again_on', (select ((max(created_at) + interval '30 days') at time zone p_tz)::date
                          from jc_place_reports
                         where place_id = p.id and home_id = p_home and created_at > now() - interval '30 days'
                        having count(*) > 0))
         || case when p_admin then jsonb_build_object(
                   'source', p.source, 'evidence', p.evidence, 'ref', p.ref, 'status_at', p.status_at,
                   'checked_at', p.checked_at, 'created_at', p.created_at, 'updated_at', p.updated_at)
                 else '{}'::jsonb end;
$$;

revoke all on function public.jc_place_kinds(), public.jc_place_kind_ok(text, text),
  public.jc_place_km(double precision, double precision, double precision, double precision),
  public.jc_place_fields(jsonb, text), public.jc_place_write(text, uuid, jsonb, boolean),
  public.jc_place_json(public.jc_places, boolean, uuid, text) from public, anon, authenticated;

-- ---------- 3. residents ----------
create function public.jc_places_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_tz text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  select tz into v_tz from jc_communities where id = v_comm;
  return coalesce((
    select jsonb_agg(jc_place_json(p, false, v_home, v_tz) order by p.grp, p.name_en, p.id)
      from jc_places p where p.community_id = v_comm), '[]'::jsonb);
end;
$$;

-- One home's report. Outcomes: opened (→ open), closed (→ closed_now), checked (open on an open place: checked_at
-- refreshed), to_check (in Places to Check, nothing else changes), counted (recorded, nothing else changes).
create function public.jc_place_report(p_place uuid, p_kind text, p_note text, p_lat double precision,
                                       p_lng double precision) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid; v_comm text; v_home uuid; c record; pl public.jc_places; v_note text; v_last timestamptz;
  n int; v_first timestamptz; v_outcome text := 'counted';
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  if v_home is null then raise exception 'NO_HOME'; end if;
  if p_kind is null or p_kind not in ('open', 'temp_closed', 'closed_good', 'never', 'details', 'pin') then
    raise exception 'BAD_FIELDS' using detail = 'kind';
  end if;
  v_note := jc_info_text(jsonb_build_object('note', p_note), 'note', 200, false);
  if v_note is not null and p_kind <> 'details' then raise exception 'BAD_FIELDS' using detail = 'note'; end if;
  if (p_kind = 'pin') <> (p_lat is not null and p_lng is not null) or (p_kind <> 'pin' and (p_lat is not null or p_lng is not null)) then
    raise exception 'BAD_FIELDS' using detail = 'pin';
  end if;
  select map_lat, map_lng, tz into c from jc_communities where id = v_comm;
  if p_kind = 'pin' and (p_lat not between -90 and 90 or p_lng not between -180 and 180
                         or jc_place_km(c.map_lat, c.map_lng, p_lat, p_lng) > 15) then
    raise exception 'BAD_FIELDS' using detail = 'pin';
  end if;
  -- one home at a time (the daily cap counts across places), then the place row (the two-home rule counts on it)
  perform pg_advisory_xact_lock(hashtextextended('jc_place_report:' || v_home::text, 0));
  select * into pl from jc_places where id = p_place and community_id = v_comm for no key update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select max(created_at) into v_last from jc_place_reports
   where place_id = p_place and home_id = v_home and created_at > now() - interval '30 days';
  if v_last is not null then
    raise exception 'RATE_LIMITED' using detail = to_char(((v_last + interval '30 days') at time zone c.tz)::date, 'YYYY-MM-DD');
  end if;
  select count(*), min(created_at) into n, v_first from jc_place_reports
   where home_id = v_home and created_at > now() - interval '24 hours';
  if n >= 20 then
    raise exception 'RATE_LIMITED' using detail = to_char(((v_first + interval '24 hours') at time zone c.tz)::date, 'YYYY-MM-DD');
  end if;

  -- clock_timestamp: a report that waited on the place lock behind an admin's status change counts after it (review 5)
  insert into jc_place_reports (place_id, community_id, home_id, kind, note, lat, lng, to_check, created_at)
  values (p_place, v_comm, v_home, p_kind, v_note,
          case when p_kind = 'pin' then round(p_lat::numeric, 6) end, case when p_kind = 'pin' then round(p_lng::numeric, 6) end,
          p_kind in ('closed_good', 'never', 'details', 'pin'), clock_timestamp());

  if p_kind in ('open', 'temp_closed') then
    -- the earliest report of each home that counts (at or after status_at, within 180 days); two homes = the rule
    select count(*), min(f) into n, v_first from (
      select min(created_at) f from jc_place_reports
       where place_id = p_place and kind = p_kind and created_at >= pl.status_at and created_at > now() - interval '180 days'
       group by home_id) h;
    if p_kind = 'open' then
      if pl.status = 'open' then
        update jc_places set checked_at = now() where id = p_place;
        v_outcome := 'checked';
      elsif n >= 2 then
        -- updated_at moves so an admin's open edit form gets STALE instead of overwriting the flip (review 1)
        update jc_places set status = 'open', status_at = v_first, checked_at = now(), updated_at = clock_timestamp()
         where id = p_place;
        v_outcome := 'opened';
      end if;
    elsif n >= 2 and pl.status in ('open', 'unconfirmed', 'coming') then
      update jc_place_reports set to_check = true
       where place_id = p_place and kind = 'temp_closed' and created_at >= pl.status_at
         and created_at > now() - interval '180 days' and not to_check;
      if pl.status = 'coming' then
        v_outcome := 'to_check';
      else
        update jc_places set status = 'closed_now', status_at = v_first, updated_at = clock_timestamp() where id = p_place;
        v_outcome := 'closed';
      end if;
    end if;
  else
    v_outcome := 'to_check';
  end if;

  select * into pl from jc_places where id = p_place;
  return jsonb_build_object('place', jc_place_json(pl, false, v_home, c.tz), 'outcome', v_outcome);
end;
$$;

-- ---------- 4. community admins ----------
-- {places: admin shape, checks: Places to Check items, stale: ids of open places not checked for over 6 months}.
-- An item: place, kind, report (the id to act on), homes (how many), last (latest date), note (details), lat / lng (pin).
-- temp_closed / closed_good / never are one item per place and kind; details and pin are one item per report.
create function public.jc_admin_places_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text;
begin
  v_comm := jc_assert_admin('community');
  select tz into v_tz from jc_communities where id = v_comm;
  return jsonb_build_object(
    'places', coalesce((select jsonb_agg(jc_place_json(p, true, null, v_tz) order by p.grp, p.name_en, p.id)
                          from jc_places p where p.community_id = v_comm), '[]'::jsonb),
    'checks', coalesce((
      select jsonb_agg(jsonb_build_object('place', i.place_id, 'kind', i.kind, 'report', i.report, 'homes', i.homes,
                                          'last', (i.last_at at time zone v_tz)::date, 'note', i.note,
                                          'lat', i.lat, 'lng', i.lng) order by i.last_at desc, i.report)
        from (select r.place_id, r.kind, (array_agg(r.id order by r.created_at desc, r.id))[1] report,
                     count(distinct r.home_id) homes, max(r.created_at) last_at,
                     max(r.note) note, max(r.lat) lat, max(r.lng) lng
                from jc_place_reports r
               where r.community_id = v_comm and r.to_check
               group by r.place_id, r.kind, case when r.kind in ('details', 'pin') then r.id end) i), '[]'::jsonb),
    'stale', coalesce((select jsonb_agg(p.id order by coalesce(p.checked_at, p.status_at), p.id)
                         from jc_places p
                        where p.community_id = v_comm and p.status = 'open'
                          and coalesce(p.checked_at, p.status_at) < now() - interval '6 months'), '[]'::jsonb));
end;
$$;

create function public.jc_admin_place_save(p_id uuid, p_place jsonb, p_seen timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; f jsonb; pl public.jc_places; n int;
begin
  v_comm := jc_assert_admin('community');
  f := jc_place_fields(p_place, v_comm);
  if p_id is null then
    -- the community row lock serialises creates, so two admins can't both pass the cap (NO KEY UPDATE: R6a review M2)
    perform 1 from jc_communities where id = v_comm for no key update;
    select count(*) into n from jc_places where community_id = v_comm;
    if n >= 1000 then raise exception 'TOO_MANY'; end if;
    if f ->> 'ref' is not null and exists (select 1 from jc_places where community_id = v_comm and ref = f ->> 'ref') then
      raise exception 'BAD_FIELDS' using detail = 'ref';
    end if;
    pl := jc_place_write(v_comm, null, f, false);
  else
    select * into pl from jc_places where id = p_id and community_id = v_comm for no key update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- compared to the millisecond: a browser Date keeps milliseconds only (R6a review M3)
    if p_seen is null or date_trunc('milliseconds', pl.updated_at) is distinct from date_trunc('milliseconds', p_seen) then
      raise exception 'STALE';
    end if;
    if f ->> 'ref' is not null and exists (select 1 from jc_places where community_id = v_comm and ref = f ->> 'ref'
                                                                      and id <> p_id) then
      raise exception 'BAD_FIELDS' using detail = 'ref';
    end if;
    pl := jc_place_write(v_comm, p_id, f, false);
  end if;
  perform jc_admin_log_add(v_comm, 'place_save', jsonb_build_object('place', pl.id));
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

-- All-or-nothing: any bad row raises (nothing written), detail '<row>:<field>' (row 1-based, as in the admin's file
-- after its header). A row whose ref matches a place of the community updates it; a ref twice in one file is refused.
create function public.jc_admin_places_import(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; r jsonb; i int := 0; f jsonb; v_id uuid; v_added int := 0; v_updated int := 0; d text; n int;
        v_ids uuid[] := '{}'; v_refs text[] := '{}'; pl public.jc_places; v_ref text;
begin
  v_comm := jc_assert_admin('community');
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'BAD_FIELDS' using detail = 'rows';
  end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'TOO_MANY' using detail = '500'; end if;
  perform 1 from jc_communities where id = v_comm for no key update;
  for r in select x from jsonb_array_elements(p_rows) x loop
    i := i + 1;
    v_id := null; v_ref := null;
    begin
      if jsonb_typeof(r) <> 'object' then raise exception 'BAD_FIELDS' using detail = 'place'; end if;
      v_ref := jc_info_text(r, 'ref', 60, false);
      if v_ref is not null then
        if v_ref = any(v_refs) then raise exception 'BAD_FIELDS' using detail = 'ref'; end if;
        v_refs := v_refs || v_ref;
        select id into v_id from jc_places where community_id = v_comm and ref = v_ref for no key update;
      end if;
      if v_id is not null then
        -- an update changes only the keys the row has: a file without a status / pin / note column keeps what the
        -- place has (residents' Open, a used suggested pin, the form's notes) (review 2)
        select jsonb_strip_nulls(jsonb_build_object('group', grp, 'kind', kind, 'name_en', name_en, 'name_ar', name_ar,
                 'note_en', note_en, 'note_ar', note_ar, 'lat', lat, 'lng', lng, 'status', status, 'source', source,
                 'evidence', evidence)) || r
          into r from jc_places where id = v_id;
      end if;
      f := jc_place_fields(r, v_comm);
    exception when raise_exception then
      get stacked diagnostics d = pg_exception_detail;
      raise exception 'BAD_FIELDS' using detail = i || ':' || coalesce(nullif(d, ''), 'place');
    end;
    pl := jc_place_write(v_comm, v_id, f, true);
    if v_id is null then v_added := v_added + 1; else v_updated := v_updated + 1; end if;
    v_ids := v_ids || pl.id;
  end loop;
  select count(*) into n from jc_places where community_id = v_comm;
  if n > 1000 then raise exception 'TOO_MANY' using detail = '1000'; end if;
  insert into jc_admin_log (community_id, actor, action, target)
  select v_comm, auth.uid(), 'place_import', jsonb_build_object('place', x) from unnest(v_ids) x;
  return jsonb_build_object('added', v_added, 'updated', v_updated);
end;
$$;

create function public.jc_admin_place_remove(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  delete from jc_places where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform jc_admin_log_add(v_comm, 'place_remove', jsonb_build_object('place', p_id));
  return jsonb_build_object('removed', p_id);
end;
$$;

-- Act on one Places to Check item (p_report = the item's `report`). Allowed actions per item kind:
--   temp_closed: keep_closed, reopen (→ open), dismiss · closed_good / never: keep, dismiss · details: dismiss ·
--   pin: use_pin (the place gets the suggested pin), keep_pin, dismiss.
-- Deletes the item's reports (temp_closed / closed_good / never: every to-check report of that kind on the place;
-- details / pin: that report). Returns the place (admin shape).
create function public.jc_admin_place_check(p_place uuid, p_action text, p_report uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; pl public.jc_places; rp public.jc_place_reports;
begin
  v_comm := jc_assert_admin('community');
  select * into pl from jc_places where id = p_place and community_id = v_comm for no key update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into rp from jc_place_reports where id = p_report and place_id = p_place and to_check;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_action is null or not (
       (rp.kind = 'temp_closed' and p_action in ('keep_closed', 'reopen', 'dismiss'))
    or (rp.kind in ('closed_good', 'never') and p_action in ('keep', 'dismiss'))
    or (rp.kind = 'details' and p_action = 'dismiss')
    or (rp.kind = 'pin' and p_action in ('use_pin', 'keep_pin', 'dismiss'))) then
    raise exception 'BAD_FIELDS' using detail = 'action';
  end if;
  if p_action = 'reopen' then
    update jc_places set status = 'open', status_at = clock_timestamp(), checked_at = now(), updated_at = clock_timestamp(),
                         updated_by = auth.uid()
     where id = p_place;
  elsif p_action = 'use_pin' then
    update jc_places set lat = rp.lat, lng = rp.lng, updated_at = clock_timestamp(), updated_by = auth.uid()
     where id = p_place;
  end if;
  if rp.kind in ('details', 'pin') then
    delete from jc_place_reports where id = rp.id;
  else
    -- only what the admin saw: `report` is the item's latest report at list time; newer ones come back as a new item
    delete from jc_place_reports where place_id = p_place and kind = rp.kind and to_check and created_at <= rp.created_at;
  end if;
  perform jc_admin_log_add(v_comm, 'place_check', jsonb_build_object('place', p_place));
  select * into pl from jc_places where id = p_place;
  return jc_place_json(pl, true, null, (select tz from jc_communities where id = v_comm));
end;
$$;

-- Mark All Still Open: open places among p_ids (this community only) get checked_at = now(). Returns how many.
create function public.jc_admin_places_still_open(p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_done uuid[];
begin
  v_comm := jc_assert_admin('community');
  if p_ids is null or cardinality(p_ids) > 1000 then raise exception 'BAD_FIELDS' using detail = 'ids'; end if;
  with u as (
    update jc_places set checked_at = now()
     where community_id = v_comm and status = 'open' and id = any(p_ids)
    returning id)
  select coalesce(array_agg(id), '{}') into v_done from u;
  insert into jc_admin_log (community_id, actor, action, target)
  select v_comm, auth.uid(), 'place_still_open', jsonb_build_object('place', x) from unnest(v_done) x;
  return jsonb_build_object('marked', cardinality(v_done));
end;
$$;

-- "Show homes": modules.community.homes (missing = on). Kept when The Community is switched off and on
-- (jc_admin_module_set merges into the module's object).
create function public.jc_admin_community_homes_set(p_on boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_mods jsonb;
begin
  v_comm := jc_assert_admin('community');
  if p_on is null then raise exception 'BAD_VALUE'; end if;
  update jc_communities
     set modules = jsonb_set(modules, '{community}',
                             (case when jsonb_typeof(modules -> 'community') = 'object' then modules -> 'community'
                                   else '{}'::jsonb end) || jsonb_build_object('homes', p_on))
   where id = v_comm
     and coalesce((modules #>> '{community,homes}') <> 'false', true) is distinct from p_on
  returning modules into v_mods;
  if found then
    perform jc_admin_log_add(v_comm, 'homes_set', jsonb_build_object('on', p_on));
    return v_mods;
  end if;
  return (select modules from jc_communities where id = v_comm);
end;
$$;

revoke all on function public.jc_places_list(),
  public.jc_place_report(uuid, text, text, double precision, double precision),
  public.jc_admin_places_list(), public.jc_admin_place_save(uuid, jsonb, timestamptz),
  public.jc_admin_places_import(jsonb), public.jc_admin_place_remove(uuid),
  public.jc_admin_place_check(uuid, text, uuid), public.jc_admin_places_still_open(uuid[]),
  public.jc_admin_community_homes_set(boolean) from public, anon;
grant execute on function public.jc_places_list(),
  public.jc_place_report(uuid, text, text, double precision, double precision),
  public.jc_admin_places_list(), public.jc_admin_place_save(uuid, jsonb, timestamptz),
  public.jc_admin_places_import(jsonb), public.jc_admin_place_remove(uuid),
  public.jc_admin_place_check(uuid, text, uuid), public.jc_admin_places_still_open(uuid[]),
  public.jc_admin_community_homes_set(boolean) to authenticated;

-- ---------- 5. replaced bodies (live definitions 2026-12-20 + the lines marked CMP) ----------
CREATE OR REPLACE FUNCTION public.jc_directory_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');   -- R6a: The Community is a switchable module
  if (select modules #>> '{community,homes}' from jc_communities where id = v_comm) = 'false' then   -- CMP: Show homes off
    return '[]'::jsonb;                                                                              -- CMP
  end if;                                                                                            -- CMP
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'village', h.village_key, 'type', h.home_type, 'building', h.building,
             'number', h.number_raw, 'lat', h.lat, 'lng', h.lng)
           order by h.village_key, h.building_norm, h.number_norm)
      from jc_homes h
     where h.community_id = v_comm), '[]'::jsonb);   -- HH: no hidden homes
end;
$function$;

CREATE OR REPLACE FUNCTION jc_private.records_retention()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET "TimeZone" TO 'UTC'
AS $function$
declare n int := 0; m int; v_err text;
begin
  -- a. sign-up answers, notes and event-only pins, 30 days after the event closed; the entry row stays
  begin
    update jc_event_entries en
       set payload = '{}', note = null, org_note = null, event_lat = null, event_lng = null
      from jc_events ev
     where ev.id = en.event_id and ev.status = 'archived' and ev.archived_at <= now() - interval '30 days'
       and (en.payload <> '{}' or en.note is not null or en.org_note is not null or en.event_lat is not null);
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'answers: ' || sqlerrm);
  end;
  -- b. "out of treats" reports left on a closed event
  begin
    delete from jc_entry_reports r using jc_event_entries en, jc_events ev
     where en.id = r.entry_id and ev.id = en.event_id and ev.status = 'archived';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'reports: ' || sqlerrm);
  end;
  -- c. organizer log 24 months; resolved notices 12 months; status changes 12 months
  begin
    delete from jc_admin_log where at < now() - interval '24 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'admin_log: ' || sqlerrm);
  end;
  begin
    delete from jc_admin_notices where resolved_at < now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'notices: ' || sqlerrm);
  end;
  begin
    delete from jc_state_log where at < now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'state_log: ' || sqlerrm);
  end;
  -- d. INB: For You "seen" marks whose item has ended
  begin
    delete from jc_inbox_seen s
     where (s.event_id is not null and exists (
              select 1 from jc_events ev where ev.id = s.event_id
                 and (ev.status <> 'live' or coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) < now(), false))))
        or (s.kind in ('pet_missing', 'pet_found') and exists (
              select 1 from jc_pets p where p.id = s.pet_id
                 and (p.status <> 'active'
                      or (not p.missing and (p.found_at is null or p.found_at < now() - interval '7 days')))))
        or (s.kind = 'pet_seen' and s.stamp < now() - interval '24 hours')
        or not exists (select 1 from jc_accounts a where a.user_id = s.user_id and a.community_id = s.community_id);
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'inbox: ' || sqlerrm);
  end;
  -- e. CMP: place reports older than 180 days (those an admin acted on are already gone)
  begin                                                                                    -- CMP
    delete from jc_place_reports where created_at < now() - interval '180 days';           -- CMP
    get diagnostics m = row_count; n := n + m;                                             -- CMP
  exception when others then v_err := concat_ws('; ', v_err, 'place_reports: ' || sqlerrm);   -- CMP
  end;                                                                                     -- CMP
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;
