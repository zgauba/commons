-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTF-c — the last push kinds: Your home, Cats, Organizer Tools. Contract docs/plans/NTF-c-contract.md. Needs NTF-b (20261227120000).
-- Deploy the Edge Function jc-push-send with the new texts BEFORE this file; merge the app (the switches) right after it.
--
-- 1. Eight rows in jc_push_kinds, none with a ref: a phone gets one line, never which home, cat, person or listing.
--    module 'home' and 'admins' are not sections (nothing switches them off); scope 'cats_vol' = the whole Cats programme
--    (coordinators, volunteers, community admins), 'community' = community admins.
-- 2. The rules, each written once: push_roles and push_has_role (who), cat_vet_dates (which vet dates still count; also the Vet Due group
--    and the cat's page), push_vet_cats (whose cats), push_still_true (re-checked when sending), push_fan (queue for these people).
-- 3. Triggers, each in its own exception block (a failure leaves a push_failed notice; the save goes through): jc_home_members,
--    jc_stray_reports, jc_cat_incidents, jc_admin_notices (new notices only, so once per home until resolved), jc_market_reports,
--    and jc_module_admins / jc_admin_grants: a role given later switches on that role's kinds.
-- 4. Live functions replaced, same signatures: jc_push_claim (NTF-b's body), jc_private.push_prefs_save (NTF-a's), jc_cat_json (CC-5's);
--    and jc_private.push_is_events_admin (WP-c's), which now calls push_has_role: the same answer, one rule.
-- 5. jc_private.push_vet_scan() + cron jc-push-cats '*/15 * * * *': between 09:00 and 10:00 local, one a morning each.
-- 6. The kinds each person is entitled to switched on for every account that has a device and at least one kind on.
-- Grants: unchanged (no new function an app can call). Rollback: tests/sql/rollback/20261228150000_ntfc_cats_home_admin_push.down.sql

set local lock_timeout = '5s';

-- ---------- 1. the kinds ----------
insert into public.jc_push_kinds (kind, module, scope, sort, has_ref) values
  ('home_member', 'home', null, 70, false),
  ('cat_report', 'cats', 'cats_vol', 80, false), ('cat_vet_due', 'cats', 'cats_vol', 81, false),
  ('cat_incident', 'cats', 'cats_vol', 82, false),
  ('admin_pin', 'admins', 'community', 90, false), ('admin_left', 'admins', 'community', 91, false),
  ('admin_reports', 'admins', 'community', 92, false), ('admin_moderation', 'admins', 'community', 93, false);

-- ---------- 2. the rules ----------
-- does a role someone was given cover the scope a kind asks for?
create function jc_private.push_role_covers(p_role text, p_scope text) returns boolean
language sql immutable security definer set search_path = public, pg_temp
as $$ select p_role in (p_scope, 'community') or (p_scope = 'cats_vol' and p_role = 'cats') $$;

-- the roles someone holds now: by name, or by a code used in the last 60 days that is still the current one (jc_admin_has)
create function jc_private.push_roles(p_user uuid, p_comm text) returns table (held_in text, scope text)
language sql stable security definer set search_path = public, pg_temp
as $$
  select 'jc_admin_grants', g.scope from jc_admin_grants g
    join jc_codes c on c.community_id = g.community_id and c.scope = g.scope and c.version = g.code_version
   where g.user_id = p_user and g.community_id = p_comm and g.last_used_at > now() - interval '60 days'
  union all
  select 'jc_module_admins', m.scope from jc_module_admins m where m.user_id = p_user and m.community_id = p_comm;
$$;

-- does someone hold a role that covers this scope (null = everyone)? No session: the sender and the jobs ask about other people.
create function jc_private.push_has_role(p_user uuid, p_comm text, p_scope text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select p_scope is null
      or exists (select 1 from jc_private.push_roles(p_user, p_comm) r where jc_private.push_role_covers(r.scope, p_scope));
$$;

-- the Events rule is now the same rule: one place for the 60 days and the code's version (NTF-c)
create or replace function jc_private.push_is_events_admin(p_user uuid, p_comm text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select jc_private.push_has_role(p_user, p_comm, 'events') $$;

create function jc_private.push_section_on(p_modules jsonb, p_kind text, p_module text) returns boolean
language sql immutable security definer set search_path = public, pg_temp
as $$
  select case
    when p_kind = 'admin_reports' then coalesce((p_modules -> 'marketplace' ->> 'enabled')::boolean, false)
                                    or coalesce((p_modules -> 'borrow' ->> 'enabled')::boolean, false)
    when p_module is null or p_module in ('home', 'admins') then true
    else coalesce((p_modules -> p_module ->> 'enabled')::boolean, false) end;
$$;

-- on this station now: the same people the station's own page lists (jc_cat_programme): a role given again later doesn't
-- bring an old place back
create function jc_private.cat_on_station(p_user uuid, p_station uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from jc_cat_station_people p
                   join jc_cat_stations s on s.id = p.station_id and s.archived_at is null
                   join jc_module_admins ma on ma.user_id = p.user_id and ma.community_id = s.community_id
                                           and ma.scope in ('cats', 'cats_vol') and ma.granted_at <= p.assigned_at
                  where p.station_id = p_station and p.user_id = p_user);
$$;

-- Every vet date that still counts, for cats in the programme's care. A later visit deals with it when it repeats the same
-- vaccine ("other": the same name) or, for a date without a vaccine, shares a kind of treatment. Merged cats count as one.
create function jc_private.cat_vet_dates(p_comm text, p_cat uuid default null)
returns table (cat_id uuid, due date, logged_at timestamptz)
language sql stable security definer set search_path = public, pg_temp
as $$
  with v as (
    select k.id as cat, w.id, w.visited_on, w.logged_at, w.done, w.vaccine, lower(coalesce(w.vaccine_name, '')) as vname, w.next_due
      from jc_cats k
      join jc_cats c on c.id = k.id or c.merged_into = k.id
      join jc_cat_vet_cats vc on vc.cat_id = c.id
      join jc_cat_vet_visits w on w.id = vc.visit_id and w.hidden_at is null
     where k.community_id = p_comm and (p_cat is null or k.id = p_cat) and k.merged_into is null
       and k.status in ('community', 'clinic', 'foster', 'unknown'))
  select v.cat, v.next_due, v.logged_at from v
   where v.next_due is not null
     and not exists (select 1 from v l
                      where l.cat = v.cat and (l.visited_on, l.logged_at, l.id) > (v.visited_on, v.logged_at, v.id)
                        and case when v.vaccine is null then l.done && v.done
                                 else l.vaccine = v.vaccine and (v.vaccine <> 'other' or l.vname = v.vname) end);
$$;

-- the cats a person is told about today: due today or in exactly a week; coordinators every cat, others their stations' cats
create function jc_private.push_vet_cats(p_user uuid, p_comm text)
returns table (cat_id uuid, due date, logged_at timestamptz, day date)
language sql stable security definer set search_path = public, pg_temp
as $$
  select d.cat_id, d.due, d.logged_at, t.day
    from (select (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date as day from jc_communities c where c.id = p_comm) t
    cross join jc_private.cat_vet_dates(p_comm) d
    join jc_cats k on k.id = d.cat_id
   where d.due in (t.day, t.day + 7)
     and (jc_private.push_has_role(p_user, p_comm, 'cats') or jc_private.cat_on_station(p_user, k.station_id));
$$;

-- is there still something to open? p_since = when the row was queued (older things were told already)
create function jc_private.push_still_true(p_kind text, p_user uuid, p_comm text, p_since timestamptz) returns boolean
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
    when 'admin_reports' then exists (             -- the hour's reports that made the spike
      select 1 from jc_market_reports r
       where r.community_id = p_comm and r.resolved_at is null and r.created_at > p_since - interval '1 hour')
    else false end;
$$;

-- Queue one kind for the people entitled to it: p_to = only these (null = everyone with the role), p_not = never these.
-- p_gap: nobody gets this kind again sooner than that after the last one; what comes in between waits and goes as one.
create function jc_private.push_fan(p_comm text, p_kind text, p_to uuid[], p_not uuid[], p_wait interval, p_gap interval,
                                    p_expires timestamptz default null) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0; v_due timestamptz; v_waiting timestamptz; v_last timestamptz;
begin
  -- a row the sender never got to (an outage) is over; reused, it would carry the old time
  update jc_push_queue set sent_at = now(), error = 'expired'
   where community_id = p_comm and kind = p_kind and sent_at is null and expires_at <= now()
     and (claimed_at is null or claimed_at < now() - interval '10 minutes');
  for r in
    select a.user_id
      from jc_accounts a
      join jc_communities c on c.id = a.community_id
      join jc_push_kinds k on k.kind = p_kind
      join jc_push_prefs p on p.user_id = a.user_id and p_kind = any (p.kinds)
     where a.community_id = p_comm
       and (p_to is null or a.user_id = any (p_to))
       and not exists (select 1 from unnest(p_not) x where x = a.user_id)
       and jc_private.push_section_on(c.modules, k.kind, k.module)
       and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
       and jc_private.push_has_role(a.user_id, p_comm, k.scope)
     order by a.user_id                                       -- one lock order for every fan-out
  loop
    -- the row still waiting, held first, so the sender and other saves can't change it while its time is worked out
    v_waiting := null;
    select q.not_before into v_waiting from jc_push_queue q
     where q.user_id = r.user_id and q.kind = p_kind and q.ref = '' and q.sent_at is null for update;
    select max(coalesce(q.sent_at, q.claimed_at)) into v_last from jc_push_queue q
     where q.user_id = r.user_id and q.kind = p_kind and q.error is null;
    v_due := jc_private.push_due_at(p_comm, greatest(now() + p_wait, coalesce(v_last + p_gap, now())));
    -- with a gap, a waiting row never moves earlier (push_enqueue takes the earlier of the two times)
    if p_gap > interval '0' then v_due := greatest(v_due, v_waiting); end if;
    -- one being sent right now: push_enqueue would send it again at once, so it moves to the later time first
    update jc_push_queue set not_before = v_due
     where user_id = r.user_id and kind = p_kind and sent_at is null and claimed_at is not null and p_gap > interval '0';
    perform jc_private.push_enqueue(r.user_id, p_comm, p_kind, '', v_due, coalesce(p_expires, v_due + interval '24 hours'));
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- 3. what happens ----------
-- someone joined a home by invite (at once, or an admin approving a full home's request) → the others living there
create function jc_private.push_members_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then           -- who left, for the notice written next (jc_home_detach): it never names them
    perform set_config('jc.left_user', old.user_id::text, true);
    return null;
  end if;
  perform jc_private.push_fan(new.community_id, 'home_member',
                              array(select m.user_id from jc_home_members m where m.home_id = new.home_id),
                              array[new.user_id], interval '5 minutes', interval '0');
  return null;
exception when others then
  perform jc_private.push_fail(coalesce(new.community_id, old.community_id), 'home_member', null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_home_members_push after insert on public.jc_home_members
  for each row when (new.via = 'invite') execute function jc_private.push_members_trg();
create trigger jc_home_members_push_left after delete on public.jc_home_members
  for each row execute function jc_private.push_members_trg();

create function jc_private.push_cats_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kind text := tg_argv[0];
begin
  perform jc_private.push_fan(new.community_id, v_kind, null,
                              array[case v_kind when 'cat_report' then to_jsonb(new) ->> 'reporter' else to_jsonb(new) ->> 'logged_by' end::uuid],
                              interval '5 minutes', interval '1 hour');
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, v_kind, null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_stray_reports_push after insert on public.jc_stray_reports
  for each row when (new.species = 'cat' and new.state = 'open') execute function jc_private.push_cats_trg('cat_report');
create trigger jc_cat_incidents_push after insert on public.jc_cat_incidents
  for each row when (new.hidden_at is null and new.happened_at > now() - interval '48 hours')
  execute function jc_private.push_cats_trg('cat_incident');

-- a new notice in App Health. An open one is updated, not inserted (jc_notice, jc_moderation_alert): nothing new to say.
create function jc_private.push_admin_notices_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kind text := case new.kind when 'pin_flag' then 'admin_pin' when 'departure' then 'admin_left' else 'admin_moderation' end;
begin
  if v_kind = 'admin_moderation' then
    perform jc_private.push_fan(new.community_id, v_kind, null, null, interval '0', interval '0');
  else
    -- not whoever did it: the person setting the pin, leaving, or removing someone; nor the person removed
    perform jc_private.push_fan(new.community_id, v_kind, null,
                                array[auth.uid(), case when v_kind = 'admin_left' then nullif(current_setting('jc.left_user', true), '')::uuid end],
                                interval '5 minutes', interval '1 hour');
  end if;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, v_kind, null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_admin_notices_push_admins after insert on public.jc_admin_notices
  for each row when (new.kind in ('pin_flag', 'departure', 'moderation_spike')) execute function jc_private.push_admin_notices_trg();

-- the 5th report about listings within an hour (Marketplace and Borrow together; one row per person per listing)
create function jc_private.push_reports_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  -- one at a time per community: two reports at the same moment would each miss the other, and the 5th would go unseen
  perform pg_advisory_xact_lock(hashtext('jc_push_reports'), hashtext(new.community_id));
  if (select count(*) from jc_market_reports r
       where r.community_id = new.community_id and r.resolved_at is null and r.created_at > now() - interval '1 hour') < 5 then
    return null;
  end if;
  perform jc_private.push_fan(new.community_id, 'admin_reports', null,
                              array(select q.user_id from jc_push_queue q              -- waiting, or told in the last 24 hours
                                     where q.community_id = new.community_id and q.kind = 'admin_reports'
                                       and case when q.sent_at is null then q.expires_at > now()
                                                else q.error is null and q.sent_at > now() - interval '24 hours' end),
                              interval '5 minutes', interval '0');
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, 'admin_reports', null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_market_reports_push after insert on public.jc_market_reports
  for each row execute function jc_private.push_reports_trg();

-- roles given to someone who has notifications on: their kinds are switched on, as at the migration. A kind another of
-- their roles covered already stays as they left it. Once per statement: jc_admin_roles_give gives several roles in one.
create function jc_private.push_role_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_push_prefs p
     set updated_at = now(), kinds = (
           select array_agg(k.kind order by k.sort) from jc_push_kinds k
            where k.kind = any (p.kinds)
               or (k.scope is not null
                   and exists (select 1 from given g where g.user_id = p.user_id and jc_private.push_role_covers(g.scope, k.scope))
                   and not exists (select 1 from jc_private.push_roles(u.user_id, u.community_id) r
                                    where jc_private.push_role_covers(r.scope, k.scope)
                                      and not (r.held_in = tg_table_name
                                               and exists (select 1 from given g where g.user_id = p.user_id and g.scope = r.scope)))))
    from (select distinct user_id, community_id from given) u
   where p.user_id = u.user_id and cardinality(p.kinds) > 0
     and exists (select 1 from jc_push_subs s where s.user_id = p.user_id);
  return null;
exception when others then
  perform jc_private.push_fail(g.community_id, 'admin_role', null, null, sqlstate) from (select distinct community_id from given) g;
  return null;
end;
$$;
create trigger jc_module_admins_push after insert on public.jc_module_admins
  referencing new table as given for each statement execute function jc_private.push_role_trg();
create trigger jc_admin_grants_push after insert on public.jc_admin_grants
  referencing new table as given for each statement execute function jc_private.push_role_trg();

-- ---------- 4. claim, saving a choice, the cat JSON: the live bodies + the lines marked NTF-c ----------
CREATE OR REPLACE FUNCTION public.jc_push_claim(p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_lim int := least(greatest(coalesce(p_limit, 100), 1), 100); v_users uuid[]; v jsonb;
begin
  -- never sent late
  update jc_push_queue set sent_at = now(), error = 'expired'
   where id in (select x.id from jc_push_queue x                               -- NTF-a: skip locked (DB review L1)
                 where x.sent_at is null and x.expires_at <= now()
                   and (x.claimed_at is null or x.claimed_at < now() - interval '10 minutes')   -- in flight: done decides (DB review L3)
                   for update skip locked);

  -- NTF-a: quiet hours hold at sending too, not only at queuing; out of date by 07:00 = expired then, never sent
  update jc_push_queue q set not_before = d.due, claimed_at = null
    from (select c.id, jc_private.push_due_at(c.id, now()) as due from jc_communities c) d
   where d.due > now() and q.community_id = d.id
     and q.id in (select x.id from jc_push_queue x
                   where x.sent_at is null and x.not_before <= now() and x.kind <> 'test'
                     and (x.claimed_at is null or x.claimed_at < now() - interval '10 minutes')
                     for update skip locked);

  -- every recipient rule, re-checked now (WP-d enqueues freely; a stale row is closed, never sent)
  update jc_push_queue q set sent_at = now(), error = r.reason
    from (select q2.id,
                 case
                   when a.user_id is null or a.community_id <> q2.community_id then 'not_member'
                   when not jc_private.push_section_on(c.modules, q2.kind, k.module) then 'module_off'       -- NTF-a: by kind; NTF-c: home and organizer kinds have no section
                   when q2.kind <> 'test' and not (q2.kind = any (coalesce(p.kinds, '{}'))) then 'kind_off'
                   when q2.kind = 'event_todo' and not jc_private.push_is_events_admin(q2.user_id, q2.community_id)
                     then 'not_admin'
                   when q2.kind in ('event_open', 'event_changed', 'event_starting')
                        and not exists (select 1 from jc_events e where e.id = nullif(q2.ref, '')::uuid
                                           and e.community_id = q2.community_id and e.status = 'live'
                                           and e.archived_at is null) then 'event_gone'
                   when q2.kind = 'event_open'
                        and not exists (select 1 from jc_events e where e.id = nullif(q2.ref, '')::uuid and e.signups_open)
                     then 'signups_closed'
                   when q2.kind in ('event_changed', 'event_starting')
                        and not exists (select 1 from jc_event_entries en
                                          join jc_home_members m on m.home_id = en.home_id
                                         where en.event_id = nullif(q2.ref, '')::uuid and m.user_id = q2.user_id
                                           and en.status = 'in' and en.archived_at is null) then 'not_signed_up'
                   -- NTF-a: the booking is still what the text says, and still this person's home's
                   when q2.kind in ('booking_cancelled', 'booking_soon')
                        and not exists (select 1 from jc_bookings b
                                          join jc_home_members m on m.home_id = b.home_id and m.user_id = q2.user_id
                                         where b.id = nullif(q2.ref, '')::uuid and b.community_id = q2.community_id
                                           and b.starts_at > now()
                                           and b.status = case q2.kind when 'booking_soon' then 'booked' else 'cancelled' end)
                     then 'booking_gone'
                   -- NTF-a: the pet is still missing / found / this home's, and a sighting from someone else still shows
                   when q2.kind in ('pet_missing', 'pet_found')
                        and not exists (select 1 from jc_pets t where t.id = nullif(q2.ref, '')::uuid
                                           and t.community_id = q2.community_id and t.status = 'active'
                                           and t.missing = (q2.kind = 'pet_missing')
                                           and (q2.kind = 'pet_found' or not exists (
                                                  select 1 from jc_home_members m
                                                   where m.user_id = q2.user_id and m.home_id = t.home_id)))
                     then 'pet_changed'
                   when q2.kind = 'pet_seen'
                        and not exists (select 1 from jc_pets t
                                          join jc_home_members m on m.home_id = t.home_id and m.user_id = q2.user_id
                                          join jc_pet_sightings s on s.pet_id = t.id and not s.hidden
                                               and s.seen_at >= q2.created_at and s.reporter is distinct from q2.user_id
                                         where t.id = nullif(q2.ref, '')::uuid and t.community_id = q2.community_id
                                           and t.status = 'active') then 'sighting_gone'
                   -- PN: still open, still this person's home, and homes still shown in The Community
                   when q2.kind = 'parcel'
                        and (c.modules #>> '{community,homes}' = 'false'
                             or not exists (select 1 from jc_parcel_alerts pa
                                              join jc_home_members m on m.home_id = pa.to_home_id and m.user_id = q2.user_id
                                             where pa.id = nullif(q2.ref, '')::uuid and pa.community_id = q2.community_id
                                               and pa.closed_at is null and pa.created_at > now() - interval '7 days'))
                     then 'parcel_gone'
                   -- NTF-b: still due, still waiting, still lent: the same rules that queued it
                   when k.module in ('marketplace', 'borrow')
                        and not jc_private.push_market_ok(q2.kind, nullif(q2.ref, '')::uuid, q2.user_id, q2.community_id, q2.created_at)
                     then 'market_changed'
                   -- NTF-c: still in the role the kind is for, and still true
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_has_role(q2.user_id, q2.community_id, k.scope) then 'not_admin'
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_still_true(q2.kind, q2.user_id, q2.community_id, q2.created_at) then 'over'
                   when not exists (select 1 from jc_push_subs s where s.user_id = q2.user_id) then 'no_device'
                 end as reason
            from jc_push_queue q2
            join jc_push_kinds k on k.kind = q2.kind
            left join jc_accounts a on a.user_id = q2.user_id
            left join jc_communities c on c.id = q2.community_id
            left join jc_push_prefs p on p.user_id = q2.user_id
           where q2.sent_at is null and q2.not_before <= now()
             and (q2.claimed_at is null or q2.claimed_at < now() - interval '10 minutes')
             for update of q2 skip locked) r
   where q.id = r.id and r.reason is not null;

  -- at most v_lim people, longest waiting first; NTF-a: whoever only has a missing alert waits for the rest, so a
  -- community-wide one never holds up a court reminder
  select array_agg(x.user_id) into v_users from (
    select q.user_id from jc_push_queue q
     where q.sent_at is null and q.not_before <= now() and q.expires_at > now()
       and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
     group by q.user_id order by bool_and(q.kind = 'pet_missing'), min(q.not_before), q.user_id limit v_lim) x;
  if v_users is null then return '[]'::jsonb; end if;

  with c as (
    update jc_push_queue q set claimed_at = now()
     where q.id in (select q3.id from jc_push_queue q3
                     where q3.user_id = any (v_users) and q3.sent_at is null and q3.not_before <= now()
                       and q3.expires_at > now()
                       and (q3.claimed_at is null or q3.claimed_at < now() - interval '10 minutes')
                       for update skip locked)
    returning q.id, q.user_id, q.community_id, q.kind, q.ref, q.n)
  select coalesce(jsonb_agg(z.person), '[]'::jsonb) into v from (
    select jsonb_build_object(
             -- NTF-a: a court's or pet's name travels as the title; species and the local start only where a text needs it
             'items', jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'ref', c.ref, 'n', c.n,
                                                   'title_en', coalesce(e.title_en, f.name_en, t.name, ml.title),
                                                   'title_ar', coalesce(e.title_ar, f.name_ar))
                                || case when t.id is not null then jsonb_build_object('species', t.species) else '{}' end
                                || case when b.id is not null then jsonb_build_object('at',
                                     to_char(b.starts_at at time zone coalesce(cm.tz, 'Asia/Dubai'), 'YYYY-MM-DD"T"HH24:MI'))
                                   else '{}' end
                                -- NTF-b: the listing a tap opens (a loan's own id opens nothing)
                                || case when ml.id is not null then jsonb_build_object('listing', ml.id) else '{}' end
                                -- NTF-c: which text (today / in a week) and which screen; the cat's id, never its name
                                || case when c.kind <> 'cat_vet_due' then '{}'
                                        when vet.coord then jsonb_build_object('today', vet.today, 'list', true)
                                        else jsonb_build_object('today', vet.today, 'cat', vet.cat) end order by c.id),
             'devices', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint,
                                                                      'p256dh', s.p256dh, 'auth', s.auth,
                                                                      'lang', s.lang) order by s.created_at), '[]')
                           from jc_push_subs s where s.user_id = c.user_id)) as person
      from c join jc_communities cm on cm.id = c.community_id
             left join jc_events e on c.kind in ('event_open', 'event_changed', 'event_starting')
                                    and e.id = nullif(c.ref, '')::uuid
             left join jc_bookings b on c.kind in ('booking_cancelled', 'booking_soon') and b.id = nullif(c.ref, '')::uuid
             left join jc_facilities f on f.id = b.facility_id
             left join jc_pets t on c.kind in ('pet_missing', 'pet_seen', 'pet_found') and t.id = nullif(c.ref, '')::uuid
             left join jc_market_loans lo on c.kind in ('borrow_accepted', 'borrow_declined', 'borrow_due', 'borrow_overdue')
                                           and lo.id = nullif(c.ref, '')::uuid
             left join jc_market_listings ml on ml.id = case when c.kind in ('market_check', 'market_ended', 'borrow_request', 'borrow_check')
                                                             then nullif(c.ref, '')::uuid else lo.listing_id end
             left join lateral (select bool_or(x.due = x.day) as today, (array_agg(x.cat_id order by x.due, x.cat_id))[1] as cat,
                                       jc_private.push_has_role(c.user_id, c.community_id, 'cats') as coord
                                  from jc_private.push_vet_cats(c.user_id, c.community_id) x
                                 where c.kind = 'cat_vet_due'               -- in here, so no other kind reads the vet log
                                having c.kind = 'cat_vet_due') vet on true
     group by c.user_id) z;
  return v;
end;
$function$;

create or replace function jc_private.push_prefs_save(p_user uuid, p_kinds text[], p_known text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kinds text[]; r record;
begin
  if p_kinds is null or p_known is null or cardinality(p_kinds) > 60 or cardinality(p_known) > 60
     or array_position(p_kinds, null) is not null or array_position(p_known, null) is not null
     or not (p_kinds <@ p_known)
     or exists (select 1 from unnest(p_kinds) x where not exists (
                  select 1 from jc_push_kinds k where k.kind = x and k.module is not null)) then
    raise exception 'BAD_KIND';
  end if;
  for r in select distinct k.scope from jc_push_kinds k where k.kind = any (p_kinds) and k.scope is not null loop
    -- NOT_ADMIN for others. NTF-c: 'cats_vol' = the whole Cats programme, so a coordinator passes too
    perform jc_assert_admin(case when r.scope = 'cats_vol' and jc_admin_has('cats') then 'cats' else r.scope end);
  end loop;
  select coalesce(array_agg(k.kind order by k.sort), '{}') into v_kinds from jc_push_kinds k where k.kind = any (p_kinds);
  -- one statement: what is kept is read from the row being written, so two saves at once can't lose a kind
  insert into jc_push_prefs as p (user_id, kinds) values (p_user, v_kinds)
  on conflict (user_id) do update
     set kinds = coalesce((select array_agg(k.kind order by k.sort) from jc_push_kinds k
                            where k.kind = any (excluded.kinds)
                               or (k.kind = any (p.kinds) and not (k.kind = any (p_known)))), '{}'),
         updated_at = now()
  returning p.kinds into v_kinds;
  return jsonb_build_object('devices', (select count(*) from jc_push_subs s where s.user_id = p_user),
                            'kinds', to_jsonb(v_kinds));
end;
$$;

create or replace function public.jc_cat_json(k public.jc_cats, p_full boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with vv as (                                                   -- CC-5: this cat's vet visits (+ cats merged into it)
    select w.*, (now() at time zone coalesce((select tz from jc_communities where id = k.community_id), 'Asia/Dubai'))::date as today
      from jc_cat_vet_visits w
     where w.hidden_at is null
       and w.id in (select vc.visit_id from jc_cat_vet_cats vc
                     where vc.cat_id = any (array(select k.id union all select m.id from jc_cats m where m.merged_into = k.id)))
  )
  select jsonb_build_object(
    'id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name, 'sex', k.sex, 'life_stage', k.life_stage,
    'coat', k.coat, 'confirmed', k.confirmed, 'story', k.story, 'status', k.status, 'ear_tip', k.ear_tip,
    'sterilised', k.sterilised,
    'area', (select a.name from jc_cat_areas a where a.id = k.area_id),
    'photos', coalesce((select jsonb_agg(ph.path order by ph.created_at, ph.path) from jc_pet_photos ph
                         -- db / security review M2: = any(array) keeps jc_pet_photos_cat usable (an OR + subquery can't)
                         where ph.state = 'current'
                           and ph.cat_id = any (array(select k.id union all select m.id from jc_cats m where m.merged_into = k.id))),
                       '[]'::jsonb),
    -- CC-5: rabies on record and not overdue (the latest rabies entry decides)
    'vaccinated', coalesce((select case when r.next_due is not null then r.next_due >= r.today
                                        else r.visited_on >= r.today - 365 end
                              from vv r where r.vaccine = 'rabies'
                             order by r.visited_on desc, r.logged_at desc limit 1), false),
    -- CC-5: invoices a coordinator shared with everyone (no clinic, no note, no names)
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('on', i.visited_on, 'done', to_jsonb(i.done),
                                                              'invoice_no', i.invoice_no, 'doc_url', i.doc_url)
                                           order by i.visited_on desc, i.logged_at desc)
                            from vv i where i.shared), '[]'::jsonb))
  || case when p_full then jsonb_build_object(
       'old_id', k.old_id, 'area_id', k.area_id, 'station_id', k.station_id,
       'status_on', k.status_on, 'status_source', k.status_source, 'ear_side', k.ear_side,
       'sterilised_source', k.sterilised_source, 'tnvr', k.tnvr, 'tnvr_on', k.tnvr_on, 'tnvr_place', k.tnvr_place,
       'created_at', k.created_at, 'updated_at', k.updated_at,
       'own_photos', coalesce((select jsonb_agg(ph.path order by ph.created_at, ph.path) from jc_pet_photos ph
                                where ph.state = 'current' and ph.cat_id = k.id), '[]'::jsonb),
       'merged_into', (select jsonb_build_object('id', t.id, 'code', 'C-' || lpad(t.num::text, 3, '0'), 'name', t.name)
                         from jc_cats t where t.id = k.merged_into),
       'merged_at', k.merged_at,
       'merged_from', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'code', 'C-' || lpad(m.num::text, 3, '0'),
                                                                    'name', m.name, 'old_id', m.old_id)
                                                 order by m.num)
                                  from jc_cats m where m.merged_into = k.id), '[]'::jsonb),
       'status_log', coalesce((select jsonb_agg(jsonb_build_object('status', l.status, 'on', l.status_on,
                                                                   'source', l.source, 'at', l.logged_at,
                                                                   'code', 'C-' || lpad(c2.num::text, 3, '0'))
                                                order by l.logged_at desc, l.id)
                                 from (select l0.* from jc_cat_status_log l0
                                        where l0.cat_id = any (array(select k.id union all select m.id from jc_cats m where m.merged_into = k.id))
                                        order by l0.logged_at desc, l0.id limit 10) l
                                 join jc_cats c2 on c2.id = l.cat_id), '[]'::jsonb),
       -- CC-5: the latest entry per vaccine: rabies, core, and each "other" by its name (db review M1)
       'vaccines', coalesce((select jsonb_agg(jsonb_build_object('vaccine', x.vaccine, 'name', x.vaccine_name,
                                                                 'given', x.visited_on, 'next_due', x.next_due,
                                                                 'overdue', x.next_due is not null and x.next_due < x.today)
                                              order by array_position(array['rabies', 'core', 'other'], x.vaccine), x.visited_on desc)
                               from (select distinct on (v.vaccine, case when v.vaccine = 'other' then lower(coalesce(v.vaccine_name, '')) end) v.*
                                       from vv v where v.vaccine is not null
                                      order by v.vaccine, case when v.vaccine = 'other' then lower(coalesce(v.vaccine_name, '')) end,
                                               v.visited_on desc, v.logged_at desc) x), '[]'::jsonb),
       -- NTF-c: the vet dates still to be dealt with, by the rule the notification uses; and is the reader on its station
       'vet_due', coalesce((select jsonb_agg(jsonb_build_object('on', d.due, 'soon', d.due <= t.day + 7, 'overdue', d.due < t.day) order by d.due)
                              from (select distinct due from jc_private.cat_vet_dates(k.community_id, k.id)) d
                              cross join (select (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date as day
                                            from jc_communities c where c.id = k.community_id) t), '[]'::jsonb),
       'yours', jc_private.cat_on_station(auth.uid(), k.station_id))
     else '{}'::jsonb end
    from (select 1) one;
$$;

-- ---------- 5. vet dates (every 15 minutes, at work between 09:00 and 10:00 local) ----------
create function jc_private.push_vet_scan() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0;
begin
  for r in select c.id, t.day, (t.day + time '09:00') at time zone t.tz as nine, (t.day + 1)::timestamp at time zone t.tz as midnight
             from jc_communities c
             cross join lateral (select coalesce(c.tz, 'Asia/Dubai') as tz) z
             cross join lateral (select z.tz, (now() at time zone z.tz)::date as day) t
            where coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
              and extract(hour from now() at time zone z.tz) = 9 loop
    begin
      n := n + jc_private.push_fan(r.id, 'cat_vet_due',
             array(select a.user_id from jc_accounts a join jc_push_prefs p on p.user_id = a.user_id and 'cat_vet_due' = any (p.kinds)
                    where a.community_id = r.id
                      -- logged before 09:00: whoever logs a date at 09:10 isn't told about it at 09:15
                      and exists (select 1 from jc_private.push_vet_cats(a.user_id, r.id) x where x.logged_at < r.nine)),
             array(select q.user_id from jc_push_queue q            -- one a morning: waiting, sent or tried today
                    where q.community_id = r.id and q.kind = 'cat_vet_due' and q.created_at >= r.nine
                      and coalesce(q.error, '') not in ('module_off', 'kind_off', 'no_device', 'not_member', 'not_admin', 'over')),
             interval '0', interval '0', r.midnight);               -- "today" is wrong after midnight
    exception when others then
      perform jc_private.push_fail(r.id, 'cat_vet_due', null, null, sqlstate);
    end;
  end loop;
  return n;
exception when others then
  perform jc_private.push_fail(c.id, 'cat_vet_due', null, null, sqlstate)
     from jc_communities c where coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false);
  return n;
