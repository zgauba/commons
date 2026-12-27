-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTF-b — Marketplace and Borrow push kinds. Contract docs/plans/NTF-b-contract.md. Needs PN (20261226140000).
-- Deploy the Edge Function jc-push-send with the new texts BEFORE this file; merge the app (the switches) right after it.
--
-- 1. Eight rows in jc_push_kinds. ref = the listing for market_check, market_ended, borrow_request, borrow_check (so
--    requests for one item join into one row); the loan for borrow_accepted, _declined, _due, _overdue.
-- 2. jc_private.push_market_ok(kind, ref, user, community, since): is this still true for this person? The one place the
--    rules are written, the same ones as For You (jc_market_for_me): the job queues by it, jc_push_claim re-checks by it.
--    A listing an admin has hidden is never named on a phone.
-- 3. jc_push_claim: PN's body + that re-check, the title, and the listing a tap opens. Never a home, a person, a number or a price.
-- 4. Trigger on jc_market_loans, in its own exception block (a failure leaves a push_failed notice; the save goes through):
--    a request → the lender; requested → active → accepted; requested → declined / lent_elsewhere → declined. Due +5 min,
--    expires +24 h. Withdrawing and asking again for the same item within 24 h of a sent one says nothing new. A request that lapses, is withdrawn or ends with its item says nothing.
-- 5. jc_private.push_market_scan() + cron jc-push-market '*/15 * * * *':
--    market_check, market_ended, borrow_check when they fall due (07:00 if that is at night), once per round: a sent row
--    is kept 7 days, so each looks back less than that. borrow_due, borrow_overdue between 09:00 and 10:00 local, once per loan
--    and day; out of date at midnight.
-- 6. The eight switched on for every account that has a device and at least one kind on.
-- Grants: unchanged. Rollback: tests/sql/rollback/20261227120000_ntfb_market_borrow_push.down.sql

set local lock_timeout = '5s';

-- ---------- 1. the kinds ----------
insert into public.jc_push_kinds (kind, module, scope, sort, has_ref) values
  ('market_check', 'marketplace', null, 50, true), ('market_ended', 'marketplace', null, 51, true),
  ('borrow_request', 'borrow', null, 60, true), ('borrow_accepted', 'borrow', null, 61, true),
  ('borrow_declined', 'borrow', null, 62, true), ('borrow_due', 'borrow', null, 63, true),
  ('borrow_overdue', 'borrow', null, 64, true), ('borrow_check', 'borrow', null, 65, true);

