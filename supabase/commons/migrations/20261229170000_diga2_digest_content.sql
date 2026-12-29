-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-a2 — digest email: what each section says for one reader, daily or weekly. Contract docs/plans/DIG-a2-contract.md. Needs DIG-a1 (20261229130000).
-- NOTHING HERE CAN SEND, and nothing calls it yet but the tests: no web call, no Vault read, no cron job, no API role may call it.
--
-- 1. jc_events.signups_opened_at: when sign-ups opened (published, or a Coming Soon event opened; not after a pause). Empty for every
--    event from before this migration = never "new". Trigger jc_events_digest_opened.
-- 2. Eight section functions: a JSON array of lines in reading order, null when there is nothing. STABLE: they can't write.
--    They are told who, and never ask who is signed in. The rules are those of jc_home_for_me and jc_push_claim; s86 compares them.
--      p_wait   things that wait for the reader count from here (-infinity: weekly, and a first daily)
--      p_news   things that don't wait count from here: never more than 7 days back
--      p_until  the last day ahead: tomorrow, or today + 7
--    Keys of a line, and no others: kind, n, ref (an event, a pet or a listing), title_en, title_ar, species, at (local start), by (return date).
--    Never a name, a home, a phone number, a note, a reason or a place. Titles are as typed,
--    some by neighbours: whoever builds the email must strip control and direction characters, cut them, escape them, and stop them turning into links.
-- 3. jc_private.digest_content(person, last daily email) → {how, lang, sections: [{key, lines, more}]}, or null: switched off, not
--    confirmed, paused, or nothing to say. An error in a section is not caught: no digest, rather than one with a hole in it.
-- Grants: none. Existing functions: none changed. Rollback: tests/sql/rollback/20261229170000_diga2_digest_content.down.sql

set local lock_timeout = '5s';

-- ---------- 1. when sign-ups opened ----------
alter table public.jc_events add column signups_opened_at timestamptz;

create function jc_private.digest_event_opened() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$ begin new.signups_opened_at := now(); return new; end $$;
create trigger jc_events_digest_opened before update of status, signups_open, coming_soon on public.jc_events
  for each row when (new.status = 'live' and new.signups_open and (old.status is distinct from 'live' or old.coming_soon))
  execute function jc_private.digest_event_opened();

-- ---------- 2. the sections ----------
create function jc_private.digest_home(p_user uuid, p_comm text, p_home uuid, p_wait timestamptz, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_build_object('kind', x.kind, 'n', x.n) order by x.o) from (
    select 1 as o, 'parcel' as kind, count(*) as n
      from jc_parcel_alerts pa join jc_communities c on c.id = pa.community_id
     where pa.to_home_id = p_home and pa.community_id = p_comm and pa.closed_at is null
       and pa.created_at > now() - interval '7 days' and pa.created_at >= p_wait
       and jc_private.push_section_on(c.modules, 'parcel', 'community') and c.modules #>> '{community,homes}' is distinct from 'false'
    union all
    select 2, 'home_member', count(*)
      from jc_home_members me join jc_home_members m on m.home_id = me.home_id and m.user_id <> me.user_id
     where me.user_id = p_user and me.community_id = p_comm
       and m.via = 'invite' and m.joined_at > me.joined_at and m.joined_at >= p_news) x
   where x.n > 0;
$$;

create function jc_private.digest_events(p_comm text, p_home uuid, p_tz text, p_until date, p_wait timestamptz, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', (array['event_changed', 'event_mine', 'event_open'])[x.o], 'ref', x.id,
                     'title_en', x.title_en, 'title_ar', x.title_ar, 'at', to_char(x.starts_at at time zone p_tz, 'YYYY-MM-DD"T"HH24:MI')))
                   order by x.o, x.starts_at nulls last, x.id) from (
    select e.id, e.title_en, e.title_ar, e.starts_at,
           case when en.status = 'in' and en.archived_at is null then
                  case when e.time_changed_at >= p_news and en.created_at < e.time_changed_at then 1
                       when (e.starts_at at time zone p_tz)::date <= p_until then 2 end
                when en.id is null and e.signups_open and not e.coming_soon
                     and coalesce(e.signups_opened_at, '-infinity') >= p_wait
                     and (e.capacity is null
                          or (select count(*) from jc_event_entries o where o.event_id = e.id and o.status = 'in') < e.capacity) then 3 end as o
      from jc_events e left join jc_event_entries en on en.event_id = e.id and en.home_id = p_home
     where p_home is not null and e.community_id = p_comm and e.status = 'live'
       and coalesce(jc_private.event_ends(e.starts_at, e.ends_at) >= now(), true)) x
   where x.o is not null;
