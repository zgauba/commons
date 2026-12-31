-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-b4a — digest email: the ground under the program that sends. One start at a time, when it is called, the daily check, places up to 950.
-- Contract docs/plans/DIG-b4-contract.md rows 1 to 3, 5 to 9, 12, 13, and what the run (b4b) will ask for (rows 17, 21). Needs DIG-b3 (20261231100000).
-- NOTHING HERE CAN SEND: the digest stays off everywhere and on hold; without the key in Vault (not before DIG-b5) jc-email-send isn't even called.
--
-- 1. jc_digest_watch: + the lease ("I'm at work", 3 minutes) and the daily check: tried, began, ended, since when it should be running (null = off by design).
--    jc_digest_alarms: + 'check' (it hasn't worked for 3 days), 'twice' (two Broadcasts at Resend with one name) and 'strangers' (too many unknown contacts, none deleted).
--    Also there: why the last start was refused, for the pace, and how many strangers were left at Resend.
-- 2. jc_private.digest_work(): what waits right now, null = nothing. Asked by digest_wake (is a call needed) and jc_digest_work_take (what to do), so the two can't disagree.
-- 3. service_role only:
--    jc_digest_work_take() → {"lease", "at", "since", "run": {"id", "stage"}, "delete", "check", "morning"}, only what applies; null = nothing to do, or somebody is at it.
--    jc_digest_work_done(lease) → false = it wasn't yours any more.
--    jc_digest_run_open(run) → {"stage", "day", "why": held | off | late | null, "ready": {"en": [contacts], "ar": [...]}, "to_delete": contacts that turned up since the run began and still have to go}
--    jc_digest_alarm('count' | 'webhook' | 'ids' | 'readers' | 'twice' | 'strangers'); BAD_ALARM.
--    jc_digest_unsubscribed(contacts) → the same for contacts about to be deleted.   jc_digest_strangers(contacts) → how many Commons doesn't know; changes nothing.
--    jc_digest_checked(at, contacts Resend marks as unsubscribed, strangers left there) → how many readers were turned off. "at" is the one jc_digest_work_take gave; BAD_RESULTS = nothing changed.
-- 4. By hand: select jc_private.digest_check_now();   the daily check runs within a minute (after the server key was changed, or a restore). false = it is off by design.
-- 5. New bodies, same signatures: digest_wake (more reasons), digest_minute (the 'check' alarm), digest_let_in (950), jc_digest_get ("queued" at 950 too), jc_digest_refused (+ refused_why), jc_digest_contacts_seen (+ seen_at, a new column of jc_digest_contacts).
-- Grants: service_role +7, anon and authenticated unchanged. No new job. Rollback: tests/sql/rollback/20261231110000_digb4_sender.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
alter table public.jc_digest_watch
  add column lease          uuid,
  add column lease_until    timestamptz,
  add column check_since    timestamptz,       -- since when the daily check should be running
  add column check_tried_at timestamptz,
  add column checked_at     timestamptz,       -- the last one that got to its end: when it began
  add column check_done_at  timestamptz,       -- and when it ended
  add column strangers_left int not null default 0,   -- contacts at Resend it didn't know and didn't dare to delete: then it stays on, whatever is switched off
  add column refused_why    text,              -- why Resend refused the last start, null = it didn't
  add constraint jc_digest_watch_lease check ((lease is null) = (lease_until is null));

-- when Resend's full list last showed a contact that is to be deleted. Not waiting_since: the 3 days of 'stuck' count from that
alter table public.jc_digest_contacts add column seen_at timestamptz;

alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run', 'messages',
                                                             'no_run', 'codes', 'code_report', 'code_account', 'codes_full', 'code_lost', 'count', 'webhook', 'ids', 'readers',
                                                             'check', 'twice', 'strangers'));

-- ---------- 2. what waits ----------
create function jc_private.digest_places() returns int
language sql immutable security definer set search_path = public, pg_temp
as $$ select 950 $$;

-- with nobody to write to and nothing at Resend that Commons knows of, the check would only delete what it doesn't know
create function jc_private.digest_check_on() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from jc_communities where digest_on) or exists (select 1 from jc_digest_contacts)
       or exists (select 1 from jc_digest_watch where strangers_left > 0); $$;

