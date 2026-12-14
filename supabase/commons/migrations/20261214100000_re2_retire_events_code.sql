-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- RE-2 — retire the shared `events` organizer code (contract docs/plans/RE-2-contract.md; Zeeshan 2026-12-14 "Shared
-- code only": events organizers are the AG-1 `events` role plus community admins; the role itself stays). Checklist
-- items 1–8 of docs/qa/grant-model-audit-2026-12-12.md, findings G1–G4, G6–G9.
-- Every replaced function = its live definition (pulled 2026-12-14) + the lines marked RE-2. Signatures, return types,
-- volatility, SECURITY DEFINER, search_path and grants unchanged (CREATE OR REPLACE keeps the ACL). No function is
-- added or removed. jc_code_bootstrap is not touched: the tightened CHECK refuses a retired scope for it too (G9).
-- The community filters (G1–G3, G6b, G7b) are latent today: the (user_id, community_id) foreign key to jc_accounts
-- ties every grant and role to its holder's one community.

-- Applied as one transaction (begin … commit, with its history row): a failure anywhere applies nothing. The ALTERs
-- below take ACCESS EXCLUSIVE on jc_codes / jc_admin_grants: give up after 3 s rather than queue live traffic.
set local lock_timeout = '3s';
-- security review L1: no old-version rotate can slip a retired-scope row in between the DELETE and the new CHECK
lock table jc_codes, jc_admin_grants in access exclusive mode;

-- ---------- 1. the retired code rows and code grants (audit item 1) ----------
-- Counts only: never a hash, never a code.
do $re2$
declare n_codes int; n_grants int;
begin
  delete from jc_admin_grants where scope <> 'community';
  get diagnostics n_grants = row_count;
  delete from jc_codes where scope not in ('join', 'community');
  get diagnostics n_codes = row_count;
  raise notice 'RE-2: deleted % retired-scope code rows and % retired-scope code grants (events, bookings, pets)',
    n_codes, n_grants;
end
$re2$;

-- ---------- 2. the schema refuses a retired scope (G8; covers jc_code_bootstrap, G9) ----------
alter table jc_codes drop constraint jc_codes_scope_check;
alter table jc_codes add constraint jc_codes_scope_check check (scope in ('join', 'community'));
alter table jc_admin_grants drop constraint jc_admin_grants_scope_check;
alter table jc_admin_grants add constraint jc_admin_grants_scope_check check (scope = 'community');

-- ---------- 3. jc_admin_code_rotate: join and community only; own community's grant (G6) ----------
CREATE OR REPLACE FUNCTION public.jc_admin_code_rotate(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_code text; v_ver int;
begin
  v_comm := jc_assert_admin('community');
  if coalesce(p_scope, '') not in ('join', 'community') then                   -- RE-2: events / bookings / pets retired
    raise exception 'BAD_SCOPE';
  end if;
  v_code := jc_code_new();
  v_ver := jc_code_set(v_comm, p_scope, v_code);
  -- the rotating admin keeps any unlock they hold on this scope
  update jc_admin_grants set code_version = v_ver, last_used_at = now()
   where user_id = auth.uid() and scope = p_scope
     and community_id = v_comm;                                                  -- RE-2 (G6b): own community only
  if p_scope = 'join' then
    update jc_admin_notices set resolved_at = now(), resolved_by = auth.uid()
     where community_id = v_comm and kind = 'departure' and resolved_at is null;
  end if;
  perform jc_admin_log_add(v_comm, 'code_rotate', jsonb_build_object('scope', p_scope, 'version', v_ver));
  return jsonb_build_object('scope', p_scope, 'code', v_code, 'version', v_ver);
end;
$function$;

-- ---------- 4. jc_admin_unlock: the community code only; the grant row follows the caller's community (G7) ----------
-- Signature and return shape unchanged (cached pages still call it): a jsonb array of the unlocked scopes.
CREATE OR REPLACE FUNCTION public.jc_admin_unlock(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; s text; v_ver int; v_scopes text[] := '{}';
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_rate_take(v_user, 'admin_unlock', 5, interval '15 minutes');
  perform pg_sleep(1.5);
  foreach s in array array['community'] loop                                    -- RE-2: events / bookings / pets retired
    v_ver := null;
    select version into v_ver from jc_codes
     where community_id = v_comm and scope = s
       and code_hash = extensions.crypt(jc_code_canon(p_code), code_hash);
    if v_ver is not null then
      insert into jc_admin_grants (user_id, community_id, scope, code_version)
      values (v_user, v_comm, s, v_ver)
      on conflict (user_id, scope) do update
        set community_id = excluded.community_id,                               -- RE-2 (G7b): never a stale community
            code_version = excluded.code_version, granted_at = now(), last_used_at = now();
      v_scopes := v_scopes || s;
    end if;
  end loop;
  if cardinality(v_scopes) = 0 then return jc_fail_return('BAD_ADMIN'); end if;
  perform jc_admin_log_add(v_comm, 'admin_unlock', jsonb_build_object('scopes', to_jsonb(v_scopes)));  -- R4a-3
  return to_jsonb(v_scopes);
end;
$function$;

-- ---------- 5. own community only: jc_admin_has (G1), jc_events_organizer (G2), jc_me_get (G3) ----------
-- jc_admin_has and jc_events_organizer read the caller's community straight from jc_accounts rather than jc_me():
-- jc_me() raises for someone signed out or without an account, and these two answer false for them today.
CREATE OR REPLACE FUNCTION public.jc_admin_has(p_scope text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from jc_admin_grants g
     where g.user_id = auth.uid() and g.scope in (p_scope, 'community')
       and g.community_id = (select a.community_id from jc_accounts a where a.user_id = auth.uid())  -- RE-2 (G1)
       and g.last_used_at > now() - interval '60 days'
       and g.code_version = (select c.version from jc_codes c
                              where c.community_id = g.community_id and c.scope = g.scope))
  -- R4a-2: or a per-person grant; R4a-3: for this scope or 'community'
  or exists (
    select 1 from jc_module_admins m
     where m.user_id = auth.uid() and m.scope in (p_scope, 'community')
       and m.community_id = (select a.community_id from jc_accounts a where a.user_id = auth.uid())); -- RE-2 (G1)
$function$;

CREATE OR REPLACE FUNCTION public.jc_events_organizer()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_ok boolean;                                                           -- R4a-3
        v_comm text := (select a.community_id from jc_accounts a where a.user_id = auth.uid());  -- RE-2 (G2)
begin
  -- RE-2: a code grant can only be 'community' now (the events code is retired)
  update jc_admin_grants g set last_used_at = now()
   where g.user_id = auth.uid()
     and g.community_id = v_comm                                                -- RE-2 (G2)
     and g.scope = 'community'
     and g.last_used_at > now() - interval '60 days'
     and g.code_version = (select c.version from jc_codes c
                            where c.community_id = g.community_id and c.scope = g.scope);
  v_ok := found;                                                                -- R4a-3
  update jc_module_admins m set last_used_at = now()
   where m.user_id = auth.uid() and m.scope in ('events', 'community')
     and m.community_id = v_comm;                                               -- RE-2 (G2)
  return v_ok or found;
end;
$function$;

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
    'is_owner', jc_is_owner());                                                  -- T5.3: the feedback inbox
end;
$function$;

-- ---------- 6. jc_event_admin_accept: the link's creator must still be a community admin (G4) ----------
CREATE OR REPLACE FUNCTION public.jc_event_admin_accept(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_event_admin_links%rowtype; ev public.jc_events%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_event_admin_links
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
   for update;
  if l.id is null or l.community_id <> v_comm
     or l.used_at is not null or l.revoked_at is not null or l.expires_at <= now()
     or not jc_community_admin_is(l.created_by, l.community_id) then              -- RE-2 (G4): as jc_module_admin_accept
    raise exception 'BAD_LINK';
  end if;
  select * into ev from jc_events where id = l.event_id for share;   -- a concurrent close waits / is seen
  if ev.status = 'archived' then raise exception 'BAD_LINK'; end if;
  insert into jc_event_admins (event_id, user_id, community_id, granted_by)
  values (l.event_id, v_user, v_comm, l.created_by)
  on conflict (event_id, user_id) do nothing;
  update jc_event_admin_links set used_by = v_user, used_at = now() where id = l.id;
  perform jc_admin_log_add(v_comm, 'event_admin_accept', jsonb_build_object('event_id', l.event_id, 'link_id', l.id));
  return jsonb_build_object('event_id', ev.id, 'title_en', ev.title_en, 'title_ar', ev.title_ar);
end;
$function$;
