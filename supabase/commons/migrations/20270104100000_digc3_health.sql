-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-c3 — the digest in App Health: its state, stop and resume. Contract docs/plans/DIG-c3-contract.md. Needs DIG-b4 (20261231110000) and DIG-b5.
-- NOTHING HERE SENDS AN EMAIL, SWITCHES THE DIGEST ON OR LIFTS A HOLD. The platform owner can do the last with a button from now on.
--
-- 1. jc_digest_watch.accepted_at: when Resend last accepted a digest or a code. jc_digest_prefs.blocked_fp: the fingerprint of the address Resend refused as blocked.
-- 2. Platform owner only (NOT_OWNER for anyone else):
--    jc_digest_health() → counts, the hold, the open alarms and "red": what makes it a problem. Never a name, address, home or id of a person.
--    jc_digest_pause()  → holds everyone.
--    jc_digest_resume(the hold's id, the alarms shown) → lifts that hold and marks only those alarms as read. CHANGED = something came in since; nothing is done.
--    jc_digest_alarms_seen(the alarms shown) → marks them as read, lifts nothing.
--    jc_digest_codes_resume(the alarms shown) → codes go again. CHANGED as above.
--    The last four answer with the new jc_digest_health(). Pause and both resumes are written to the admin log of the owner's community.
-- 3. Changed: jc_digest_code_done and jc_digest_run_result also write 1. Same names, parameters and permissions.
-- 4. jc_digest_alarms.read_at: the owner has seen it in App Health. told_at only says a phone took the notification: that doesn't take it off the list.
-- 5. Repaired: jc_digest_code_take (live since DIG-b3) and jc_private.digest_codes_resume had an update without a where. Supabase refuses that
--    in every call through its API, so no code could ever have been handed out. Not seen: the digest is off, and the copy doesn't refuse it. s100 N08 looks for it now.
-- Grants: authenticated +5, service_role and anon unchanged. Rollback: tests/sql/rollback/20270104100000_digc3_health.down.sql

set local lock_timeout = '5s';

-- ---------- 1. what wasn't kept yet ----------
alter table public.jc_digest_prefs add column blocked_fp text;               -- the address Resend refused as blocked, as a fingerprint; null once one is accepted
alter table public.jc_digest_watch add column accepted_at timestamptz;      -- when Resend last accepted a digest or a code
alter table public.jc_digest_alarms add column read_at timestamptz;         -- seen in App Health, or by hand: digest_alarms_read()
update public.jc_digest_alarms set read_at = told_at where told_at is not null;

create or replace function public.jc_digest_code_done(p_id uuid, p_result text, p_today int) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs; v_day date := (now() at time zone 'UTC')::date; v_taken date;
begin
  if p_id is null or p_result is null or p_result not in ('sent', 'blocked', 'full', 'failed', 'refused') or p_today < 0 then raise exception 'BAD_RESULTS'; end if;
  -- 'failed' too: an answer that comes after the 3 minutes
  select * into p from jc_digest_prefs where code_ask_id = p_id and code_ask_state in ('taken', 'failed') for update;
  -- the day the email was handed out. Its count says nothing about the next one; nor is the day known when the person is gone
  v_taken := (p.code_at at time zone 'UTC')::date;
  -- before the row of jc_digest_watch, as digest_minute does: two at once can't block each other
  if p_result = 'failed' then perform jc_private.digest_alarm('code_lost', now() - interval '24 hours'); end if;
  update jc_digest_watch set theirs = greatest(theirs, p_today, case when p_result = 'full' then 70 end),
                             ours = ours - case when p_result = 'blocked' then 1 else 0 end where day = v_day and v_taken = v_day;
  if p_result = 'sent' then update jc_digest_watch set accepted_at = now() where one; end if;                 -- DIG-c3: also when the person is gone
  if p_result = 'full' then perform jc_private.digest_alarm('codes_full', coalesce(v_taken, v_day)::timestamp at time zone 'UTC'); end if;
  if p.user_id is null then return false; end if;
  if p_result = 'full' then                                                    -- not sent: it doesn't count as one of the 3
    update jc_digest_asks set asked_at = array_remove(asked_at, p.code_at)
     where p.code_at is not null and who in (select z.who from auth.users u cross join jc_private.digest_askers(u.id, u.email) z where u.id = p.user_id);
    delete from jc_digest_asks where cardinality(asked_at) = 0;
  end if;
  update jc_digest_prefs set
    code_ask_state = case p_result when 'full' then 'morning' when 'refused' then 'failed' else p_result end, code_ask_moved = now(),
    code_ask_due = case when p_result = 'full' then jc_private.digest_code_morning(p.community_id, coalesce(p.code_at, p.code_ask_moved)) end,
    blocked_fp = case p_result when 'blocked' then p.code_fp when 'sent' then null else blocked_fp end,      -- DIG-c3
    code_ask_id = case when p_result = 'full' then gen_random_uuid() else code_ask_id end,      -- another code tomorrow, so another repeat key
    code_hash = case when p_result in ('blocked', 'full') then null else code_hash end, code_fp = case when p_result in ('blocked', 'full') then null else code_fp end,
    code_at = case when p_result in ('blocked', 'full') then null else code_at end, code_tries = case when p_result in ('blocked', 'full') then 0 else code_tries end
   where user_id = p.user_id;
  return true;
end;
$$;

create or replace function public.jc_digest_run_result(p_run bigint, p_how text, p_lang text, p_result text) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare x record; n int := 0; v_day date;
begin
  if p_how is null or p_how not in ('daily', 'weekly') or p_lang not in ('en', 'ar') or p_result is null or p_result not in ('sent', 'failed', 'unknown') then
    raise exception 'BAD_RESULTS';
  end if;
  select day into v_day from jc_digest_runs where id = p_run and stage = 'sending' for update;
  if not found then return 0; end if;
  if p_result <> 'failed' then                                                 -- 'unknown': never again for a weekly reader, the old moment for a daily one
    -- a Daily email counts for the own day too: whoever goes back to Weekly gets no second try the next morning. A late report never moves the date back
    update jc_digest_prefs p
      set weekly_on = case when p.weekly_day is not null then greatest(p.weekly_on, coalesce(r.own_day, v_day)) end, daily_at = case when r.how = 'daily' and p_result = 'sent' then r.built_at else p.daily_at end
      from jc_digest_run_readers r where r.run_id = p_run and r.user_id = p.user_id and r.state = 'ready' and r.how = p_how and r.lang = coalesce(p_lang, r.lang);
  end if;
  for x in with f as (update jc_digest_run_readers set state = 'over' where run_id = p_run and state = 'ready' and how = p_how and lang = coalesce(p_lang, lang) returning community_id)
           select community_id, count(*)::int as n from f group by community_id loop
    perform jc_private.digest_run_count(p_run, case p_result when 'failed' then 'failed' else 'sent' end, x.community_id, x.n);
    n := n + x.n;
  end loop;
  if p_result = 'sent' and n > 0 then update jc_digest_watch set accepted_at = now() where one; end if;      -- DIG-c3
  if not exists (select 1 from jc_digest_run_readers where run_id = p_run and state = 'ready') then update jc_digest_runs set stage = 'emptying' where id = p_run; end if;
  return n;
end;
$$;

create or replace function public.jc_digest_code_take() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs; v_day date := (now() at time zone 'UTC')::date; v_code text; v_email text;
begin
  loop
    select * into p from jc_digest_prefs
     where code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now() and coalesce(code_ask_due, code_ask_at) > now() - interval '10 minutes'
     order by code_ask_at, user_id limit 1 for update skip locked;
    if not found then return null; end if;
    perform 1 from jc_digest_watch for update;                                 -- two at once count one after the other
    if jc_private.digest_code_barred(encode(sha256(convert_to(p.user_id::text, 'UTF8')), 'hex')) then      -- one came back or was reported after the asking
      update jc_digest_prefs set code_ask_state = 'blocked', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end if;
    if jc_private.digest_codes_stopped() then                                  -- the owner has the alarm that says why
      update jc_digest_prefs set code_ask_state = 'failed', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end if;
    if jc_private.digest_codes_full() then
      update jc_digest_prefs set code_ask_state = 'morning', code_ask_due = jc_private.digest_code_morning(community_id, now()), code_ask_moved = now() where user_id = p.user_id;
      perform jc_private.digest_alarm('codes_full', v_day::timestamp at time zone 'UTC');
      continue;
    end if;
    begin
      select o_code, o_email into v_code, v_email from jc_private.digest_code_new(p.user_id);
    exception when raise_exception then                                        -- switched off meanwhile, no address, or a 4th
      update jc_digest_prefs set code_ask_state = 'failed', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end;
    update jc_digest_prefs set code_ask_state = 'taken', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
    update jc_digest_watch set ours = case when day = v_day then ours else 0 end + 1, theirs = case when day = v_day then theirs else 0 end, day = v_day where one;                       -- DIG-c3
    return jsonb_build_object('id', p.code_ask_id, 'address', v_email, 'code', v_code, 'lang', p.lang);
  end loop;
end;
$$;

create or replace function jc_private.digest_codes_resume() returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v boolean := jc_private.digest_codes_over() is not null;
begin
  update jc_digest_watch set codes_from = now() where one;
  return v;                                                                  -- false = they weren't stopped by this
end;
$$;

create or replace function jc_private.digest_alarms_read() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  update jc_digest_alarms set told_at = coalesce(told_at, now()), read_at = now() where read_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------- 2. the state ----------
-- the alarms the owner sees: those of the hold that is open, and all not read yet; at most 50, why it stopped before the rest
create function jc_private.digest_alarms_open() returns table (id bigint, what text, why text, at timestamptz)
language sql stable security definer set search_path = public, pg_temp
as $$
  select a.id, a.what, a.why, a.at
    from jc_digest_alarms a cross join lateral (select coalesce(a.what in ('by_hand', 'reports', 'bounces', 'refused')
                                                       and a.id >= (select h.id from jc_digest_alarms h where h.holds and h.lifted_at is null), false) as of_hold) x
   where x.of_hold or (a.read_at is null and a.what <> 'by_hand')
   order by x.of_hold desc, a.id desc limit 50;
$$;

-- what makes it a problem; empty = nothing. The words are the screen's
create function jc_private.digest_red() returns text[]
language sql stable security definer set search_path = public, pg_temp
as $$
  select array_remove(array[
    -- a hold Commons set, or a reason of its own that came during one by hand
    case when exists (select 1 from jc_digest_alarms h join jc_digest_alarms a on a.id >= h.id and a.what in ('reports', 'bounces', 'refused')
                       where h.holds and h.lifted_at is null) then 'hold' end,
    -- a morning that never started: until the next run, at most a day
    case when exists (select 1 from jc_digest_alarms a where a.what = 'no_run' and a.at > now() - interval '24 hours'
                         and not exists (select 1 from jc_digest_runs r where r.started_at > a.at)) then 'no_run' end,
    case when exists (select 1 from jc_digest_runs where stage <> 'done' and day < (now() at time zone tz)::date) then 'run_open' end,
    case when exists (select 1 from jc_digest_alarms where read_at is null and what <> 'by_hand') then 'alarms' end,
    case when jc_private.digest_codes_over() is not null then 'codes' end,
    case when not (exists (select 1 from cron.job where jobname = 'jc-digest-watch' and active)
                   and exists (select 1 from jc_digest_watch where ran_at > now() - interval '1 hour')) then 'watch' end], null);
$$;

create function public.jc_digest_health() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare w jc_digest_watch; v_today date := (now() at time zone 'UTC')::date;
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  select * into w from jc_digest_watch;
  return jsonb_build_object(
    'generated_at', now(),
    'red', to_jsonb(jc_private.digest_red()),
    'hold', (select jsonb_build_object('id', h.id, 'by_hand', h.what = 'by_hand', 'at', h.at) from jc_digest_alarms h where h.holds and h.lifted_at is null),
    'alarms', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'what', a.what, 'why', a.why, 'at', a.at) order by a.id desc), '[]') from jc_private.digest_alarms_open() a),
    'communities_on', (select count(*) from jc_communities where digest_on),
    'readers', (select jsonb_build_object('daily', count(*) filter (where p.how = 'daily'), 'weekly', count(*) filter (where p.how = 'weekly'))
                  from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on where jc_private.digest_state(p.user_id) = 'on'),
    'last_run', (select jsonb_build_object('day', r.day, 'over', r.stage = 'done', 'sent', r.sent, 'failed', r.failed, 'nothing', r.nothing)
                   from jc_digest_runs r order by r.started_at desc, r.id desc limit 1),
    -- each community's own last 7 days, today included
    'week', (select jsonb_build_object(
                'sent', coalesce(sum(n) filter (where what = 'sent'), 0), 'failed', coalesce(sum(n) filter (where what = 'failed'), 0),
                'bounced', coalesce(sum(n) filter (where what = 'bounced'), 0), 'reported', coalesce(sum(n) filter (where what = 'reported'), 0),
                'stopped', coalesce(sum(n) filter (where what = 'stopped'), 0), 'confirmed', coalesce(sum(n) filter (where what = 'confirmed'), 0))
               from jc_digest_counts where day > jc_private.metrics_day(community_id, now()) - 7),
    'codes', jsonb_build_object('today', case when w.day = v_today then w.ours else 0 end, 'resend_today', case when w.day = v_today then w.theirs else 0 end,
                                'full', jc_private.digest_codes_full(), 'over', jc_private.digest_codes_over()),
    'accepted_at', w.accepted_at,
    'blocked', (select count(*) from jc_digest_prefs p join auth.users u on u.id = p.user_id where p.blocked_fp = jc_private.digest_fp(u.id, u.email)));