create function jc_private.digest_work() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v jsonb := '{}'; v_run bigint; v_stage text;
begin
  select id, stage into v_run, v_stage from jc_digest_runs where stage <> 'done';
  if v_run is not null then v := jsonb_build_object('run', jsonb_build_object('id', v_run, 'stage', v_stage)); end if;
  -- never while a run hands over or sends. The rule of the list itself, not waiting_since: that is only filled in when somebody asks for the list
  if (v_run is null or v_stage = 'emptying')
     and exists (select 1 from jc_digest_contacts where (tried_at is null or tried_at <= now() - interval '10 minutes') and not jc_private.digest_contact_wanted(user_id, made_at)) then
    v := v || '{"delete": true}';
  end if;
  if v_run is null then
    if jc_private.digest_check_on() and exists (select 1 from jc_digest_watch where (checked_at is null or checked_at <= now() - interval '24 hours')
                                                                                and (check_tried_at is null or check_tried_at <= now() - interval '1 hour')) then
      v := v || '{"check": true}';
    end if;
    -- the watch has noted that readers are due (every 10 minutes)
    if not jc_private.digest_held()
       and exists (select 1 from jc_digest_mornings m where not m.over and now() at time zone m.tz >= m.day + time '09:00' and now() at time zone m.tz < m.day + time '12:00'
                      and exists (select 1 from jc_communities c where c.digest_on and c.tz = m.tz)
                      and not exists (select 1 from jc_digest_runs x where x.tz = m.tz and x.day = m.day)) then
      v := v || '{"morning": true}';
    end if;
  end if;
  return nullif(v, '{}');
end;
$$;

-- ---------- 3. for the program that talks to Resend (service_role only) ----------
create function public.jc_digest_work_take() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare w jc_digest_watch; v jsonb;
begin
  select * into w from jc_digest_watch for update;                             -- two at once: the second waits here, then sees the lease
  if w.lease_until > now() then return null; end if;
  v := jc_private.digest_work();
  if v is null then return null; end if;
  update jc_digest_watch set lease = gen_random_uuid(), lease_until = now() + interval '3 minutes', refused_why = null,      -- refused again, and it is back
                             check_tried_at = case when v ? 'check' then now() else check_tried_at end where one returning * into w;
  return v || jsonb_strip_nulls(jsonb_build_object('lease', w.lease, 'at', now(), 'since', w.checked_at));
end;
$$;

