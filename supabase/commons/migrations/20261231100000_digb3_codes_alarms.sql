-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-b3 — digest email: asking for the 6-digit code, telling the platform owner by phone, and the health check. Contract docs/plans/DIG-b3-contract.md.
-- Needs DIG-b2 (20261230150000). Deploy jc-push-send (new words) and jc-email-send BEFORE this file, jc-email-hook right AFTER it.
-- NO DIGEST CAN BE SENT BY ANYTHING HERE. The switch and the hold are untouched. No code can go out either until the key jc_resend_digest_key is in Vault (DIG-b4).
--
-- 1. jc_digest_prefs: a wish for a code (when, its state, a random number that is the email's repeat key). It never holds the code.
--    jc_digest_watch: one row: when the watch last ran, and the day's number of code emails. jc_digest_mornings: "readers were due" per time zone and morning.
--    jc_digest_alarms: more kinds, why Resend refused, and which notification an alarm went into.
--    jc_digest_mail_events: 'code' = a code email that came back, 'code_report' = one reported as spam, both with a fingerprint of the account: different accounts are counted.
--    jc_digest_asks: one mailbox however it is written; one more row per home (5 codes in 24 hours), and one for all accounts without a home (10); beside an address, the fingerprint of the account that asked last.
-- 2. Members: jc_digest_code_ask() → {"state": sending | wait (+ seconds) | morning (+ date) | limit | blocked | failed}. DIGEST_OFF is raised.
-- 3. service_role only:
--    jc_digest_code_take() → {"id", "address", "code", "lang"} of one wish, or null. Address and code come from this one call.
--    jc_digest_code_done(id, sent | blocked | full | failed | refused, Resend's count for today or null) → true = the wish was still there.
--    jc_digest_key() → Resend's key from Vault, null = not set.   jc_digest_refused(key | limit | domain | closed | unknown): holds everyone.
-- 4. Two cron jobs: jc-email-send, every minute: calls the function only when a wish is due and the key is there. jc-digest-watch, every 10 minutes: no web call.
--    By hand, after reading the alarms: select jc_private.digest_alarms_read();   To let codes go again after too many came back or a report: select jc_private.digest_codes_resume();
-- 5. One more notification kind, digest_alarm: platform owners only, can't be chosen or switched off.
-- 6. Changed: jc_push_claim, jc_digest_mail (+ 'code_bounced', 'code_reported'), jc_digest_get (+ code), jc_health (+ digest_ok), digest_code_new (who is counted).
-- Grants: authenticated +1, service_role +4, anon unchanged. Rollback: tests/sql/rollback/20261231100000_digb3_codes_alarms.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
alter table public.jc_digest_prefs
  add column code_ask_id    uuid unique,
  add column code_ask_state text check (code_ask_state in ('waiting', 'taken', 'morning', 'sent', 'blocked', 'failed')),
  add column code_ask_at    timestamptz,
  add column code_ask_due   timestamptz,       -- 'morning': from when it may go
  add column code_ask_moved timestamptz,       -- when the state last changed
  add constraint jc_digest_prefs_code_ask check (num_nulls(code_ask_id, code_ask_state, code_ask_at, code_ask_moved) in (0, 4)
                                                 and (code_ask_due is null or code_ask_id is not null) and (code_ask_state <> 'morning' or code_ask_due is not null));

create table public.jc_digest_watch (
  one    boolean primary key default true check (one),
  ran_at timestamptz not null default now(),   -- the watch's last run without an error
  day    date,                                 -- UTC, as Resend counts
  ours   int not null default 0,               -- code emails handed out that day
  theirs int not null default 0,               -- Resend's own count for that day, from its last answer
  woke_at timestamptz,                         -- when the sender was last called
  codes_from timestamptz                       -- digest_codes_resume(): what came back before this no longer stops codes
);
alter table public.jc_digest_watch enable row level security;
revoke all on table public.jc_digest_watch from public, anon, authenticated, service_role;
insert into public.jc_digest_watch default values;

create table public.jc_digest_mornings (
  tz       text not null,
  day      date not null,
  noted_at timestamptz not null default now(),
  over     boolean not null default false,     -- looked at after 12:00
  primary key (tz, day)
);
alter table public.jc_digest_mornings enable row level security;
revoke all on table public.jc_digest_mornings from public, anon, authenticated, service_role;

alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check;
alter table public.jc_digest_alarms
  add column why     text check (why in ('key', 'limit', 'domain', 'closed', 'unknown')),
  add column told_in bigint[],                 -- the notifications (jc_push_queue.id) that had this alarm in them
  add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run', 'messages',
                                                             'no_run', 'codes', 'code_report', 'code_account', 'codes_full', 'code_lost', 'count', 'webhook', 'ids', 'readers')),
  add constraint jc_digest_alarms_check check (not holds or what in ('by_hand', 'reports', 'bounces', 'refused')),
  add constraint jc_digest_alarms_why check (why is null or what = 'refused');

