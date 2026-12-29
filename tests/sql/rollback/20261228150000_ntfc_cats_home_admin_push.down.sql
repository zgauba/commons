-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261228150000_ntfc_cats_home_admin_push.sql (NTF-c). Run in one transaction. jc_push_claim goes back to NTF-b's body,
-- jc_private.push_prefs_save to NTF-a's, jc_cat_json to CC-5's, jc_private.push_is_events_admin to WP-c's. The eight kinds, their pushes and the choices for them are
-- dropped; other choices stay. Put the app back first.
set local lock_timeout = '5s';
select cron.unschedule('jc-push-cats');
drop trigger jc_home_members_push on public.jc_home_members;
drop trigger jc_home_members_push_left on public.jc_home_members;
drop trigger jc_stray_reports_push on public.jc_stray_reports;
drop trigger jc_cat_incidents_push on public.jc_cat_incidents;
drop trigger jc_admin_notices_push_admins on public.jc_admin_notices;
drop trigger jc_market_reports_push on public.jc_market_reports;
drop trigger jc_module_admins_push on public.jc_module_admins;
drop trigger jc_admin_grants_push on public.jc_admin_grants;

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
                                               v.visited_on desc, v.logged_at desc) x), '[]'::jsonb))
     else '{}'::jsonb end
    from (select 1) one;
$$;

-- the Events rule stands on its own again (as in 20261216120000)
create or replace function jc_private.push_is_events_admin(p_user uuid, p_comm text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from jc_admin_grants g
                  where g.user_id = p_user and g.community_id = p_comm and g.scope in ('events', 'community')
                    and g.last_used_at > now() - interval '60 days'
                    and g.code_version = (select c.version from jc_codes c
                                           where c.community_id = g.community_id and c.scope = g.scope))
      or exists (select 1 from jc_module_admins m
                  where m.user_id = p_user and m.community_id = p_comm and m.scope in ('events', 'community'));
$$;
drop function jc_private.push_vet_scan(), jc_private.push_role_trg(), jc_private.push_reports_trg(),
  jc_private.push_admin_notices_trg(), jc_private.push_cats_trg(), jc_private.push_members_trg(),
  jc_private.push_fan(text, text, uuid[], uuid[], interval, interval, timestamptz),
  jc_private.push_still_true(text, uuid, text, timestamptz), jc_private.push_vet_cats(uuid, text),
  jc_private.cat_vet_dates(text, uuid), jc_private.cat_on_station(uuid, uuid), jc_private.push_section_on(jsonb, text, text),
  jc_private.push_has_role(uuid, text, text), jc_private.push_roles(uuid, text), jc_private.push_role_covers(text, text);
delete from public.jc_push_queue q using public.jc_push_kinds k where k.kind = q.kind and k.module in ('home', 'cats', 'admins');
update public.jc_push_prefs p
   set kinds = coalesce((select array_agg(k.kind order by k.sort) from public.jc_push_kinds k
                          where k.kind = any (p.kinds) and k.module not in ('home', 'cats', 'admins')), '{}'),
       updated_at = now()
 where p.kinds && (select array_agg(kind) from public.jc_push_kinds where module in ('home', 'cats', 'admins'));
delete from public.jc_push_kinds where module in ('home', 'cats', 'admins');
delete from supabase_migrations.schema_migrations where version = '20261228150000';
