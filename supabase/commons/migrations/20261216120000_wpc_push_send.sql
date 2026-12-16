-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- WP-c — web push sender (server half). Contract docs/plans/WP-c-contract.md; plan docs/plans/WP-plan.md "WP-c".
-- Needs WP-a (20261216090000 wpa_push_subs) and T4c (cron nonces, maintenance log). Deploy the Edge Function
-- jc-push-send (verify_jwt=false) BEFORE applying this file, so the first minute's call finds it.
--
-- 1. jc_push_queue: the outbox. One unsent row per (user, kind, ref); n = coalesced count; not_before / expires_at
--    (quiet hours and expiry are WP-d's, set at enqueue); claimed_at / sent_at / error. sent_at = finished (sent or
--    closed); error null = delivered to at least one device, else the reason it was closed. RPC-only.
-- 2. jc_push_gone: devices removed after a 404 / 410, per community (App Health "removed as gone"). RPC-only.
-- 3. Widened checks: jc_maintenance_log_job_check (+ push_send, push_purge), jc_cron_nonces_job_check (+ push_send),
--    jc_rate_bucket_check (+ push_test).
-- 4. jc_private.push_vapid_private() reads Vault secret jc_push_vapid_private; jc_push_vapid() (public, service_role
--    only) returns both keys to the Edge Function. Public functions never reference Vault directly (00_grants G17).
-- 5. jc_private.push_is_events_admin(user, community): jc_assert_admin('events')'s rule without auth.uid() and
--    without touching last_used_at, for the send-time re-check of event_todo.
-- 6. jc_push_claim(p_limit) (service_role): closes expired rows and rows whose recipient rule no longer holds
--    (reason in error), then claims every due row of at most p_limit (≤ 100) people, FOR UPDATE SKIP LOCKED, and
--    returns them per person with the person's devices and each event's CURRENT title. A claim older than 10 minutes
--    (a run that died) is claimable again: at-least-once, the phone de-dupes by tag.
-- 7. jc_push_done(p_results) (service_role): applies per-device results (ok / gone / fail / transient / too_large)
--    and per-row outcomes (sent / failed / too_large / retry / release), logs push_send (people reached + first
--    error). last_error = a status text only ('http 403', 'redirect 302', 'bad_key', 'bad_endpoint'), never a body.
--    A redirect / 4xx or an unusable key strikes the device only in a run that delivered somewhere (a run where
--    nothing got through is our fault: a bad VAPID pair or a broken library must not wipe every device); a host off
--    the allow-list always strikes; 5 strikes delete.
-- 8. jc_push_test() (members): queues a 'test' row for the caller only, due now (no quiet hours), expires in 1 hour;
--    NO_DEVICE without a registered device; rate limit 5 / hour.
-- 9. jc_push_due() (cron only) + cron jc-push-send every minute: posts to the function only when a row is due and
--    the VAPID private key exists. 9b. jc_private.push_enqueue(...): WP-d's one way in (upsert that un-claims).
-- 10. jc_push_retention() + cron jc-push-purge 03:30 UTC: queue rows > 7 days, devices unseen 90 days, gone log
--    > 7 days, push_send log rows > 30 days; logs push_purge (listed in jc_maintenance_status).
-- 11. App Health: jc_push_report(community) (internal) → jc_admin_report().push; jc_health gains push_ok (false when
--    a due, unexpired row has waited > 30 minutes) and ok requires it.
-- Grants: authenticated +1 (jc_push_test: 175 → 176); anon unchanged (4); service_role: jc_push_claim, jc_push_done,
--   jc_push_vapid only. public jc_push_% functions after this file: 11 (WP-a's 4 + test, claim, done, vapid, due,
--   retention, report); jc_push_due / _retention / _report are callable by no API role (cron / internal).
-- Rollback: select cron.unschedule('jc-push-send'); select cron.unschedule('jc-push-purge');
--   restore jc_health, jc_admin_report and jc_maintenance_status from 20261105040000_t4c_cleanup.sql (jc_health),
--   20261106090000_t5_2_hardening.sql (jc_admin_report) and 20261214200000_mk_a_marketplace.sql (status);
--   drop function public.jc_push_test(), public.jc_push_claim(int), public.jc_push_done(jsonb), public.jc_push_vapid(),
--   public.jc_push_due(), public.jc_push_retention(), public.jc_push_report(text),
--   jc_private.push_vapid_private(), jc_private.push_is_events_admin(uuid, text),
--   jc_private.push_enqueue(uuid, text, text, text, timestamptz, timestamptz);
--   drop table public.jc_push_gone, public.jc_push_queue;
--   delete from jc_rate where bucket = 'push_test'; delete from jc_cron_nonces where job = 'push_send';
--   delete from jc_maintenance_log where job in ('push_send', 'push_purge'); restore the three checks without the
--   new values; delete from supabase_migrations.schema_migrations where version = '20261216120000';
--   delete the Edge Function jc-push-send.

