-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- R6a — The Community: Info pages, the `community` module switch, the directory behind it
-- (contract docs/plans/R6a-contract.md; plan docs/plans/R6-plan.md §4).
--
-- 1. New table jc_info_pages: curator-written pages for The Community → Info (EN + AR text, optional rows with up to
--    two buttons: call / email / dir / link). Organisations only: the editor says so; nothing personal is stored
--    except updated_by (admin log use, never returned to residents). RLS on, no grants: functions only.
-- 2. New functions (authenticated):
--    jc_info_pages()                                      members, module `community` on: visible pages in order
--    jc_admin_info_list()                                 community admins: every page, hidden ones too
--    jc_admin_info_save(p_id, p_page, p_seen, p_mark)     community admins: create (p_id null) / update; STALE when
--                                                         p_seen isn't the page's updated_at (two admins editing)
--    jc_admin_info_hide(p_id, p_hidden)                   community admins: hide / show
--    jc_admin_info_move(p_id, p_up)                       community admins: one place up / down
--    Admin functions don't check the module flag: admins prepare Info before switch-on.
--    Errors: NOT_ADMIN, NOT_FOUND, STALE, TOO_MANY (31st page), MODULE_OFF, BAD_FIELDS (detail = the field).
--    Internal (no client role): jc_info_text, jc_info_rows_check, jc_info_page_json.
-- 3. Replaced bodies (signatures, return types, grants unchanged). Both start from the LIVE definitions pulled
--    2026-12-14; at integration they are regenerated from the live bodies again (another lane may have changed
--    them first — MK adds `marketplace` / `borrow` to the same key list):
--    jc_admin_module_set: + 'community' in the allowed keys (marked R6a).
--    jc_directory_list:   + perform jc_module_on(v_comm, 'community') (marked R6a). Shape unchanged: village, type,
--                         building, number apart from lat / lng (kept for the villa-number follow-on, plan §11).
-- 4. Data: the e2e test community gets modules.community = {"enabled": true}. Jubail: nothing (stays off).
--
-- Rollback (pre-launch, one transaction, in this order):
--   (1) drop function public.jc_admin_info_move(uuid, boolean), public.jc_admin_info_hide(uuid, boolean),
--       public.jc_admin_info_save(uuid, jsonb, timestamptz, boolean), public.jc_admin_info_list(),
--       public.jc_info_pages(), public.jc_info_page_json(public.jc_info_pages, boolean),
--       public.jc_info_rows_check(jsonb), public.jc_info_text(jsonb, text, int, boolean);
--   (2) drop table public.jc_info_pages;
--   (3) take the LIVE bodies of jc_admin_module_set and jc_directory_list (pg_get_functiondef) and remove only the two
--       lines marked R6a — never restore an older file's body over keys another lane added since (MK);
--   (4) update jc_communities set modules = modules - 'community' where id = 'e2e';
--   (5) delete from supabase_migrations.schema_migrations where version = '20261214170000'.
--   Old admin-log rows ('info_save', 'info_hide') stay as history.

-- ---------- 1. table ----------
create table public.jc_info_pages (
  id            uuid primary key default gen_random_uuid(),
  community_id  text not null references public.jc_communities(id),
  sort          int not null default 0,
  title_en      text not null check (char_length(title_en) between 1 and 60),
  title_ar      text check (title_ar is null or char_length(title_ar) between 1 and 60),
  line_en       text check (line_en is null or char_length(line_en) between 1 and 100),
  line_ar       text check (line_ar is null or char_length(line_ar) between 1 and 100),
  body_en       text check (body_en is null or char_length(body_en) between 1 and 4000),
  body_ar       text check (body_ar is null or char_length(body_ar) between 1 and 4000),
  rows          jsonb not null default '[]' check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 40),
  hidden        boolean not null default false,
  marked_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id) on delete set null
);
alter table public.jc_info_pages enable row level security;
revoke all on table public.jc_info_pages from public, anon, authenticated;
create index jc_info_pages_order on public.jc_info_pages (community_id, sort, created_at);