alter table public.jc_digest_mail_events drop constraint jc_digest_mail_events_what_check;
alter table public.jc_digest_mail_events
  add column acct text,                        -- 'code' and 'code_report' only: a fingerprint of the account, or 'unknown'
  add constraint jc_digest_mail_events_what_check check (what in ('bounced', 'reported', 'code', 'code_report')),
  add constraint jc_digest_mail_events_acct check ((acct is not null) = (what in ('code', 'code_report')));
alter table public.jc_digest_asks add column acct text;      -- on an address's row: a fingerprint of the account that asked last
alter table public.jc_cron_nonces drop constraint jc_cron_nonces_job_check;
alter table public.jc_cron_nonces add constraint jc_cron_nonces_job_check check (job in ('photo_purge', 'push_send', 'email_send'));

-- no module: jc_private.push_prefs_save refuses it as a choice
insert into public.jc_push_kinds (kind, module, scope, sort, has_ref) values ('digest_alarm', null, null, 1, false);

-- ---------- 2. alarms ----------
-- from when returned and reported code emails count: 30 days, or since they were last lifted by hand
create function jc_private.digest_codes_since() returns timestamptz
language sql stable security definer set search_path = public, pg_temp
as $$ select greatest(now() - interval '30 days', codes_from) from jc_digest_watch $$;

-- one of a kind since a moment; two at once: one alarm
create function jc_private.digest_alarm(p_what text, p_since timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext(p_what));
  insert into jc_digest_alarms (what) select p_what where not exists (select 1 from jc_digest_alarms where what = p_what and at >= p_since);
end;
$$;

-- what a notification says about: kinds, numbers and reasons, never a person or a community
create function jc_private.digest_alarms_untold() returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a.id, 'what', a.what, 'why', a.why,
           'holds', case when a.what in ('reports', 'bounces', 'refused') and jc_private.digest_held() then true end,
           'n', case a.what when 'reports' then (select count(*) from jc_digest_mail_events e where e.what = 'reported' and e.at >= a.at - interval '30 days')
                            when 'bounces' then (select count(*) from jc_digest_mail_events e where e.what = 'bounced' and e.at >= a.at - interval '30 days')
                            when 'code_report' then (select count(distinct e.acct) from jc_digest_mail_events e where e.what = 'code_report' and e.at > jc_private.digest_codes_since()) end)) order by a.id), '[]')
    from (select * from jc_digest_alarms where told_at is null order by id limit 50) a;
$$;

-- p_given = what jc_push_claim is about to hand out: only the alarms really in there
create function jc_private.digest_alarms_given(p_given jsonb) returns void
language sql security definer set search_path = public, pg_temp
as $$
  with g as (select (i ->> 'id')::bigint as row_id, (x ->> 'id')::bigint as alarm_id
               from jsonb_array_elements(p_given) p cross join jsonb_array_elements(p -> 'items') i cross join jsonb_array_elements(i -> 'alarms') x
              where i ->> 'kind' = 'digest_alarm')
  update jc_digest_alarms a set told_in = array(select unnest(a.told_in) union select g.row_id from g where g.alarm_id = a.id)
   where a.told_at is null and a.id in (select g.alarm_id from g);
$$;

-- by hand: the owner has read them
create function jc_private.digest_alarms_read() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  update jc_digest_alarms set told_at = now() where told_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

