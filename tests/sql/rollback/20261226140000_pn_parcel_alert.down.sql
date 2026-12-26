-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261226140000_pn_parcel_alert.sql (PN). Run in one transaction. The three function bodies are the live
-- ones from before PN. Every parcel alert, its unsent and sent pushes and the choice are dropped; other choices stay.
-- The app calls jc_parcel_send / _undo / _got: put the app back to its version before PN first.
set local lock_timeout = '5s';
drop trigger jc_home_members_parcels on public.jc_home_members;
drop function jc_private.parcels_home_empty_trg(), public.jc_parcel_send(text, text, text, text, text),
  public.jc_parcel_undo(uuid), public.jc_parcel_got(uuid);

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
$function$;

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

update public.jc_push_prefs set kinds = array_remove(kinds, 'parcel'), updated_at = now() where 'parcel' = any (kinds);
delete from public.jc_push_queue where kind = 'parcel';
delete from public.jc_push_kinds where kind = 'parcel';
drop table public.jc_parcel_alerts;
drop function jc_private.parcels_sender_gone_trg();