end;
$$;

revoke execute on function jc_private.push_role_covers(text, text), jc_private.push_roles(uuid, text), jc_private.push_has_role(uuid, text, text),
  jc_private.push_section_on(jsonb, text, text), jc_private.cat_on_station(uuid, uuid), jc_private.cat_vet_dates(text, uuid),
  jc_private.push_vet_cats(uuid, text), jc_private.push_still_true(text, uuid, text, timestamptz),
  jc_private.push_fan(text, text, uuid[], uuid[], interval, interval, timestamptz), jc_private.push_members_trg(),
  jc_private.push_cats_trg(), jc_private.push_admin_notices_trg(), jc_private.push_reports_trg(), jc_private.push_role_trg(),
  jc_private.push_vet_scan()
from public, anon, authenticated, service_role;

select cron.schedule('jc-push-cats', '*/15 * * * *', 'select jc_private.push_vet_scan()');

-- ---------- 6. on for everyone who has notifications on, by role; earlier choices stay ----------
update public.jc_push_prefs p
   set kinds = (select array_agg(k.kind order by k.sort) from public.jc_push_kinds k
                 where k.kind = any (p.kinds)
                    or (k.module in ('home', 'cats', 'admins') and jc_private.push_has_role(p.user_id, a.community_id, k.scope))),
       updated_at = now()
  from public.jc_accounts a
 where a.user_id = p.user_id and cardinality(p.kinds) > 0                       -- everything switched off is a choice too
   and exists (select 1 from public.jc_push_subs s where s.user_id = p.user_id);