-- ---------- 2. internal helpers (no client role) ----------
-- One optional / required text field of a json object: trimmed of any whitespace, blank = null. A non-string, a
-- missing required value, one longer than p_max, or one holding control characters, direction overrides or
-- zero-width marks (they can visually reorder a name or a number; review 2026-12-14 security L1) → BAD_FIELDS with
-- the field's name as the detail. Newlines and tabs are kept (bodies are multi-line).
create function public.jc_info_text(p jsonb, p_key text, p_max int, p_required boolean) returns text
language plpgsql stable set search_path = public, pg_temp
as $$
declare v text;
begin
  if p ? p_key and jsonb_typeof(p -> p_key) not in ('string', 'null') then
    raise exception 'BAD_FIELDS' using detail = p_key;
  end if;
  v := nullif(regexp_replace(p ->> p_key, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  if (v is null and p_required) or char_length(v) > p_max
     or v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]' then
    raise exception 'BAD_FIELDS' using detail = p_key;
  end if;
  return v;
end;
$$;

-- The rows of a page: ≤ 40; each {name_en 1–60, name_ar ≤ 60, line_en / line_ar ≤ 100, btns: ≤ 2 of {k, v}}.
-- k: call (+, digits, spaces; 3–20 digits, ≤ 40 chars) · email (plain address: local part ≤ 64 of A–Z a–z 0–9 . _ % + -,
-- a dotted host; ≤ 120; nothing a mailto: link could carry as ?bcc= / several recipients) · link (https:// + a plain
-- host, optional port and path of URL-safe characters only, ≤ 300; no userinfo, quotes, backslashes, spaces or
-- invisible characters) · dir ({lat, lng} numbers in range, rounded to 6 decimals). Allow-lists, not deny-lists
-- (review 2026-12-14 security M1 / M2). Unknown keys refused. Returns the rows trimmed, blank optional keys dropped.
-- Any fault → BAD_FIELDS, detail 'rows'.
create function public.jc_info_rows_check(p jsonb) returns jsonb
language plpgsql stable set search_path = public, pg_temp
as $$
declare r jsonb; b jsonb; out_rows jsonb := '[]'; out_row jsonb; out_btns jsonb; v text; k text; dlat numeric; dlng numeric;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 40 then
    raise exception 'BAD_FIELDS' using detail = 'rows';
  end if;
  for r in select x from jsonb_array_elements(p) x loop
    -- CASE, not OR: jsonb_object_keys on a scalar raises, and OR doesn't promise left-to-right (review L5)
    if (case when jsonb_typeof(r) <> 'object' then true
             else exists (select 1 from jsonb_object_keys(r) kk where kk not in ('name_en', 'name_ar', 'line_en', 'line_ar', 'btns')) end) then
      raise exception 'BAD_FIELDS' using detail = 'rows';
    end if;
    begin
      out_row := jsonb_strip_nulls(jsonb_build_object(
        'name_en', jc_info_text(r, 'name_en', 60, true), 'name_ar', jc_info_text(r, 'name_ar', 60, false),
        'line_en', jc_info_text(r, 'line_en', 100, false), 'line_ar', jc_info_text(r, 'line_ar', 100, false)));
    exception when raise_exception then
      raise exception 'BAD_FIELDS' using detail = 'rows';
    end;
    out_btns := '[]';
    if r ? 'btns' then
      if jsonb_typeof(r -> 'btns') <> 'array' or jsonb_array_length(r -> 'btns') > 2 then
        raise exception 'BAD_FIELDS' using detail = 'rows';
      end if;
      for b in select x from jsonb_array_elements(r -> 'btns') x loop
        if (case when jsonb_typeof(b) <> 'object' then true
                 else (select array_agg(kk order by kk) from jsonb_object_keys(b) kk) is distinct from array['k', 'v'] end) then
          raise exception 'BAD_FIELDS' using detail = 'rows';
        end if;
        -- the kind first: a JSON null kind would make every test below NULL, and NOT NULL doesn't raise (review M1)
        if jsonb_typeof(b -> 'k') is distinct from 'string' or b ->> 'k' not in ('call', 'email', 'link', 'dir') then
          raise exception 'BAD_FIELDS' using detail = 'rows';
        end if;
        k := b ->> 'k';
        if k = 'dir' then
          if (case when jsonb_typeof(b -> 'v') <> 'object' then true
                   else (select array_agg(kk order by kk) from jsonb_object_keys(b -> 'v') kk) is distinct from array['lat', 'lng']
                        or jsonb_typeof(b #> '{v,lat}') <> 'number' or jsonb_typeof(b #> '{v,lng}') <> 'number' end) then
            raise exception 'BAD_FIELDS' using detail = 'rows';
          end if;
          dlat := (b #>> '{v,lat}')::numeric; dlng := (b #>> '{v,lng}')::numeric;
          if dlat not between -90 and 90 or dlng not between -180 and 180 then
            raise exception 'BAD_FIELDS' using detail = 'rows';
          end if;
          out_btns := out_btns || jsonb_build_array(jsonb_build_object('k', 'dir',
                        'v', jsonb_build_object('lat', round(dlat, 6), 'lng', round(dlng, 6))));
          continue;
        end if;
        if jsonb_typeof(b -> 'v') <> 'string' then raise exception 'BAD_FIELDS' using detail = 'rows'; end if;
        v := regexp_replace(b ->> 'v', '^[[:space:]]+|[[:space:]]+$', '', 'g');
        if not coalesce(
             (k = 'call'  and char_length(v) <= 40 and v ~ '^\+?[0-9 ]+$'
                          and char_length(regexp_replace(v, '[^0-9]', '', 'g')) between 3 and 20)
          or (k = 'email' and char_length(v) <= 120 and v ~ '^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$')
          or (k = 'link'  and char_length(v) <= 300
                          and v ~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~!$&()*+,;=:@%/?#-]*)?$'), false) then
          raise exception 'BAD_FIELDS' using detail = 'rows';
        end if;
        out_btns := out_btns || jsonb_build_array(jsonb_build_object('k', k, 'v', v));
      end loop;
    end if;
    if jsonb_array_length(out_btns) > 0 then out_row := out_row || jsonb_build_object('btns', out_btns); end if;
    out_rows := out_rows || jsonb_build_array(out_row);
  end loop;
  return out_rows;
end;
$$;

-- A page as json: the resident shape, or (p_admin) with hidden / sort / marked_at / created_at. Never updated_by.
create function public.jc_info_page_json(p public.jc_info_pages, p_admin boolean) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
           'id', p.id, 'title_en', p.title_en, 'title_ar', p.title_ar, 'line_en', p.line_en, 'line_ar', p.line_ar,
           'body_en', p.body_en, 'body_ar', p.body_ar, 'rows', p.rows, 'updated_at', p.updated_at,
           'recent', coalesce(p.marked_at > now() - interval '7 days', false))
         || case when p_admin then jsonb_build_object('hidden', p.hidden, 'sort', p.sort, 'marked_at', p.marked_at,
                                                      'created_at', p.created_at)
                 else '{}'::jsonb end;
$$;

revoke all on function public.jc_info_text(jsonb, text, int, boolean), public.jc_info_rows_check(jsonb),
  public.jc_info_page_json(public.jc_info_pages, boolean) from public, anon, authenticated;

-- ---------- 3. residents ----------
create function public.jc_info_pages() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'community');
  return coalesce((
    select jsonb_agg(jc_info_page_json(p, false) order by p.sort, p.created_at, p.id)
      from jc_info_pages p
     where p.community_id = v_comm and not p.hidden), '[]'::jsonb);
end;
$$;

-- ---------- 4. community admins ----------
create function public.jc_admin_info_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  return coalesce((
    select jsonb_agg(jc_info_page_json(p, true) order by p.sort, p.created_at, p.id)
      from jc_info_pages p where p.community_id = v_comm), '[]'::jsonb);
end;
$$;

create function public.jc_admin_info_save(p_id uuid, p_page jsonb, p_seen timestamptz, p_mark boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_comm text; pg public.jc_info_pages; n int;
  t_en text; t_ar text; l_en text; l_ar text; b_en text; b_ar text; v_rows jsonb;
begin
  v_comm := jc_assert_admin('community');
  -- the whole page, every save: an omitted optional field or `rows` is cleared. ≤ 60 000 bytes in all, so 30 pages
  -- stay a light read for residents (review 2026-12-14 security M3)
  if p_page is null or jsonb_typeof(p_page) <> 'object' or octet_length(p_page::text) > 60000 then
    raise exception 'BAD_FIELDS' using detail = 'page';
  end if;
  if exists (select 1 from jsonb_object_keys(p_page) kk
              where kk not in ('title_en', 'title_ar', 'line_en', 'line_ar', 'body_en', 'body_ar', 'rows')) then
    raise exception 'BAD_FIELDS' using detail = 'page';
  end if;
  t_en := jc_info_text(p_page, 'title_en', 60, true);
  t_ar := jc_info_text(p_page, 'title_ar', 60, false);
  l_en := jc_info_text(p_page, 'line_en', 100, false);
  l_ar := jc_info_text(p_page, 'line_ar', 100, false);
  b_en := jc_info_text(p_page, 'body_en', 4000, false);
  b_ar := jc_info_text(p_page, 'body_ar', 4000, false);
  v_rows := jc_info_rows_check(coalesce(p_page -> 'rows', '[]'::jsonb));

  if p_id is null then
    -- the community row lock serialises creates, so two admins can't both pass the cap
    -- NO KEY UPDATE: still serialises creates / moves, but doesn't block the FK KEY SHARE lock jc_admin_log_add takes
    -- (FOR UPDATE could deadlock against a hide / update holding a page row; review 2026-12-14 database M2)
    perform 1 from jc_communities where id = v_comm for no key update;
    select count(*) into n from jc_info_pages where community_id = v_comm;
    if n >= 30 then raise exception 'TOO_MANY'; end if;
    insert into jc_info_pages (community_id, sort, title_en, title_ar, line_en, line_ar, body_en, body_ar, rows,
                               marked_at, updated_at, updated_by)
    values (v_comm, coalesce((select max(sort) from jc_info_pages where community_id = v_comm), 0) + 1,
            t_en, t_ar, l_en, l_ar, b_en, b_ar, v_rows,
            case when coalesce(p_mark, false) then now() end, clock_timestamp(), auth.uid())
    returning * into pg;
  else
    select * into pg from jc_info_pages where id = p_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- compared to the millisecond: a browser Date keeps milliseconds only (review 2026-12-14 database M3); clock_timestamp
    -- below still gives two saves different stamps
    if p_seen is null or date_trunc('milliseconds', pg.updated_at) is distinct from date_trunc('milliseconds', p_seen) then
      raise exception 'STALE';
    end if;
    -- clock_timestamp, not now(): two saves in one transaction still get different stamps
    update jc_info_pages
       set title_en = t_en, title_ar = t_ar, line_en = l_en, line_ar = l_ar, body_en = b_en, body_ar = b_ar,
           rows = v_rows, marked_at = case when coalesce(p_mark, false) then now() else marked_at end,
           updated_at = clock_timestamp(), updated_by = auth.uid()
     where id = p_id
    returning * into pg;
  end if;
  perform jc_admin_log_add(v_comm, 'info_save', jsonb_build_object('page', pg.id));
  return jc_info_page_json(pg, true);
end;
$$;

create function public.jc_admin_info_hide(p_id uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; pg public.jc_info_pages;
begin
  v_comm := jc_assert_admin('community');
  if p_hidden is null then raise exception 'BAD_FIELDS' using detail = 'hidden'; end if;
  -- updated_at is not touched: hiding doesn't make another admin's open edit stale
  update jc_info_pages set hidden = p_hidden
   where id = p_id and community_id = v_comm and hidden is distinct from p_hidden
  returning * into pg;
  if found then
    perform jc_admin_log_add(v_comm, 'info_hide', jsonb_build_object('page', pg.id, 'hidden', p_hidden));
    return jc_info_page_json(pg, true);
  end if;
  select * into pg from jc_info_pages where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jc_info_page_json(pg, true);   -- already in that state: nothing to do
end;
$$;

-- One place up (p_up) or down. Renumbers the community's pages 1..n first, so equal sorts can't stick.
-- Order only: not logged. Returns the admin list.
create function public.jc_admin_info_move(p_id uuid, p_up boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_pos int; v_other uuid;
begin
  v_comm := jc_assert_admin('community');
  if p_up is null then raise exception 'BAD_FIELDS' using detail = 'up'; end if;
  perform 1 from jc_communities where id = v_comm for no key update;   -- one reorder at a time per community (review M2)
  update jc_info_pages p set sort = o.rn
    from (select id, row_number() over (order by sort, created_at, id) rn
            from jc_info_pages where community_id = v_comm) o
   where p.id = o.id and p.sort is distinct from o.rn;
  select sort into v_pos from jc_info_pages where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  select id into v_other from jc_info_pages
   where community_id = v_comm and sort = v_pos + case when p_up then -1 else 1 end;
  if v_other is not null then
    update jc_info_pages set sort = case when id = p_id then sort + case when p_up then -1 else 1 end
                                         else v_pos end
     where id in (p_id, v_other);
  end if;
  return jc_admin_info_list();
end;
$$;

revoke all on function public.jc_info_pages(), public.jc_admin_info_list(),
  public.jc_admin_info_save(uuid, jsonb, timestamptz, boolean), public.jc_admin_info_hide(uuid, boolean),
  public.jc_admin_info_move(uuid, boolean) from public, anon;
grant execute on function public.jc_info_pages(), public.jc_admin_info_list(),
  public.jc_admin_info_save(uuid, jsonb, timestamptz, boolean), public.jc_admin_info_hide(uuid, boolean),
  public.jc_admin_info_move(uuid, boolean) to authenticated;

-- ---------- 5. replaced bodies (live definitions 2026-12-14 + the lines marked R6a) ----------
CREATE OR REPLACE FUNCTION public.jc_admin_module_set(p_module text, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_comm text;
  v_mods jsonb;
begin
  v_comm := jc_assert_admin('community');
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats', 'community') then   -- R6a: + community
    raise exception 'BAD_MODULE';
  end if;
  if p_on is null then raise exception 'BAD_VALUE'; end if;

  -- one statement: the row lock and the read-modify-write can't interleave with another admin's switch
  update jc_communities
     set modules = jsonb_set(modules, array[p_module],
                             (case when jsonb_typeof(modules -> p_module) = 'object' then modules -> p_module
                                   else '{}'::jsonb end) || jsonb_build_object('enabled', p_on))
   where id = v_comm
     and coalesce((modules -> p_module ->> 'enabled') = 'true', false) is distinct from p_on   -- missing / odd = off, no cast error
  returning modules into v_mods;

  if found then
    perform jc_admin_log_add(v_comm, 'module_set', jsonb_build_object('module', p_module, 'on', p_on));
    return v_mods;
  end if;
  return (select modules from jc_communities where id = v_comm);   -- already in that state: nothing to do
end;
$function$;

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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'village', h.village_key, 'type', h.home_type, 'building', h.building,
             'number', h.number_raw, 'lat', h.lat, 'lng', h.lng)
           order by h.village_key, h.building_norm, h.number_norm)
      from jc_homes h
     where h.community_id = v_comm), '[]'::jsonb);   -- HH: no hidden homes
end;
$function$;

-- ---------- 6. data: the e2e test community tries The Community ----------
update jc_communities
   set modules = jsonb_set(modules, '{community}',
                           (case when jsonb_typeof(modules -> 'community') = 'object' then modules -> 'community'
                                 else '{}'::jsonb end) || '{"enabled": true}'::jsonb)
 where id = 'e2e';
