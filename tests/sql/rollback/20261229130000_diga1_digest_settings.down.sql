-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261229130000_diga1_digest_settings.sql (DIG-a1). Run in one transaction. The clean-up goes back to PN's body; every digest
-- choice, code and count is dropped. Anything later that uses them (DIG-a2, DIG-a3, DIG-b, DIG-c) goes back first.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261229130000';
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
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;

drop function public.jc_digest_get(), public.jc_digest_save(text, text, text[], text[]), public.jc_digest_confirm(text), public.jc_digest_off(),
  public.jc_digest_link(text, text), public.jc_digest_event(text, text, timestamptz), jc_private.digest_code_new(uuid),
  jc_private.digest_stop(uuid), jc_private.digest_count(text, text), jc_private.digest_state(uuid), jc_private.digest_fp(uuid, text),
  jc_private.digest_sections(uuid, text);
drop table public.jc_digest_prefs, public.jc_digest_counts;
alter table public.jc_communities drop column digest_on;

delete from public.jc_rate where bucket like 'digest\_code\_%';
alter table public.jc_rate drop constraint jc_rate_bucket_check;
alter table public.jc_rate add constraint jc_rate_bucket_check
  check (bucket in ('join', 'admin_unlock', 'feedback', 'pet_archive', 'sighting_hide', 'pet_care_add', 'cat_log',
                    'pet_missing', 'admin_find', 'admin_give', 'push_subscribe', 'push_test',
                    'join_source'));
