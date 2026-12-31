-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- RMV — Remove takes someone out of Commons, and nobody else can take the person who runs Commons out of anything.
-- Contract docs/plans/RMV-contract.md, rows 1 to 8b. Applied after 20261231120000 (SMF), just before the app pull request is merged (row 8).
--
-- 1. jc_private.runs_commons_guard(user): stops with RUNS_COMMONS when that person has a row in jc_platform_owners and someone else is signed
--    in. The person themselves, the nightly jobs and SQL run by hand aren't stopped.
-- 2. One trigger with that check before a row is deleted from the six tables that say who is in and who may do what. It covers Remove, with
--    and without deleting the account, taking away a role or an event role, and any function written later that deletes such a row.
-- 3. jc_admin_member_remove also deletes the membership (jc_accounts): every other function already asks for it. Before that it ends the
--    person's requests to join a home, their requests to borrow, their listings, and a photo upload they had begun.
-- 4. jc_account_delete also works for someone who is signed in and not a member.
-- 5. jc_cat_station_save runs the check itself: it deletes and rewrites a station's people on every save.
-- 6. jc_admin_code_rotate: a new admin code leaves the unlock of the person who runs Commons valid, like the caller's own.
-- 3 to 6 start from the live bodies; the changed places are marked RMV. Names, parameters, answers and permissions: unchanged. The two new
-- functions can be called by nobody. Stored rows: none change.
-- Rollback: tests/sql/rollback/20261231130000_rmv_remove_member.down.sql

set local lock_timeout = '5s';