-- ---------- 2. is it still true? ----------
create function jc_private.push_market_ok(p_kind text, p_ref uuid, p_user uuid, p_comm text, p_since timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select case
    when p_kind = 'market_check' then exists (
      select 1 from jc_market_listings l
       where l.id = p_ref and l.poster = p_user and l.community_id = p_comm and l.hidden_at is null
         and l.state = 'open' and l.kind <> 'borrow' and now() < l.expires_at
         and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days'
         and now() < coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days')
    when p_kind = 'market_ended' then exists (
      select 1 from jc_market_listings l
       where l.id = p_ref and l.poster = p_user and l.community_id = p_comm and l.hidden_at is null
         and l.kind <> 'borrow' and l.ended_seen_at is null
         and (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now())))
    when p_kind = 'borrow_check' then exists (
      select 1 from jc_market_listings l
       where l.id = p_ref and l.poster = p_user and l.community_id = p_comm and l.hidden_at is null
         and l.state = 'open' and l.kind = 'borrow' and l.paused_at is null
         and now() >= l.lending_until and now() < l.lending_until + interval '14 days')
    when p_kind = 'borrow_request' then exists (
      select 1 from jc_market_listings l join jc_market_loans lo on lo.listing_id = l.id
       where l.id = p_ref and l.poster = p_user and l.community_id = p_comm and l.hidden_at is null and l.state = 'open'
         and lo.state = 'requested' and lo.borrower is not null and lo.requested_at > now() - interval '3 days'
         and lo.requested_at >= p_since)                    -- one that came since: an older one was told already
    else exists (
      select 1 from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
                    join jc_communities c on c.id = l.community_id
       where lo.id = p_ref and lo.borrower = p_user and l.community_id = p_comm and l.hidden_at is null and l.state = 'open'
         -- an answer opens the item, which needs a home; whoever has left theirs still holds what they borrowed
         and (p_kind in ('borrow_due', 'borrow_overdue')
              or exists (select 1 from jc_home_members m where m.user_id = p_user and m.community_id = p_comm))
         and case p_kind
               when 'borrow_accepted' then lo.state = 'active'
               when 'borrow_declined' then lo.state in ('declined', 'lent_elsewhere') and lo.seen_at is null  -- seen, or asked again
               when 'borrow_due' then lo.state = 'active'
                    and lo.return_by = (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date + 1
               when 'borrow_overdue' then lo.state = 'active'
                    and lo.return_by = (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date - 1
               else false end)
  end;
$$;

-- ---------- 3. claim ----------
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
                                || case when ml.id is not null then jsonb_build_object('listing', ml.id) else '{}' end order by c.id),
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
     group by c.user_id) z;
  return v;
end;
$function$;

-- ---------- 4. requests and answers ----------
create function jc_private.push_loans_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kind text;
begin
  v_kind := case new.state when 'requested' then 'borrow_request' when 'active' then 'borrow_accepted' else 'borrow_declined' end;
  if new.state = 'requested' then       -- a row the sender never got to (an outage) is over: this request starts its own
    update jc_push_queue set sent_at = now(), error = 'expired'
     where kind = v_kind and ref = new.listing_id::text and sent_at is null and expires_at <= now()
       and (claimed_at is null or claimed_at < now() - interval '10 minutes');
  end if;
  perform jc_private.push_enqueue(a.user_id, new.community_id, v_kind,
                                  case when new.state = 'requested' then l.id else new.id end::text,
                                  jc_private.push_due_at(new.community_id, now() + interval '5 minutes'), now() + interval '24 hours')
     from jc_market_listings l
     join jc_communities c on c.id = l.community_id and coalesce((c.modules -> 'borrow' ->> 'enabled')::boolean, false)
     join jc_accounts a on a.user_id = case when new.state = 'requested' then l.poster else new.borrower end
                       and a.community_id = new.community_id
     join jc_push_prefs p on p.user_id = a.user_id and v_kind = any (p.kinds)
    where l.id = new.listing_id
      and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
      -- withdrawing and asking again can't buzz the lender over and over: told of this person's request in the last 24 h
      -- is enough (For You shows the new one)
      and not (new.state = 'requested' and exists (
            select 1 from jc_market_loans o join jc_push_queue q on q.user_id = a.user_id and q.kind = v_kind and q.ref = l.id::text
             where o.listing_id = l.id and o.borrower = new.borrower and o.id <> new.id and o.state = 'withdrawn'
               -- sent while that earlier request was waiting: one sent later was about somebody else's
               and q.error is null and q.sent_at between o.requested_at and o.decided_at and q.sent_at > now() - interval '24 hours'));
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, v_kind, null, null, sqlstate);
  return null;
end;
$$;
create trigger jc_market_loans_push_ask after insert on public.jc_market_loans
  for each row when (new.state = 'requested' and new.borrower is not null) execute function jc_private.push_loans_trg();
create trigger jc_market_loans_push_answer after update of state on public.jc_market_loans
  for each row when (old.state = 'requested' and new.state in ('active', 'declined', 'lent_elsewhere') and new.borrower is not null)
  execute function jc_private.push_loans_trg();

