-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTF-a — Courts and Pets push kinds. Contract docs/plans/NTF-a-contract.md. Needs WP-a / WP-c / WP-d (20261216090000,
-- 20261216120000, 20261216150000, 20261216160000). Deploy the Edge Function jc-push-send with the new texts BEFORE this
-- file; merge the app right after it (the switches).
--
-- 1. jc_push_kinds: the one list of kinds (section, admin scope, order). Replaces the lists written into two checks,
--    jc_push_prefs_set and jc_push_claim: a later part adds rows here, its triggers and its re-check in jc_push_claim.
--    jc_push_queue.kind references it; jc_push_prefs.kinds is written only by the two RPCs below, which check it.
-- 2. jc_push_prefs_set (old, for pages already open): body from live (md5 68063e99…); it only ever knew the four Events
--    kinds, so it now keeps every other stored kind. jc_push_prefs_set_v2(p_kinds, p_known): saves p_kinds and keeps
--    stored kinds the page doesn't know, so no later kind can be dropped by an older page either.
-- 3. jc_push_claim: body from live (md5 cf7fb6b5…); section check by kind, the re-checks of the five new kinds, the
--    pet / court fields the texts need, community-wide missing alerts after everyone else's, and expired rows skipped
--    when another transaction holds them. A row that comes due by day but is claimed at night (a slow or stopped
--    sender) waits for 07:00 too; tests (Send Me a Test) don't. Never a home, a person, a place, a note or an organizer's reason.
-- 4. Triggers, each in its own exception block (a failure leaves a push_failed notice; the save always goes through):
--      booking_cancelled  jc_bookings booked → cancelled by an organizer: one booking (their own reason), a block, a court
--                         retired or unpublished. A household's own cancel has no reason; leaving a home says
--                         'Household left': neither pushes. Members of the home. Due now (a start may be minutes away); expires min(start, +24 h).
--      pet_missing        jc_pets marked missing. Everyone in the community with the kind on, except the pet's home and
--                         anyone who got this pet's alert in the last 24 h or has it waiting. At most two pets a
--                         day from one home or one person (a pet's name is free text on every phone). Due +5 min; expires +24 h.
--      pet_found          marked found. Those who got the missing alert in the last 7 days (jc_push_retention keeps
--                         rows 7 days) and no found since. Due +5 min; expires +24 h.
--      pet_seen           jc_pet_sightings insert. The pet's home, except the reporter. Due +5 min; expires +24 h.
-- 5. jc_private.push_booking_scan(p_now) + cron jc-push-bookings '*/15 * * * *': booking_soon for bookings starting in
--    [44, 74) minutes, so 60 minutes before for a start on the quarter hour (the job runs just after it); not for a start from 23:00 up to and including 07:00 local, nor one booked < 90 minutes ahead;
--    once per booking per person. Expires at the start.
-- 6. The five kinds switched on for every account that has a device and at least one kind on (WP-plan "New kinds added later").
-- Grants: authenticated +1 (jc_push_prefs_set_v2); anon unchanged.
-- Rollback: tests/sql/rollback/20261226130000_ntfa_courts_pets_push.down.sql

set local lock_timeout = '5s';

-- ---------- 1. the kinds ----------
create table public.jc_push_kinds (
  kind    text primary key check (kind ~ '^[a-z_]{3,30}$'),
  module  text,                       -- the section it belongs to; null = none (test)
  scope   text,                       -- admin scope needed to choose it; null = anyone
  sort    int not null unique,
  has_ref boolean not null            -- points at one event / booking / pet
);
alter table public.jc_push_kinds enable row level security;
revoke all on table public.jc_push_kinds from public, anon, authenticated, service_role;
insert into public.jc_push_kinds (kind, module, scope, sort, has_ref) values
  ('test', null, null, 0, false),
  ('event_open', 'events', null, 10, true), ('event_changed', 'events', null, 11, true),
  ('event_starting', 'events', null, 12, true), ('event_todo', 'events', 'events', 13, false),
  ('booking_cancelled', 'bookings', null, 20, true), ('booking_soon', 'bookings', null, 21, true),
  ('pet_missing', 'pets', null, 30, true), ('pet_seen', 'pets', null, 31, true), ('pet_found', 'pets', null, 32, true);

alter table public.jc_push_kinds add constraint jc_push_kinds_kind_ref unique (kind, has_ref);
alter table public.jc_push_queue add column has_ref boolean generated always as (ref <> '') stored;
alter table public.jc_push_queue drop constraint jc_push_queue_kind_check;
alter table public.jc_push_queue drop constraint jc_push_queue_check;
alter table public.jc_push_queue add constraint jc_push_queue_kind_fkey
  foreign key (kind, has_ref) references public.jc_push_kinds (kind, has_ref);
alter table public.jc_push_queue add constraint jc_push_queue_ref_check
  check (ref = '' or ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
create index jc_push_queue_kind_ref on public.jc_push_queue (kind, ref);
alter table public.jc_push_prefs drop constraint jc_push_prefs_kinds_check;

-- ---------- 2. choices ----------
create function jc_private.push_prefs_save(p_user uuid, p_kinds text[], p_known text[]) returns jsonb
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
    perform jc_assert_admin(r.scope);                                                   -- NOT_ADMIN for others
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

create or replace function public.jc_push_prefs_set(p_kinds text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  -- NTF-a: pages from before NTF-a know these four; anything else stored is kept
  return jc_private.push_prefs_save(v_user, p_kinds, array['event_open', 'event_changed', 'event_starting', 'event_todo']);
end;
$$;

create function public.jc_push_prefs_set_v2(p_kinds text[], p_known text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  return jc_private.push_prefs_save(v_user, p_kinds, p_known);
end;
$$;
revoke execute on function public.jc_push_prefs_set_v2(text[], text[]) from public, anon, service_role;
grant execute on function public.jc_push_prefs_set_v2(text[], text[]) to authenticated;

-- ---------- 3. claim ----------
create or replace function public.jc_push_claim(p_limit int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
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
                   when k.module is not null and not coalesce((c.modules -> k.module ->> 'enabled')::boolean, false)
                     then 'module_off'                                                                    -- NTF-a: by kind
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
                                                   'title_en', coalesce(e.title_en, f.name_en, t.name),
                                                   'title_ar', coalesce(e.title_ar, f.name_ar))
                                || case when t.id is not null then jsonb_build_object('species', t.species) else '{}' end
                                || case when b.id is not null then jsonb_build_object('at',
                                     to_char(b.starts_at at time zone coalesce(cm.tz, 'Asia/Dubai'), 'YYYY-MM-DD"T"HH24:MI'))
                                   else '{}' end order by c.id),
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
     group by c.user_id) z;
  return v;
end;
$$;

-- ---------- 4. triggers ----------
create function jc_private.push_bookings_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_due timestamptz; v_exp timestamptz;
begin
  if not coalesce((select (c.modules -> 'bookings' ->> 'enabled')::boolean from jc_communities c
                       where c.id = new.community_id), false) then
    return null;
  end if;
  v_due := jc_private.push_due_at(new.community_id, now());      -- no 5-minute wait: the booking may be about to start
  v_exp := least(new.starts_at, now() + interval '24 hours');
  if v_exp > v_due then
    perform jc_private.push_enqueue(m.user_id, new.community_id, 'booking_cancelled', new.id::text, v_due, v_exp)
       from jc_home_members m join jc_push_prefs p on p.user_id = m.user_id
      where m.home_id = new.home_id and m.community_id = new.community_id and 'booking_cancelled' = any (p.kinds)
        and exists (select 1 from jc_push_subs s where s.user_id = m.user_id)
      order by m.user_id;
  end if;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, 'booking_cancelled', null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_bookings_push after update of status on public.jc_bookings
  for each row when (old.status = 'booked' and new.status = 'cancelled' and new.cancel_reason is not null
                     and new.cancel_reason <> 'Household left')
  execute function jc_private.push_bookings_trg();

create function jc_private.push_pets_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_due timestamptz; v_exp timestamptz := now() + interval '24 hours';
begin
  if not coalesce((select (c.modules -> 'pets' ->> 'enabled')::boolean from jc_communities c
                    where c.id = new.community_id), false) then
    return null;
  end if;
  v_due := jc_private.push_due_at(new.community_id, now() + interval '5 minutes');
  -- rows the sender never got to (an outage) are over: they must not stand in the way of a new alert
  update jc_push_queue set sent_at = now(), error = 'expired'
   where kind = case when new.missing then 'pet_missing' else 'pet_found' end and ref = new.id::text
     and sent_at is null and expires_at <= now() and claimed_at is null;
  if new.missing then
    perform pg_advisory_xact_lock(hashtext('jc_push_pet_missing:' || new.community_id));   -- two pets at once count each other
    if (select count(distinct q.ref) from jc_push_queue q join jc_pets o on o.id::text = q.ref
         where q.kind = 'pet_missing' and q.community_id = new.community_id
           and (o.home_id = new.home_id or o.created_by = new.created_by)                  -- moving home doesn't reset it
           and o.id <> new.id and q.created_at > now() - interval '24 hours') >= 2 then return null; end if;
    perform jc_private.push_enqueue(a.user_id, new.community_id, 'pet_missing', new.id::text, v_due, v_exp)
       from jc_accounts a join jc_push_prefs p on p.user_id = a.user_id
      where a.community_id = new.community_id and 'pet_missing' = any (p.kinds)
        and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
        and not exists (select 1 from jc_home_members m where m.user_id = a.user_id and m.home_id = new.home_id)
        and not exists (select 1 from jc_push_queue q
                         where q.user_id = a.user_id and q.kind = 'pet_missing' and q.ref = new.id::text
                           -- unsent: may be on its way right now; queuing again would send it twice
                           and (q.sent_at is null or (q.sent_at > now() - interval '24 hours' and q.error is null)))
      order by a.user_id;
  else
    perform jc_private.push_enqueue(x.user_id, new.community_id, 'pet_found', new.id::text, v_due, v_exp)
       from (select q.user_id, max(q.sent_at) at from jc_push_queue q
              where q.kind = 'pet_missing' and q.ref = new.id::text and q.community_id = new.community_id
                and q.sent_at > now() - interval '7 days' and q.error is null
              group by q.user_id) x
       join jc_accounts a on a.user_id = x.user_id and a.community_id = new.community_id
       join jc_push_prefs p on p.user_id = x.user_id
      where 'pet_found' = any (p.kinds)
        and exists (select 1 from jc_push_subs s where s.user_id = x.user_id)
        and not exists (select 1 from jc_push_queue f
                         where f.user_id = x.user_id and f.kind = 'pet_found' and f.ref = new.id::text
                           and (f.sent_at is null or (f.sent_at >= x.at and f.error is null)))
      order by x.user_id;
  end if;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, case when new.missing then 'pet_missing' else 'pet_found' end,
                               null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_pets_push after update of missing on public.jc_pets
  for each row when (old.missing is distinct from new.missing and new.status = 'active' and new.kind = 'owned')
  execute function jc_private.push_pets_trg();

create function jc_private.push_sightings_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.push_enqueue(m.user_id, new.community_id, 'pet_seen', new.pet_id::text,
                                  jc_private.push_due_at(new.community_id, now() + interval '5 minutes'),
                                  now() + interval '24 hours')
     from jc_pets t
     join jc_communities c on c.id = t.community_id and coalesce((c.modules -> 'pets' ->> 'enabled')::boolean, false)
     join jc_home_members m on m.home_id = t.home_id and m.community_id = t.community_id
     join jc_push_prefs p on p.user_id = m.user_id
    where t.id = new.pet_id and t.kind = 'owned' and t.status = 'active'
      and m.user_id is distinct from new.reporter and 'pet_seen' = any (p.kinds)
      and exists (select 1 from jc_push_subs s where s.user_id = m.user_id)
    order by m.user_id;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, 'pet_seen', null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_pet_sightings_push after insert on public.jc_pet_sightings
  for each row when (not new.hidden) execute function jc_private.push_sightings_trg();

-- ---------- 5. booking_soon (every 15 minutes) ----------
-- p_now only so the tests can stand at fixed times; the job calls it with none.
create function jc_private.push_booking_scan(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0; k int; v_due timestamptz;
begin
  for r in select b.id, b.community_id, b.home_id, b.starts_at from jc_bookings b
             join jc_communities c on c.id = b.community_id
            where b.status = 'booked'
              -- 30 minutes wide for a 15-minute job: a late run leaves no gap; once-per-booking makes overlap a no-op
              -- 44–74, not 45–75: the job runs a moment after the quarter hour, so 75 would already match at T−75
              and b.starts_at >= p_now + interval '44 minutes' and b.starts_at < p_now + interval '74 minutes'
              and b.created_at <= b.starts_at - interval '90 minutes'
              and (b.starts_at at time zone coalesce(c.tz, 'Asia/Dubai'))::time > time '07:00'
              and (b.starts_at at time zone coalesce(c.tz, 'Asia/Dubai'))::time < time '23:00'
              and coalesce((c.modules -> 'bookings' ->> 'enabled')::boolean, false)
            order by b.id loop
    begin
      v_due := jc_private.push_due_at(r.community_id, p_now);
      if r.starts_at > v_due then
        perform jc_private.push_enqueue(m.user_id, r.community_id, 'booking_soon', r.id::text, v_due, r.starts_at)
           from jc_home_members m join jc_push_prefs p on p.user_id = m.user_id
          where m.home_id = r.home_id and m.community_id = r.community_id and 'booking_soon' = any (p.kinds)
            and exists (select 1 from jc_push_subs s where s.user_id = m.user_id)
            and not exists (select 1 from jc_push_queue q
                             where q.user_id = m.user_id and q.kind = 'booking_soon' and q.ref = r.id::text)
          order by m.user_id;
        get diagnostics k = row_count; n := n + k;
      end if;
    exception when others then
      perform jc_private.push_fail(r.community_id, 'booking_soon', null, null, sqlstate);
    end;
  end loop;
  return n;
exception when others then
  perform jc_private.push_fail(c.id, 'booking_soon', null, null, sqlstate)
     from jc_communities c where coalesce((c.modules -> 'bookings' ->> 'enabled')::boolean, false);
  return n;
end;
$$;

revoke execute on function jc_private.push_prefs_save(uuid, text[], text[]), jc_private.push_bookings_trg(),
  jc_private.push_pets_trg(), jc_private.push_sightings_trg(), jc_private.push_booking_scan(timestamptz)
from public, anon, authenticated, service_role;

select cron.schedule('jc-push-bookings', '*/15 * * * *', 'select jc_private.push_booking_scan()');

-- ---------- 6. on for everyone who has notifications on; earlier choices stay ----------
update public.jc_push_prefs p
   set kinds = (select array_agg(k.kind order by k.sort) from public.jc_push_kinds k
                 where k.kind = any (p.kinds) or k.module in ('bookings', 'pets')),
       updated_at = now()
 where cardinality(p.kinds) > 0                       -- everything switched off is a choice too
   and exists (select 1 from public.jc_push_subs s where s.user_id = p.user_id);