create function public.jc_digest_refused(p_why text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.digest_hold('refused');                                 -- a hold, or one alarm for the hold that is open
  update jc_digest_alarms set why = case when p_why in ('key', 'limit', 'domain', 'closed') then p_why else 'unknown' end
   where id = (select max(id) from jc_digest_alarms where what = 'refused') and coalesce(why, 'unknown') = 'unknown';
end;
$$;

-- ---------- 3. the rules for a code ----------
create function jc_private.digest_key() returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'jc_resend_digest_key' limit 1 $$;

create function public.jc_digest_key() returns text
language sql stable security definer set search_path = public, pg_temp
as $$ select jc_private.digest_key() $$;

-- who a code is counted for: the account and the address, 3 in 24 hours each, and the home, 5; all accounts without a home share 10.
-- name+1@ and name+2@ are one address, and at Gmail so are n.ame@ and name@googlemail.com
create function jc_private.digest_askers(p_user uuid, p_email text) returns table (who text, most int, acct text)
language sql stable security definer set search_path = public, pg_temp
as $$
  select encode(sha256(convert_to(x.v, 'UTF8')), 'hex'), x.most, case when x.addr then encode(sha256(convert_to(p_user::text, 'UTF8')), 'hex') end
    from (select p_user::text, 3, false
          union all select case when e.v ~ '@(gmail|googlemail)[.]com$' then replace(split_part(e.v, '@', 1), '.', '') || '@gmail.com' else e.v end, 3, true
                      from regexp_replace(lower(btrim(p_email)), '^([^+@]+)[+][^@]*@', '\1@') e(v)
          union all select coalesce('home:' || m.home_id, 'no home'), case when m.home_id is null then 10 else 5 end, false
                      from (select 1 where p_user is not null) u left join jc_home_members m on m.user_id = p_user) x(v, most, addr)
   where x.v is not null;
$$;

create or replace function jc_private.digest_code_new(p_user uuid, out o_code text, out o_email text)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; v_n int;
begin
  select u.email into o_email
    from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on join auth.users u on u.id = p.user_id
   where p.user_id = p_user and u.email <> '' for update of p;
  if o_email is null then raise exception 'DIGEST_OFF'; end if;         -- switched off, nothing chosen, or no address
  -- at most 3 in any 24 hours, 5 for a home, 10 for everyone without one (DIG-b3). Not jc_rate_take: it counts from the first one, which lets 5 through around the 24th hour
  for r in select * from jc_private.digest_askers(p_user, o_email) order by most, who loop      -- one order for everybody: two at once can't block each other
    insert into jc_digest_asks as a (who, asked_at, acct) values (r.who, array[now()], r.acct)
    on conflict (who) do update set acct = excluded.acct, asked_at = array(select t from unnest(a.asked_at) t where t > now() - interval '24 hours' order by t) || now()
    returning cardinality(asked_at) into v_n;
    if v_n > r.most then raise exception 'RATE_LIMITED'; end if;
  end loop;
  o_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update jc_digest_prefs set code_hash = extensions.crypt(o_code, extensions.gen_salt('bf', 8)), code_fp = jc_private.digest_fp(p_user, o_email),
                             code_at = now(), code_tries = 0
   where user_id = p_user;
end;
$$;

-- the account behind an address that came back: who asked for it last, else who has it now, else 'unknown', and those count as one together
create function jc_private.digest_bounced_by(p_address text) returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce((select a.acct from jc_private.digest_askers(null, p_address) z join jc_digest_asks a on a.who = z.who),
                  (select encode(sha256(convert_to(u.id::text, 'UTF8')), 'hex') from auth.users u where lower(u.email) = lower(btrim(p_address)) limit 1), 'unknown');
$$;

-- why no code goes to anyone, or null. Different accounts count, not emails: 'codes' = 3 in 24 hours or 6 in 30 days had one come back;
-- 'code_report' = one reported a code in the last 24 hours, or 2 in 30 days
create function jc_private.digest_codes_over() returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  select case when count(distinct acct) filter (where what = 'code' and day) >= 3 or count(distinct acct) filter (where what = 'code') >= 6 then 'codes'
              when bool_or(what = 'code_report' and day) or count(distinct acct) filter (where what = 'code_report') >= 2 then 'code_report' end
    from (select what, acct, at > now() - interval '24 hours' as day from jc_digest_mail_events
           where what in ('code', 'code_report') and at > jc_private.digest_codes_since()) x;
$$;

-- this account gets no more: 2 of its codes came back in 30 days, or it reported one
create function jc_private.digest_code_barred(p_acct text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select count(*) filter (where what = 'code') >= 2 or count(*) filter (where what = 'code_report') >= 1
    from jc_digest_mail_events where acct = p_acct and acct <> 'unknown' and at > jc_private.digest_codes_since();
$$;

-- by hand: codes go again, to everyone, also to an account that got no more. What came back until now no longer counts here. Resend goes on counting it
create function jc_private.digest_codes_resume() returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v boolean := jc_private.digest_codes_over() is not null;
begin
  update jc_digest_watch set codes_from = now();
  return v;                                                                  -- false = they weren't stopped by this
end;
$$;

-- no code goes out: too many came back or were reported, or since an open hold began there were reports, bounces or a refusal. A hold by hand alone stops no code
create function jc_private.digest_codes_stopped() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select jc_private.digest_codes_over() is not null
      or exists (select 1 from jc_digest_alarms h join jc_digest_alarms a on a.id >= h.id and a.what in ('reports', 'bounces', 'refused')
                  where h.holds and h.lifted_at is null);
$$;

-- 70 a day, by whichever count is higher; the day is Resend's: UTC
create function jc_private.digest_codes_full() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from jc_digest_watch where day = (now() at time zone 'UTC')::date and greatest(ours, theirs) >= 70) $$;

-- the first 07:00 in this community once the UTC day of p_at is over
create function jc_private.digest_code_morning(p_comm text, p_at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp
as $$
  select (m.t::date + case when m.t::time > time '07:00' then 1 else 0 end + time '07:00') at time zone c.tz
    from jc_communities c
    cross join lateral (select (((p_at at time zone 'UTC')::date + 1)::timestamp at time zone 'UTC') at time zone c.tz as t) m
   where c.id = p_comm;
$$;

-- what the person is told. Handed out 3 minutes ago without an answer, or untouched for 10: failed, also before the next minute's sweep has written it
create function jc_private.digest_code_state(p jc_digest_prefs) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select case when p.code_ask_state = 'morning' and p.code_ask_due > now()
                then jsonb_build_object('state', 'morning', 'date', (select (p.code_ask_due at time zone c.tz)::date from jc_communities c where c.id = p.community_id))
              when (p.code_ask_state = 'taken' and p.code_ask_moved <= now() - interval '3 minutes')
                or (p.code_ask_state in ('waiting', 'morning') and coalesce(p.code_ask_due, p.code_ask_at) <= now() - interval '10 minutes') then '{"state": "failed"}'
              when p.code_ask_state in ('waiting', 'taken', 'morning') then '{"state": "sending"}'
              when p.code_ask_state is not null then jsonb_build_object('state', p.code_ask_state) end;
$$;

-- the code is confirmed: the wish is over at once
create function jc_private.digest_code_clear() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  new.code_ask_id := null; new.code_ask_state := null; new.code_ask_at := null; new.code_ask_due := null; new.code_ask_moved := null;
  return new;
end;
$$;
create trigger jc_digest_prefs_code_clear before update of confirmed_at on public.jc_digest_prefs
  for each row when (new.code_ask_id is not null) execute function jc_private.digest_code_clear();

-- wakes the sender, only when there is a key and a wish it could take. The call carries a single-use number, nothing else
create function jc_private.digest_wake() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if jc_private.digest_key() is null
     or not exists (select 1 from jc_digest_prefs where code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now()
                       and coalesce(code_ask_due, code_ask_at) > now() - interval '10 minutes') then return; end if;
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

-- wishes nobody dealt with
create function jc_private.digest_codes_sweep() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_digest_prefs set code_ask_state = 'failed', code_ask_due = null, code_ask_moved = now()
   where (code_ask_state = 'taken' and code_ask_moved <= now() - interval '3 minutes')
      or (code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now() - interval '10 minutes');
  if found then perform jc_private.digest_alarm('code_lost', now() - interval '24 hours'); end if;
end;
$$;

create function jc_private.digest_minute() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.digest_codes_sweep();
  perform jc_private.digest_wake();
end;
$$;

-- ---------- 4. asking, and the program that sends ----------
create function public.jc_digest_code_ask() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; p jc_digest_prefs; v_last timestamptz; v_limit boolean; v_state jsonb;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  if not (select digest_on from jc_communities where id = v_comm) then raise exception 'DIGEST_OFF'; end if;
  select * into p from jc_digest_prefs where user_id = v_user for update;      -- two taps take turns
  if not found or not exists (select 1 from auth.users where id = v_user and email <> '') then raise exception 'DIGEST_OFF'; end if;
  v_state := jc_private.digest_code_state(p);
  if v_state ->> 'state' = 'morning' then return v_state; end if;
  -- the codes already made, for this account, address and home: they outlive Off and a deleted account. The minute is not the home's
  select max(n.last) filter (where z.most = 3), coalesce(bool_or(n.k >= z.most), false) into v_last, v_limit
    from auth.users u cross join jc_private.digest_askers(u.id, u.email) z join jc_digest_asks a on a.who = z.who
    cross join lateral (select max(t) as last, count(*) as k from unnest(a.asked_at) t where t > now() - interval '24 hours') n
   where u.id = v_user;
  v_last := greatest(v_last, p.code_ask_at);
  if v_last > now() - interval '1 minute' then
    return jsonb_build_object('state', 'wait', 'seconds', ceil(extract(epoch from v_last + interval '1 minute' - now()))::int);
  end if;
  if v_state ->> 'state' = 'sending' then return v_state; end if;             -- already on its way: the job sees to it
  if jc_private.digest_code_barred(encode(sha256(convert_to(v_user::text, 'UTF8')), 'hex')) then return '{"state": "blocked"}'; end if;
  if v_limit then return '{"state": "limit"}'; end if;
  if jc_private.digest_codes_stopped() then return '{"state": "failed"}'; end if;
  update jc_digest_prefs set code_ask_id = gen_random_uuid(), code_ask_at = now(), code_ask_moved = now(),
                             code_ask_state = case when jc_private.digest_codes_full() then 'morning' else 'waiting' end,
                             code_ask_due = case when jc_private.digest_codes_full() then jc_private.digest_code_morning(community_id, now()) end
   where user_id = v_user returning * into p;
  if p.code_ask_state = 'morning' then
    perform jc_private.digest_alarm('codes_full', (now() at time zone 'UTC')::date::timestamp at time zone 'UTC');
    return jc_private.digest_code_state(p);
  end if;
  begin
    perform jc_private.digest_wake();
  exception when others then
    raise warning 'jc_digest_code_ask: the sender was not woken, error %', sqlstate;       -- the job looks again within a minute
  end;
  return '{"state": "sending"}';
end;
$$;

create function public.jc_digest_code_take() returns jsonb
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
    update jc_digest_watch set ours = case when day = v_day then ours else 0 end + 1, theirs = case when day = v_day then theirs else 0 end, day = v_day;
    return jsonb_build_object('id', p.code_ask_id, 'address', v_email, 'code', v_code, 'lang', p.lang);
  end loop;
end;
$$;

create function public.jc_digest_code_done(p_id uuid, p_result text, p_today int) returns boolean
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
    code_ask_id = case when p_result = 'full' then gen_random_uuid() else code_ask_id end,      -- another code tomorrow, so another repeat key
    code_hash = case when p_result in ('blocked', 'full') then null else code_hash end, code_fp = case when p_result in ('blocked', 'full') then null else code_fp end,
    code_at = case when p_result in ('blocked', 'full') then null else code_at end, code_tries = case when p_result in ('blocked', 'full') then 0 else code_tries end
   where user_id = p.user_id;
  return true;
end;
$$;

-- ---------- 5. the watch: every 10 minutes, without the sender ----------
-- by the run's own rules (jc_digest_run_start), tried and undone: nobody gets a place, nothing changes
create function jc_private.digest_someone_due(p_tz text, p_day date) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v boolean := false;
begin
  if not pg_try_advisory_xact_lock(hashtext('jc_digest'), hashtext('run')) then return false; end if;      -- a run is starting this moment
  begin
    perform jc_private.digest_let_in(p_day);
    v := exists (select 1 from jc_private.digest_due(p_tz, p_day))
         and coalesce(jc_private.digest_limit(p_day) > (select coalesce(sum(sent), 0) from jc_digest_runs where day = p_day), true);
    raise exception using errcode = 'JCDG0', message = 'undone';
  exception when sqlstate 'JCDG0' then return v;
  end;
end;
$$;

create function jc_private.digest_watch() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; v_ok boolean := true;
begin
  begin                                                                        -- a. a run left open; a morning with readers due and no run
    insert into jc_digest_alarms (what) select 'run' from jc_digest_runs where stage <> 'done' and day < (now() at time zone tz)::date on conflict do nothing;
    if not jc_private.digest_held() and not exists (select 1 from jc_digest_runs where stage <> 'done' and day < (now() at time zone tz)::date) then
      for r in select z.tz, z.t::date as day from (select distinct tz, now() at time zone tz as t from jc_communities where digest_on) z
                where z.t::time >= time '09:00' and z.t::time < time '12:00'
                  and not exists (select 1 from jc_digest_mornings m where m.tz = z.tz and m.day = z.t::date)
                  and not exists (select 1 from jc_digest_runs x where x.tz = z.tz and x.day = z.t::date) loop
        if jc_private.digest_someone_due(r.tz, r.day) then insert into jc_digest_mornings (tz, day) values (r.tz, r.day) on conflict do nothing; end if;
      end loop;
      if exists (select 1 from jc_digest_mornings m where not m.over and now() at time zone m.tz >= m.day + time '12:00'
                    and exists (select 1 from jc_communities c where c.digest_on and c.tz = m.tz)
                    and not exists (select 1 from jc_digest_runs x where x.tz = m.tz and x.day = m.day)) then
        perform jc_private.digest_alarm('no_run', now() - interval '12 hours');       -- one for the morning, however many time zones
      end if;
    end if;
    update jc_digest_mornings set over = true where not over and now() at time zone tz >= day + time '12:00';
    delete from jc_digest_mornings where noted_at <= now() - interval '2 days';
  exception when others then v_ok := false; raise warning 'digest_watch: runs, error %', sqlstate;
  end;
  begin                                                                        -- b. wishes: missed ones, and finished ones after a day
    perform jc_private.digest_codes_sweep();
    update jc_digest_prefs set code_ask_id = null, code_ask_state = null, code_ask_at = null, code_ask_due = null, code_ask_moved = null
     where code_ask_state in ('sent', 'blocked', 'failed') and code_ask_moved <= now() - interval '24 hours';
    perform 1 from jc_digest_watch for update;                                 -- before the requests, as jc_digest_code_take does
    delete from jc_digest_asks where asked_at[cardinality(asked_at)] <= now() - interval '24 hours';      -- a day is over: not only at the nightly clean-up
  exception when others then v_ok := false; raise warning 'digest_watch: codes, error %', sqlstate;
  end;
  begin                                                                        -- c. the owner's phone
    -- told = a phone took a notification that had this alarm in it
    update jc_digest_alarms a set told_at = q.at
      from (select x.id, min(p.sent_at) as at from jc_digest_alarms x join jc_push_queue p on p.id = any (x.told_in) and p.kind = 'digest_alarm' and p.sent_at is not null and p.error is null
             where x.told_at is null group by x.id) q
     where a.id = q.id;
    if exists (select 1 from jc_digest_alarms where told_at is null) then
      for r in select o.user_id, a.community_id, jc_private.push_due_at(a.community_id, now()) as due from jc_platform_owners o join jc_accounts a on a.user_id = o.user_id
                where exists (select 1 from jc_push_subs s where s.user_id = o.user_id)
                  -- one on its way (also one that ran out while it is being sent, as jc_push_claim sees it), or one that ended less than an hour ago
                  and not exists (select 1 from jc_push_queue q where q.user_id = o.user_id and q.kind = 'digest_alarm' and ((q.sent_at is null and (q.expires_at > now() or q.claimed_at >= now() - interval '10 minutes')) or q.sent_at > now() - interval '1 hour')) loop
        perform jc_private.push_enqueue(r.user_id, r.community_id, 'digest_alarm', null, r.due, r.due + interval '12 hours');
      end loop;
    end if;
  exception when others then v_ok := false; raise warning 'digest_watch: telling the owner, error %', sqlstate;
  end;
  if v_ok then update jc_digest_watch set ran_at = now(); end if;              -- an error every time: jc_health is red after an hour
end;
$$;

-- ---------- 6. changed bodies: the live text + the lines marked DIG-b3 ----------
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
                   when not jc_private.push_section_on(c.modules, q2.kind, k.module) then 'module_off'       -- NTF-a: by kind; NTF-c: home and organizer kinds have no section
                   when q2.kind not in ('test', 'digest_alarm') and not (q2.kind = any (coalesce(p.kinds, '{}'))) then 'kind_off'
                   -- DIG-b3: platform owners only, whatever their switches say, and only while something is untold
                   when q2.kind = 'digest_alarm' and not exists (select 1 from jc_platform_owners o where o.user_id = q2.user_id) then 'not_admin'
                   when q2.kind = 'digest_alarm' and not exists (select 1 from jc_digest_alarms d where d.told_at is null) then 'over'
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
                   -- NTF-c: still in the role the kind is for, and still true
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_has_role(q2.user_id, q2.community_id, k.scope) then 'not_admin'
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_still_true(q2.kind, q2.user_id, q2.community_id, q2.created_at) then 'over'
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
                                || case when ml.id is not null then jsonb_build_object('listing', ml.id) else '{}' end
                                -- NTF-c: which text (today / in a week) and which screen; the cat's id, never its name
                                || case when c.kind <> 'cat_vet_due' then '{}'
                                        when vet.coord then jsonb_build_object('today', vet.today, 'list', true)
                                        else jsonb_build_object('today', vet.today, 'cat', vet.cat) end
                                -- DIG-b3: what the owner must be told
                                || case when c.kind = 'digest_alarm' then jsonb_build_object('alarms', jc_private.digest_alarms_untold()) else '{}' end order by c.id),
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
             left join lateral (select bool_or(x.due = x.day) as today, (array_agg(x.cat_id order by x.due, x.cat_id))[1] as cat,
                                       jc_private.push_has_role(c.user_id, c.community_id, 'cats') as coord
                                  from jc_private.push_vet_cats(c.user_id, c.community_id) x
                                 where c.kind = 'cat_vet_due'               -- in here, so no other kind reads the vet log
                                having c.kind = 'cat_vet_due') vet on true
     group by c.user_id) z;
  perform jc_private.digest_alarms_given(v);                                   -- DIG-b3
  return v;
