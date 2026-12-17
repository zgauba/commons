-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- RET — retention jobs: the five build rows of the Privacy Policy's retention table. Contract docs/plans/RET-contract.md.
-- Replaced function bodies start from the LIVE bodies read 2026-12-17 (pg_get_functiondef, after MET-a's apply), with
-- the RET lines marked. Apply as ONE transaction.
--
--  1. jc_maintenance_log job + 'records_purge'; jc_maintenance_status() + 'records_purge' (keeps MET's 'metrics'), so a
--     failing run reaches jc_health -> the canary.
--  2. jc_private.records_retention() (nightly, jc-records-purge 03:20 UTC; callable by no API role). Each step in its
--     own block: a failing step neither undoes nor stops the others; the first error goes on the run's log row.
--       a. answers, notes and event-only pins of entries of events closed (archived) >= 30 days ago are cleared; the
--          entry rows (which home took part) stay. The totals were frozen in jc_event_stats at close.
--       b. "out of treats" reports still on an archived event are deleted (catch-up; 3 below deletes them at close).
--       c. organizer log > 24 months; notices resolved > 12 months ago (open ones kept); status changes > 12 months
--          (booking rows keep their 90 days in jc_courts_retention).
--  3. jc_private.event_close_core: deletes the event's reports at close (both callers: jc_event_close, autoclose).
--  4. jc_pets_retention: an archived pet is deleted 30 days after removal once every photo row of it is purged,
--     with its purged photo rows, sightings and care log; a stray report pointing at it stays (pet_id set null).
--  5. jc_private.account_forget(uuid[]): for the given users, blanks logged_name on Cats visits, sightings and vet
--     visits, and removes their id from the organizer log where it is the TARGET of an action (target.user_id; the
--     row's action, time and community stay; the actor link already goes by ON DELETE SET NULL). Called by
--     jc_account_delete, jc_purge_orphan_users and jc_admin_member_remove (an admin deleting a member's account; its
--     own log row then leaves user_id out) before the auth user goes. jc_cat_log_json gains 'former' (author
--     gone and no name) for every kind; the app words it ("Former volunteer").
-- Signatures, volatility, SECURITY DEFINER, search_path and grants of the replaced functions are unchanged.
--
-- Rollback, as ONE transaction, in this order:
--   select cron.unschedule('jc-records-purge');
--   drop function jc_private.records_retention();
--   restore jc_private.event_close_core, jc_pets_retention, jc_account_delete, jc_purge_orphan_users, jc_admin_member_remove and
--     jc_cat_log_json from their bodies before this file (pg_get_functiondef before apply, as recorded in the PR), and
--     jc_maintenance_status from 20261217140000_met_a_metrics.sql;
--   drop function jc_private.account_forget(uuid[]);
--   delete from jc_maintenance_log where job = 'records_purge'; restore the job check from 20261217140000.
-- Deleted rows and cleared answers are not restorable (by design).

-- ---------- 1. the job name ----------
alter table public.jc_maintenance_log drop constraint jc_maintenance_log_job_check;
alter table public.jc_maintenance_log add constraint jc_maintenance_log_job_check
  check (job in ('orphan_users', 'photo_purge', 'feedback_notify', 'feedback_purge', 'courts_purge', 'pets_purge',
                 'market_purge', 'push_send', 'push_purge', 'metrics',
                 'records_purge'));                                                         -- RET

-- ---------- 5. what a deleted account leaves behind: Cats names, organizer-log targets ----------
create function jc_private.account_forget(p_users uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare n int := 0; m int;
begin
  if p_users is null or cardinality(p_users) = 0 then return 0; end if;
  update jc_cat_visits set logged_name = null where logged_by = any(p_users) and logged_name is not null;
  get diagnostics m = row_count; n := n + m;
  update jc_cat_sightings set logged_name = null where logged_by = any(p_users) and logged_name is not null;
  get diagnostics m = row_count; n := n + m;
  update jc_cat_vet_visits set logged_name = null where logged_by = any(p_users) and logged_name is not null;
  get diagnostics m = row_count; n := n + m;   -- incidents store no name (joined at read)
  -- the organizer log: the account as the target of an action (e.g. a member removal); the actor goes by FK
  update jc_admin_log set target = target - 'user_id'
   where target ? 'user_id' and target ->> 'user_id' in (select u::text from unnest(p_users) u);
  get diagnostics m = row_count; n := n + m;
  return n;
end;
$$;

-- ---------- 2. the nightly records job ----------
create function jc_private.records_retention()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
set "TimeZone" = 'UTC'
as $$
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
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$$;

-- ---------- 3, 4, 5: replaced bodies (live bodies + RET lines) ----------
CREATE OR REPLACE FUNCTION jc_private.event_close_core(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare ev public.jc_events%rowtype; v_snap jsonb;
begin
  select * into ev from jc_events where id = p_event for update;
  if ev.id is null then raise exception 'NOT_FOUND'; end if;
  if ev.status <> 'live' then raise exception 'BAD_STATE'; end if;
  update jc_events set signups_open = false, coming_soon = false where id = ev.id;   -- T5.4: closed is never "coming soon"
  v_snap := jc_event_snapshot(ev.id);
  insert into jc_event_stats (event_id, community_id, snapshot, source)
  values (ev.id, ev.community_id, v_snap, 'snapshot')
  on conflict (event_id) do update set snapshot = excluded.snapshot, source = 'snapshot', taken_at = now();
  -- RET: the "out of treats" reports go at close (the totals above are already frozen and never read them)
  delete from jc_entry_reports r using jc_event_entries en where en.id = r.entry_id and en.event_id = ev.id;
  update jc_event_entries set archived_at = now() where event_id = ev.id and archived_at is null;
  update jc_events set status = 'archived', archived_at = now() where id = ev.id;
  -- T5.2b: a banner tied to the event goes with it (R2a: an organizer's tied banner too)
  update jc_communities set broadcast = '', broadcast_event = null, broadcast_by = null, broadcast_org = false
   where id = ev.community_id and broadcast_event = ev.id;
  -- R2a: its "ended — closes automatically" notice has done its job
  update jc_admin_notices set resolved_at = now()
   where community_id = ev.community_id and kind in ('event_ended', 'autoclose_failed')
     and detail ->> 'event_id' = ev.id::text and resolved_at is null;
  return v_snap;
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_pets_retention()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int; m int; v_log bigint; v_perr text;   -- RET: v_perr
begin
  update jc_pet_sightings set reporter = null
   where reporter is not null and seen_at < now() - interval '24 hours';
  with gone as (delete from jc_pet_sightings where seen_at < now() - interval '30 days' returning 1)
  select count(*) into n from gone;
  update jc_stray_reports r set contact = null
   where r.contact is not null
     and (r.reporter is null or not exists (select 1 from jc_accounts a
                                             where a.user_id = r.reporter and a.community_id = r.community_id));
  -- PHOTOS: a current photo of an archived pet is retired (closes the close-vs-archive race, db 1b M1; jc_pet_retire
  -- retires the ledger before it updates jc_pets, so a move landing in between would otherwise never be purged)
  -- SOFT ARCHIVE: except the kept photo inside the 30-day window; after it, that one goes too
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_pets p
   where ph.pet_id = p.id and ph.state = 'current' and p.status = 'archived'
     and (ph.path is distinct from p.archived_photo_path or p.archived_at <= now() - interval '30 days');
  update jc_pets set archived_photo_path = null                                                       -- SOFT ARCHIVE
   where status = 'archived' and archived_photo_path is not null and archived_at <= now() - interval '30 days';
  -- PHOTOS: a reporter who left → their report photos are retired too (security 1b M2)
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_stray_reports r
   where ph.report_id = r.id and ph.state in ('current', 'pending')
     and (r.reporter is null or not exists (select 1 from jc_accounts a
                                             where a.user_id = r.reporter and a.community_id = r.community_id));
  update jc_stray_reports r set photo_path = null, pending_photo_path = null, pending_photo_by = null, pending_photo_at = null
   where (r.photo_path is not null or r.pending_photo_path is not null)
     and (r.reporter is null or not exists (select 1 from jc_accounts a
                                             where a.user_id = r.reporter and a.community_id = r.community_id));
  -- PHOTOS: an expiring report's photos are retired first (the sweep deletes the objects)
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_stray_reports r
   where ph.report_id = r.id and ph.state in ('current', 'pending')
     and r.state = 'open' and r.created_at < now() - interval '60 days';
  update jc_stray_reports set state = 'expired', closed_at = now(), contact = null,
         photo_path = null, pending_photo_path = null, pending_photo_by = null, pending_photo_at = null   -- PHOTOS
   where state = 'open' and created_at < now() - interval '60 days';
  -- PHOTOS: a report due for deletion goes only once all its photo rows are purged; those rows go first
  delete from jc_pet_photos ph using jc_stray_reports r
   where ph.report_id = r.id and r.closed_at < now() - interval '30 days'
     and not exists (select 1 from jc_pet_photos x where x.report_id = r.id and x.purged_at is null);
  with gone as (delete from jc_stray_reports r
                 where r.closed_at < now() - interval '30 days'
                   and not exists (select 1 from jc_pet_photos x where x.report_id = r.id)     -- PHOTOS
                returning 1)
  select count(*) into m from gone;
  n := n + m;
  -- RET: a removed pet's record goes 30 days after removal, once every photo row of it is purged (its photo went
  -- first: retired above at day 30, its file deleted by the next photo purge). Children first (FKs are NO ACTION);
  -- a stray report pointing at the pet keeps the report (pet_id ON DELETE SET NULL).
  begin
    delete from jc_pet_photos ph using jc_pets p
     where ph.pet_id = p.id and p.status = 'archived' and p.archived_at <= now() - interval '30 days'
       and not exists (select 1 from jc_pet_photos x where x.pet_id = p.id and x.purged_at is null);
    delete from jc_pet_sightings s using jc_pets p
     where s.pet_id = p.id and p.status = 'archived' and p.archived_at <= now() - interval '30 days'
       and not exists (select 1 from jc_pet_photos x where x.pet_id = p.id);
    delete from jc_pet_care_log c using jc_pets p
     where c.pet_id = p.id and p.status = 'archived' and p.archived_at <= now() - interval '30 days'
       and not exists (select 1 from jc_pet_photos x where x.pet_id = p.id);
    with gone as (delete from jc_pets p
                   where p.status = 'archived' and p.archived_at <= now() - interval '30 days'
                     and not exists (select 1 from jc_pet_photos x where x.pet_id = p.id)
                  returning 1)
    select count(*) into m from gone;
    n := n + m;
  exception when others then v_perr := 'pet_delete: ' || sqlerrm;   -- RET: never undoes the purges above
  end;
  insert into jc_maintenance_log (job, affected, error) values ('pets_purge', n, left(v_perr, 500)) returning id into v_log;   -- RET: + error
  -- SOFT ARCHIVE: the alert runs last, in its own block, so a failure never undoes the purge above. A failure is
  -- written on this run's pets_purge row, which App Health already shows (no new job name).
  begin
    perform jc_moderation_alert();
  exception when others then
    update jc_maintenance_log set error = left(concat_ws('; ', error, 'moderation_alert: ' || sqlerrm), 500) where id = v_log;   -- RET: keeps a pet_delete error
  end;
  return n;
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_account_delete(p_confirm text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
begin
  if p_confirm is distinct from 'DELETE' then raise exception 'CONFIRM_REQUIRED'; end if;
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_home_detach(v_user, true);
  perform jc_private.account_forget(array[v_user]);   -- RET: Cats names, organizer-log targets
  delete from auth.users where id = v_user;
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_purge_orphan_users(p_days integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int; v_ids uuid[];
begin
  if p_days is null or p_days < 7 then raise exception 'BAD_DAYS'; end if;
  -- RET: lock the users due, forget them (Cats names, organizer-log targets), then delete exactly those (still due)
  v_ids := array(select u.id from auth.users u
                  where u.created_at < now() - make_interval(days => p_days)
                    and coalesce(u.last_sign_in_at, u.created_at) < now() - make_interval(days => p_days)
                    and not exists (select 1 from jc_accounts a where a.user_id = u.id)
                  for update of u);
  perform jc_private.account_forget(v_ids);
  with gone as (
    delete from auth.users u
     where u.id = any(v_ids)
       and not exists (select 1 from jc_accounts a where a.user_id = u.id)
    returning 1)
  select count(*) into n from gone;
  insert into jc_maintenance_log (job, affected) values ('orphan_users', n);
  return n;
end;
$function$;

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
      'can_hide', p_coord or (i.logged_by = p_me and i.logged_at > now() - interval '24 hours'
                              and (i.hidden_at is null or i.hidden_by = p_me)),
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
      'problem', v.problem, 'note', v.note, 'by', v.logged_name,
      'former', v.logged_by is null and v.logged_name is null,                                         -- RET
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
    'former', s.logged_by is null and s.logged_name is null,                                           -- RET
    'headcount', s.headcount, 'new_colony', s.new_colony,                         -- IM-2
    'linked', s.linked_at is not null,
    'mine', s.logged_by is not distinct from p_me and p_me is not null,
    'hidden', s.hidden_at is not null,
    'can_hide', p_coord or (s.logged_by = p_me and s.logged_at > now() - interval '24 hours'
                            and (s.hidden_at is null or s.hidden_by = p_me)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_maintenance_status()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_object_agg(j.job, jsonb_build_object(
           'last_at', l.at, 'affected', l.affected, 'error', l.error,
           'stale', l.at is not null and l.at < now() - interval '36 hours',
           'never_run', l.at is null))
    from (values ('orphan_users'), ('photo_purge'), ('pets_purge'), ('market_purge'), ('push_purge'),  -- WP-c
                 ('metrics'),                                                                             -- MET
                 ('records_purge')) j(job)                                                       -- RET
    left join lateral (select at, affected, error from jc_maintenance_log m
                        where m.job = j.job order by at desc, id desc limit 1) l on true;
$function$;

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

-- ---------- grants: neither new function is an API function ----------
revoke execute on function jc_private.account_forget(uuid[]), jc_private.records_retention()
from public, anon, authenticated, service_role;

-- ---------- schedule (03:20 UTC, before the other nightly purges; re-running updates by name) ----------
select cron.schedule('jc-records-purge', '20 3 * * *', 'select jc_private.records_retention()');
