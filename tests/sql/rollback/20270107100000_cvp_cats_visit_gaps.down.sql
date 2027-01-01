-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20270107100000_cvp_cats_visit_gaps.sql (CVP). Run in one transaction. The three functions go back to NTF-d's, CC-5's and FBM's; the kind, its queued
-- notifications and the choices for it are dropped, other choices stay. Cats keep what vet visits set on them; what was there before is lost.
-- Put the app back first.
set local lock_timeout = '5s';
drop trigger jc_cat_visits_push on public.jc_cat_visits;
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

create or replace function public.jc_cat_vet_add(p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_tz text; v_today date; v_on date; v_due date; v_id uuid; v_cats uuid[]; v_done text[];
        v_clinic text; v_vname text; v_inv text; v_url text; v_note text; v_vac text; v_shared boolean;
begin
  perform jc_cat_reader();                                           -- module first, like the other Cats writes
  v_comm := jc_assert_admin('cats');
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) x
                 where x not in ('visited_on', 'clinic', 'done', 'vaccine', 'vaccine_name', 'next_due', 'invoice_no',
                                 'doc_url', 'shared', 'note', 'cats'))
     or exists (select 1 from unnest(array['visited_on', 'clinic', 'vaccine', 'vaccine_name', 'next_due', 'invoice_no',
                                           'doc_url', 'note']) t
                 where p_fields ? t and jsonb_typeof(p_fields -> t) not in ('string', 'null'))
     or (p_fields ? 'shared' and jsonb_typeof(p_fields -> 'shared') not in ('boolean', 'null'))
     or jsonb_typeof(p_fields -> 'done') is distinct from 'array'
     or jsonb_typeof(p_fields -> 'cats') is distinct from 'array'
     or char_length(p_fields ->> 'note') > 2000 or char_length(p_fields ->> 'clinic') > 1000
     or char_length(p_fields ->> 'vaccine_name') > 1000 or char_length(p_fields ->> 'invoice_no') > 1000
     or char_length(p_fields ->> 'doc_url') > 2000 then
    raise exception 'BAD_FIELDS';
  end if;
  -- only now are both known to be arrays (OR doesn't short-circuit reliably)
  if jsonb_array_length(p_fields -> 'cats') > 200 or jsonb_array_length(p_fields -> 'done') > 20
     or exists (select 1 from jsonb_array_elements(p_fields -> 'done') d where jsonb_typeof(d) <> 'string') then
    raise exception 'BAD_FIELDS';
  end if;
  -- what was done: known keys, at least one
  select coalesce(array_agg(distinct d order by d), '{}') into v_done from jsonb_array_elements_text(p_fields -> 'done') d;
  if cardinality(v_done) = 0 or not v_done <@ array['checkup', 'sterilisation', 'vaccination', 'deworming', 'parasites',
                                                     'treatment', 'surgery', 'microchip', 'other'] then
    raise exception 'BAD_DONE';
  end if;
  v_vac := nullif(p_fields ->> 'vaccine', '');
  if v_vac is not null and v_vac not in ('rabies', 'core', 'other') then raise exception 'BAD_VACCINE'; end if;
  if (v_vac is not null) <> ('vaccination' = any (v_done)) then raise exception 'BAD_VACCINE'; end if;
  v_vname := jc_clean_line(p_fields ->> 'vaccine_name');
  if v_vname is not null and v_vac is null then raise exception 'BAD_VACCINE'; end if;
  -- dates
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v_comm;
  v_today := (now() at time zone v_tz)::date;
  if coalesce(p_fields ->> 'visited_on', '') = '' then v_on := v_today;
  elsif (p_fields ->> 'visited_on') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'BAD_DATE';
  else
    begin v_on := (p_fields ->> 'visited_on')::date; exception when others then raise exception 'BAD_DATE'; end;
  end if;
  if v_on > v_today or v_on < date '2000-01-01' then raise exception 'BAD_DATE'; end if;
  if coalesce(p_fields ->> 'next_due', '') <> '' then
    if (p_fields ->> 'next_due') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'BAD_DUE'; end if;
    begin v_due := (p_fields ->> 'next_due')::date; exception when others then raise exception 'BAD_DUE'; end;
    if v_due <= v_on or v_due > v_on + interval '5 years' then raise exception 'BAD_DUE'; end if;
  end if;
  -- the Drive link
  v_url := nullif(btrim(p_fields ->> 'doc_url'), '');
  if v_url is not null and (char_length(v_url) > 500
                            or v_url !~ '^https://(drive\.google\.com/(file/d/|open\?id=|drive/(u/[0-9]+/)?folders/)|docs\.google\.com/(document|spreadsheets|presentation)/d/)[^[:space:]<>"''\\]*$') then
    raise exception 'BAD_LINK';
  end if;
  v_clinic := jc_clean_line(p_fields ->> 'clinic');
  v_inv := jc_clean_line(p_fields ->> 'invoice_no');
  v_note := jc_clean_text(p_fields ->> 'note');
  if char_length(v_clinic) > 120 or char_length(v_vname) > 80 or char_length(v_inv) > 60 or char_length(v_note) > 500 then
    raise exception 'BAD_FIELDS';
  end if;
  v_shared := coalesce((p_fields ->> 'shared')::boolean, false);
  if v_shared and v_inv is null and v_url is null then raise exception 'NO_INVOICE'; end if;
  -- cats: 1–60 distinct uuids of this community, not merged
  begin
    select coalesce(array_agg(distinct x::uuid), '{}') into v_cats from jsonb_array_elements_text(p_fields -> 'cats') x;
  exception when others then raise exception 'BAD_CAT';
  end;
  if cardinality(v_cats) = 0 then raise exception 'NO_CAT'; end if;
  if cardinality(v_cats) > 60
     -- security L2: lock the cats so a merge can't land between this check and the insert
     or (select count(*) from (select 1 from jc_cats where id = any (v_cats) and community_id = v_comm and merged_into is null
                                 for share) x) <> cardinality(v_cats) then
    raise exception 'BAD_CAT';
  end if;
  perform jc_rate_take(auth.uid(), 'cat_log', 60, interval '1 hour');
  insert into jc_cat_vet_visits (community_id, visited_on, clinic, done, vaccine, vaccine_name, next_due, invoice_no,
                                 doc_url, shared, note, logged_by, logged_name)
  values (v_comm, v_on, v_clinic, v_done, v_vac, v_vname, v_due, v_inv, v_url, v_shared, v_note, auth.uid(),
          left((select display_name from jc_accounts where user_id = auth.uid()), 80))
  returning id into v_id;
  insert into jc_cat_vet_cats (visit_id, cat_id) select v_id, c from unnest(v_cats) c;
  perform jc_admin_log_add(v_comm, 'cat_vet_add', jsonb_build_object('id', v_id, 'cats', cardinality(v_cats)));
  return jsonb_build_object('vet', jc_cat_log_json('vet', v_id, true, auth.uid()));
end;
$$;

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
  if p_kind is null or p_kind not in ('visit', 'sighting', 'vet', 'incident') or p_hidden is null then raise exception 'BAD_FIELDS'; end if;  -- security L4; IM-3
  if p_kind = 'vet' and not v_coord then raise exception 'NOT_ADMIN'; end if;  -- CC-5: coordinators only (db L3: before the lock)
  if p_kind = 'visit' then
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'vet' then                                          -- CC-5
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_vet_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'incident' then                                     -- IM-3
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_incidents where id = p_id and community_id = v_comm for update;
  else
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_sightings where id = p_id and community_id = v_comm for update;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- FBM: logged_by is null once the author's account is deleted; null never means "yes, theirs"
  if not (v_coord or coalesce(v_by = auth.uid() and v_at > now() - interval '24 hours', false)) then raise exception 'NOT_ADMIN'; end if;
  -- security M1: an author never undoes a coordinator's hide; FBM: nor hides it again (that would put their own name on
  -- the hide once the coordinator's account is gone)
  if not v_coord and v_hidden is not null and v_hid_by is distinct from auth.uid() then raise exception 'NOT_ADMIN'; end if;
  if p_kind = 'visit' then
    update jc_cat_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                             hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'vet' then                                          -- CC-5
    update jc_cat_vet_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                 hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'incident' then                                     -- IM-3
    update jc_cat_incidents set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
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
$function$;

drop function jc_private.cat_vet_undo(uuid);
drop function jc_private.cat_vet_family(uuid, uuid, text);
drop function jc_private.cat_vet_apply(uuid);
alter table public.jc_cat_vet_cats drop column old_sterilised, drop column old_sterilised_source, drop column old_chip;
delete from public.jc_push_queue where kind = 'cat_problem';
update public.jc_push_prefs set kinds = array_remove(kinds, 'cat_problem'), updated_at = now() where 'cat_problem' = any (kinds);
delete from public.jc_push_kinds where kind = 'cat_problem';
delete from supabase_migrations.schema_migrations where version = '20270107100000';
