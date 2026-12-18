-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- INB-a — For You as the notification inbox, with dismiss: database. Contract docs/plans/INB-contract.md (rows 1–5;
-- Zeeshan 2026-12-17, ROADMAP R7; Q1 / Q2 answered (A) 2026-12-18). Replaced function bodies start from the LIVE
-- bodies read 2026-12-18 (pg_get_functiondef: jc_home_for_me md5 9b49f4dc…, records_retention md5 6d83386e…), with
-- the INB lines marked. Apply as ONE transaction.
--
--  1. jc_inbox_seen: one row per person per dismissed For You item: user, community, kind, the pet or event, the item
--     version the person saw (stamp, in milliseconds) and when. RLS on, no grants (RPC-only). Cascades from the
--     account (jc_accounts (user, community): leaving the community deletes them at once), the pet and the event.
--  2. Item versions, kept by BEFORE UPDATE triggers (no RPC body or signature changes):
--       jc_pets.found_at          set when an active pet goes from missing to not missing; cleared when it goes
--                                 missing again (jc_private.inb_pet_found_trg, trigger jc_pets_inb_found)
--       jc_events.time_changed_at set when starts_at / ends_at change on an event live before and after: the WP-d
--                                 event_changed push rule (jc_private.inb_event_time_trg, trigger jc_events_inb_time)
--  3. jc_home_for_me() body: v 2; every v1 key keeps its shape and values (cached pages). Added:
--       news      [{kind, ref, stamp, back, …}] the caller's News items not dismissed at or after their stamp; back =
--                 an older dismissal exists (it came back with an update). null while Pets and Events are both off.
--                   pet_missing    every member; active owned missing pets; stamp missing_since
--                   pet_found      only a member who dismissed its pet_missing before it was found; 7 days; stamp found_at
--                   pet_seen       the pet's home; a sighting in 24 h (as seen_out); stamp = latest sighting
--                   event_open     as `event` (live, open, not coming soon, not ended, not full, no entry for the home);
--                                  stamp time_changed_at, else the epoch
--                   event_changed  homes with an 'in', unarchived entry made before the change; until the event ends;
--                                  not while event_starting shows; stamp time_changed_at
--                   event_starting homes with an 'in', unarchived entry; from start - 160 min (the push scan's window)
--                                  until the event ends; stamp starts_at
--       org_todo  {n} unresolved Events notices (over_cap, event_ended, autoclose_failed) for an Events / community
--                 admin (jc_private.push_is_events_admin, the event_todo push's rule); null otherwise or Events off.
--     Each in its own exception block (failed gains 'news_pets' / 'news_events' / 'org_todo').
--  4. jc_inbox_dismiss(p_items jsonb) (members): 1–50 {kind, ref, stamp}; the pet / event must be in the caller's
--     community and showable (pet active, owned for missing / found; event live), else NOT_FOUND; unknown kind BAD_KIND; bad ref / stamp, or a stamp later than the item's current version
--     BAD_FIELDS (no hiding future updates); > 50 TOO_MANY; not an array / empty BAD_FIELDS. Upsert keeps the later
--     stamp. Returns {ok: true, n}.
--  5. jc_private.records_retention() + step d (its own block, like a–c): dismissals of events ended / no longer
--     live; pet_missing / pet_found of pets no longer active, or not missing with found_at null or > 7 days old;
--     pet_seen older than 24 h; of people no longer a member of that community.
-- Grants: authenticated +1 (jc_inbox_dismiss: 180 -> 181); anon unchanged (5); the jc_private trigger functions are
--   callable by no API role. No existing signature changes.
-- Rollback, as ONE transaction:
--   drop function public.jc_inbox_dismiss(jsonb);
--   drop trigger jc_pets_inb_found on public.jc_pets; drop trigger jc_events_inb_time on public.jc_events;
--   drop function jc_private.inb_pet_found_trg(), jc_private.inb_event_time_trg();
--   restore public.jc_home_for_me() from 20261215180000_hv2a_home_for_me.sql and jc_private.records_retention()
--     from 20261217150000_ret_retention.sql;
--   drop table public.jc_inbox_seen;
--   alter table public.jc_pets drop column found_at; alter table public.jc_events drop column time_changed_at;
--   delete from supabase_migrations.schema_migrations where version = '20261218120000'.

set local lock_timeout = '5s';   -- two columns + two triggers on busy tables: never queue behind traffic

-- ---------- 1. the table ----------
create table public.jc_inbox_seen (
  id            bigint generated always as identity primary key,
  user_id       uuid not null,
  community_id  text not null,
  kind          text not null check (kind in ('pet_missing', 'pet_found', 'pet_seen',
                                              'event_open', 'event_changed', 'event_starting')),
  pet_id        uuid references public.jc_pets(id) on delete cascade,
  event_id      uuid references public.jc_events(id) on delete cascade,
  stamp         timestamptz not null,
  seen_at       timestamptz not null default now(),
  -- review DB M2: the marks go the moment the account leaves the community (or is deleted: jc_accounts cascades)
  foreign key (user_id, community_id) references public.jc_accounts(user_id, community_id) on delete cascade,
  check ((kind in ('pet_missing', 'pet_found', 'pet_seen') and pet_id is not null and event_id is null)
      or (kind in ('event_open', 'event_changed', 'event_starting') and event_id is not null and pet_id is null))
);
create unique index jc_inbox_seen_pet on public.jc_inbox_seen (user_id, kind, pet_id) where pet_id is not null;
create unique index jc_inbox_seen_event on public.jc_inbox_seen (user_id, kind, event_id) where event_id is not null;
create index jc_inbox_seen_pet_id on public.jc_inbox_seen (pet_id) where pet_id is not null;        -- cascades
create index jc_inbox_seen_event_id on public.jc_inbox_seen (event_id) where event_id is not null;  -- cascades
create index jc_inbox_seen_account on public.jc_inbox_seen (user_id, community_id);                  -- cascades
alter table public.jc_inbox_seen enable row level security;
revoke all on table public.jc_inbox_seen from anon, authenticated;

-- ---------- 2. item versions ----------
alter table public.jc_pets add column found_at timestamptz;
alter table public.jc_events add column time_changed_at timestamptz;

create function jc_private.inb_pet_found_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.missing then
    new.found_at := null;
  elsif old.missing and new.status = 'active' then
    new.found_at := now();
  end if;
  return new;
end;
$$;
create trigger jc_pets_inb_found before update of missing, status on public.jc_pets
  for each row execute function jc_private.inb_pet_found_trg();

create function jc_private.inb_event_time_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if old.status = 'live' and new.status = 'live'
     and (old.starts_at is distinct from new.starts_at or old.ends_at is distinct from new.ends_at) then
    new.time_changed_at := now();
  end if;
  return new;
end;
$$;
create trigger jc_events_inb_time before update of starts_at, ends_at on public.jc_events
  for each row execute function jc_private.inb_event_time_trg();

-- ---------- 3. jc_home_for_me: + news, org_todo (live body 2026-12-18 + the INB lines) ----------
CREATE OR REPLACE FUNCTION public.jc_home_for_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; v_mods jsonb;
        v_pets boolean; v_cats boolean; v_events boolean; v_book boolean; v_mk boolean;
        v_failed text[] := '{}';
        v_missing jsonb; v_seen jsonb; v_reports jsonb; v_event jsonb; v_booking jsonb; v_market jsonb;
        v_news jsonb; v_news_p jsonb; v_news_e jsonb; v_org jsonb;                                   -- INB
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select modules into v_mods from jc_communities where id = v_comm;
  v_pets   := coalesce((v_mods -> 'pets' ->> 'enabled')::boolean, false);
  v_cats   := coalesce((v_mods -> 'cats' ->> 'enabled')::boolean, false);
  v_events := coalesce((v_mods -> 'events' ->> 'enabled')::boolean, false);
  v_book   := coalesce((v_mods -> 'bookings' ->> 'enabled')::boolean, false);
  v_mk     := coalesce((v_mods -> 'marketplace' ->> 'enabled')::boolean, false)
              or coalesce((v_mods -> 'borrow' ->> 'enabled')::boolean, false);

  if v_pets then
    begin
      select jsonb_build_object('n', count(*),
               'first', (array_agg(jsonb_build_object('id', p.id, 'name', p.name, 'species', p.species,
                                                       'since', p.missing_since, 'note', p.last_seen_note)
                                   order by p.missing_since desc nulls last, p.id))[1])
        into v_missing
        from jc_pets p
       where p.community_id = v_comm and p.status = 'active' and p.kind = 'owned' and p.missing;
      -- as jc_pets_alerts.seen_out (R5b-2b-0), capped at 2
      select coalesce(jsonb_agg(x order by at desc, id), '[]'::jsonb) into v_seen
        from (select jsonb_build_object('id', p.id, 'name', p.name, 'at', s.at) x, s.at, p.id
                from jc_pets p
                cross join lateral (select max(si.seen_at) as at from jc_pet_sightings si
                                     where si.pet_id = p.id and not si.hidden
                                       and si.seen_at > now() - interval '24 hours') s
               where v_home is not null and p.home_id = v_home and p.community_id = v_comm
                 and p.status = 'active' and not p.missing and s.at is not null
               order by s.at desc, p.id limit 2) q;
    exception when others then
      raise warning 'jc_home_for_me pets: %', sqlerrm; v_failed := array_append(v_failed, 'pets'); v_missing := null; v_seen := null;
    end;
  end if;

  if v_cats then
    begin
      if jc_admin_has('cats') or jc_admin_has('cats_vol') then        -- H3: coordinators, volunteers, community admins
        select jsonb_build_object('n', count(*), 'oldest_at', min(r.created_at)) into v_reports
          from jc_stray_reports r
         where r.community_id = v_comm and r.state = 'open' and r.species = 'cat';
      end if;
    exception when others then
      raise warning 'jc_home_for_me cat_reports: %', sqlerrm; v_failed := array_append(v_failed, 'cat_reports'); v_reports := null;
    end;
  end if;

  if v_events then
    begin
      if v_home is not null then
        select jsonb_build_object('n', count(*),
                 'first', (array_agg(jsonb_build_object('id', ev.id, 'title_en', ev.title_en, 'title_ar', ev.title_ar,
                                                         'starts_at', ev.starts_at)
                                     order by ev.starts_at nulls last, ev.id))[1])
          into v_event
          from jc_events ev
         where ev.community_id = v_comm and ev.status = 'live' and ev.signups_open and not ev.coming_soon
           and coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) >= now(), true)
           and (ev.capacity is null
                or (select count(*) from jc_event_entries en where en.event_id = ev.id and en.status = 'in') < ev.capacity)
           and not exists (select 1 from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home);
      end if;
    exception when others then
      raise warning 'jc_home_for_me event: %', sqlerrm; v_failed := array_append(v_failed, 'event'); v_event := null;
    end;
  end if;

  if v_book then
    begin
      select coalesce((
        select jsonb_build_object('n', 1, 'id', b.id, 'facility', f.name_en, 'facility_ar', f.name_ar,
                                  'starts_at', b.starts_at, 'ends_at', b.ends_at)
          from jc_bookings b join jc_facilities f on f.id = b.facility_id
         where v_home is not null and b.home_id = v_home and b.community_id = v_comm and b.status = 'booked'
           and b.starts_at > now() and b.starts_at <= now() + interval '7 days'
         order by b.starts_at, b.id limit 1), jsonb_build_object('n', 0)) into v_booking;
    exception when others then
      raise warning 'jc_home_for_me booking: %', sqlerrm; v_failed := array_append(v_failed, 'booking'); v_booking := null;
    end;
  end if;

  if v_mk then
    begin
      v_market := jc_market_for_me();
    exception when others then
      raise warning 'jc_home_for_me market: %', sqlerrm; v_failed := array_append(v_failed, 'market'); v_market := null;
    end;
  end if;

  -- INB: News items (not dismissed at or after their stamp) and the Events organizer to-do count
  if v_pets then
    begin
      select coalesce(jsonb_agg(x.j || jsonb_build_object('back', exists (
                 select 1 from jc_inbox_seen s where s.user_id = v_user and s.kind = x.k and s.pet_id = x.pid
                    and s.stamp < x.st)) order by x.o, x.st desc, x.pid), '[]'::jsonb)
        into v_news_p
        from (select 'pet_missing'::text k, p.id pid, date_trunc('milliseconds', p.missing_since) st, 1 o,
                     jsonb_build_object('kind', 'pet_missing', 'ref', p.id, 'stamp', date_trunc('milliseconds', p.missing_since), 'name', p.name,
                                        'species', p.species, 'since', p.missing_since, 'note', p.last_seen_note) j
                from jc_pets p
               where p.community_id = v_comm and p.status = 'active' and p.kind = 'owned' and p.missing
              union all
              select 'pet_found', p.id, date_trunc('milliseconds', p.found_at), 2,
                     jsonb_build_object('kind', 'pet_found', 'ref', p.id, 'stamp', date_trunc('milliseconds', p.found_at), 'name', p.name,
                                        'species', p.species)
                from jc_pets p
               where p.community_id = v_comm and p.status = 'active' and p.kind = 'owned' and not p.missing
                 and p.found_at > now() - interval '7 days'
                 and exists (select 1 from jc_inbox_seen s where s.user_id = v_user and s.kind = 'pet_missing'
                                and s.pet_id = p.id and s.stamp < p.found_at)
              union all
              select 'pet_seen', p.id, date_trunc('milliseconds', s.at), 3,
                     jsonb_build_object('kind', 'pet_seen', 'ref', p.id, 'stamp', date_trunc('milliseconds', s.at), 'name', p.name, 'at', s.at)
                from jc_pets p
                cross join lateral (select max(si.seen_at) as at from jc_pet_sightings si
                                     where si.pet_id = p.id and not si.hidden
                                       and si.seen_at > now() - interval '24 hours') s
               where v_home is not null and p.home_id = v_home and p.community_id = v_comm
                 and p.status = 'active' and not p.missing and s.at is not null) x
       where not exists (select 1 from jc_inbox_seen s where s.user_id = v_user and s.kind = x.k and s.pet_id = x.pid
                            and s.stamp >= x.st);
    exception when others then
      raise warning 'jc_home_for_me news_pets: %', sqlerrm; v_failed := array_append(v_failed, 'news_pets'); v_news_p := null;
    end;
  end if;

  if v_events then
    begin
      if v_home is not null then
        select coalesce(jsonb_agg(x.j || jsonb_build_object('back', exists (
                   select 1 from jc_inbox_seen s where s.user_id = v_user and s.kind = x.k and s.event_id = x.eid
                      and s.stamp < x.st)) order by x.sa nulls last, x.eid, x.k), '[]'::jsonb)
          into v_news_e
          from (select q.k, q.eid, q.st, q.sa,
                       jsonb_build_object('kind', q.k, 'ref', q.eid, 'stamp', q.st, 'title_en', ev.title_en,
                                          'title_ar', ev.title_ar, 'starts_at', ev.starts_at, 'ends_at', ev.ends_at) j
                  from (
                    -- sign-ups open: the `event` section's rule, per event
                    select 'event_open'::text k, ev.id eid, date_trunc('milliseconds', coalesce(ev.time_changed_at, 'epoch'::timestamptz)) st, ev.starts_at sa
                      from jc_events ev
                     where ev.community_id = v_comm and ev.status = 'live' and ev.signups_open and not ev.coming_soon
                       and coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) >= now(), true)
                       and (ev.capacity is null
                            or (select count(*) from jc_event_entries en where en.event_id = ev.id and en.status = 'in') < ev.capacity)
                       and not exists (select 1 from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home)
                    union all
                    -- starting soon: the push scan's window, until the event ends
                    select 'event_starting', ev.id, date_trunc('milliseconds', ev.starts_at), ev.starts_at
                      from jc_events ev
                     where ev.community_id = v_comm and ev.status = 'live' and ev.starts_at is not null
                       and ev.starts_at - interval '160 minutes' <= now()
                       and jc_private.event_ends(ev.starts_at, ev.ends_at) >= now()
                       and exists (select 1 from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home
                                      and en.status = 'in' and en.archived_at is null)
                    union all
                    -- new time: for homes signed in before the change; folded into "starting soon" once that shows
                    select 'event_changed', ev.id, date_trunc('milliseconds', ev.time_changed_at), ev.starts_at
                      from jc_events ev
                     where ev.community_id = v_comm and ev.status = 'live' and ev.time_changed_at is not null
                       and coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) >= now(), true)
                       and not (ev.starts_at is not null and ev.starts_at - interval '160 minutes' <= now())
                       and exists (select 1 from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home
                                      and en.status = 'in' and en.archived_at is null
                                      and en.created_at < ev.time_changed_at)
                  ) q join jc_events ev on ev.id = q.eid) x
         where not exists (select 1 from jc_inbox_seen s where s.user_id = v_user and s.kind = x.k and s.event_id = x.eid
                              and s.stamp >= x.st);
      else
        v_news_e := '[]'::jsonb;
      end if;
    exception when others then
      raise warning 'jc_home_for_me news_events: %', sqlerrm; v_failed := array_append(v_failed, 'news_events'); v_news_e := null;
    end;
    begin
      if jc_private.push_is_events_admin(v_user, v_comm) then
        select jsonb_build_object('n', count(*)) into v_org
          from jc_admin_notices an
         where an.community_id = v_comm and an.resolved_at is null
           and an.kind in ('over_cap', 'event_ended', 'autoclose_failed');
      end if;
    exception when others then
      raise warning 'jc_home_for_me org_todo: %', sqlerrm; v_failed := array_append(v_failed, 'org_todo'); v_org := null;
    end;
  end if;
  if v_pets or v_events then
    v_news := coalesce(v_news_p, '[]'::jsonb) || coalesce(v_news_e, '[]'::jsonb);
  end if;

  return jsonb_build_object('v', 2, 'missing', v_missing, 'seen_out', v_seen, 'cat_reports', v_reports,
                            'event', v_event, 'booking', v_booking, 'market', v_market, 'failed', to_jsonb(v_failed),
                            'news', v_news, 'org_todo', v_org);   -- INB: v 2, + news, org_todo
