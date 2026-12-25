-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- TAP — typed answers stay with the household and the organizers (contract docs/plans/TAP-contract.md; Zeeshan
-- 2026-12-25: "Agree" to "stop sending it. You still see your own, and organizers still get it in their download").
--
-- One body replaced: jc_event_get(uuid). entries[].payload keeps only the keys that the event's payload_schema lists as
-- type 'enum' or 'bool' (the list jc_event_snapshot uses). Signature, language, volatility, security definer,
-- search_path and grants unchanged; the frozen jc_event_signup returns jc_event_get and is not touched. Payload stays an
-- object with the same key names, so a cached older page works as before. No table or data change.
--
-- BASE: the live body on 2026-12-25, md5(pg_get_functiondef('public.jc_event_get(uuid)'::regprocedure)) =
-- 8c99c989f22389f17136e6b757833305 (the one in 20261111160000_hh_remove_home_hiding.sql). Re-read it just before the
-- apply; a different md5 means someone changed the function since: stop and rebase this file.
--
-- ROLLBACK: re-create the base body, then delete this version's row from supabase_migrations.schema_migrations. From the
-- repo root this prints the exact statement (rehearsed: the md5 is the base one again); grants survive the replace:
--   sed -n '/^CREATE OR REPLACE FUNCTION public.jc_event_get(/,/^\$function\$;/p' \
--     supabase/commons/migrations/20261111160000_hh_remove_home_hiding.sql

CREATE OR REPLACE FUNCTION public.jc_event_get(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; ev public.jc_events%rowtype; v_mine jsonb;
        v_in int;                                                                -- T5.2 3b
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'events');
  select * into ev from jc_events
   where id = p_event and community_id = v_comm and status in ('live', 'archived');
  if ev.id is null then raise exception 'NOT_FOUND'; end if;

  select jsonb_build_object(
           'id', en.id, 'status', en.status, 'payload', en.payload, 'note', en.note,
           'live_state', en.live_state, 'supply_level', en.supply_level, 'org_note', en.org_note,
           'hidden', en.hidden, 'reports_locked_until', en.reports_locked_until,
           'spot', en.spot,                                                      -- T5.2 3b
           -- R2b-1: an organizer changed / removed this sign-up (when, never who) — live events only: an archived
           -- event's row may belong to the family before a move-in (vacate keeps history) (security review L1)
           'org_adjusted_at', case when ev.status = 'live' then en.org_adjusted_at end,
           'org_withdrawn_at', case when ev.status = 'live' then en.org_withdrawn_at end,
           'reports_open', (select count(*) from jc_entry_reports r
                             where r.entry_id = en.id and r.cleared_at is null))
    into v_mine
    from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home;

  -- T5.2 3b: households in (all of them — a hidden sign-up still holds its place)
  select count(*) into v_in from jc_event_entries where event_id = ev.id and status = 'in';

  return jsonb_build_object(
    'event', jsonb_build_object(
      'id', ev.id, 'slug', ev.slug, 'title_en', ev.title_en, 'title_ar', ev.title_ar,
      'description_en', ev.description_en, 'description_ar', ev.description_ar,
      'starts_at', ev.starts_at, 'ends_at', ev.ends_at, 'status', ev.status,
      'signups_open', ev.signups_open, 'coming_soon', ev.coming_soon,               -- T5.4
      -- R2a (D2)
      'ends_effective', jc_private.event_ends(ev.starts_at, ev.ends_at),
      'ended', coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) < now(), false),
      'features', ev.features, 'theme', ev.theme,
      'payload_schema', ev.payload_schema, 'safety', ev.safety,
      -- T5.2 3b
      'kind', ev.kind, 'look', ev.look, 'venue_name_en', ev.venue_name_en,
      'venue_name_ar', ev.venue_name_ar, 'venue_lat', ev.venue_lat, 'venue_lng', ev.venue_lng,
      'capacity', ev.capacity, 'spots', ev.spots, 'households_in', v_in,
      'places_left', case when ev.capacity is not null then greatest(ev.capacity - v_in, 0) end),
    'mine', v_mine,
    'stats', case when ev.status = 'archived'
                  then (select st.snapshot from jc_event_stats st where st.event_id = ev.id) end,
    -- T5.2 3b: a one-place event shows HOW MANY are coming (households_in), never WHICH homes
    'entries', case when ev.status = 'live' and ev.kind = 'homes' then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', en.id, 'mine', en.home_id = v_home,
               'village', h.village_key, 'type', h.home_type, 'building', h.building,
               'number', h.number_raw,
               -- T5.2: an organizer's event-only pin wins over the home's own pin
               'lat', coalesce(en.event_lat, h.lat),
               'lng', case when en.event_lat is not null then en.event_lng else h.lng end,
               'event_pin', en.event_lat is not null,
               -- TAP: neighbours get the pick-one and yes/no answers only (allow-list: a typed answer, or a question the
               -- event no longer lists, is never sent); the household's own answers are complete in 'mine'
               'payload', coalesce((select jsonb_object_agg(a.key, a.value) from jsonb_each(en.payload) a
                                     where ev.payload_schema -> 'fields' -> a.key ->> 'type' in ('enum', 'bool')), '{}'::jsonb),
               'note', en.note,
               'live_state', en.live_state, 'supply_level', en.supply_level,
               'reported_out', coalesce((ev.features ->> 'crowd_reports')::boolean, false)
                               and en.live_state <> 'done'
                               and (select count(*) from jc_entry_reports r
                                     where r.entry_id = en.id and r.cleared_at is null) >= 3)
             order by h.village_key, h.building_norm, h.number_norm)
        from jc_event_entries en join jc_homes h on h.id = en.home_id
       where en.event_id = ev.id and en.status = 'in'
         -- organizer-hidden entries: visible to their own household only (HH: no hidden homes any more)
         and (not en.hidden or en.home_id = v_home)), '[]'::jsonb)
      when ev.status = 'live' then '[]'::jsonb end);
end;
$function$;