set local lock_timeout = '5s';   -- three small tables get constraint swaps: never queue behind traffic (DB review L7)

-- ---------- 1–2. tables ----------
create table public.jc_push_queue (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  community_id text not null references public.jc_communities(id) on delete cascade,
  kind         text not null check (kind in ('test', 'event_open', 'event_changed', 'event_starting', 'event_todo')),
  ref          text not null default '',
  n            int not null default 1 check (n between 1 and 999),
  created_at   timestamptz not null default now(),
  not_before   timestamptz not null default now(),
  expires_at   timestamptz not null,
  claimed_at   timestamptz,
  sent_at      timestamptz,
  error        text check (error is null or char_length(error) <= 40),
  -- an event kind points at an event id; test and the coalesced organizer to-dos have no ref
  check ((kind in ('test', 'event_todo') and ref = '')
      or (kind in ('event_open', 'event_changed', 'event_starting')
          and ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
);
create unique index jc_push_queue_unsent on public.jc_push_queue (user_id, kind, ref) where sent_at is null;
create index jc_push_queue_due on public.jc_push_queue (not_before) where sent_at is null;
create index jc_push_queue_sent on public.jc_push_queue (community_id, sent_at) where sent_at is not null;
create index jc_push_queue_created on public.jc_push_queue (created_at);
create index jc_push_queue_user on public.jc_push_queue (user_id);            -- cascades (DB review L4)
create index jc_push_queue_comm on public.jc_push_queue (community_id);
alter table public.jc_push_queue enable row level security;
revoke all on table public.jc_push_queue from anon, authenticated;

create table public.jc_push_gone (
  id           bigint generated always as identity primary key,
  community_id text not null references public.jc_communities(id) on delete cascade,
  at           timestamptz not null default now(),
  n            int not null check (n > 0)
);
create index jc_push_gone_at on public.jc_push_gone (community_id, at);
alter table public.jc_push_gone enable row level security;
revoke all on table public.jc_push_gone from anon, authenticated;

-- ---------- 3. widened checks ----------
alter table public.jc_maintenance_log drop constraint jc_maintenance_log_job_check;
alter table public.jc_maintenance_log add constraint jc_maintenance_log_job_check
  check (job in ('orphan_users', 'photo_purge', 'feedback_notify', 'feedback_purge', 'courts_purge', 'pets_purge',
                 'market_purge', 'push_send', 'push_purge'));                                        -- WP-c
alter table public.jc_cron_nonces drop constraint jc_cron_nonces_job_check;
alter table public.jc_cron_nonces add constraint jc_cron_nonces_job_check check (job in ('photo_purge', 'push_send'));
alter table public.jc_rate drop constraint jc_rate_bucket_check;
alter table public.jc_rate add constraint jc_rate_bucket_check
  check (bucket = any (array['join', 'admin_unlock', 'feedback', 'pet_archive', 'sighting_hide', 'pet_care_add',
                             'cat_log', 'pet_missing', 'admin_find', 'admin_give', 'push_subscribe', 'push_test']));

-- ---------- 4. VAPID keys (Vault) ----------
create function jc_private.push_vapid_private() returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'jc_push_vapid_private' limit 1 $$;
revoke execute on function jc_private.push_vapid_private() from public, anon, authenticated;

create function public.jc_push_vapid() returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$ select jsonb_build_object('public_key', jc_private.push_vapid_public(),
                                'private_key', jc_private.push_vapid_private()) $$;

-- ---------- 5. organizer scope without a session ----------
create function jc_private.push_is_events_admin(p_user uuid, p_comm text) returns boolean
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
revoke execute on function jc_private.push_is_events_admin(uuid, text) from public, anon, authenticated;

-- ---------- 6. claim ----------
create function public.jc_push_claim(p_limit int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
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
$$;

-- ---------- 7. done ----------
create function public.jc_push_done(p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_rows jsonb := coalesce(p_results -> 'rows', '[]'); v_devs jsonb := coalesce(p_results -> 'devices', '[]');
        v_err text := p_results ->> 'error'; v_people int; v_gone int := 0; v_struck int; k int; v_any_ok boolean;
begin
  if p_results is null or jsonb_typeof(p_results) <> 'object'
     or jsonb_typeof(v_rows) <> 'array' or jsonb_typeof(v_devs) <> 'array'
     or exists (select 1 from jsonb_array_elements(v_rows) r
                 where coalesce(jsonb_typeof(r -> 'id'), '') <> 'number' or (r ->> 'id') !~ '^[0-9]{1,18}$'
                    or coalesce(r ->> 'outcome', '') not in ('sent', 'failed', 'too_large', 'retry', 'release'))
     or exists (select 1 from jsonb_array_elements(v_devs) d
                 where coalesce(d ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                    or coalesce(d ->> 'result', '') not in ('ok', 'gone', 'fail', 'transient', 'too_large', 'bad_device')
                    or (d ->> 'result' = 'fail' and coalesce(d ->> 'status', '') !~ '^[1-5][0-9]{2}$')
                    or (d ->> 'result' = 'bad_device' and coalesce(d ->> 'reason', '') not in ('bad_key', 'bad_endpoint'))) then
    raise exception 'BAD_RESULTS';
  end if;

  -- devices. A delivered push proves the device alive: last seen moves too, so retention keeps it (security L3).
  update jc_push_subs s set fail_count = 0, last_error = null, last_seen_at = now()
    from jsonb_array_elements(v_devs) d where d ->> 'result' = 'ok' and s.id = (d ->> 'id')::uuid;
  with g as (delete from jc_push_subs s using jsonb_array_elements(v_devs) d
              where d ->> 'result' = 'gone' and s.id = (d ->> 'id')::uuid returning s.community_id),
       c as (select community_id, count(*)::int n from g group by community_id),
       i as (insert into jc_push_gone (community_id, n) select community_id, n from c returning n)
  select coalesce(sum(n), 0) into v_gone from i;
  -- A 'fail' (redirect / other 4xx) counts against the device only when this run delivered to some device: if
  -- nothing got through, the cause is ours (a wrong VAPID pair or subject answers 401 / 403 everywhere) and five
  -- such runs must not wipe every subscription (DB review M2, security M2). The status is still recorded.
  -- 'bad_device' / bad_endpoint (a host off the allow-list) is the device's own and always counts; bad_device /
  -- bad_key counts like 'fail' (only in a run that delivered), since a library or runtime fault on our side would
  -- make every key look bad (DB re-check N1).
  v_any_ok := exists (select 1 from jsonb_array_elements(v_devs) d where d ->> 'result' = 'ok');
  update jc_push_subs s set
         fail_count = s.fail_count + case when d ->> 'reason' = 'bad_endpoint' or v_any_ok then 1 else 0 end,
         last_error = case when d ->> 'result' = 'bad_device' then d ->> 'reason'
                           when (d ->> 'status')::int between 300 and 399 then 'redirect ' || (d ->> 'status')
                           else 'http ' || (d ->> 'status') end
    from jsonb_array_elements(v_devs) d where d ->> 'result' in ('fail', 'bad_device') and s.id = (d ->> 'id')::uuid;
  delete from jc_push_subs s using jsonb_array_elements(v_devs) d
   where d ->> 'result' in ('fail', 'bad_device') and s.id = (d ->> 'id')::uuid and s.fail_count >= 5;
  get diagnostics v_struck = row_count;

  -- rows: only those this run holds (claimed, not finished)
  with r as (select (x ->> 'id')::bigint id, x ->> 'outcome' outcome from jsonb_array_elements(v_rows) x),
       s as (update jc_push_queue q set sent_at = now(), error = null from r
              where r.id = q.id and r.outcome = 'sent' and q.claimed_at is not null and q.sent_at is null
             returning q.user_id)
  select count(distinct user_id) into v_people from s;
  update jc_push_queue q set sent_at = now(),
         error = case x ->> 'outcome' when 'too_large' then 'too_large' else 'not_delivered' end
    from jsonb_array_elements(v_rows) x
   where (x ->> 'id')::bigint = q.id and x ->> 'outcome' in ('failed', 'too_large')
     and q.claimed_at is not null and q.sent_at is null;
  update jc_push_queue q
     set claimed_at = null, not_before = now() + interval '5 minutes'
    from jsonb_array_elements(v_rows) x
   where (x ->> 'id')::bigint = q.id and x ->> 'outcome' = 'retry' and q.claimed_at is not null and q.sent_at is null
     and q.expires_at > now() + interval '5 minutes';
  update jc_push_queue q set sent_at = now(), error = 'expired'
    from jsonb_array_elements(v_rows) x
   where (x ->> 'id')::bigint = q.id and x ->> 'outcome' = 'retry' and q.claimed_at is not null and q.sent_at is null;
  update jc_push_queue q set claimed_at = null
    from jsonb_array_elements(v_rows) x
   where (x ->> 'id')::bigint = q.id and x ->> 'outcome' = 'release' and q.claimed_at is not null and q.sent_at is null;

  insert into jc_maintenance_log (job, affected, error) values ('push_send', v_people, left(v_err, 500));
  return jsonb_build_object('people', v_people, 'gone', v_gone, 'removed_after_failures', v_struck);
end;
$$;

-- ---------- 8. Send Me a Test ----------
create function public.jc_push_test() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_devices int;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select count(*) into v_devices from jc_push_subs where user_id = v_user;
  if v_devices = 0 then raise exception 'NO_DEVICE'; end if;
  perform jc_rate_take(v_user, 'push_test', 5, interval '1 hour');
  -- due now: a test is the person's own request, so quiet hours don't apply
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at)
  values (v_user, v_comm, 'test', '', now() + interval '1 hour')
  on conflict (user_id, kind, ref) where sent_at is null
  do update set community_id = excluded.community_id, expires_at = excluded.expires_at, claimed_at = null;
  return jsonb_build_object('queued', true, 'devices', v_devices);
end;
$$;

-- ---------- 9. is anything due? (the minute cron's guard) ----------
-- Also false while the VAPID private key is missing (WP-b's ops step): no point waking the function every minute.
-- Due rows then wait, so jc_health.push_ok turns false after 30 minutes (DB review L8).
create function public.jc_push_due() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select jc_private.push_vapid_private() is not null and exists (select 1 from jc_push_queue
                  where sent_at is null and not_before <= now() and expires_at > now()
                    and (claimed_at is null or claimed_at < now() - interval '10 minutes'));
$$;

-- ---------- 9b. the one way in for WP-d (DB review H1, M1) ----------
-- A row being sent still holds the (user, kind, ref) unsent slot. Enqueueing again while it is out must not be lost:
-- the upsert clears claimed_at, so jc_push_done (which only finishes rows still claimed) leaves it for the next run,
-- which sends the latest state (the phone replaces by tag). n stops at 999 so a burst can't fail an organizer's save.
create function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text,
                                        p_not_before timestamptz, p_expires timestamptz) returns void
language sql security definer set search_path = public, pg_temp
as $$
  insert into jc_push_queue as q (user_id, community_id, kind, ref, not_before, expires_at)
  values (p_user, p_comm, p_kind, coalesce(p_ref, ''), coalesce(p_not_before, now()), p_expires)
  on conflict (user_id, kind, ref) where sent_at is null
  do update set n = least(q.n + 1, 999), claimed_at = null, community_id = excluded.community_id,
                not_before = least(q.not_before, excluded.not_before),
                expires_at = greatest(q.expires_at, excluded.expires_at);
$$;
revoke execute on function jc_private.push_enqueue(uuid, text, text, text, timestamptz, timestamptz)
  from public, anon, authenticated, service_role;

-- ---------- 10. retention ----------
create function public.jc_push_retention() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := 0; k int;
begin
  delete from jc_push_queue where created_at < now() - interval '7 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_subs where last_seen_at < now() - interval '90 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_gone where at < now() - interval '7 days';
  delete from jc_maintenance_log where job = 'push_send' and at < now() - interval '30 days';
  insert into jc_maintenance_log (job, affected) values ('push_purge', n);
  return n;
exception when others then
  insert into jc_maintenance_log (job, affected, error) values ('push_purge', 0, left(sqlerrm, 500));
  return 0;
end;
$$;

-- ---------- 11. App Health ----------
create function public.jc_push_report(p_comm text) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'sent_24h', coalesce((select jsonb_object_agg(kind, k) from (
                  select kind, count(*) k from jc_push_queue
                   where community_id = p_comm and sent_at > now() - interval '24 hours' and error is null
                   group by kind) x), '{}'::jsonb),
    'gone_24h', (select coalesce(sum(n), 0) from jc_push_gone
                  where community_id = p_comm and at > now() - interval '24 hours'),
    'oldest_due_minutes', (select floor(extract(epoch from now() - min(not_before)) / 60) from jc_push_queue
                            where community_id = p_comm and sent_at is null and expires_at > now()
                              and not_before <= now()),
    'backlog', exists (select 1 from jc_push_queue
                        where community_id = p_comm and sent_at is null and expires_at > now()
                          and not_before < now() - interval '30 minutes'),
    'last_run_at', l.at,
    'last_run_failed', l.at is not null and l.error is not null,
    'last_error', l.error)
  from (select 1) one
  left join lateral (select at, error from jc_maintenance_log
                      where job = 'push_send' order by at desc, id desc limit 1) l on true;
$$;

CREATE OR REPLACE FUNCTION public.jc_admin_report()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v jsonb;
begin
  v := jc_admin_report_core() || jsonb_build_object('maintenance', jc_maintenance_status());
  -- WP-c: web push for the admin's own community (core above already asserted the admin scope)
  v := v || jsonb_build_object('push', jc_push_report((select o_community from jc_me())));
  -- whole-platform numbers (storage, wrong-code counters, join lockouts before membership): the platform
  -- owner only (Zee, 2026-11-06); a community admin sees their own community (T5.2 PR 6 deferral)
  if not jc_is_owner() then
    v := (v - 'storage' - 'failures_since_baseline')
         #- '{rate_limited_now,join_pre_membership}';
    -- the nightly cleanups are whole-platform too: whether they ran (and failed), not what they removed or
    -- the storage error text (security review F3)
    v := jsonb_set(v, '{maintenance}', coalesce((
      select jsonb_object_agg(j.key, jsonb_build_object(
               'last_at', j.value -> 'last_at', 'stale', j.value -> 'stale', 'never_run', j.value -> 'never_run',
               'failed', (j.value ->> 'error') is not null))
        from jsonb_each(v -> 'maintenance') j), '{}'::jsonb));
    -- WP-c: the sender is one job for every community; its error text is the owner's
    v := v #- '{push,last_error}';
  end if;
  return v;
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
    from (values ('orphan_users'), ('photo_purge'), ('pets_purge'), ('market_purge'), ('push_purge')) j(job)  -- WP-c
    left join lateral (select at, affected, error from jc_maintenance_log m
                        where m.job = j.job order by at desc, id desc limit 1) l on true;
$function$;

-- same signature; grants carry over (anon + authenticated)
CREATE OR REPLACE FUNCTION public.jc_health(p_community text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_last timestamptz; v_active boolean; v_maint boolean; v_push boolean;
begin
  if not exists (select 1 from jc_communities where id = p_community) then raise exception 'NOT_FOUND'; end if;
  select max(taken_at) into v_last from jc_snapshots where community_id = p_community;
  select bool_and(active) and count(*) = 3 into v_active from cron.job
   where jobname in ('jc-hourly-snapshot', 'jc-orphan-users', 'jc-photo-purge');
  select coalesce(bool_and(not (s.value ->> 'stale')::boolean and s.value ->> 'error' is null), true)
    into v_maint from jsonb_each(jc_maintenance_status()) s;
  -- WP-c: one sender for every community, so any due push waiting > 30 min is a stuck sender
  v_push := not exists (select 1 from jc_push_queue
                         where sent_at is null and expires_at > now() and not_before < now() - interval '30 minutes');
  return jsonb_build_object(
    'ok', coalesce(v_active, false) and v_maint and v_push and v_last is not null and v_last > now() - interval '3 hours',
    'cron_active', coalesce(v_active, false),
    'maintenance_ok', v_maint,
    'push_ok', v_push,
    'snapshot_age_minutes', floor(extract(epoch from now() - v_last) / 60));
end;
$function$;

-- ---------- grants ----------
revoke execute on function public.jc_push_test(), public.jc_push_claim(int), public.jc_push_done(jsonb),
  public.jc_push_vapid(), public.jc_push_due(), public.jc_push_retention(), public.jc_push_report(text)
from public, anon, authenticated;
grant execute on function public.jc_push_test() to authenticated;
grant execute on function public.jc_push_claim(int), public.jc_push_done(jsonb), public.jc_push_vapid() to service_role;
-- Supabase's default privileges give service_role EXECUTE on every new public function: the cron-only ones and
-- the member RPC are not the Edge Function's
revoke execute on function public.jc_push_due(), public.jc_push_retention(), public.jc_push_report(text),
  public.jc_push_test() from service_role;
revoke execute on function jc_private.push_vapid_private(), jc_private.push_is_events_admin(uuid, text) from service_role;

-- ---------- schedules (UTC; re-running updates by name) ----------
-- The minute job mints a single-use nonce and posts ONLY when a row is due: with nothing due the WHERE is false,
-- so no nonce, no HTTP request, no invocation.
select cron.schedule('jc-push-send', '* * * * *', $cmd$
  select net.http_post(
    url     := 'https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-push-send',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-jc-cron', public.jc_cron_nonce_new('push_send')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000)
   where public.jc_push_due()
$cmd$);
select cron.schedule('jc-push-purge', '30 3 * * *', 'select public.jc_push_retention()');
