-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- RCN-a — re-consent state for existing members (contract docs/plans/RCN-contract.md rows 1-6; plan RCN-plan.md;
-- ROADMAP R8, B5 option A, Zeeshan 2026-12-23). Rehearsed in a rolled-back transaction in lane RCN (2026-12-23);
-- applied only at integration, after the live jc_me_get body is re-read and still matches the base below.
--
-- 1. jc_private.consent_state(user) (new, private): the member's Privacy Policy + Terms (`join` kind) state as
--      {"needed": bool, "version": text, "upcoming": null | {"version": text, "published": date}}
--    * needed   = not jc_private.consent_current(user, 'join'): the B5 rule (holds the version in force, or a newer
--                 listed one), called, never copied. A member with no record at all is "needed" like one holding an
--                 old version.
--    * version  = the newest LISTED `join` version (in force or not): the one the page records. Recording it always
--                 satisfies "needed" (a newer listed version counts). A page whose JC_CNS_VERSION differs is stale and
--                 shows the update banner (RCN-b), so list a row and ship the app's new constant together.
--    * upcoming = that newest listed version while it is not yet in force (published > today) and the member does
--                 not already hold it or a newer one; else null. Shown as a non-blocking notice on the Commons home.
--    * "today" is the UTC date: the function pins TimeZone = UTC, as consent_current does (B5).
--    Only the `join` kind is re-asked; `home_location` stays asked at home claim / invite accept (CGT gate).
-- 2. jc_me_get(): BODY ONLY, one key added at the end: 'consent', jc_private.consent_state(v_user). Same signature
--    (() → jsonb), language, security definer, search_path, volatility; CREATE OR REPLACE keeps its grants
--    (postgres, service_role, authenticated). Every other key is byte-for-byte the live body read 2026-12-23
--    12:26 UTC (md5 of pg_get_functiondef = 626b6af655366ff94b59bd848942de58). Not a signup-class RPC.
--    Old pages ignore the new key, so this can be applied before RCN-b.
--
-- CHECKLIST for every FUTURE jc_legal_versions row (Decided, RCN contract; Terms §17, Privacy Policy §12):
--   [ ] The change matters to members. A typo or wording fix changes "Last updated" on the page but gets NO row.
--   [ ] published is at least 14 days after the day the migration is applied (members are told in the app from the
--       day the row is listed: the `upcoming` notice above).
--   [ ] The app's JC_CNS_VERSION moves to the new version in the same release (else every member asked sees the
--       update banner instead of the Agree button), and its "What's new" text is added (strings/cns.js, per version).
--   [ ] A listed row counts for its holders at once, whatever its date (B5): never list a version you do not mean to
--       bring into force.
--   [ ] The text behind a version is FROZEN once its row is listed (members may agree to it before its date, and their
--       record is the evidence of what they saw): any later change to that text is a new version with its own row.
--   [ ] Never "park" a row at a far-future date to withdraw it (e.g. B5's rollback, published = 9999-12-31): with RCN-a
--       a parked row is still the newest listed, so it becomes `version` and an `upcoming` notice. Withdraw a row by
--       deleting it when no jc_consents row references it; otherwise list a newer version that supersedes it.
--   (Not enforced by the database: rows come only from reviewed migrations.) Privacy Policy 1.1 (listed 2026-12-23,
--   published 2026-12-26) predates this checklist: pre-launch, testers only, its 3-day notice is accepted.
--
-- Rollback, as ONE transaction (begin; … commit;), in this order (no data is written by this migration):
--   1. the CREATE OR REPLACE FUNCTION public.jc_me_get() statement below, with its last two keys put back as
--        'is_owner', jc_is_owner());   -- T5.3: the feedback inbox
--      (i.e. the 'consent' line deleted); CREATE OR REPLACE keeps the grants;
--   2. drop function jc_private.consent_state(uuid);
-- (Roll RCN-b back first: without the key the app shows no prompt, which is safe.)

create function jc_private.consent_state(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC'
as $$
  with newest as (
    select v.version, v.published from jc_legal_versions v
     where v.kind = 'join'
     order by v.published desc, v.version desc limit 1)
  select jsonb_build_object(
    'needed', not jc_private.consent_current(p_user, 'join'),
    'version', (select n.version from newest n),
    'upcoming', (select jsonb_build_object('version', n.version, 'published', n.published)
                   from newest n
                  where n.published > current_date
                    and not exists (select 1 from jc_consents c
                                      join jc_legal_versions h on h.kind = c.kind and h.version = c.version
                                     where c.user_id = p_user and c.kind = 'join'
                                       and (h.published, h.version) >= (n.published, n.version))));
$$;
revoke all on function jc_private.consent_state(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.jc_me_get()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  return jsonb_build_object(
    'community', v_comm,
    'account', (select jsonb_build_object('email', u.email, 'display_name', a.display_name,
                                          'prefs', a.prefs, 'joined_at', a.joined_at,
                                          'name_needed', a.name_needed)                    -- SN-2a
                  from jc_accounts a join auth.users u on u.id = a.user_id
                 where a.user_id = v_user),
    'home', (select jsonb_build_object(
                      'id', h.id, 'village', h.village_key, 'type', h.home_type,
                      'building', h.building, 'number', h.number_raw,
                      'lat', h.lat, 'lng', h.lng, 'pin_set_at', h.pin_set_at,
                      'members', (select jsonb_agg(jsonb_build_object(
                                           'you', m.user_id = v_user,
                                           'name', coalesce(a2.display_name, jc_mask_email(u2.email)),
                                           'joined_at', m.joined_at) order by m.joined_at)
                                    from jc_home_members m
                                    join jc_accounts a2 on a2.user_id = m.user_id
                                    join auth.users u2 on u2.id = m.user_id
                                   where m.home_id = h.id))
               from jc_homes h where h.id = v_home),
    -- R4a-2: code unlocks + per-person module grants (distinct, sorted — same shape as before)
    'admin_scopes', coalesce((
      select jsonb_agg(s order by s) from (
        select g.scope as s
          from jc_admin_grants g
          join jc_codes c on c.community_id = g.community_id and c.scope = g.scope
                         and c.version = g.code_version
         where g.user_id = v_user and g.last_used_at > now() - interval '60 days'
           and g.community_id = v_comm                                          -- RE-2 (G3)
        union
        select ma.scope from jc_module_admins ma
         where ma.user_id = v_user and ma.community_id = v_comm) x), '[]'::jsonb),
    -- AG-1a: roles given by email that this person hasn't acknowledged yet
    'new_roles', coalesce((
      select jsonb_agg(ma.scope order by ma.scope) from jc_module_admins ma
       where ma.user_id = v_user and ma.community_id = v_comm and ma.seen_at is null), '[]'::jsonb),
    -- T5.2b: events this person runs (incl. the 5-day read window after close)
    'admin_events', coalesce((
      select jsonb_agg(ea.event_id order by ev.created_at desc)
        from jc_event_admins ea join jc_events ev on ev.id = ea.event_id
       where ea.user_id = v_user and ev.community_id = v_comm
         and (ev.status <> 'archived' or ev.archived_at > now() - interval '5 days')), '[]'::jsonb),
    'is_owner', jc_is_owner(),                                                   -- T5.3: the feedback inbox
    'consent', jc_private.consent_state(v_user));                                -- RCN-a: re-consent state
end;
$function$;
