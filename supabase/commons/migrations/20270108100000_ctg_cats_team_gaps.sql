-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CTG — four gaps from the cat team's list. Contract docs/plans/CTG-contract.md. Apply BEFORE the app is merged: an open page goes on as it was.
--
-- 1. A flagged problem can be marked as solved: jc_cat_visits.solved_at / solved_by, jc_cat_problem_solve (coordinators and community
--    admins). jc_cat_activity (IM-3's body): "problem" = not solved yet, new "solved". jc_cat_log_json (FBM's): the mark.
--    push_still_true (CVP's): a problem solved meanwhile isn't sent.
-- 2. jc_cat_tnvr_log: every change of the TNVR stage, its date or its place, written by jc_cat_save (CC-9's body). Cats with a stage
--    today get it as their first line; logged_at null = from before the history was kept (its day isn't known).
-- 3. jc_cats.team_note: written by coordinators (jc_cat_save, only when sent), read by the cat team (jc_cat_register, CC-9's body).
-- Every signature and grant stays as it is.
-- Rollback: tests/sql/rollback/20270108100000_ctg_cats_team_gaps.down.sql

set local lock_timeout = '5s';

alter table public.jc_cat_visits
  add column solved_at timestamptz,
  add column solved_by uuid references auth.users(id) on delete set null,
  add constraint jc_cat_visits_solved check (solved_at is null or problem is not null),
  add constraint jc_cat_visits_solved_by check (solved_by is null or solved_at is not null);

alter table public.jc_cats add column team_note text check (char_length(team_note) between 1 and 500);

create table public.jc_cat_tnvr_log (
  id         uuid primary key default gen_random_uuid(),
  cat_id     uuid not null references public.jc_cats(id) on delete cascade,
  tnvr       text not null,
  tnvr_on    date,
  place      text,
  logged_at  timestamptz default clock_timestamp(),
  logged_by  uuid references auth.users(id) on delete set null
);
create index jc_cat_tnvr_log_cat_idx on public.jc_cat_tnvr_log (cat_id, logged_at desc);
alter table public.jc_cat_tnvr_log enable row level security;
revoke all on table public.jc_cat_tnvr_log from public, anon, authenticated;
insert into public.jc_cat_tnvr_log (cat_id, tnvr, tnvr_on, place, logged_at)
select id, tnvr, tnvr_on, tnvr_place, null from public.jc_cats where tnvr <> 'none';

-- twice the same answer changes nothing: the first day and name stay
create function public.jc_cat_problem_solve(p_visit uuid, p_solved boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v public.jc_cat_visits%rowtype;
begin
  perform jc_cat_reader();                                           -- module first, like the other Cats writes
  v_comm := jc_assert_admin('cats');
  if p_solved is null then raise exception 'BAD_FIELDS'; end if;
  select * into v from jc_cat_visits where id = p_visit and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v.problem is null then raise exception 'BAD_FIELDS'; end if;
  if (v.solved_at is not null) <> p_solved then
    update jc_cat_visits set solved_at = case when p_solved then now() end, solved_by = case when p_solved then auth.uid() end where id = p_visit;
    perform jc_admin_log_add(v_comm, 'cat_problem_solve', jsonb_build_object('id', p_visit, 'solved', p_solved));
  end if;
  return jsonb_build_object('visit', jc_cat_log_json('visit', p_visit, true, auth.uid()));
end;
$$;
revoke all on function public.jc_cat_problem_solve(uuid, boolean) from public, anon;
grant execute on function public.jc_cat_problem_solve(uuid, boolean) to authenticated;

CREATE OR REPLACE FUNCTION public.jc_cat_log_json(p_kind text, p_id uuid, p_coord boolean, p_me uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v public.jc_cat_visits%rowtype; s public.jc_cat_sightings%rowtype; w public.jc_cat_vet_visits%rowtype; v_tz text; r jsonb;
        i public.jc_cat_incidents%rowtype;                            -- IM-3
begin
  if p_kind = 'incident' then                                        -- IM-3: programme readers only (never residents)
    select * into i from jc_cat_incidents where id = p_id;
    return jsonb_build_object(
      'kind', 'incident', 'id', i.id, 'at', i.happened_at, 'happened_at', i.happened_at, 'logged_at', i.logged_at,
      'outcome', i.outcome, 'lat', i.lat, 'lng', i.lng,
      'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name,
                                        'status', k.status)
                from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = i.cat_id),
      'description', i.description, 'note', i.note,
      'by', (select left(a.display_name, 80) from jc_accounts a where a.user_id = i.logged_by),   -- joined, never stored
      'former', i.logged_by is null,                                                                     -- RET
      'edited', i.edited_at is not null,
      'mine', i.logged_by is not distinct from p_me and p_me is not null,
      'hidden', i.hidden_at is not null,
      'can_hide', p_coord or coalesce(i.logged_by = p_me and i.logged_at > now() - interval '24 hours'
                                      and (i.hidden_at is null or i.hidden_by = p_me), false),
      'can_edit', p_coord,
      'can_mark_deceased', p_coord and i.outcome = 'killed' and i.hidden_at is null and exists (   -- security L1
         select 1 from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id)
          where k0.id = i.cat_id and k.status <> 'deceased'));
  end if;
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
      'note', w.note, 'by', w.logged_name, 'former', w.logged_by is null and w.logged_name is null,   -- RET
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
      'problem', v.problem,
      'solved', v.solved_at is not null, 'solved_on', (v.solved_at at time zone v_tz)::date,                -- CTG; the name joined, never stored
      'solved_by', (select left(a.display_name, 80) from jc_accounts a where a.user_id = v.solved_by),
      'can_solve', p_coord and v.problem is not null,
      'note', v.note, 'by', v.logged_name,
      'former', v.logged_by is null and v.logged_name is null,                                         -- RET
      'mine', v.logged_by is not distinct from p_me and p_me is not null,
      'hidden', v.hidden_at is not null,
      'can_hide', p_coord or coalesce(v.logged_by = p_me and v.logged_at > now() - interval '24 hours'
                                      and (v.hidden_at is null or v.hidden_by = p_me), false),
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
    'former', s.logged_by is null and s.logged_name is null,                                           -- RET
    'headcount', s.headcount, 'new_colony', s.new_colony,                         -- IM-2
    'linked', s.linked_at is not null,
    'mine', s.logged_by is not distinct from p_me and p_me is not null,
    'hidden', s.hidden_at is not null,
    'can_hide', p_coord or coalesce(s.logged_by = p_me and s.logged_at > now() - interval '24 hours'
                                    and (s.hidden_at is null or s.hidden_by = p_me), false));
end;
$function$;

create or replace function public.jc_cat_activity(p_station uuid, p_cat uuid, p_kind text, p_before timestamptz, p_before_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean; v_me uuid := auth.uid(); v_tz text; v_cats uuid[]; v_items jsonb; v_n int;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is not null and p_kind not in ('visit', 'sighting', 'problem', 'solved', 'unidentified', 'vet', 'incident') then raise exception 'BAD_FIELDS'; end if;  -- IM-3; CTG: solved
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
       and coalesce(p_kind, 'visit') in ('visit', 'problem', 'solved')
       and (p_kind is distinct from 'problem' or (v.problem is not null and v.solved_at is null))       -- CTG: still to be solved
       and (p_kind is distinct from 'solved' or v.solved_at is not null)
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
    union all                                                        -- IM-3: road incidents (never in a station's list)
    select 'incident', i.id, i.happened_at
      from jc_cat_incidents i
     where i.community_id = v_comm and (v_coord or i.hidden_at is null or i.logged_by = v_me)
       and coalesce(p_kind, 'incident') = 'incident' and p_station is null
       and (p_cat is null or i.cat_id = any (v_cats))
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
$$;

create or replace function public.jc_cat_register() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  return jsonb_build_object(
    'can_edit', v_coord,
    'cats', coalesce((
      -- CC-9: the chip's status for the whole cat team, its number for coordinators only
      select jsonb_agg(jc_cat_json(k, true) || jsonb_build_object('chip', k.chip)
                       || case when v_coord then jsonb_build_object('chip_number', k.chip_number) else '{}'::jsonb end
                       -- CTG: the cat team only, so here and never in jc_cat_json, which residents' answers are made of
                       || jsonb_build_object(
                            'team_note', k.team_note,
                            'merged_notes', coalesce((select jsonb_agg(jsonb_build_object('code', 'C-' || lpad(m.num::text, 3, '0'), 'note', m.team_note) order by m.num)
                                                        from jc_cats m where m.merged_into = k.id and m.team_note is not null), '[]'::jsonb),
                            'tnvr_log', coalesce((select jsonb_agg(jsonb_build_object('tnvr', l.tnvr, 'on', l.tnvr_on, 'place', l.place, 'at', l.logged_at,
                                                                                      'code', 'C-' || lpad(c2.num::text, 3, '0'))
                                                                   order by l.logged_at desc nulls last, l.tnvr_on desc nulls last, l.id)
                                                    from (select l0.* from jc_cat_tnvr_log l0
                                                           where l0.cat_id = any (array(select k.id union all select m.id from jc_cats m where m.merged_into = k.id))
                                                           order by l0.logged_at desc nulls last, l0.tnvr_on desc nulls last, l0.id limit 50) l
                                                    join jc_cats c2 on c2.id = l.cat_id), '[]'::jsonb))
                       order by k.merged_into is not null, k.num)
        from jc_cats k where k.community_id = v_comm and (v_coord or k.merged_into is null)), '[]'::jsonb));
end;
$$;

create or replace function public.jc_cat_save(p_cat uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_id uuid := p_cat; k public.jc_cats%rowtype; v_num int; v_n int; i int;
        v_area uuid; v_station uuid; v_son date; v_ton date; v_key text;
        v_text text[] := array['name', 'old_id', 'coat', 'story', 'status_source', 'sterilised_source', 'tnvr_place', 'chip_number', 'team_note'];   -- CTG: team_note
        v_lim  int[]  := array[40, 40, 120, 1000, 120, 120, 120, 40, 500];
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) x
                 where x not in ('name', 'old_id', 'coat', 'story', 'status_source', 'sterilised_source', 'tnvr_place',
                                 'sex', 'life_stage', 'status', 'ear_tip', 'ear_side', 'sterilised', 'tnvr',
                                 'status_on', 'tnvr_on', 'area_id', 'station_id', 'confirmed', 'chip', 'chip_number', 'team_note'))
     or (p_fields ? 'sex' and coalesce(p_fields ->> 'sex', '') not in ('female', 'male', 'unknown'))
     or (p_fields ? 'life_stage' and coalesce(p_fields ->> 'life_stage', '') not in ('kitten', 'adult', 'senior', 'unknown'))
     or (p_fields ? 'status' and coalesce(p_fields ->> 'status', '') not in
          ('community', 'clinic', 'foster', 'adopted', 'transferred', 'missing', 'deceased', 'unknown'))
     or (p_fields ? 'ear_tip' and coalesce(p_fields ->> 'ear_tip', '') not in ('present', 'absent', 'unclear'))
     or (p_fields ? 'sterilised' and coalesce(p_fields ->> 'sterilised', '') not in ('yes', 'no', 'unknown'))
     or (p_fields ? 'chip' and coalesce(p_fields ->> 'chip', '') not in ('unscanned', 'none', 'chipped'))   -- CC-9
     or (p_fields ? 'tnvr' and coalesce(p_fields ->> 'tnvr', '') not in ('none', 'needed', 'booked', 'captured', 'clinic', 'returned'))
     or (p_fields ? 'ear_side' and jsonb_typeof(p_fields -> 'ear_side') <> 'null' and coalesce(p_fields ->> 'ear_side', '') not in ('left', 'right'))
     or (p_fields ? 'confirmed' and jsonb_typeof(p_fields -> 'confirmed') <> 'boolean')
     or exists (select 1 from unnest(array['status_on', 'tnvr_on', 'area_id', 'station_id']) f
                 where p_fields ? f and jsonb_typeof(p_fields -> f) not in ('string', 'null'))
     -- dates strictly YYYY-MM-DD (Postgres would also take 'yesterday', 'epoch' …)
     or exists (select 1 from unnest(array['status_on', 'tnvr_on']) f
                 where jsonb_typeof(p_fields -> f) = 'string' and (p_fields ->> f) !~ '^\d{4}-\d{2}-\d{2}$') then
    raise exception 'BAD_FIELDS';
  end if;
  for i in 1 .. array_length(v_text, 1) loop
    v_key := v_text[i];
    if p_fields ? v_key and (jsonb_typeof(p_fields -> v_key) not in ('string', 'null')
                             or char_length(p_fields ->> v_key) > v_lim[i] * 4
                             or char_length(case when v_key in ('story', 'team_note') then jc_clean_text(p_fields ->> v_key)
                                                 else jc_clean_line(p_fields ->> v_key) end) > v_lim[i]) then
      raise exception 'BAD_FIELDS';
    end if;
  end loop;
  begin
    if p_fields ? 'status_on' then v_son := (p_fields ->> 'status_on')::date; end if;
    if p_fields ? 'tnvr_on' then v_ton := (p_fields ->> 'tnvr_on')::date; end if;
    if p_fields ? 'area_id' then v_area := (p_fields ->> 'area_id')::uuid; end if;
    if p_fields ? 'station_id' then v_station := (p_fields ->> 'station_id')::uuid; end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'BAD_FIELDS';
  end;
  if v_son not between date '2000-01-01' and current_date + 1 or v_ton not between date '2000-01-01' and current_date + 1 then
    raise exception 'BAD_FIELDS'; end if;
  if v_id is null then
    perform pg_advisory_xact_lock(hashtext('jc_cat_num'), hashtext(v_comm));
    select count(*) filter (where merged_into is null), coalesce(max(num), 0) + 1 into v_n, v_num
      from jc_cats where community_id = v_comm;
    if v_n >= 2000 or v_num > 9999 then raise exception 'TOO_MANY'; end if;
    begin
      insert into jc_cats (community_id, num, name, coat, created_by, updated_by)
      values (v_comm, v_num, jc_clean_line(p_fields ->> 'name'), jc_clean_line(p_fields ->> 'coat'), auth.uid(), auth.uid())
      returning * into k;
    exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
    end;
    v_id := k.id;
  else
    select * into k from jc_cats where id = v_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if k.merged_into is not null then raise exception 'MERGED'; end if;
  end if;
  -- a new / changed area or station must be active (shared lock, so it can't be archived meanwhile — db L2); an
  -- unchanged one is fine even if archived since (the editor sends the whole form back)
  if v_area is not null and v_area is distinct from k.area_id then
    perform 1 from jc_cat_areas where id = v_area and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_AREA'; end if;
  end if;
  if v_station is not null and v_station is distinct from k.station_id then
    perform 1 from jc_cat_stations where id = v_station and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_STATION'; end if;
  end if;

  begin
    update jc_cats set
      name              = case when p_fields ? 'name' then jc_clean_line(p_fields ->> 'name') else name end,
      old_id            = case when p_fields ? 'old_id' then jc_clean_line(p_fields ->> 'old_id') else old_id end,
      coat              = case when p_fields ? 'coat' then jc_clean_line(p_fields ->> 'coat') else coat end,
      story             = case when p_fields ? 'story' then jc_clean_text(p_fields ->> 'story') else story end,
      team_note         = case when p_fields ? 'team_note' then jc_clean_text(p_fields ->> 'team_note') else team_note end,   -- CTG
      sex               = coalesce(p_fields ->> 'sex', sex),
      life_stage        = coalesce(p_fields ->> 'life_stage', life_stage),
      status            = coalesce(p_fields ->> 'status', status),
      status_on         = case when p_fields ? 'status_on' then v_son else status_on end,
      status_source     = case when p_fields ? 'status_source' then jc_clean_line(p_fields ->> 'status_source') else status_source end,
      ear_tip           = coalesce(p_fields ->> 'ear_tip', ear_tip),
      -- a side sent with no ear tip is refused (the table CHECK → BAD_FIELDS); a tip changed away drops the old side
      ear_side          = case when p_fields ? 'ear_side' then p_fields ->> 'ear_side'
                               when coalesce(p_fields ->> 'ear_tip', ear_tip) <> 'present' then null else ear_side end,
      sterilised        = coalesce(p_fields ->> 'sterilised', sterilised),
      sterilised_source = case when p_fields ? 'sterilised_source' then jc_clean_line(p_fields ->> 'sterilised_source') else sterilised_source end,
      tnvr              = coalesce(p_fields ->> 'tnvr', tnvr),
      tnvr_on           = case when p_fields ? 'tnvr_on' then v_ton else tnvr_on end,
      tnvr_place        = case when p_fields ? 'tnvr_place' then jc_clean_line(p_fields ->> 'tnvr_place') else tnvr_place end,
      -- no area given but a station: the station's area (db L2: a cat with a station always has an area)
      area_id           = case when p_fields ? 'area_id' and v_area is not null then v_area
                               when (p_fields ? 'area_id' or area_id is null) and v_station is not null
                                 then (select s.area_id from jc_cat_stations s where s.id = v_station)
                               when p_fields ? 'area_id' then null else area_id end,
      station_id        = case when p_fields ? 'station_id' then v_station else station_id end,
      -- CC-9: a number sent without Chipped is refused (the table CHECK → BAD_FIELDS), and so is one of dashes only, which tidies
      -- to ''; a blank one clears it; a status changed away drops the old number
      chip              = coalesce(p_fields ->> 'chip', chip),
      chip_number       = case when p_fields ? 'chip_number'
                                 then upper(translate(jc_clean_line(p_fields ->> 'chip_number'), '٠١٢٣٤٥٦٧٨٩ .-', '0123456789'))
                               when coalesce(p_fields ->> 'chip', chip) <> 'chipped' then null else chip_number end,
      confirmed         = coalesce((p_fields ->> 'confirmed')::boolean, confirmed),
      updated_at        = now(), updated_by = auth.uid()
     where id = v_id;
  exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
  end;
  -- the usual station must sit in the usual area — checked when either changes (a station later moved to another
  -- area by CC-2 doesn't block unrelated edits of its cats)
  if exists (select 1 from jc_cats c join jc_cat_stations s on s.id = c.station_id
              where c.id = v_id and s.area_id <> c.area_id
                and (c.area_id is distinct from k.area_id or c.station_id is distinct from k.station_id)) then
    raise exception 'BAD_STATION';
  end if;

  -- the status history: the first entry on create, then one per change of status / date / source
  if p_cat is null or (p_fields ? 'status' and p_fields ->> 'status' <> k.status)
     or (p_fields ? 'status_on' and v_son is distinct from k.status_on)
     or (p_fields ? 'status_source' and jc_clean_line(p_fields ->> 'status_source') is distinct from k.status_source) then
    insert into jc_cat_status_log (cat_id, status, status_on, source, logged_by)
    select id, status, status_on, status_source, auth.uid() from jc_cats where id = v_id;
  end if;

  -- CTG: the TNVR history, by what was stored before and after
  insert into jc_cat_tnvr_log (cat_id, tnvr, tnvr_on, place, logged_by)
  select c.id, c.tnvr, c.tnvr_on, c.tnvr_place, auth.uid() from jc_cats c
   where c.id = v_id and case when p_cat is null then c.tnvr <> 'none'
                              else (c.tnvr, c.tnvr_on, c.tnvr_place) is distinct from (k.tnvr, k.tnvr_on, k.tnvr_place) end;

  perform jc_admin_log_add(v_comm, 'cat_save', jsonb_build_object(
    'cat_id', v_id, 'new', p_cat is null, 'fields', (select jsonb_agg(x order by x) from jsonb_object_keys(p_fields) x)));
  return jc_cat_register();
end;
$$;

create or replace function jc_private.push_still_true(p_kind text, p_user uuid, p_comm text, p_since timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select case p_kind
    when 'home_member' then exists (
      select 1 from jc_home_members me join jc_home_members m on m.home_id = me.home_id and m.user_id <> me.user_id
       where me.user_id = p_user and me.community_id = p_comm and m.via = 'invite'
         and m.joined_at >= p_since and m.joined_at > me.joined_at)
    when 'cat_report' then exists (
      select 1 from jc_stray_reports r where r.community_id = p_comm and r.state = 'open' and r.species = 'cat'
         and r.created_at >= p_since and r.reporter is distinct from p_user)
    when 'cat_vet_due' then exists (select 1 from jc_private.push_vet_cats(p_user, p_comm))
    when 'cat_incident' then exists (
      select 1 from jc_cat_incidents i where i.community_id = p_comm and i.hidden_at is null
         and i.logged_at >= p_since and i.logged_by is distinct from p_user)
    when 'cat_problem' then exists (               -- CVP
      select 1 from jc_cat_visits v where v.community_id = p_comm and v.hidden_at is null and v.problem is not null and v.solved_at is null   -- CTG
         and v.logged_at >= p_since and v.logged_by is distinct from p_user)
    when 'admin_pin' then exists (
      select 1 from jc_admin_notices n join jc_homes h on h.id = n.home_id
       where n.community_id = p_comm and n.kind = 'pin_flag' and n.resolved_at is null and n.created_at >= p_since
         and h.flags ?| array['pin_far', 'pin_near'])
    when 'admin_left' then exists (
      select 1 from jc_admin_notices n
       where n.community_id = p_comm and n.kind = 'departure' and n.resolved_at is null and n.created_at >= p_since)
    when 'admin_moderation' then exists (
      select 1 from jc_admin_notices n
       where n.community_id = p_comm and n.kind = 'moderation_spike' and n.resolved_at is null and n.created_at >= p_since)
    when 'admin_full' then exists (                -- NTF-d: still on Households' Waiting for you list (jc_admin_homes_list)
      select 1 from jc_admin_notices n
        join jc_home_invites i on i.id::text = n.detail ->> 'invite_id' and i.community_id = p_comm
                              and i.used_at is null and i.declined_at is null
        join jc_accounts a on a.user_id = i.requested_by
       where n.community_id = p_comm and n.kind = 'over_cap' and n.created_at >= p_since and i.requested_by <> p_user)
    when 'admin_reports' then exists (             -- the hour's reports that made the spike
      select 1 from jc_market_reports r
       where r.community_id = p_comm and r.resolved_at is null and r.created_at > p_since - interval '1 hour')
    else false end;
$$;