end;
$function$;

-- ---------- 4. jc_inbox_dismiss ----------
create function public.jc_inbox_dismiss(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_it jsonb; v_kind text; v_ref uuid; v_stamp timestamptz; v_cap timestamptz;
        v_pet jc_pets%rowtype; v_ev jc_events%rowtype; v_n int := 0;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'BAD_FIELDS'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'TOO_MANY'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) x where jsonb_typeof(x) <> 'object') then raise exception 'BAD_FIELDS'; end if;
  -- a fixed order, so two devices of one person upserting the same items never deadlock (review DB L6)
  for v_it in select x from jsonb_array_elements(p_items) x order by x ->> 'kind', x ->> 'ref' loop
    if jsonb_typeof(v_it) <> 'object' then raise exception 'BAD_FIELDS'; end if;
    v_kind := v_it ->> 'kind';
    if v_kind is null or v_kind not in ('pet_missing', 'pet_found', 'pet_seen', 'event_open', 'event_changed', 'event_starting') then
      raise exception 'BAD_KIND'; end if;
    begin
      v_ref := (v_it ->> 'ref')::uuid;
      v_stamp := date_trunc('milliseconds', (v_it ->> 'stamp')::timestamptz);   -- stamps are kept in ms (review DB M1)
    exception when others then raise exception 'BAD_FIELDS';
    end;
    if v_ref is null or v_stamp is null or not isfinite(v_stamp) then raise exception 'BAD_FIELDS'; end if;
    if v_kind like 'pet\_%' then
      -- only an item For You can show (review security M1): active pets; owned ones for missing / found
      select * into v_pet from jc_pets where id = v_ref and community_id = v_comm and status = 'active'
         and (kind = 'owned' or v_kind = 'pet_seen');
      if not found then raise exception 'NOT_FOUND'; end if;
      -- a stamp may not run ahead of the item's current version (that would hide its next update)
      v_cap := date_trunc('milliseconds', case v_kind when 'pet_missing' then coalesce(v_pet.missing_since, now())
                           when 'pet_found' then coalesce(v_pet.found_at, now()) else now() end);
      if v_stamp > v_cap then raise exception 'BAD_FIELDS'; end if;
      insert into jc_inbox_seen (user_id, community_id, kind, pet_id, stamp) values (v_user, v_comm, v_kind, v_ref, v_stamp)
      on conflict (user_id, kind, pet_id) where pet_id is not null
      do update set stamp = greatest(jc_inbox_seen.stamp, excluded.stamp), seen_at = now();
    else
      select * into v_ev from jc_events where id = v_ref and community_id = v_comm and status = 'live';   -- security M1
      if not found then raise exception 'NOT_FOUND'; end if;
      v_cap := date_trunc('milliseconds', case v_kind when 'event_open' then coalesce(v_ev.time_changed_at, 'epoch'::timestamptz)
                           when 'event_changed' then coalesce(v_ev.time_changed_at, now())
                           else coalesce(v_ev.starts_at, now()) end);
      if v_stamp > v_cap then raise exception 'BAD_FIELDS'; end if;
      insert into jc_inbox_seen (user_id, community_id, kind, event_id, stamp) values (v_user, v_comm, v_kind, v_ref, v_stamp)
      on conflict (user_id, kind, event_id) where event_id is not null
      do update set stamp = greatest(jc_inbox_seen.stamp, excluded.stamp), seen_at = now();
    end if;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'n', v_n);
end;
$$;
revoke all on function public.jc_inbox_dismiss(jsonb) from public, anon, service_role;   -- review security L1
grant execute on function public.jc_inbox_dismiss(jsonb) to authenticated;

-- ---------- 5. jc_private.records_retention: + step d (live body 2026-12-18 + the INB lines) ----------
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
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;

-- ---------- grants: no new API function besides jc_inbox_dismiss ----------
revoke execute on function jc_private.inb_pet_found_trg(), jc_private.inb_event_time_trg() from public, anon, authenticated, service_role;