end;
$$;

-- ---------- 3. the buttons ----------
-- a line for the admins of the owner's community. An owner without an account has none: they can stop, but not resume
create function jc_private.digest_owner_log(p_action text) returns void
language sql security definer set search_path = public, pg_temp
as $$ select jc_admin_log_add(a.community_id, p_action, '{}') from jc_accounts a where a.user_id = auth.uid() $$;

-- everything on the owner's list was on their screen
create function jc_private.digest_seen_all(p_seen bigint[]) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select not exists (select 1 from jc_private.digest_alarms_open() a where (a.id = any (coalesce(p_seen, '{}'))) is not true) $$;

create function public.jc_digest_pause() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));      -- two at once: one line in the log
  if not jc_private.digest_held() then
    perform jc_private.digest_hold('by_hand');
    perform jc_private.digest_owner_log('digest_pause');
  end if;
  return jc_digest_health();
end;
$$;

create function public.jc_digest_resume(p_hold bigint, p_seen bigint[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  perform jc_me();                                                             -- NOT_MEMBER: nowhere to write it down
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));
  if not exists (select 1 from jc_digest_alarms where holds and lifted_at is null and id = p_hold) or not jc_private.digest_seen_all(p_seen) then
    raise exception 'CHANGED';
  end if;
  perform jc_private.digest_resume();
  update jc_digest_alarms set told_at = coalesce(told_at, now()), read_at = now() where read_at is null and id = any (p_seen);
  perform jc_private.digest_owner_log('digest_resume');
  return jc_digest_health();