create function jc_private.runs_commons_guard(p_user uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is distinct from p_user and auth.uid() is not null
     and exists (select 1 from jc_platform_owners where user_id = p_user) then raise exception 'RUNS_COMMONS'; end if;
end;
$$;

create function jc_private.runs_commons_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.runs_commons_guard(old.user_id);
  return old;
end;
$$;

revoke all on function jc_private.runs_commons_guard(uuid), jc_private.runs_commons_trg() from public, anon, authenticated, service_role;

create trigger jc_accounts_runs_commons before delete on public.jc_accounts
  for each row execute function jc_private.runs_commons_trg();
create trigger jc_home_members_runs_commons before delete on public.jc_home_members
  for each row execute function jc_private.runs_commons_trg();
create trigger jc_module_admins_runs_commons before delete on public.jc_module_admins
  for each row execute function jc_private.runs_commons_trg();
create trigger jc_admin_grants_runs_commons before delete on public.jc_admin_grants
  for each row execute function jc_private.runs_commons_trg();
create trigger jc_event_admins_runs_commons before delete on public.jc_event_admins
  for each row execute function jc_private.runs_commons_trg();
create trigger jc_platform_owners_runs_commons before delete on public.jc_platform_owners
  for each row execute function jc_private.runs_commons_trg();

CREATE OR REPLACE FUNCTION public.jc_admin_member_remove(p_user uuid, p_delete_account boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_home uuid; v_scopes text[]; v_codes text[]; v_events int;  -- R4a-2, R4a-3
        v_me uuid; v_links int;                                                   -- R4a-3
begin
  -- R4a-3: advisory lock before the gate (see jc_module_admin_revoke: lock order, no deadlock)
  select o_user, o_community into v_me, v_comm from jc_me();
  perform pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(v_comm));
  v_comm := jc_assert_admin('community');
  if p_user = auth.uid() then raise exception 'USE_ACCOUNT_DELETE'; end if;
  if not exists (select 1 from jc_accounts where user_id = p_user and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  -- RMV: requests to join a home end first. This waits for an approval of the same person in the same instant, so that the next line
  -- sees the home they just got
  update jc_home_invites set requested_by = null
   where requested_by = p_user and used_at is null and declined_at is null;
  -- RMV: no home can be claimed or joined from here on
  perform 1 from jc_accounts where user_id = p_user for update;
  v_home := jc_home_detach(p_user, false);
  -- R4a-2
  with gone as (delete from jc_module_admins where user_id = p_user and community_id = v_comm returning scope)
  select array_agg(scope order by scope) into v_scopes from gone;
  -- R4a-3: code unlocks and per-event grants end too
  with gone as (delete from jc_admin_grants where user_id = p_user and community_id = v_comm returning scope)
  select array_agg(scope order by scope) into v_codes from gone;
  with gone as (delete from jc_event_admins where user_id = p_user and community_id = v_comm returning 1)
  select count(*) into v_events from gone;
  if jc_community_admin_count(v_comm) = 0 then raise exception 'LAST_ADMIN'; end if;   -- R4a-3
  v_links := jc_admin_links_cancel_by(p_user, v_comm);                            -- R4a-3
  if coalesce(p_delete_account, false) then
    perform jc_private.account_forget(array[p_user]);   -- RET: Cats names, organizer-log targets
    delete from auth.users where id = p_user;
  else
    -- RMV: closed as the nightly clean-up closes them (jc_market_retention), expired ones too: Relist could bring those back
    update jc_market_listings set state = 'closed', contact = null, closed_at = coalesce(closed_at, now()), updated_at = now()
     where poster = p_user and state in ('open', 'expired');
    -- RMV: their unanswered requests to borrow, as in jc_market_borrow_withdraw
    update jc_market_loans set state = 'withdrawn', decided_at = now(), borrower_home = null
     where borrower = p_user and state = 'requested';
    -- RMV: a photo they had begun to add to a stray report: without this it could still be uploaded for 15 minutes
    update jc_pet_photos set state = 'retired', retired_at = now()
     where state = 'pending' and path in (select pending_photo_path from jc_stray_reports where pending_photo_by = p_user);
    update jc_stray_reports set pending_photo_path = null, pending_photo_by = null, pending_photo_at = null
     where pending_photo_by = p_user;
    -- RMV: the membership itself. Name, settings, activity days, what they have seen and the digest go with it
    delete from jc_accounts where user_id = p_user;
    -- RMV: again, for a link to a full home used a moment ago: nobody could see that request, and it would be back if they join again
    update jc_home_invites set requested_by = null
     where requested_by = p_user and used_at is null and declined_at is null;
  end if;
  perform jc_admin_log_add(v_comm, 'member_remove', jsonb_build_object(
    'user_id', p_user, 'home_id', v_home, 'account_deleted', coalesce(p_delete_account, false),
    'module_admin_removed', to_jsonb(coalesce(v_scopes, '{}')),                  -- R4a-2
    'code_unlocks_removed', to_jsonb(coalesce(v_codes, '{}')),                   -- R4a-3
    'event_admin_removed', v_events, 'links_cancelled', v_links)
    - case when coalesce(p_delete_account, false) then 'user_id' else '' end);   -- RET: a deleted account's id is never logged
  return jc_admin_homes_list();
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_account_delete(p_confirm text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
        v_last boolean := false; v_links int := 0;   -- LAD
begin
  if p_confirm is null or p_confirm not in ('DELETE', 'DELETE_LAST_ADMIN') then raise exception 'CONFIRM_REQUIRED'; end if;   -- LAD: the second word
  -- RMV: also for someone who isn't a member (removed by an admin, or never finished joining): the part about admins doesn't concern them
  v_user := auth.uid();
  if v_user is null then raise exception 'NOT_SIGNED_IN'; end if;
  if exists (select 1 from jc_accounts where user_id = v_user) then
    select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
    -- LAD: the same lock as Remove (jc_module_admin_revoke) and Step Down, taken before the admins are counted
    perform pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(v_comm));
    if jc_community_admin_is(v_user, v_comm) then
      v_last := jc_community_admin_count(v_comm) = 1;
      if v_last and p_confirm = 'DELETE' then raise exception 'LAST_ADMIN'; end if;
      v_links := jc_admin_links_cancel_by(v_user, v_comm);
      perform jc_admin_log_add(v_comm, 'admin_account_delete',
                               jsonb_build_object('last_admin', v_last, 'links_cancelled', v_links));
    end if;
  end if;
  perform jc_home_detach(v_user, true);
  perform jc_private.account_forget(array[v_user]);   -- RET: Cats names, organizer-log targets
  delete from auth.users where id = v_user;
end;
$function$;

create or replace function public.jc_cat_station_save(p_station uuid, p_fields jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_id uuid := p_station; s public.jc_cat_stations%rowtype; v_area uuid; v_num int;
        v_lat double precision; v_lng double precision; v_moved boolean := false; v_n int; v_d int; v_l int;
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if jsonb_typeof(p_fields) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(p_fields) = 'object' then p_fields else '{}' end) k
                 where k not in ('area_id', 'lat', 'lng', 'landmark', 'access_notes', 'private', 'archived', 'people'))
     or (p_fields ? 'lat') <> (p_fields ? 'lng')
     or (p_fields ? 'lat' and (jsonb_typeof(p_fields -> 'lat') <> 'number' or jsonb_typeof(p_fields -> 'lng') <> 'number'))
     or (p_fields ? 'area_id' and jsonb_typeof(p_fields -> 'area_id') <> 'string')
     or (p_fields ? 'landmark' and jsonb_typeof(p_fields -> 'landmark') not in ('string', 'null'))
     or (p_fields ? 'access_notes' and jsonb_typeof(p_fields -> 'access_notes') not in ('string', 'null'))
     or (p_fields ? 'private' and jsonb_typeof(p_fields -> 'private') <> 'boolean')
     or (p_fields ? 'archived' and jsonb_typeof(p_fields -> 'archived') <> 'boolean')
     or (p_fields ? 'people' and case when jsonb_typeof(p_fields -> 'people') = 'array'
                                      then jsonb_array_length(p_fields -> 'people') > 20 else true end)
     or char_length(p_fields ->> 'landmark') > 400 or char_length(p_fields ->> 'access_notes') > 2000
     or char_length(jc_clean_line(p_fields ->> 'landmark')) > 120
     or char_length(jc_clean_text(p_fields ->> 'access_notes')) > 400 then
    raise exception 'BAD_FIELDS';
  end if;

  begin
    if p_fields ? 'lat' then v_lat := (p_fields ->> 'lat')::double precision; v_lng := (p_fields ->> 'lng')::double precision; end if;
    if p_fields ? 'area_id' then v_area := (p_fields ->> 'area_id')::uuid; end if;
  exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'BAD_FIELDS';
  end;
  if v_lat not between -90 and 90 or v_lng not between -180 and 180 then raise exception 'BAD_FIELDS'; end if;
  if v_area is not null then
    -- shared lock: an area can't be archived while a station is being put in it
    perform 1 from jc_cat_areas where id = v_area and community_id = v_comm and archived_at is null for share;
    if not found then raise exception 'BAD_AREA'; end if;
  end if;

  if p_fields ? 'people' then
    if exists (select 1 from jsonb_array_elements(p_fields -> 'people') e
                where jsonb_typeof(e) is distinct from 'object'
                   or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(e) = 'object' then e else '{}' end) k
                               where k not in ('user_id', 'role'))
                   or jsonb_typeof(e -> 'user_id') is distinct from 'string'
                   or coalesce(e ->> 'role', '') not in ('lead', 'feeder', 'backup')) then
      raise exception 'BAD_FIELDS';
    end if;
    begin
      select count(*), count(distinct (e ->> 'user_id')::uuid), count(*) filter (where e ->> 'role' = 'lead')
        into v_n, v_d, v_l from jsonb_array_elements(p_fields -> 'people') e;
    exception when invalid_text_representation then raise exception 'BAD_FIELDS';
    end;
    if v_n <> v_d or v_l > 1 then raise exception 'BAD_FIELDS'; end if;
    if exists (select 1 from jsonb_array_elements(p_fields -> 'people') e
                where not exists (select 1 from jc_module_admins ma
                                   where ma.user_id = (e ->> 'user_id')::uuid and ma.community_id = v_comm
                                     and ma.scope in ('cats', 'cats_vol'))) then
      raise exception 'NOT_VOLUNTEER';
    end if;
  end if;

  if v_id is null then
    -- security M1: the private flag is a required choice on a new station (no fail-open default)
    if v_area is null or v_lat is null or not p_fields ? 'private' or (p_fields -> 'archived') = 'true'::jsonb then
      raise exception 'BAD_FIELDS'; end if;
    perform pg_advisory_xact_lock(hashtext('jc_cat_station_num'), hashtext(v_comm));
    select count(*) filter (where archived_at is null), coalesce(max(num), 0) + 1 into v_n, v_num
      from jc_cat_stations where community_id = v_comm;
    if v_n >= 200 then raise exception 'TOO_MANY'; end if;
    insert into jc_cat_stations (community_id, num, area_id, lat, lng, created_by, updated_by)
    values (v_comm, v_num, v_area, v_lat, v_lng, auth.uid(), auth.uid())
    returning id into v_id;
  else
    select * into s from jc_cat_stations where id = v_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- database M1: the station's own area too, so a restore / edit can't race an area archive
    perform 1 from jc_cat_areas where id = s.area_id for share;
    if v_lat is not null and (v_lat <> s.lat or v_lng <> s.lng) then
      insert into jc_cat_station_moves (station_id, lat, lng, landmark, from_at, moved_by)
      values (s.id, s.lat, s.lng, s.landmark, s.located_at, auth.uid());
      v_moved := true;
    end if;
  end if;

  begin
    update jc_cat_stations set
      area_id      = coalesce(v_area, area_id),
      lat          = coalesce(v_lat, lat),
      lng          = coalesce(v_lng, lng),
      located_at   = case when v_moved then now() else located_at end,
      landmark     = case when p_fields ? 'landmark' then jc_clean_line(p_fields ->> 'landmark') else landmark end,
      access_notes = case when p_fields ? 'access_notes' then jc_clean_text(p_fields ->> 'access_notes') else access_notes end,
      private      = coalesce((p_fields ->> 'private')::boolean, private),
      archived_at  = case when not p_fields ? 'archived' then archived_at
                          when (p_fields ->> 'archived')::boolean then coalesce(archived_at, now()) end,
      updated_at   = now(), updated_by = auth.uid()
     where id = v_id;
  exception when check_violation or not_null_violation then raise exception 'BAD_FIELDS';
  end;
  -- a restored station can't sit in an archived area
  if exists (select 1 from jc_cat_stations st join jc_cat_areas a on a.id = st.area_id
              where st.id = v_id and st.archived_at is null and a.archived_at is not null) then
    raise exception 'BAD_AREA';
  end if;

  if p_fields ? 'people' then
    -- RMV: whoever is left out and still has a Cats role isn't the person who runs Commons
    perform jc_private.runs_commons_guard(p.user_id) from jc_cat_station_people p
      where p.station_id = v_id
        and not exists (select 1 from jsonb_array_elements(p_fields -> 'people') e where (e ->> 'user_id')::uuid = p.user_id)
        and exists (select 1 from jc_module_admins ma
                     where ma.user_id = p.user_id and ma.community_id = v_comm and ma.scope in ('cats', 'cats_vol'));
    delete from jc_cat_station_people where station_id = v_id;
    insert into jc_cat_station_people (station_id, user_id, role)
    select v_id, (e ->> 'user_id')::uuid, e ->> 'role' from jsonb_array_elements(p_fields -> 'people') e;
  end if;

  -- never the content (a private spot must not land in the log): which station, which fields, moved or not
  perform jc_admin_log_add(v_comm, 'cat_station_save', jsonb_build_object(
    'station_id', v_id, 'new', p_station is null, 'moved', v_moved,
    'fields', (select jsonb_agg(k order by k) from jsonb_object_keys(p_fields) k)));
  return jc_cat_programme();
