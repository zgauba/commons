-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DOWN for 20261208190000_im3_cat_incidents.sql. Roll the app back first (IM-4 calls the new functions).
-- Run it in one transaction (db M2):
--   { echo begin; echo "set local im3.allow_data_loss = 'yes';"; cat <this file>; echo commit; } > down.sql
--   supabase db query --linked -f down.sql
-- Drops every recorded road incident, so it refuses while incidents exist unless im3.allow_data_loss = 'yes'.
-- Not undone: cats marked Deceased by an incident (source "Road incident") and their status entries; cat_save and
-- cat_incident_edit rows in jc_admin_log.
-- The three replaced functions return to their pre-IM-3 live bodies (pg_get_functiondef, 2026-12-08): valid only while
-- IM-3 is the latest change to jc_cat_activity, jc_cat_log_hide and jc_cat_log_json.
-- Rehearsed by tests/sql/rollback/im3_rehearse.sh (contract row 8).

-- guard:start
do $guard$ begin
  if exists (select 1 from public.jc_cat_incidents)
     and current_setting('im3.allow_data_loss', true) is distinct from 'yes' then
    raise exception 'IM3_DOWN_WOULD_DROP_INCIDENTS';
  end if;
end $guard$
-- guard:end
;

drop function public.jc_cat_incident_add(jsonb);
drop function public.jc_cat_incident_edit(uuid, jsonb);
drop function public.jc_cat_incident_mark_deceased(uuid);
drop function public.jc_cat_incident_points(integer);
drop function public.jc_cat_incidents_public(integer);

