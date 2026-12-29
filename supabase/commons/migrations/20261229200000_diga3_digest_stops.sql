-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-a3 — digest email: the contacts Commons has at Resend and what must be deleted there; stopping everyone; what the owner must be told.
-- Contract docs/plans/DIG-a3-contract.md. Needs DIG-a1 (20261229130000).
-- NOTHING HERE CAN SEND: no web call, no Vault read, no cron job. The switch stays off everywhere, and EVERYONE STARTS HELD (section 5).
--
-- 1. jc_digest_contacts: Resend's id, and whose it is while their settings exist. "To delete" is never stored: it is worked out from the
--    settings each time (digest_contact_wanted). waiting_since is only for the order and the 3 days.
--    jc_digest_mail_events: ids of spam reports and bounces, 32 days (30 the count looks back, 2 for a message that comes late).
--    jc_digest_alarms: what the owner must be told (told_at empty = not told yet); a hold is an alarm with holds = true, open until lifted_at.
-- 2. For DIG-a4 and by hand, no API role: jc_private.digest_contact_save(person, id, when their address was read), digest_held(),
--    digest_hold(why), digest_resume(). BAD_ID, BAD_READ_AT: nothing stored.
--    Stop:   select jc_private.digest_hold('by_hand');      Go on:   select jc_private.digest_resume();
-- 3. service_role only: jc_digest_contacts_due(limit) → ids to delete, 100 at most. jc_digest_contacts_done([{"id", "result": deleted | not_found |
--    failed}]) and jc_digest_contacts_seen(ids Resend holds): how many rows went or came; BAD_RESULTS = nothing changed.
--    jc_digest_mail(id, address, 'reported' | 'bounced' | 'unsubscribed' | 'refused', when) → {"changed", "counted"}. counted false = the reader is
--    paused, but the message wasn't counted for everyone: the caller must let Resend send it again.
-- 4. jc_private.records_retention(): DIG-a1's body + step h.
-- Grants: service_role +4, anon and authenticated unchanged. Rollback: tests/sql/rollback/20261229200000_diga3_digest_stops.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
create table public.jc_digest_contacts (
  contact_id    text primary key check (contact_id ~ '^[A-Za-z0-9_-]{1,100}$'),              -- Resend's id; can't be an address
  user_id       uuid unique references public.jc_digest_prefs (user_id) on delete set null,  -- the settings go = the link to the person goes
  made_at       timestamptz not null default now(),                                          -- when the address in it was read
  waiting_since timestamptz,
  tries         int not null default 0,
  tried_at      timestamptz
);
alter table public.jc_digest_contacts enable row level security;
revoke all on table public.jc_digest_contacts from public, anon, authenticated, service_role;

create table public.jc_digest_mail_events (
  id   text not null check (id ~ '^[A-Za-z0-9_.:-]{1,200}$'),
  what text not null check (what in ('bounced', 'reported')),
  at   timestamptz not null,               -- the message's own date
  primary key (id, what)                   -- both kinds carry the email's id
);
alter table public.jc_digest_mail_events enable row level security;
revoke all on table public.jc_digest_mail_events from public, anon, authenticated, service_role;

create table public.jc_digest_alarms (
  id        bigint generated always as identity primary key,
  what      text not null check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck')),
  at        timestamptz not null default now(),
  holds     boolean not null default false,
  lifted_at timestamptz,                   -- a hold: lifted; 'stuck': nothing is stuck any more
  told_at   timestamptz,
  check (not holds or what not in ('report', 'stuck'))
);
-- one open hold, and one open 'stuck'
create unique index jc_digest_alarms_open on public.jc_digest_alarms (holds) where lifted_at is null and (holds or what = 'stuck');
alter table public.jc_digest_alarms enable row level security;
revoke all on table public.jc_digest_alarms from public, anon, authenticated, service_role;
revoke all on sequence public.jc_digest_alarms_id_seq from public, anon, authenticated, service_role;

