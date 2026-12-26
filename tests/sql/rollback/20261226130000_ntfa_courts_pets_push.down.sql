-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261226130000_ntfa_courts_pets_push.sql (NTF-a). Run in one transaction. The two function bodies are the
-- live ones from before NTF-a. Unsent court / pet pushes and the five new choices are dropped; Events choices stay.
-- The app calls jc_push_prefs_set_v2: put the app back to its version before NTF-a first.
set local lock_timeout = '5s';
select cron.unschedule('jc-push-bookings');
drop trigger jc_bookings_push on public.jc_bookings;
drop trigger jc_pets_push on public.jc_pets;
drop trigger jc_pet_sightings_push on public.jc_pet_sightings;
drop function jc_private.push_bookings_trg(), jc_private.push_pets_trg(), jc_private.push_sightings_trg(),
  jc_private.push_booking_scan(timestamptz);

CREATE OR REPLACE FUNCTION public.jc_push_prefs_set(p_kinds text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; v_kinds text[];
        c_all constant text[] := array['event_open', 'event_changed', 'event_starting', 'event_todo'];
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if p_kinds is null or array_position(p_kinds, null) is not null or not (p_kinds <@ c_all) then
    raise exception 'BAD_KIND';
  end if;
  if 'event_todo' = any (p_kinds) then perform jc_assert_admin('events'); end if;   -- NOT_ADMIN for others
  select coalesce(array_agg(k order by i), '{}') into v_kinds
    from unnest(c_all) with ordinality as a(k, i) where a.k = any (p_kinds);
  insert into jc_push_prefs (user_id, kinds) values (v_user, v_kinds)
  on conflict (user_id) do update set kinds = excluded.kinds, updated_at = now();
  return jsonb_build_object('devices', (select count(*) from jc_push_subs s where s.user_id = v_user),
                            'kinds', to_jsonb(v_kinds));
end;
$function$;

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
   where sent_at is null and expires_at <= now()
     and (claimed_at is null or claimed_at < now() - interval '10 minutes');   -- in flight: done decides (DB review L3)

  -- every recipient rule, re-checked now (WP-d enqueues freely; a stale row is closed, never sent)
  update jc_push_queue q set sent_at = now(), error = r.reason
    from (select q2.id,
                 case
                   when a.user_id is null or a.community_id <> q2.community_id then 'not_member'
                   when q2.kind <> 'test' and not coalesce((c.modules -> 'events' ->> 'enabled')::boolean, false)
                     then 'module_off'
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
                   when not exists (select 1 from jc_push_subs s where s.user_id = q2.user_id) then 'no_device'
                 end as reason
            from jc_push_queue q2
            left join jc_accounts a on a.user_id = q2.user_id
            left join jc_communities c on c.id = q2.community_id
            left join jc_push_prefs p on p.user_id = q2.user_id
           where q2.sent_at is null and q2.not_before <= now()
             and (q2.claimed_at is null or q2.claimed_at < now() - interval '10 minutes')
             for update of q2 skip locked) r
   where q.id = r.id and r.reason is not null;

  -- at most v_lim people, longest waiting first
  select array_agg(x.user_id) into v_users from (
    select q.user_id from jc_push_queue q
     where q.sent_at is null and q.not_before <= now() and q.expires_at > now()
       and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
     group by q.user_id order by min(q.not_before), q.user_id limit v_lim) x;
  if v_users is null then return '[]'::jsonb; end if;

  with c as (
    update jc_push_queue q set claimed_at = now()
     where q.id in (select q3.id from jc_push_queue q3
                     where q3.user_id = any (v_users) and q3.sent_at is null and q3.not_before <= now()
                       and q3.expires_at > now()
                       and (q3.claimed_at is null or q3.claimed_at < now() - interval '10 minutes')
                       for update skip locked)
    returning q.id, q.user_id, q.kind, q.ref, q.n)
  select coalesce(jsonb_agg(z.person), '[]'::jsonb) into v from (
    select jsonb_build_object(
             'items', jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'ref', c.ref, 'n', c.n,
                                                   'title_en', e.title_en, 'title_ar', e.title_ar) order by c.id),
             'devices', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint,
                                                                      'p256dh', s.p256dh, 'auth', s.auth,
                                                                      'lang', s.lang) order by s.created_at), '[]')
                           from jc_push_subs s where s.user_id = c.user_id)) as person
      from c left join jc_events e on c.kind in ('event_open', 'event_changed', 'event_starting')
                                    and e.id = nullif(c.ref, '')::uuid
     group by c.user_id) z;
  return v;
end;
$function$;

drop function public.jc_push_prefs_set_v2(text[], text[]);
drop function jc_private.push_prefs_save(uuid, text[], text[]);
delete from public.jc_push_queue where kind in ('booking_cancelled', 'booking_soon', 'pet_missing', 'pet_seen', 'pet_found');
update public.jc_push_prefs p
   set kinds = coalesce((select array_agg(x order by o) from unnest(p.kinds) with ordinality u(x, o)
                          where x in ('event_open', 'event_changed', 'event_starting', 'event_todo')), '{}');
alter table public.jc_push_prefs add constraint jc_push_prefs_kinds_check
  check (kinds <@ array['event_open', 'event_changed', 'event_starting', 'event_todo']);
drop index public.jc_push_queue_kind_ref;
alter table public.jc_push_queue drop constraint jc_push_queue_kind_fkey;
alter table public.jc_push_queue drop constraint jc_push_queue_ref_check;
alter table public.jc_push_queue drop column has_ref;
alter table public.jc_push_queue add constraint jc_push_queue_kind_check
  check (kind = any (array['test', 'event_open', 'event_changed', 'event_starting', 'event_todo']));
alter table public.jc_push_queue add constraint jc_push_queue_check
  check ((kind = any (array['test', 'event_todo']) and ref = '')
      or (kind = any (array['event_open', 'event_changed', 'event_starting'])
          and ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'));
drop table public.jc_push_kinds;
delete from supabase_migrations.schema_migrations where version = '20261226130000';