CREATE OR REPLACE FUNCTION public.jc_cat_activity(p_station uuid, p_cat uuid, p_kind text, p_before timestamp with time zone, p_before_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_coord boolean; v_me uuid := auth.uid(); v_tz text; v_cats uuid[]; v_items jsonb; v_n int;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is not null and p_kind not in ('visit', 'sighting', 'problem', 'unidentified', 'vet') then raise exception 'BAD_FIELDS'; end if;
  if p_station is not null and not exists (select 1 from jc_cat_stations where id = p_station and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  if p_cat is not null then
    if not exists (select 1 from jc_cats where id = p_cat and community_id = v_comm) then raise exception 'NOT_FOUND'; end if;
    select array_agg(id) into v_cats from jc_cats where community_id = v_comm and (id = p_cat or merged_into = p_cat);
  end if;
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v_comm;
  with e as (
    select 'visit' as kind, v.id,
           case when v.visited_on = (v.logged_at at time zone v_tz)::date then v.logged_at
                else (v.visited_on + time '12:00') at time zone v_tz end as at
      from jc_cat_visits v
     where v.community_id = v_comm and (v_coord or v.hidden_at is null or v.logged_by = v_me)
       and coalesce(p_kind, 'visit') in ('visit', 'problem') and (p_kind is distinct from 'problem' or v.problem is not null)
       and (p_station is null or v.station_id = p_station)
       and (p_cat is null or exists (select 1 from jc_cat_visit_cats vc where vc.visit_id = v.id and vc.cat_id = any (v_cats)))
    union all
    select 'sighting', s.id, s.seen_at
      from jc_cat_sightings s
     where s.community_id = v_comm and (v_coord or s.hidden_at is null or s.logged_by = v_me)
       and coalesce(p_kind, 'sighting') in ('sighting', 'unidentified') and (p_kind is distinct from 'unidentified' or s.cat_id is null)
       and (p_station is null or s.station_id = p_station)
       and (p_cat is null or s.cat_id = any (v_cats))
    union all                                                        -- CC-5: vet visits (never in a station's list)
    select 'vet', w.id,
           case when w.visited_on = (w.logged_at at time zone v_tz)::date then w.logged_at
                else (w.visited_on + time '12:00') at time zone v_tz end
      from jc_cat_vet_visits w
     where w.community_id = v_comm and (v_coord or w.hidden_at is null)
       and coalesce(p_kind, 'vet') = 'vet' and p_station is null
       and (p_cat is null or exists (select 1 from jc_cat_vet_cats vc where vc.visit_id = w.id and vc.cat_id = any (v_cats)))
  ), page as (
    select * from e
     where p_before is null or (e.at, e.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))
     order by e.at desc, e.id desc limit 51
  )
  select coalesce(jsonb_agg(jc_cat_log_json(kind, id, v_coord, v_me) order by at desc, id desc) filter (where rn <= 50), '[]'::jsonb),
         count(*)
    into v_items, v_n
    from (select page.*, row_number() over (order by at desc, id desc) rn from page) x;
  return jsonb_build_object('items', v_items, 'more', v_n > 50, 'can_edit', v_coord);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.jc_cat_log_hide(p_kind text, p_id uuid, p_hidden boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_coord boolean; v_by uuid; v_at timestamptz; v_hidden timestamptz; v_hid_by uuid;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is null or p_kind not in ('visit', 'sighting', 'vet') or p_hidden is null then raise exception 'BAD_FIELDS'; end if;  -- security L4
  if p_kind = 'vet' and not v_coord then raise exception 'NOT_ADMIN'; end if;  -- CC-5: coordinators only (db L3: before the lock)
  if p_kind = 'visit' then
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'vet' then                                          -- CC-5
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_vet_visits where id = p_id and community_id = v_comm for update;
  else
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_sightings where id = p_id and community_id = v_comm for update;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not (v_coord or (v_by = auth.uid() and v_at > now() - interval '24 hours')) then raise exception 'NOT_ADMIN'; end if;
  -- security M1: an author never undoes a coordinator's hide
  if not v_coord and not p_hidden and v_hidden is not null and v_hid_by is distinct from auth.uid() then raise exception 'NOT_ADMIN'; end if;
  if p_kind = 'visit' then
    update jc_cat_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                             hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'vet' then                                          -- CC-5
    update jc_cat_vet_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                 hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  else
    update jc_cat_sightings set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  end if;
  if (v_hidden is not null) <> p_hidden then
    perform jc_admin_log_add(v_comm, 'cat_log_hide', jsonb_build_object('kind', p_kind, 'id', p_id, 'hidden', p_hidden));
  end if;
  return jsonb_build_object(p_kind, jc_cat_log_json(p_kind, p_id, v_coord, auth.uid()));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.jc_cat_log_json(p_kind text, p_id uuid, p_coord boolean, p_me uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v public.jc_cat_visits%rowtype; s public.jc_cat_sightings%rowtype; w public.jc_cat_vet_visits%rowtype; v_tz text; r jsonb;
begin
  if p_kind = 'vet' then                                             -- CC-5
    select * into w from jc_cat_vet_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = w.community_id;
    return jsonb_build_object(
      'kind', 'vet', 'id', w.id,
      'at', case when w.visited_on = (w.logged_at at time zone v_tz)::date then w.logged_at
                 else (w.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', w.visited_on, 'logged_at', w.logged_at,
      'clinic', w.clinic, 'done', to_jsonb(w.done), 'vaccine', w.vaccine, 'vaccine_name', w.vaccine_name,
      'next_due', w.next_due, 'overdue', w.next_due is not null and w.next_due < (now() at time zone v_tz)::date,
      'shared', w.shared,
      -- invoice number + Drive link: coordinators, or everyone once shared
      'invoice_no', case when p_coord or w.shared then w.invoice_no end,
      'doc_url', case when p_coord or w.shared then w.doc_url end,
      'note', w.note, 'by', w.logged_name,
      'mine', w.logged_by is not distinct from p_me and p_me is not null,
      'hidden', w.hidden_at is not null,
      'can_hide', p_coord,
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_vet_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = w.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb));
  end if;
  if p_kind = 'visit' then
    select * into v from jc_cat_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v.community_id;
    select jsonb_build_object(
      'kind', 'visit', 'id', v.id,
      'at', case when v.visited_on = (v.logged_at at time zone v_tz)::date then v.logged_at
                 else (v.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', v.visited_on, 'logged_at', v.logged_at,
      'station', jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                    'area_id', st.area_id),
      'food', v.food, 'water', v.water, 'cleaned', v.cleaned,
      'headcount', v.headcount, 'unfamiliar', v.unfamiliar, 'kittens', v.kittens,
      'problem', v.problem, 'note', v.note, 'by', v.logged_name,
      'mine', v.logged_by is not distinct from p_me and p_me is not null,
      'hidden', v.hidden_at is not null,
      'can_hide', p_coord or (v.logged_by = p_me and v.logged_at > now() - interval '24 hours'
                              and (v.hidden_at is null or v.hidden_by = p_me)),
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_visit_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = v.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb))
      into r
      from jc_cat_stations st where st.id = v.station_id;
    return r;
  end if;
  select * into s from jc_cat_sightings where id = p_id;
  return jsonb_build_object(
    'kind', 'sighting', 'id', s.id, 'at', s.seen_at, 'seen_at', s.seen_at, 'logged_at', s.logged_at,
    'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
              from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = s.cat_id),
    'description', s.description,
    'station', (select jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                          'area_id', st.area_id)
                  from jc_cat_stations st where st.id = s.station_id),
    'area_id', s.area_id, 'lat', s.lat, 'lng', s.lng, 'note', s.note, 'by', s.logged_name,
    'headcount', s.headcount, 'new_colony', s.new_colony,                         -- IM-2
    'linked', s.linked_at is not null,
    'mine', s.logged_by is not distinct from p_me and p_me is not null,
    'hidden', s.hidden_at is not null,
    'can_hide', p_coord or (s.logged_by = p_me and s.logged_at > now() - interval '24 hours'
                            and (s.hidden_at is null or s.hidden_by = p_me)));
end;
$function$
;

drop function public.jc_cat_incident_deceased(public.jc_cat_incidents);
drop function public.jc_cat_incident_check(jsonb, text, boolean, public.jc_cat_incidents);
drop table public.jc_cat_incidents;