end;
$function$;

create or replace function public.jc_digest_mail(p_id text, p_address text, p_what text, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_acct text := case when p_what in ('code_bounced', 'code_reported') then jc_private.digest_bounced_by(p_address) end; v_at timestamptz := least(p_at, now()); v_changed boolean; v_counted boolean := true;
begin
  if p_what = 'refused' then                                               -- Resend answered 401 or 403: nobody's message
    perform jc_private.digest_hold('refused');
    return jsonb_build_object('changed', false, 'counted', true);
  end if;
  v_changed := jc_digest_event(p_address, case p_what when 'code_bounced' then 'bounced' when 'code_reported' then 'reported' else p_what end, p_at);                   -- the reader first; BAD_EVENT comes from here
  if p_what in ('reported', 'bounced', 'code_bounced', 'code_reported') then
    begin                                                                  -- an error in here is caught and the reader stays paused. Not a timeout: that undoes the pause
                                                                           -- too, the caller gets an error, and Resend sends the message again
      perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));   -- two at once count one after the other
      insert into jc_digest_mail_events (id, what, at, acct)
        select p_id, case p_what when 'code_bounced' then 'code' when 'code_reported' then 'code_report' else p_what end, v_at, v_acct where v_at > now() - interval '32 days' on conflict do nothing;
      -- DIG-b3: a code email that came back or was reported holds nobody: it can stop the codes (digest_codes_over, digest_code_barred)
      if found and p_what = 'code_reported' then
        insert into jc_digest_alarms (what) values ('code_report');
      elsif found and p_what = 'code_bounced' then
        if jc_private.digest_codes_over() = 'codes' then
          perform jc_private.digest_alarm('codes', greatest(now() - interval '24 hours', jc_private.digest_codes_since()));
        end if;
        if v_acct <> 'unknown' and (select count(*) from jc_digest_mail_events e where e.what = 'code' and e.acct = v_acct and e.at > jc_private.digest_codes_since()) = 2 then
          insert into jc_digest_alarms (what) values ('code_account');       -- once: at the second, not at a third that was on its way
        end if;
      elsif found and p_what = 'reported' then
        if exists (select 1 from jc_digest_mail_events e where e.what = 'reported' and e.id <> p_id
                      and e.at between v_at - interval '30 days' and v_at + interval '30 days') then
          perform jc_private.digest_hold('reports');
        else
          insert into jc_digest_alarms (what) values ('report');
        end if;
      elsif found and exists (                                             -- any 30 days with this one and two others in it
          select 1 from jc_digest_mail_events f join jc_digest_mail_events e on e.what = 'bounced' and e.at between f.at and f.at + interval '30 days'
           where f.what = 'bounced' and f.at between v_at - interval '30 days' and v_at
           group by f.id, f.at having count(*) >= 3
             -- DIG-a4: and at least 3% of what was sent in the 30 days up to the last of them: an email goes out before it bounces. While a run is sending, its readers count
             and count(*) * 100 >= 3 * (select coalesce(sum(s.sent + case s.stage when 'sending' then (select count(*) from jc_digest_run_readers q where q.run_id = s.id and q.state = 'ready') else 0 end), 0)
                                          from jc_digest_runs s where s.started_at between max(e.at) - interval '30 days' and max(e.at))) then
        perform jc_private.digest_hold('bounces');
      end if;
    exception when others then
      v_counted := false;
      raise warning 'jc_digest_mail: % not counted, error %', p_what, sqlstate;    -- the code only: a message could hold an address
    end;
  end if;
  return jsonb_build_object('changed', v_changed, 'counted', v_counted);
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
    || case when v_state = 'on' and p.let_in_at is null and jc_private.digest_limit(current_date) is not null and exists (select 1 from jc_digest_runs r where r.started_at > p.confirmed_at)
            then jsonb_build_object('queued', true) else '{}' end
    -- DIG-b3: a code was asked for: sending | sent | morning (+ date) | blocked | failed
    || case when p.code_ask_state is not null then jsonb_build_object('code', jc_private.digest_code_state(p)) else '{}' end;
