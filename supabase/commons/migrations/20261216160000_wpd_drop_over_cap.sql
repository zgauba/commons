-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- WP-d follow-up: event_todo no longer fires for over_cap (Zeeshan 2026-12-16, "Approve, drop over_cap": over_cap is
-- the household invite-over-member-limit notice, which Events organizers can't open). Contract docs/plans/WP-d-contract.md
-- row 4 (Re-agreed). Needs 20261216150000_wpd_event_pushes.
--
-- jc_private.push_notices_trg(): body rebuilt from the live definition; changes marked "WP-d b":
--   - the kind list is event_ended / autoclose_failed only;
--   - the over_cap 6-hour throttle (security review M1) is removed: with over_cap gone it can never run (dead code).
-- Same signature, owner, search_path and grants (revoked from every API role in 20261216150000; CREATE OR REPLACE
-- keeps them). No other object changes.
-- Rollback: re-run section 5 of 20261216150000_wpd_event_pushes.sql (its CREATE as CREATE OR REPLACE);
--   delete from supabase_migrations.schema_migrations where version = '20261216160000'.

CREATE OR REPLACE FUNCTION jc_private.push_notices_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_due timestamptz; v_exp timestamptz := now() + interval '24 hours';
begin
  if new.kind not in ('event_ended', 'autoclose_failed')                    -- WP-d b: over_cap dropped
     or not coalesce((select (c.modules -> 'events' ->> 'enabled')::boolean from jc_communities c
                       where c.id = new.community_id), false) then
    return null;
  end if;
  begin
    v_due := jc_private.push_due_at(new.community_id, now() + interval '10 minutes');
    if v_exp > v_due then
      perform jc_private.push_enqueue(a.user_id, new.community_id, 'event_todo', '', v_due, v_exp)
         from jc_accounts a join jc_push_prefs p on p.user_id = a.user_id
        where a.community_id = new.community_id and 'event_todo' = any (p.kinds)
          and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
          and jc_private.push_is_events_admin(a.user_id, new.community_id)
        order by a.user_id;
    end if;
  exception when others then
    perform jc_private.push_fail(new.community_id, 'event_todo',
                                 case when new.detail ->> 'event_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                                      then (new.detail ->> 'event_id')::uuid end,
                                 new.detail ->> 'title', sqlstate);
  end;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, 'event_todo', null, null, sqlstate);
  return null;
end;
$function$;
