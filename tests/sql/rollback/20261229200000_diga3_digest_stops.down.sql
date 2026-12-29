-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261229200000_diga3_digest_stops.sql (DIG-a3). Run in one transaction. The clean-up goes back to DIG-a1's body; the contacts,
-- message ids, alarms and the hold are dropped. Anything later that uses them (DIG-a4, DIG-b, DIG-c) goes back first.
-- BEFORE running it: every contact still listed must be deleted at Resend, because afterwards Commons no longer knows their ids:
--   select contact_id from public.jc_digest_contacts;
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261229200000';
set local lock_timeout = '5s';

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

drop function public.jc_digest_mail(text, text, text, timestamptz), public.jc_digest_contacts_due(int), public.jc_digest_contacts_done(jsonb),
  public.jc_digest_contacts_seen(text[]), jc_private.digest_contact_save(uuid, text, timestamptz), jc_private.digest_contacts_stamp(),
  jc_private.digest_contact_wanted(uuid, timestamptz), jc_private.digest_hold(text), jc_private.digest_resume(), jc_private.digest_held();
drop table public.jc_digest_contacts, public.jc_digest_mail_events, public.jc_digest_alarms;