end;
$$;

CREATE OR REPLACE FUNCTION public.jc_health(p_community text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_last timestamptz; v_active boolean; v_maint boolean; v_push boolean; v_digest boolean;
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
  -- DIG-b3: the owner is told of everything within a day, and the watch that does it is alive
  v_digest := not exists (select 1 from jc_digest_alarms where told_at is null and at <= now() - interval '24 hours')
              and exists (select 1 from cron.job where jobname = 'jc-digest-watch' and active)
              and exists (select 1 from jc_digest_watch where ran_at > now() - interval '1 hour');
  return jsonb_build_object(
    'ok', coalesce(v_active, false) and v_maint and v_push and v_digest and v_last is not null and v_last > now() - interval '3 hours',
    'cron_active', coalesce(v_active, false),
    'maintenance_ok', v_maint,
    'push_ok', v_push,
    'digest_ok', v_digest,
    'snapshot_age_minutes', floor(extract(epoch from now() - v_last) / 60));
end;
$function$;

-- ---------- 7. who may call what ----------
revoke execute on function jc_private.digest_alarm(text, timestamptz), jc_private.digest_alarms_untold(), jc_private.digest_alarms_given(jsonb), jc_private.digest_alarms_read(),
  jc_private.digest_key(), jc_private.digest_codes_over(), jc_private.digest_codes_stopped(), jc_private.digest_codes_full(), jc_private.digest_code_morning(text, timestamptz),
  jc_private.digest_code_state(jc_digest_prefs), jc_private.digest_code_clear(), jc_private.digest_askers(uuid, text), jc_private.digest_bounced_by(text), jc_private.digest_codes_resume(), jc_private.digest_codes_since(), jc_private.digest_code_barred(text), jc_private.digest_wake(), jc_private.digest_codes_sweep(), jc_private.digest_minute(),
  jc_private.digest_someone_due(text, date), jc_private.digest_watch(),
  public.jc_digest_refused(text), public.jc_digest_key(), public.jc_digest_code_ask(), public.jc_digest_code_take(), public.jc_digest_code_done(uuid, text, int)
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_code_ask() to authenticated;
grant execute on function public.jc_digest_refused(text), public.jc_digest_key(), public.jc_digest_code_take(), public.jc_digest_code_done(uuid, text, int) to service_role;

-- ---------- 8. schedules ----------
select cron.schedule('jc-email-send', '* * * * *', 'select jc_private.digest_minute()');
select cron.schedule('jc-digest-watch', '*/10 * * * *', 'select jc_private.digest_watch()');