$$;

create function jc_private.digest_bookings(p_user uuid, p_comm text, p_tz text, p_until date, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', (array['booking_cancelled', 'booking_mine'])[x.o],
                     'title_en', x.name_en, 'title_ar', x.name_ar, 'at', to_char(x.starts_at at time zone p_tz, 'YYYY-MM-DD"T"HH24:MI')))
                   order by x.o, x.starts_at, x.id) from (
    select b.id, b.starts_at, f.name_en, f.name_ar,
           -- a reason = an organizer did it; the reason itself is never shown
           case when b.status = 'cancelled' and b.cancel_reason <> 'Household left' and b.cancelled_at > m.joined_at and b.cancelled_at >= p_news then 1
                when b.status = 'booked' and (b.starts_at at time zone p_tz)::date <= p_until then 2 end as o
      from jc_bookings b join jc_facilities f on f.id = b.facility_id
                         join jc_home_members m on m.user_id = p_user and m.home_id = b.home_id
     where b.community_id = p_comm and b.starts_at > now()) x
   where x.o is not null;
$$;

create function jc_private.digest_pets(p_user uuid, p_comm text, p_home uuid, p_wait timestamptz, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', (array['pet_seen', 'pet_missing', 'pet_found'])[x.o], 'ref', x.id,
                     'title_en', x.name, 'species', case when x.o > 1 then x.species end))
                   order by x.o, x.at desc, x.id) from (
    select p.id, p.name, p.species,
           case when p.home_id = p_home then case when s.at is not null then 1 end
                when p.missing and p.missing_since >= p_wait then 2
                when not p.missing and p.found_at >= p_news then 3 end as o,
           case when p.home_id = p_home then s.at when p.missing then p.missing_since else p.found_at end as at
      from jc_pets p
      left join lateral (select max(si.seen_at) as at from jc_pet_sightings si
                          where si.pet_id = p.id and p.home_id = p_home and not si.hidden
                            and si.reporter is distinct from p_user and si.seen_at >= p_news) s on true
     where p.community_id = p_comm and p.status = 'active' and p.kind = 'owned') x
   where x.o is not null;
$$;

create function jc_private.digest_market(p_user uuid, p_comm text, p_wait timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_build_object('kind', (array['market_check', 'market_ended'])[x.o], 'ref', x.id, 'title_en', x.title)
                   order by x.o, x.at desc, x.id) from (
    select l.id, l.title, 1 as o, d.at
      from jc_market_listings l
      cross join lateral (select coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days' as at) d
     where l.poster = p_user and l.community_id = p_comm and l.kind <> 'borrow' and l.state = 'open' and l.hidden_at is null
       and now() < l.expires_at and now() >= d.at and d.at >= p_wait
    union all
    select l.id, l.title, 2, coalesce(l.closed_at, l.expires_at)
      from jc_market_listings l
     where l.poster = p_user and coalesce(l.closed_at, l.expires_at) >= p_wait
       and jc_private.push_market_ok('market_ended', l.id, p_user, p_comm, p_wait)) x;
$$;

create function jc_private.digest_borrow(p_user uuid, p_comm text, p_tz text, p_today date, p_until date, p_wait timestamptz, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', x.kind, 'ref', x.listing, 'title_en', x.title,
                     'by', case when x.o in (3, 4) then x.return_by end))
                   order by x.o, case when x.o = 4 then x.return_by end, x.at desc, x.id) from (
    -- the lender: one line for each thing, however many ask
    select 1 as o, 'borrow_request' as kind, l.id as listing, l.title, null::date as return_by, l.id,
           (select max(lo.requested_at) from jc_market_loans lo where lo.listing_id = l.id and lo.state = 'requested') as at
      from jc_market_listings l
     where l.poster = p_user and l.kind = 'borrow' and jc_private.push_market_ok('borrow_request', l.id, p_user, p_comm, p_wait)
    union all
    select 2, 'borrow_check', l.id, l.title, null, l.id, l.lending_until
      from jc_market_listings l
     where l.poster = p_user and l.community_id = p_comm and l.kind = 'borrow' and l.state = 'open' and l.hidden_at is null
       and (l.paused_at is null or l.paused_why = 'unconfirmed') and now() >= l.lending_until and l.lending_until >= p_wait
    union all
    -- the borrower: one line for each loan
    select y.o, case y.o when 3 then 'borrow_overdue' when 4 then 'borrow_due' else y.answer end, y.listing_id, y.title, y.return_by, y.id,
           case when y.o = 3 then y.return_by::timestamptz else y.decided_at end
      from (select lo.id, lo.listing_id, l.title, lo.return_by, lo.decided_at, a.answer,
                   case when lo.state = 'active' and lo.return_by < p_today and lo.return_by >= (p_wait at time zone p_tz)::date then 3
                        when lo.state = 'active' and lo.return_by between p_today and p_until then 4
                        when lo.decided_at >= p_news and jc_private.push_market_ok(a.answer, lo.id, p_user, p_comm, p_news) then 5 end as o
              from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
              cross join lateral (select case lo.state when 'active' then 'borrow_accepted' else 'borrow_declined' end as answer) a
             where lo.borrower = p_user and l.community_id = p_comm and l.state = 'open' and l.hidden_at is null) y
     where y.o is not null) x;