end;
$$;

create function public.jc_digest_alarms_seen(p_seen bigint[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  update jc_digest_alarms set told_at = coalesce(told_at, now()), read_at = now() where read_at is null and id = any (p_seen);
  return jc_digest_health();
end;
$$;

create function public.jc_digest_codes_resume(p_seen bigint[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  perform jc_me();
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));      -- a report on its way waits, so none is forgotten unseen; two at once: one line in the log
  if not jc_private.digest_seen_all(p_seen) then raise exception 'CHANGED'; end if;
  if jc_private.digest_codes_over() is not null then                           -- else nothing: it would forget the codes that came back so far
    perform jc_private.digest_codes_resume();
    update jc_digest_alarms set told_at = coalesce(told_at, now()), read_at = now() where read_at is null and id = any (p_seen) and what in ('codes', 'code_report', 'code_account');
    perform jc_private.digest_owner_log('digest_codes_resume');
  end if;
  return jc_digest_health();
end;
$$;

-- ---------- 4. who may call what ----------
revoke execute on function jc_private.digest_alarms_open(), jc_private.digest_red(), jc_private.digest_owner_log(text), jc_private.digest_seen_all(bigint[]),
  public.jc_digest_health(), public.jc_digest_pause(), public.jc_digest_resume(bigint, bigint[]), public.jc_digest_alarms_seen(bigint[]), public.jc_digest_codes_resume(bigint[])
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_health(), public.jc_digest_pause(), public.jc_digest_resume(bigint, bigint[]),
  public.jc_digest_alarms_seen(bigint[]), public.jc_digest_codes_resume(bigint[]) to authenticated;