create function public.jc_digest_work_done(p_lease uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_digest_watch set lease = null, lease_until = null where lease = p_lease;
  return found;
end;
$$;

create function public.jc_digest_run_open(p_run bigint) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object('stage', o.stage, 'day', o.day, 'why', jc_private.digest_run_why(o.tz, o.day),
           'ready', (select jsonb_object_agg(l.lang, (select coalesce(jsonb_agg(q.contact_id order by q.contact_id), '[]') from jc_digest_run_readers q where q.run_id = o.id and q.state = 'ready' and q.lang = l.lang))
                       from (values ('en'), ('ar')) l(lang)),
           'to_delete', (select count(*) from jc_digest_contacts k where greatest(k.waiting_since, k.seen_at) >= o.started_at and not jc_private.digest_contact_wanted(k.user_id, k.made_at)))
    from jc_digest_runs o where o.id = p_run;
$$;

create function public.jc_digest_alarm(p_what text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if p_what is null or p_what not in ('count', 'webhook', 'ids', 'readers', 'twice', 'strangers') then raise exception 'BAD_ALARM'; end if;
  perform jc_private.digest_alarm(p_what, case p_what when 'readers' then now() - interval '30 days'
                                                      when 'twice' then coalesce((select check_done_at from jc_digest_watch), '-infinity')   -- a check that broke off and is repeated doesn't say it again
                                                      else now() - interval '24 hours' end);
end;
$$;

-- an unsubscribe pressed at Resend: off here too, if it is on the contact made since they last confirmed. An old mark can't undo a newer choice.
-- Also when the contact isn't wanted any more, because the community was switched off, say: it is their wish all the same
create function jc_private.digest_unsubscribe(p_ids text[], p_before timestamptz) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0;
begin
  if p_ids is null or exists (select 1 from unnest(p_ids) x where x is null or x !~ '^[A-Za-z0-9_-]{1,100}$') then raise exception 'BAD_RESULTS'; end if;
  for r in select p.user_id, k.contact_id from jc_digest_prefs p join jc_digest_contacts k on k.user_id = p.user_id and k.contact_id = any (p_ids)
            order by p.user_id for update of p loop
    if exists (select 1 from jc_digest_contacts k join jc_digest_prefs p on p.user_id = k.user_id
                where k.contact_id = r.contact_id and k.user_id = r.user_id and k.made_at < p_before and p.confirmed_at <= k.made_at) then
      perform jc_private.digest_stop(r.user_id);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

-- asked of Resend just before a contact is deleted, because the mark goes with it
create function public.jc_digest_unsubscribed(p_ids text[]) returns int
language sql security definer set search_path = public, pg_temp
as $$ select jc_private.digest_unsubscribe(p_ids, 'infinity') $$;

-- how many of these Commons doesn't know. Asked before jc_digest_contacts_seen, which puts every one of them on the list to delete
create function public.jc_digest_strangers(p_ids text[]) returns int
language sql stable security definer set search_path = public, pg_temp
as $$ select count(distinct x)::int from unnest(p_ids) x where not exists (select 1 from jc_digest_contacts where contact_id = x) $$;

create function public.jc_digest_checked(p_at timestamptz, p_unsubscribed text[], p_left int) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if p_at is null or p_at > now() or p_at < now() - interval '10 minutes' or p_left is null or p_left < 0 then raise exception 'BAD_RESULTS'; end if;
  n := jc_private.digest_unsubscribe(p_unsubscribed, p_at);                    -- made before the list was read
  update jc_digest_watch set checked_at = p_at, check_done_at = now(), strangers_left = p_left where one;
  return n;
end;
$$;

-- ---------- 4. by hand ----------
create function jc_private.digest_check_now() returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_digest_watch set checked_at = case when checked_at is not null then least(checked_at, now() - interval '24 hours') end, check_tried_at = null, woke_at = null where one;
  return jc_private.digest_check_on();
end;
$$;

-- ---------- 5. new bodies ----------
create or replace function jc_private.digest_wake() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if jc_private.digest_key() is null then return; end if;
  if not exists (select 1 from jc_digest_prefs where code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now()
                    and coalesce(code_ask_due, code_ask_at) > now() - interval '10 minutes') then
    -- DIG-b4: or something else to do, and nobody at it. Codes don't wait for the lease
    if exists (select 1 from jc_digest_watch where lease_until > now()) then return; end if;
    -- the last start was refused, and the hold isn't lifted: once an hour. Not for too many contacts: deleting is the cure
    if jc_private.digest_held() and exists (select 1 from jc_digest_watch where refused_why <> 'limit' and woke_at > now() - interval '1 hour') then return; end if;
    if jc_private.digest_work() is null then return; end if;
  end if;
  -- called a moment ago: that call takes this wish too, or the next minute's does
  update jc_digest_watch set woke_at = now() where woke_at is null or woke_at <= now() - interval '5 seconds';
  if not found then return; end if;
  perform net.http_post(
    url     := 'https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-email-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-jc-cron', jc_cron_nonce_new('email_send')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000);
end;
$$;

create or replace function jc_private.digest_minute() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_since timestamptz;
begin
  perform jc_private.digest_codes_sweep();
  begin                                                                        -- DIG-b4: an error in here must not stop the codes
    update jc_digest_watch set check_since = case when jc_private.digest_check_on() then now() end where (check_since is not null) is distinct from jc_private.digest_check_on();
    select greatest(check_since, checked_at) into v_since from jc_digest_watch where check_since is not null;
    if v_since <= now() - interval '3 days' then perform jc_private.digest_alarm('check', v_since); end if;      -- once, until it has worked again
  exception when others then raise warning 'digest_minute: the daily check, error %', sqlstate;
  end;
  begin perform jc_private.digest_wake();                                      -- nor may one in here undo the two above
  exception when others then raise warning 'digest_minute: calling the sender, error %', sqlstate;
  end;
end;
$$;

-- DIG-b3's, and: the last reason decides how soon the next call comes. The alarm keeps the first
create or replace function public.jc_digest_refused(p_why text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_why text := case when p_why in ('key', 'limit', 'domain', 'closed') then p_why else 'unknown' end;
begin
  perform jc_private.digest_hold('refused');                                 -- a hold, or one alarm for the hold that is open
  update jc_digest_alarms set why = v_why
   where id = (select max(id) from jc_digest_alarms where what = 'refused') and coalesce(why, 'unknown') = 'unknown';
  update jc_digest_watch set refused_why = v_why where one;
end;
$$;

-- DIG-a3's, and: the full list shows a contact again that is still to be deleted. The run asks for those (jc_digest_run_open)
create or replace function public.jc_digest_contacts_seen(p_ids text[]) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if p_ids is null or exists (select 1 from unnest(p_ids) x where x is null or x !~ '^[A-Za-z0-9_-]{1,100}$') then raise exception 'BAD_RESULTS'; end if;
  insert into jc_digest_contacts (contact_id, waiting_since) select distinct x, now() from unnest(p_ids) x on conflict do nothing;
  get diagnostics n = row_count;
  update jc_digest_contacts set seen_at = now() where contact_id = any (p_ids) and not jc_private.digest_contact_wanted(user_id, made_at);
  return n;
end;
$$;

create or replace function jc_private.digest_let_in(p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_limit int := jc_private.digest_limit(p_day); v_load int[]; v_n int; r record;
begin
  update jc_digest_prefs p set let_in_at = null, let_in_how = null
   where p.let_in_at is not null
     and (jc_private.digest_state(p.user_id) <> 'on' or not exists (select 1 from jc_communities c where c.id = p.community_id and c.digest_on));
  update jc_digest_prefs set let_in_how = 'weekly' where let_in_how = 'daily' and how = 'weekly';
  select array_agg((select count(*) from jc_digest_prefs p where p.let_in_at is not null and (p.how = 'daily' or p.weekly_day = d)) order by d)
    into v_load from generate_series(0, 6) d;
  select count(*) into v_n from jc_digest_prefs where let_in_at is not null;
  for r in select p.user_id, p.how, p.weekly_day from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on
            where p.let_in_at is null and jc_private.digest_state(p.user_id) = 'on' order by p.confirmed_at, p.user_id loop
    exit when v_n >= jc_private.digest_places();                                 -- DIG-b4: Resend sends to nobody once there are over 1,000 contacts
    if v_limit is not null then
      continue when r.how = 'daily' and v_limit <= any (v_load);
      continue when r.how = 'weekly' and v_load[r.weekly_day + 1] >= v_limit;
      if r.how = 'daily' then v_load := array(select x + 1 from unnest(v_load) with ordinality t(x, o) order by o);
      else v_load[r.weekly_day + 1] := v_load[r.weekly_day + 1] + 1; end if;
    end if;
    update jc_digest_prefs set let_in_at = now(), let_in_how = r.how where user_id = r.user_id;
    v_n := v_n + 1;
  end loop;
end;
$$;

create or replace function public.jc_digest_get() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_state text; p jc_digest_prefs;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  v_state := jc_private.digest_state(v_user);
  if not (select digest_on from jc_communities where id = v_comm) then
    return jsonb_build_object('available', false, 'state', v_state);     -- the state, so that Turn Off can still be offered
  end if;
  select * into p from jc_digest_prefs where user_id = v_user;
  return jsonb_build_object('available', true, 'state', v_state, 'how', p.how, 'lang', p.lang,
    'email', (select jc_mask_email(u.email) from auth.users u where u.id = v_user),
    'sections', (select jsonb_agg(jsonb_build_object('key', s.key, 'on', not (s.key = any (coalesce(p.unticked, '{}')))) order by s.sort)
                   from jc_private.digest_sections(v_user, v_comm) s where s.offered))
    || case when p.how = 'weekly' and p.confirmed_at is not null then jsonb_build_object('day', p.weekly_day) else '{}' end                  -- DIG-a4: 0 = Sunday
    -- DIG-a4: a run has started since they confirmed, and there was no room
    || case when v_state = 'on' and p.let_in_at is null
                   and (jc_private.digest_limit(current_date) is not null or (select count(*) from jc_digest_prefs x where x.let_in_at is not null) >= jc_private.digest_places())      -- DIG-b4: every place taken
                   and exists (select 1 from jc_digest_runs r where r.started_at > p.confirmed_at)
            then jsonb_build_object('queued', true) else '{}' end
    -- DIG-b3: a code was asked for: sending | sent | morning (+ date) | blocked | failed
    || case when p.code_ask_state is not null then jsonb_build_object('code', jc_private.digest_code_state(p)) else '{}' end;
end;
$$;

revoke execute on function jc_private.digest_places(), jc_private.digest_check_on(), jc_private.digest_work(), jc_private.digest_check_now(), jc_private.digest_unsubscribe(text[], timestamptz),
  public.jc_digest_unsubscribed(text[]), public.jc_digest_strangers(text[]),
  public.jc_digest_work_take(), public.jc_digest_work_done(uuid), public.jc_digest_run_open(bigint), public.jc_digest_alarm(text), public.jc_digest_checked(timestamptz, text[], int)
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_work_take(), public.jc_digest_work_done(uuid), public.jc_digest_run_open(bigint), public.jc_digest_alarm(text),
  public.jc_digest_checked(timestamptz, text[], int), public.jc_digest_unsubscribed(text[]), public.jc_digest_strangers(text[]) to service_role;
