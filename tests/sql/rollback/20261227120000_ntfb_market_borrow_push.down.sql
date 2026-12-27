-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261227120000_ntfb_market_borrow_push.sql (NTF-b). Run in one transaction. jc_push_claim goes back to PN's body.
-- The eight kinds, their unsent and sent pushes and the choices for them are dropped; other choices stay. Put the app back first.
set local lock_timeout = '5s';
select cron.unschedule('jc-push-market');
drop trigger jc_market_loans_push_ask on public.jc_market_loans;
drop trigger jc_market_loans_push_answer on public.jc_market_loans;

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

drop function jc_private.push_loans_trg(), jc_private.push_market_scan(),
  jc_private.push_market_ok(text, uuid, uuid, text, timestamptz);
delete from public.jc_push_queue q using public.jc_push_kinds k where k.kind = q.kind and k.module in ('marketplace', 'borrow');
update public.jc_push_prefs p
   set kinds = coalesce((select array_agg(k.kind order by k.sort) from public.jc_push_kinds k
                          where k.kind = any (p.kinds) and k.module not in ('marketplace', 'borrow')), '{}'),
       updated_at = now()
 where p.kinds && (select array_agg(kind) from public.jc_push_kinds where module in ('marketplace', 'borrow'));
delete from public.jc_push_kinds where module in ('marketplace', 'borrow');
delete from supabase_migrations.schema_migrations where version = '20261227120000';