-- ---------- 5. what falls due (every 15 minutes) ----------
create function jc_private.push_market_scan() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0; k int; v_due timestamptz; v_exp timestamptz;
begin
  for r in
    -- round = when this one fell due: a row made since then means this round was told already
    select 'market_check' as kind, l.id, l.poster as user_id, l.community_id, x.due as round, null::date as today, null::text as tz
      from jc_market_listings l
      cross join lateral (select coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days' as due) x
     where l.state = 'open' and l.kind <> 'borrow' and x.due <= now() and x.due > now() - interval '6 days'
    union all
    select 'market_ended', l.id, l.poster, l.community_id, l.expires_at, null, null
      from jc_market_listings l
     where l.state in ('open', 'expired') and l.kind <> 'borrow' and l.expires_at <= now() and l.expires_at > now() - interval '6 days'
    union all
    select 'borrow_check', l.id, l.poster, l.community_id, l.lending_until, null, null
      from jc_market_listings l
     where l.state = 'open' and l.kind = 'borrow' and l.lending_until <= now() and l.lending_until > now() - interval '6 days'
    union all
    select case when lo.return_by > z.day then 'borrow_due' else 'borrow_overdue' end, lo.id, lo.borrower, lo.community_id,
           z.day::timestamp at time zone z.tz, z.day, z.tz
      from jc_market_loans lo join jc_communities c on c.id = lo.community_id
      cross join lateral (select coalesce(c.tz, 'Asia/Dubai') as tz, now() at time zone coalesce(c.tz, 'Asia/Dubai') as at) t
      cross join lateral (select t.tz as tz, t.at::date as day) z
     where lo.state = 'active' and lo.borrower is not null and extract(hour from t.at) = 9
       and (lo.return_by = z.day - 1
            or (lo.return_by = z.day + 1 and lo.decided_at < (z.day + time '09:00') at time zone z.tz))
    order by user_id, kind, id
  loop
    begin
      v_due := jc_private.push_due_at(r.community_id, now());
      v_exp := case when r.today is null then now() + interval '24 hours'
                    else (r.today + 1)::timestamp at time zone r.tz end;            -- "tomorrow" is wrong after midnight
      -- a row the sender never got to (an outage) is over; reused, it would hide that this round was told
      update jc_push_queue set sent_at = now(), error = 'expired'
       where user_id = r.user_id and kind = r.kind and ref = r.id::text and sent_at is null and expires_at <= now()
         and (claimed_at is null or claimed_at < now() - interval '10 minutes');
      perform jc_private.push_enqueue(a.user_id, r.community_id, r.kind, r.id::text, v_due, v_exp)
         from jc_accounts a
         join jc_communities c on c.id = a.community_id
         join jc_push_kinds pk on pk.kind = r.kind and coalesce((c.modules -> pk.module ->> 'enabled')::boolean, false)
         join jc_push_prefs p on p.user_id = a.user_id and r.kind = any (p.kinds)
        where a.user_id = r.user_id and a.community_id = r.community_id
          and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
          and jc_private.push_market_ok(r.kind, r.id, a.user_id, r.community_id, now())
          and not exists (select 1 from jc_push_queue q
                           where q.user_id = a.user_id and q.kind = r.kind and q.ref = r.id::text and q.created_at >= r.round
                             -- closed without being sent (hidden for a day, a switch off, an outage) is not told
                             and coalesce(q.error, '') not in ('market_changed', 'module_off', 'kind_off', 'no_device', 'not_member', 'expired'));
      get diagnostics k = row_count; n := n + k;
    exception when others then
      perform jc_private.push_fail(r.community_id, r.kind, null, null, sqlstate);
    end;
  end loop;
  return n;
exception when others then
  perform jc_private.push_fail(c.id, 'market_check', null, null, sqlstate)
     from jc_communities c where coalesce((c.modules -> 'marketplace' ->> 'enabled')::boolean, false)
                              or coalesce((c.modules -> 'borrow' ->> 'enabled')::boolean, false);
  return n;
end;
$$;

revoke execute on function jc_private.push_market_ok(text, uuid, uuid, text, timestamptz), jc_private.push_loans_trg(),
  jc_private.push_market_scan()
from public, anon, authenticated, service_role;

select cron.schedule('jc-push-market', '*/15 * * * *', 'select jc_private.push_market_scan()');

-- ---------- 6. on for everyone who has notifications on; earlier choices stay ----------
update public.jc_push_prefs p
   set kinds = (select array_agg(k.kind order by k.sort) from public.jc_push_kinds k
                 where k.kind = any (p.kinds) or k.module in ('marketplace', 'borrow')),
       updated_at = now()
 where cardinality(p.kinds) > 0                       -- everything switched off is a choice too
   and exists (select 1 from public.jc_push_subs s where s.user_id = p.user_id);
