-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-a1 — digest email: the settings, confirming the address, stopping by link. Contract docs/plans/DIG-a1-contract.md. Needs NTF-c (20261228150000).
-- NOTHING HERE CAN SEND: no web call, no Vault read, no cron job; the switch is off everywhere; nobody can ask for a code (DIG-b adds that).
--
-- 1. jc_communities.digest_on: the switch. Set by hand only. jc_digest_prefs: one row per reader, no row = off; it holds the
--    UNTICKED sections, so a role or a section that comes later is in by itself. jc_digest_counts: no people in it.
--    jc_digest_asks: the last day's code requests.
-- 2. jc_private.digest_sections(person, community): every section, and whether this person is offered it.
--    jc_private.digest_state(person): off | waiting | on | bounced | reported | address (the account's address changed).
--    jc_private.digest_code_new(person): makes the 6-digit code; returns it with its address. Callable by no API role.
--    Trigger jc_users_digest_moved on auth.users: another address ends the confirmation.
-- 3. Members: jc_digest_get(), jc_digest_save(how, lang, unticked, known), jc_digest_confirm(code), jc_digest_off().
--    DIGEST_OFF, BAD_CHOICE, BAD_LANG, BAD_SECTION, NO_SECTIONS, NOT_MEMBER are raised; a wrong or finished code is an ANSWER
--    ({"error": "BAD_CODE", "left": n} | {"error": "CODE_OVER"}): raising would roll back the counted try.
-- 4. service_role only: jc_digest_link(code, 'stop' | 'weekly' | 'en' | 'ar'), jc_digest_event(address, 'unsubscribed' | 'bounced' | 'reported', when);
--    'bounced' = a permanent bounce or an address Resend blocks.
-- 5. jc_private.records_retention(): PN's body + step g.
-- Grants: authenticated +4, service_role +2, anon unchanged. Rollback: tests/sql/rollback/20261229130000_diga1_digest_settings.down.sql

set local lock_timeout = '5s';

-- ---------- 0. the trigger first: if the accounts table is busy, this gives up before it holds the communities ----------
-- the account's address changed: the confirmation is over for good, also if the old address comes back, and the
-- links in emails to the old one stop working
create function jc_private.digest_moved() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_digest_prefs set link_code = encode(extensions.gen_random_bytes(16), 'hex'),
                             confirmed_fp = case when confirmed_fp is not null then repeat('0', 64) end,
                             code_hash = null, code_fp = null, code_at = null, code_tries = 0
   where user_id = new.id;
  return null;
end;
$$;
create trigger jc_users_digest_moved after update of email on auth.users
  for each row when (lower(new.email) is distinct from lower(old.email)) execute function jc_private.digest_moved();

-- ---------- 1. tables ----------
alter table public.jc_communities add column digest_on boolean not null default false;

create table public.jc_digest_prefs (
  user_id      uuid primary key,
  community_id text not null,
  how          text not null check (how in ('daily', 'weekly')),
  lang         text not null check (lang in ('en', 'ar')),
  unticked     text[] not null default '{}',
  link_code    text not null unique check (link_code ~ '^[0-9a-f]{32}$'),   -- for the links in the email, which work signed out
  turned_on_at timestamptz not null default now(),
  confirmed_at timestamptz,
  confirmed_fp text,                       -- fingerprint of the confirmed address
  paused       text check (paused in ('bounced', 'reported')),
  code_hash    text,
  code_fp      text,                       -- fingerprint of the address the code was made for
  code_at      timestamptz,
  code_tries   int not null default 0,
  foreign key (user_id, community_id) references public.jc_accounts (user_id, community_id) on delete cascade,
  check ((confirmed_at is null) = (confirmed_fp is null)),
  check ((code_hash is null) = (code_fp is null) and (code_hash is null) = (code_at is null))
);
alter table public.jc_digest_prefs enable row level security;
revoke all on table public.jc_digest_prefs from public, anon, authenticated, service_role;

create table public.jc_digest_counts (
  community_id text not null references public.jc_communities (id) on delete cascade,
  day          date not null,
  what         text not null check (what in ('confirmed', 'stopped', 'bounced', 'reported')),
  n            int not null default 1,
  primary key (community_id, day, what)
);
alter table public.jc_digest_counts enable row level security;
revoke all on table public.jc_digest_counts from public, anon, authenticated, service_role;

-- when a code was asked for in the last 24 hours, per person and per address. No key to the account: deleting it and signing
-- up again with the same address must not start the limit again
create table public.jc_digest_asks (
  who      text primary key,               -- fingerprint of the account, or of the address
  asked_at timestamptz[] not null
);
alter table public.jc_digest_asks enable row level security;
revoke all on table public.jc_digest_asks from public, anon, authenticated, service_role;

-- ---------- 2. the rules ----------
create function jc_private.digest_sections(p_user uuid, p_comm text) returns table (key text, sort int, offered boolean)
language sql stable security definer set search_path = public, pg_temp
as $$
  select s.key, s.sort, case s.key
           when 'cats' then jc_private.push_section_on(c.modules, s.key, 'cats') and jc_private.push_has_role(p_user, p_comm, 'cats_vol')
           -- whoever can open one of the lists it counts; push_has_role lets a community admin through each time
           when 'admins' then jc_private.push_has_role(p_user, p_comm, 'community')
             or (jc_private.push_section_on(c.modules, s.key, 'events') and jc_private.push_has_role(p_user, p_comm, 'events'))
             or (jc_private.push_section_on(c.modules, 'admin_reports', s.key) and jc_private.push_has_role(p_user, p_comm, 'marketplace'))
           else jc_private.push_section_on(c.modules, s.key, s.key) end
    from jc_communities c
    cross join (values ('home', 1), ('events', 2), ('bookings', 3), ('pets', 4), ('marketplace', 5), ('borrow', 6),
                       ('cats', 7), ('admins', 8)) s(key, sort)
   where c.id = p_comm;
$$;

-- one address of one person; null for no address
create function jc_private.digest_fp(p_user uuid, p_email text) returns text
language sql stable security definer set search_path = public, pg_temp
as $$ select encode(sha256(convert_to(p_user::text || ':' || lower(p_email), 'UTF8')), 'hex') $$;

create function jc_private.digest_state(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce((
    select case when p.paused is not null then p.paused
                when p.confirmed_at is null then 'waiting'
                when p.confirmed_fp is distinct from jc_private.digest_fp(u.id, u.email) then 'address'
                else 'on' end
      from jc_digest_prefs p join auth.users u on u.id = p.user_id where p.user_id = p_user), 'off');
$$;

create function jc_private.digest_count(p_comm text, p_what text) returns void
language sql security definer set search_path = public, pg_temp
as $$
  insert into jc_digest_counts as c (community_id, day, what) values (p_comm, jc_private.metrics_day(p_comm, now()), p_what)
  on conflict (community_id, day, what) do update set n = c.n + 1;
$$;

-- off = the row is gone. Only a digest that had been confirmed counts as stopped.
create function jc_private.digest_stop(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record;
begin
  delete from jc_digest_prefs where user_id = p_user returning community_id, confirmed_at into r;
  if r.confirmed_at is not null then perform jc_private.digest_count(r.community_id, 'stopped'); end if;
end;
$$;

-- the code, and the one address it may be sent to
create function jc_private.digest_code_new(p_user uuid, out o_code text, out o_email text)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_who text; v_n int;
begin
  select u.email into o_email
    from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on join auth.users u on u.id = p.user_id
   where p.user_id = p_user and u.email <> '' for update of p;
  if o_email is null then raise exception 'DIGEST_OFF'; end if;         -- switched off, nothing chosen, or no address
  -- at most 3 in any 24 hours. Not jc_rate_take: it counts from the first one, which lets 5 through around the 24th hour
  foreach v_who in array array[p_user::text, lower(o_email)] loop
    insert into jc_digest_asks as a (who, asked_at) values (encode(sha256(convert_to(v_who, 'UTF8')), 'hex'), array[now()])
    on conflict (who) do update set asked_at = array(select t from unnest(a.asked_at) t where t > now() - interval '24 hours' order by t) || now()
    returning cardinality(asked_at) into v_n;
    if v_n > 3 then raise exception 'RATE_LIMITED'; end if;
  end loop;
  o_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update jc_digest_prefs set code_hash = extensions.crypt(o_code, extensions.gen_salt('bf', 8)), code_fp = jc_private.digest_fp(p_user, o_email),
                             code_at = now(), code_tries = 0
   where user_id = p_user;
end;
$$;

-- ---------- 3. members ----------
create function public.jc_digest_get() returns jsonb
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
                   from jc_private.digest_sections(v_user, v_comm) s where s.offered));
end;
$$;

-- p_known = every section the calling page can show: an unticked one it doesn't know, or that isn't offered now, stays unticked
create function public.jc_digest_save(p_how text, p_lang text, p_unticked text[], p_known text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_all text[]; v_offered text[]; v_unticked text[];
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  if not (select digest_on from jc_communities where id = v_comm) then raise exception 'DIGEST_OFF'; end if;
  if p_how is null or p_how not in ('daily', 'weekly') then raise exception 'BAD_CHOICE'; end if;
  if p_lang is null or p_lang not in ('en', 'ar') then raise exception 'BAD_LANG'; end if;
  select array_agg(s.key order by s.sort), array_agg(s.key) filter (where s.offered) into v_all, v_offered from jc_private.digest_sections(v_user, v_comm) s;
  if p_unticked is null or coalesce(cardinality(p_known), 0) = 0 or array_position(p_unticked, null) is not null
     or array_position(p_known, null) is not null or not (p_known <@ v_all) or not (p_unticked <@ p_known) then
    raise exception 'BAD_SECTION';
  end if;
  -- one statement: what is kept is read from the row being written, so two saves at once can't lose a tick
  insert into jc_digest_prefs as p (user_id, community_id, how, lang, unticked, link_code)
  values (v_user, v_comm, p_how, p_lang, array(select x from unnest(v_all) x where x = any (p_unticked)),
          encode(extensions.gen_random_bytes(16), 'hex'))
  on conflict (user_id) do update
     set how = excluded.how, lang = excluded.lang,
         unticked = array(select x from unnest(v_all) x
                           where x = any (excluded.unticked)
                              or (x = any (p.unticked) and not (x = any (p_known) and x = any (v_offered))))
  returning p.unticked into v_unticked;
  if not exists (select 1 from jc_private.digest_sections(v_user, v_comm) s where s.offered and not (s.key = any (v_unticked))) then
    raise exception 'NO_SECTIONS';
  end if;
  return jc_digest_get();
end;
$$;

create function public.jc_digest_confirm(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; p jc_digest_prefs;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  if not (select digest_on from jc_communities where id = v_comm) then raise exception 'DIGEST_OFF'; end if;
  select * into p from jc_digest_prefs where user_id = v_user for update;
  if p.code_hash is null or p.code_at <= now() - interval '24 hours' or p.code_tries >= 5
     or p.code_fp is distinct from (select jc_private.digest_fp(u.id, u.email) from auth.users u where u.id = v_user) then
    return jsonb_build_object('error', 'CODE_OVER');
  end if;
  if p.code_hash <> extensions.crypt(coalesce(jc_norm(p_code), ''), p.code_hash) then
    update jc_digest_prefs set code_tries = code_tries + 1 where user_id = v_user;
    return jsonb_build_object('error', 'BAD_CODE', 'left', 4 - p.code_tries);
  end if;
  update jc_digest_prefs set confirmed_at = now(), confirmed_fp = code_fp, paused = null,
                             code_hash = null, code_fp = null, code_at = null, code_tries = 0
   where user_id = v_user;
  perform jc_private.digest_count(v_comm, 'confirmed');
  return jc_digest_get();
end;
$$;

-- no switch check: stopping is always allowed
create function public.jc_digest_off() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid;
begin
  select o_user into v_user from jc_me();
  perform jc_private.digest_stop(v_user);
  return jc_digest_get();
end;
$$;

-- ---------- 4. the links in the email, and what Resend reports (service_role only) ----------
create function public.jc_digest_link(p_code text, p_action text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs;
begin
  -- never 'daily': a forwarded email must not be able to cause more email
  if p_action is null or p_action not in ('stop', 'weekly', 'en', 'ar') then raise exception 'BAD_ACTION'; end if;
  update jc_digest_prefs set how = case when p_action = 'weekly' then 'weekly' else how end,
                             lang = case when p_action in ('en', 'ar') then p_action else lang end
   where link_code = p_code returning * into p;
  if not found then return jsonb_build_object('ok', false); end if;
  if p_action = 'stop' then perform jc_private.digest_stop(p.user_id); end if;
  return jsonb_build_object('ok', true, 'how', case when p_action = 'stop' then 'off' else p.how end, 'lang', p.lang);
end;
$$;

-- true = something changed
create function public.jc_digest_event(p_address text, p_what text, p_at timestamptz) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs;
begin
  if p_at is null or p_what is null or p_what not in ('unsubscribed', 'bounced', 'reported') then raise exception 'BAD_EVENT'; end if;
  select d.* into p from jc_digest_prefs d join auth.users u on u.id = d.user_id
   where lower(u.email) = lower(btrim(p_address))
     and jc_private.digest_fp(u.id, u.email) in (d.confirmed_fp, d.code_fp)        -- the digest, or the code, went there
     and p_at >= greatest(d.turned_on_at, d.confirmed_at)                          -- an older message can't undo a newer choice
     for update of d;
  -- the same one again; a bounce after a spam report changes nothing either
  if not found or p.paused = p_what or (p_what = 'bounced' and p.paused is not null) then return false; end if;
  if p_what = 'unsubscribed' then
    perform jc_private.digest_stop(p.user_id);
  else
    update jc_digest_prefs set paused = p_what where user_id = p.user_id;
    perform jc_private.digest_count(p.community_id, p_what);
  end if;
  return true;
end;
$$;

revoke execute on function jc_private.digest_sections(uuid, text), jc_private.digest_fp(uuid, text), jc_private.digest_state(uuid),
  jc_private.digest_count(text, text), jc_private.digest_stop(uuid), jc_private.digest_code_new(uuid), jc_private.digest_moved(),
  public.jc_digest_get(), public.jc_digest_save(text, text, text[], text[]), public.jc_digest_confirm(text), public.jc_digest_off(),
  public.jc_digest_link(text, text), public.jc_digest_event(text, text, timestamptz)
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_get(), public.jc_digest_save(text, text, text[], text[]), public.jc_digest_confirm(text),
  public.jc_digest_off() to authenticated;
grant execute on function public.jc_digest_link(text, text), public.jc_digest_event(text, text, timestamptz) to service_role;

-- ---------- 5. clean-up: PN's body + step g ----------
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
  -- f. PN: parcel alerts after 7 days; one that is closed goes after a day (it only still counts towards the daily limit)
  begin                                                                                    -- PN
    delete from jc_parcel_alerts where created_at <= now() - interval '7 days'             -- PN
        or (closed_at is not null and created_at <= now() - interval '24 hours');          -- PN
    get diagnostics m = row_count; n := n + m;                                             -- PN
  exception when others then v_err := concat_ws('; ', v_err, 'parcels: ' || sqlerrm);      -- PN
  end;                                                                                     -- PN
  -- g. DIG-a1: a digest choice never confirmed after 7 days, a code after 24 hours, counts after 90 days
  begin                                                                                    -- DIG-a1
    delete from jc_digest_prefs where confirmed_at is null and turned_on_at <= now() - interval '7 days';
    get diagnostics m = row_count; n := n + m;
    update jc_digest_prefs set code_hash = null, code_fp = null, code_at = null, code_tries = 0
     where code_at <= now() - interval '24 hours';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_asks where asked_at[cardinality(asked_at)] <= now() - interval '24 hours';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_counts where day < current_date - 90;
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'digest: ' || sqlerrm);
  end;                                                                                     -- DIG-a1
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;