-- ---------- 2. the rules ----------
create function jc_private.digest_contact_wanted(p_user uuid, p_made timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce((select c.digest_on and p.confirmed_at <= p_made and jc_private.digest_state(p_user) = 'on'
                     from jc_digest_prefs p join jc_communities c on c.id = p.community_id where p.user_id = p_user), false);
$$;

create function jc_private.digest_contacts_stamp() returns void
language sql security definer set search_path = public, pg_temp
as $$
  update jc_digest_contacts set waiting_since = now() where waiting_since is null and not jc_private.digest_contact_wanted(user_id, made_at);
  update jc_digest_contacts set waiting_since = null, tries = 0, tried_at = null
   where waiting_since is not null and jc_private.digest_contact_wanted(user_id, made_at);
$$;

-- the id is always kept: a reader who is gone by now leaves a contact without a person, and that is one to delete.
-- p_read_at: when the run read the reader's address, before it went to Resend. An address confirmed after that isn't the one in the contact
create function jc_private.digest_contact_save(p_user uuid, p_id text, p_read_at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid;
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{1,100}$' then raise exception 'BAD_ID'; end if;   -- here, not by the table: its error would repeat the value
  if p_read_at is null then raise exception 'BAD_READ_AT'; end if;
  select user_id into v_user from jc_digest_prefs where user_id = p_user for no key update;    -- two saves for one reader take turns
  update jc_digest_contacts set user_id = null, waiting_since = coalesce(waiting_since, now()) where user_id = v_user and contact_id <> p_id;
  insert into jc_digest_contacts as c (contact_id, user_id, made_at, waiting_since) values (p_id, v_user, least(p_read_at, now()), case when v_user is null then now() end)
  on conflict (contact_id) do update set user_id = excluded.user_id, made_at = excluded.made_at, waiting_since = null, tries = 0, tried_at = null
   where excluded.user_id is not null;                                                         -- a late id for nobody takes no one's contact
end;
$$;

create function jc_private.digest_held() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from jc_digest_alarms where holds and lifted_at is null); $$;

-- already held: no second hold, but the owner must know the cause before lifting. Reports each time, the others once per hold
create function jc_private.digest_hold(p_why text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_open bigint;
begin
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));
  select id into v_open from jc_digest_alarms where holds and lifted_at is null;
  if v_open is null then
    insert into jc_digest_alarms (what, holds, told_at) values (p_why, true, case when p_why = 'by_hand' then now() end);   -- they did it themselves
  elsif p_why is distinct from 'by_hand'
        and (p_why = 'reports' or not exists (select 1 from jc_digest_alarms where id >= v_open and what = p_why)) then
    insert into jc_digest_alarms (what) values (p_why);
  end if;
end;
$$;

-- false = nobody was held
create function jc_private.digest_resume() returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));
  update jc_digest_alarms set lifted_at = now() where holds and lifted_at is null;
  return found;
end;
$$;

-- ---------- 3. for the program that talks to Resend (service_role only) ----------
-- the longest waiting first, counted from the last try: contacts that keep failing can't hold up the rest
create function public.jc_digest_contacts_due(p_limit int) returns text[]
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.digest_contacts_stamp();
  return array(select contact_id from jc_digest_contacts
                where not jc_private.digest_contact_wanted(user_id, made_at) and (tried_at is null or tried_at <= now() - interval '10 minutes')
                order by coalesce(tried_at, waiting_since), made_at, contact_id
                limit least(greatest(coalesce(p_limit, 100), 1), 100));
end;
$$;