end;
$$;

CREATE OR REPLACE FUNCTION public.jc_admin_code_rotate(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_code text; v_ver int; v_old int;   -- RMV: + v_old
begin
  v_comm := jc_assert_admin('community');
  if coalesce(p_scope, '') not in ('join', 'community') then                   -- RE-2: events / bookings / pets retired
    raise exception 'BAD_SCOPE';
  end if;
  v_code := jc_code_new();
  select version into v_old from jc_codes where community_id = v_comm and scope = p_scope for update;   -- RMV
  v_ver := jc_code_set(v_comm, p_scope, v_code);
  -- the rotating admin keeps any unlock they hold on this scope
  update jc_admin_grants set code_version = v_ver, last_used_at = now()
   where user_id = auth.uid() and scope = p_scope
     and community_id = v_comm;                                                  -- RE-2 (G6b): own community only
  -- RMV: so does the person who runs Commons, if theirs was still valid. last_used_at stays as it was
  update jc_admin_grants g set code_version = v_ver
   where g.scope = p_scope and g.community_id = v_comm and g.code_version = v_old
     and g.last_used_at > now() - interval '60 days'
     and exists (select 1 from jc_platform_owners o where o.user_id = g.user_id);
  if p_scope = 'join' then
    update jc_admin_notices set resolved_at = now(), resolved_by = auth.uid()
     where community_id = v_comm and kind = 'departure' and resolved_at is null;
  end if;
  perform jc_admin_log_add(v_comm, 'code_rotate', jsonb_build_object('scope', p_scope, 'version', v_ver));
  return jsonb_build_object('scope', p_scope, 'code', v_code, 'version', v_ver);
end;
$function$;