$$;

create function jc_private.digest_cats(p_user uuid, p_comm text, p_weekly boolean, p_today date, p_until date, p_wait timestamptz, p_news timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with vet as (
    select d.cat_id, d.due from jc_private.cat_vet_dates(p_comm) d join jc_cats k on k.id = d.cat_id
     where (select jc_private.push_has_role(p_user, p_comm, 'cats')) or jc_private.cat_on_station(p_user, k.station_id))
  select jsonb_agg(jsonb_build_object('kind', x.kind, 'n', x.n) order by x.o) from (
    select 1 as o, 'cat_report' as kind, count(*) as n from jc_stray_reports r
     where r.community_id = p_comm and r.state = 'open' and r.species = 'cat' and r.created_at >= p_wait
       and (p_weekly or r.reporter is distinct from p_user)
    union all
    select 2, 'cat_vet', count(distinct cat_id) from vet where due between p_today and p_until
    union all
    select 3, 'cat_vet_overdue', count(distinct cat_id) from vet where due < p_today and p_wait = '-infinity'
    union all
    select 4, 'cat_incident', count(*) from jc_cat_incidents i
     where i.community_id = p_comm and i.hidden_at is null and i.logged_at >= p_news and i.logged_by is distinct from p_user) x
   where x.n > 0;
$$;

-- each number only for whoever can open its list
create function jc_private.digest_admins(p_user uuid, p_comm text, p_wait timestamptz) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with me as (
    select jc_private.push_has_role(p_user, p_comm, 'community') as community,
           jc_private.push_has_role(p_user, p_comm, 'events') and jc_private.push_section_on(c.modules, 'events', 'events') as events,
           jc_private.push_has_role(p_user, p_comm, 'marketplace') and jc_private.push_section_on(c.modules, 'admin_reports', 'admins') as reports
      from jc_communities c where c.id = p_comm),
  notices as (
    select n.id, n.kind, n.home_id, n.detail, n.resolved_at from jc_admin_notices n where n.community_id = p_comm and n.created_at >= p_wait)
  select jsonb_agg(jsonb_build_object('kind', x.kind, 'n', x.n) order by x.o) from (
    select 1 as o, 'admin_full' as kind, count(distinct i.id) as n
      from me, notices n join jc_home_invites i on i.id::text = n.detail ->> 'invite_id' and i.community_id = p_comm
                                               and i.used_at is null and i.declined_at is null
                         join jc_accounts a on a.user_id = i.requested_by
     where me.community and n.kind = 'over_cap' and i.requested_by <> p_user
    union all
    -- an event the job couldn't close has both notices: it counts once
    select 2, 'event_todo', count(distinct coalesce(n.detail ->> 'event_id', n.id::text)) from me, notices n
     where me.events and n.kind in ('event_ended', 'autoclose_failed') and n.resolved_at is null
    union all
    select 3, 'admin_reports', count(distinct r.listing_id)
      from me, jc_market_reports r join jc_market_listings l on l.id = r.listing_id and l.state = 'open'
     where me.reports and r.community_id = p_comm and r.resolved_at is null and r.created_at >= p_wait
    union all
    select 4, 'admin_pin', count(*) from me, notices n join jc_homes h on h.id = n.home_id
     where me.community and n.kind = 'pin_flag' and n.resolved_at is null and h.flags ?| array['pin_far', 'pin_near']
    union all
    select 5, 'admin_left', count(*) from me, notices n where me.community and n.kind = 'departure' and n.resolved_at is null
    union all
    select 6, 'admin_moderation', count(*) from me, notices n where me.community and n.kind = 'moderation_spike' and n.resolved_at is null) x
   where x.n > 0;
$$;

-- ---------- 3. the digest ----------
create function jc_private.digest_content(p_user uuid, p_last timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs; v_tz text; v_home uuid; v_today date; v_until date; v_week timestamptz; v_wait timestamptz; v_news timestamptz;
        v_key text; v jsonb; v_out jsonb := '[]';
begin
  if jc_private.digest_state(p_user) is distinct from 'on' then return null; end if;
  select * into p from jc_digest_prefs where user_id = p_user;
  select c.tz into v_tz from jc_communities c where c.id = p.community_id and c.digest_on;
  if not found then return null; end if;
  select m.home_id into v_home from jc_home_members m where m.user_id = p_user and m.community_id = p.community_id;
  v_today := (now() at time zone v_tz)::date;
  v_week  := (v_today - 7)::timestamp at time zone v_tz;
  v_until := v_today + case p.how when 'weekly' then 7 else 1 end;
  v_wait  := case p.how when 'weekly' then '-infinity' else coalesce(p_last, '-infinity') end;
  v_news  := greatest(v_wait, v_week);

  for v_key in select s.key from jc_private.digest_sections(p_user, p.community_id) s
                where s.offered and not (s.key = any (p.unticked)) order by s.sort loop
    case v_key                                         -- no else: a section added later without its lines is an error
      when 'home'        then v := jc_private.digest_home(p_user, p.community_id, v_home, v_wait, v_news);
      when 'events'      then v := jc_private.digest_events(p.community_id, v_home, v_tz, v_until, v_wait, v_news);
      when 'bookings'    then v := jc_private.digest_bookings(p_user, p.community_id, v_tz, v_until, v_news);
      when 'pets'        then v := jc_private.digest_pets(p_user, p.community_id, v_home, v_wait, v_news);
      when 'marketplace' then v := jc_private.digest_market(p_user, p.community_id, v_wait);
      when 'borrow'      then v := jc_private.digest_borrow(p_user, p.community_id, v_tz, v_today, v_until, v_wait, v_news);
      when 'cats'        then v := jc_private.digest_cats(p_user, p.community_id, p.how = 'weekly', v_today, v_until, v_wait, v_news);
      when 'admins'      then v := jc_private.digest_admins(p_user, p.community_id, v_wait);
    end case;
    if v is not null then
      v_out := v_out || jsonb_build_object('key', v_key, 'lines', jsonb_path_query_array(v, '$[0 to 4]'),
                                           'more', greatest(jsonb_array_length(v) - 5, 0));
    end if;
  end loop;
  if v_out = '[]' then return null; end if;
  return jsonb_build_object('how', p.how, 'lang', p.lang, 'sections', v_out);
end;
$$;

revoke execute on function jc_private.digest_event_opened(), jc_private.digest_home(uuid, text, uuid, timestamptz, timestamptz),
  jc_private.digest_events(text, uuid, text, date, timestamptz, timestamptz), jc_private.digest_bookings(uuid, text, text, date, timestamptz),
  jc_private.digest_pets(uuid, text, uuid, timestamptz, timestamptz), jc_private.digest_market(uuid, text, timestamptz),
  jc_private.digest_borrow(uuid, text, text, date, date, timestamptz, timestamptz),
  jc_private.digest_cats(uuid, text, boolean, date, date, timestamptz, timestamptz), jc_private.digest_admins(uuid, text, timestamptz),
  jc_private.digest_content(uuid, timestamptz)
from public, anon, authenticated, service_role;