create function public.jc_digest_contacts_done(p_results jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if jsonb_typeof(p_results) is distinct from 'array' then raise exception 'BAD_RESULTS'; end if;
  if exists (select 1 from jsonb_array_elements(p_results) r
              where jsonb_typeof(r -> 'id') is distinct from 'string' or coalesce(r ->> 'result', '') not in ('deleted', 'not_found', 'failed')) then
    raise exception 'BAD_RESULTS';
  end if;
  -- only what is still to be deleted: a late or wrong answer can't remove a wanted contact
  update jc_digest_contacts c set tries = c.tries + 1, tried_at = now()
    from jsonb_array_elements(p_results) r
   where r ->> 'result' = 'failed' and c.contact_id = r ->> 'id' and not jc_private.digest_contact_wanted(c.user_id, c.made_at);
  delete from jc_digest_contacts c using jsonb_array_elements(p_results) r
   where r ->> 'result' <> 'failed' and c.contact_id = r ->> 'id' and not jc_private.digest_contact_wanted(c.user_id, c.made_at);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- every id Resend holds; one Commons doesn't know is a contact without a person. Only between runs: a contact made a moment ago isn't known yet
create function public.jc_digest_contacts_seen(p_ids text[]) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if p_ids is null or exists (select 1 from unnest(p_ids) x where x is null or x !~ '^[A-Za-z0-9_-]{1,100}$') then raise exception 'BAD_RESULTS'; end if;
  insert into jc_digest_contacts (contact_id, waiting_since) select distinct x, now() from unnest(p_ids) x on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

create function public.jc_digest_mail(p_id text, p_address text, p_what text, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_at timestamptz := least(p_at, now()); v_changed boolean; v_counted boolean := true;
begin
  if p_what = 'refused' then                                               -- Resend answered 401 or 403: nobody's message
    perform jc_private.digest_hold('refused');
    return jsonb_build_object('changed', false, 'counted', true);
  end if;
  v_changed := jc_digest_event(p_address, p_what, p_at);                   -- the reader first; BAD_EVENT comes from here
  if p_what in ('reported', 'bounced') then
    begin                                                                  -- an error in here is caught and the reader stays paused. Not a timeout: that undoes the pause
                                                                           -- too, the caller gets an error, and Resend sends the message again
      perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));   -- two at once count one after the other
      insert into jc_digest_mail_events (id, what, at) select p_id, p_what, v_at where v_at > now() - interval '32 days' on conflict do nothing;
      if found and p_what = 'reported' then
        if exists (select 1 from jc_digest_mail_events e where e.what = 'reported' and e.id <> p_id
                      and e.at between v_at - interval '30 days' and v_at + interval '30 days') then
          perform jc_private.digest_hold('reports');
        else
          insert into jc_digest_alarms (what) values ('report');
        end if;
      elsif found and exists (                                             -- any 30 days with this one and two others in it
          select 1 from jc_digest_mail_events f join jc_digest_mail_events e on e.what = 'bounced' and e.at between f.at and f.at + interval '30 days'
           where f.what = 'bounced' and f.at between v_at - interval '30 days' and v_at
           group by f.id having count(*) >= 3) then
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

revoke execute on function jc_private.digest_contact_wanted(uuid, timestamptz), jc_private.digest_contacts_stamp(),
  jc_private.digest_contact_save(uuid, text, timestamptz), jc_private.digest_held(), jc_private.digest_hold(text), jc_private.digest_resume(),
  public.jc_digest_contacts_due(int), public.jc_digest_contacts_done(jsonb), public.jc_digest_contacts_seen(text[]),
  public.jc_digest_mail(text, text, text, timestamptz)
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_contacts_due(int), public.jc_digest_contacts_done(jsonb), public.jc_digest_contacts_seen(text[]),
  public.jc_digest_mail(text, text, text, timestamptz) to service_role;

-- ---------- 4. clean-up: DIG-a1's body + step h ----------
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
  -- h. DIG-a3: contacts still at Resend after 3 days; ids of spam reports and bounces after 32 days; alarms over and told after 12 months
  begin                                                                                    -- DIG-a3
    perform jc_private.digest_contacts_stamp();
    -- 30 seconds less: this runs once a day, and a run a moment early must not wait for the next
    if exists (select 1 from jc_digest_contacts where waiting_since <= now() - interval '3 days' + interval '30 seconds') then
      insert into jc_digest_alarms (what) values ('stuck') on conflict do nothing;         -- one, however many contacts and days
    else
      update jc_digest_alarms set lifted_at = now() where what = 'stuck' and lifted_at is null;
    end if;
    delete from jc_digest_mail_events where at <= now() - interval '32 days';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_alarms where told_at is not null and (lifted_at is not null or not (holds or what = 'stuck'))
       and greatest(told_at, lifted_at) <= now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'digest_stops: ' || sqlerrm);
  end;                                                                                     -- DIG-a3
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;

-- ---------- 5. nobody gets anything until the owner lifts this by hand ----------
insert into public.jc_digest_alarms (what, holds, told_at) values ('by_hand', true, now());
