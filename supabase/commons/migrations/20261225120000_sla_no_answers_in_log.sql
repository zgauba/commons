-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- SLA — the activity log says that a home signed up, never what it answered (contract docs/plans/SLA-contract.md;
-- Zeeshan 2026-12-25: "Agree" to "Stop saving answers there and blank those six").
--
-- 1. One body replaced: jc_event_signup(uuid, jsonb). Its jc_state_log row carries '"in"' instead of the household's whole
--    answer set. Signature (frozen), language, volatility, security definer, search_path and grants unchanged.
-- 2. The answers already in jc_state_log are overwritten with the same '"in"'. Rows, times, accounts and events stay.
-- The main copy (jc_event_entries) and its clean-up, 30 days after the event closes, are not touched.
--
-- BASE: the live body on 2026-12-25, md5(pg_get_functiondef('public.jc_event_signup(uuid,jsonb)'::regprocedure)) =
-- cb80ac503d05ac767dd5452125373f2a (the one in 20261107090000_r2b_1_organizer_acts.sql). Re-read it just before the
-- apply; a different md5 means someone changed the function since: stop and rebase this file.
--
-- ROLLBACK, the function only: re-create the base body, then delete this version's row from
-- supabase_migrations.schema_migrations. From the repo root this prints the exact statement (rehearsed: the md5 is the
-- base one again); grants survive the replace:
--   sed -n '/^CREATE OR REPLACE FUNCTION public.jc_event_signup(/,/^\$function\$;/p' \
--     supabase/commons/migrations/20261107090000_r2b_1_organizer_acts.sql
-- The base body logs answers again: after a rollback, re-apply this file (both parts) as soon as possible.
-- NOT REVERSIBLE: the blanked answers. They can't be brought back from this database (that is the point); until its event
-- is cleaned up, each household's current answers are still in jc_event_entries. Nightly backups made before the apply
-- keep the old log values until they rotate out (14 newest kept).
--
-- AFTER THE APPLY: a sign-up that was already running at that moment can still finish on the old body. Count again a few
-- minutes later; if it isn't 0, run the update below once more:
--   select count(*) from jc_state_log where field = 'signup' and value is distinct from '"in"'::jsonb;

CREATE OR REPLACE FUNCTION public.jc_event_signup(p_event uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; ev public.jc_events%rowtype;
        v_clean jsonb; v_note text; v_entry uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'events');
  perform jc_home_hold(v_user, v_home);
  -- FOR SHARE: serializes against jc_event_close's FOR UPDATE, so no signup lands mid-close
  select * into ev from jc_events
   where id = p_event and community_id = v_comm and status <> 'draft' for share;
  if ev.id is null then raise exception 'NOT_FOUND'; end if;
  if ev.status <> 'live' or not ev.signups_open then raise exception 'SIGNUPS_CLOSED'; end if;
  -- R2a (D2): an event that has ended takes no more sign-ups (computed: moving the end time reopens)
  if jc_private.event_ends(ev.starts_at, ev.ends_at) < now() then raise exception 'SIGNUPS_CLOSED'; end if;
  -- T5.2: a home is on the map by its pin, so it needs one to join (the screen turns
  -- NO_PIN into "pin your home" and back). An organizer's event-only pin counts.
  if ev.kind = 'homes'                                                          -- T5.2 3b: the venue is the pin
     and not exists (select 1 from jc_homes where id = v_home and lat is not null)
     and not exists (select 1 from jc_event_entries
                      where event_id = ev.id and home_id = v_home and status = 'in' and event_lat is not null) then
    raise exception 'NO_PIN';
  end if;
  -- T5.2 3b: capacity counts households. Sign-ups to one event queue on a transaction lock so
  -- two last-place sign-ups can't both see a free place (each count runs after the other commits).
  -- Updating an existing sign-up never counts as a new place.
  if ev.capacity is not null then
    perform pg_advisory_xact_lock(hashtextextended('jc_event_capacity:' || ev.id::text, 0));
    -- both checks AFTER the lock: a second member of the same home, a moment behind, is an update
    if not exists (select 1 from jc_event_entries where event_id = ev.id and home_id = v_home and status = 'in')
       and (select count(*) from jc_event_entries where event_id = ev.id and status = 'in') >= ev.capacity then
      raise exception 'FULL';
    end if;
  end if;

  v_clean := jc_payload_check(ev.payload_schema, p_payload);
  v_note := jc_clean_text(p_payload ->> 'note');
  if char_length(v_note) > 280 then raise exception 'BAD_PAYLOAD'; end if;

  insert into jc_event_entries (event_id, community_id, home_id, payload, note, updated_by)
  values (ev.id, v_comm, v_home, v_clean, v_note, v_user)
  on conflict (event_id, home_id) do update
    set payload = excluded.payload, note = excluded.note, status = 'in',
        -- coming back after a withdrawal starts fresh on the event-day state
        live_state   = case when jc_event_entries.status = 'withdrawn' then 'active' else jc_event_entries.live_state end,
        supply_level = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.supply_level end,
        reports_locked_until = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.reports_locked_until end,
        -- T5.2: an organizer's event-only pin doesn't come back with a re-join
        event_lat    = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.event_lat end,
        event_lng    = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.event_lng end,
        -- T5.2 3b: nor does a spot (withdraw already frees it; belt and braces)
        spot         = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.spot end,
        -- R2b-1: a re-join is the household's own sign-up again — no "adjusted" / "removed" line carries over
        org_adjusted_at = case when jc_event_entries.status = 'withdrawn' then null else jc_event_entries.org_adjusted_at end,
        org_withdrawn_at = null,
        updated_at = now(), updated_by = excluded.updated_by
  returning id into v_entry;
  -- SLA: that the home is in, never its answers (they live in jc_event_entries only, which is cleaned up)
  perform jc_log(v_comm, ev.id, v_entry, 'signup', '"in"');
  return jc_event_get(ev.id);
end;
$function$;

-- the copies already in the log (after the replace, so nothing new is added behind it)
update public.jc_state_log set value = '"in"'
 where field = 'signup' and value is distinct from '"in"'::jsonb;
