-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261229230000_diga4_digest_run.sql (DIG-a4). Run in one transaction. The settings answer, DIG-a3's messages and the clean-up go back
-- to their bodies of before; own days, places, runs and the numbers of what was sent are dropped. Anything later that uses them (DIG-b, DIG-c) goes back first.
-- BEFORE running it: with a run under way, stop the sender and empty the sections of these contacts at Resend, because afterwards Commons no longer
-- knows which ones hold any:
--   select contact_id from public.jc_digest_run_readers where holds;
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261229230000';
set local lock_timeout = '5s';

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
                   from jc_private.digest_sections(v_user, v_comm) s where s.offered));
end;
$$;

create or replace function public.jc_digest_mail(p_id text, p_address text, p_what text, p_at timestamptz) returns jsonb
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

drop trigger jc_digest_prefs_day on public.jc_digest_prefs;
drop function public.jc_digest_run_start(), public.jc_digest_run_give(bigint, int), public.jc_digest_run_answers(bigint, jsonb), public.jc_digest_run_check(bigint),
  public.jc_digest_run_result(bigint, text, text, text), public.jc_digest_run_emptied(bigint, jsonb),
  jc_private.digest_day_give(), jc_private.digest_limit(date), jc_private.digest_let_in(date), jc_private.digest_due(text, date), jc_private.digest_run_why(text, date),
  jc_private.digest_run_still(uuid, text), jc_private.digest_run_count(bigint, text, text, int);
drop table public.jc_digest_run_readers, public.jc_digest_runs;

drop index public.jc_digest_alarms_run;
delete from public.jc_digest_alarms where what = 'run';
alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck')),
                                    add constraint jc_digest_alarms_check check (not holds or what not in ('report', 'stuck'));
delete from public.jc_digest_counts where what in ('sent', 'failed');
alter table public.jc_digest_counts drop constraint jc_digest_counts_what_check;
alter table public.jc_digest_counts add constraint jc_digest_counts_what_check check (what in ('confirmed', 'stopped', 'bounced', 'reported'));
alter table public.jc_digest_prefs drop column weekly_day, drop column weekly_on, drop column daily_at, drop column let_in_at, drop column let_in_how;
