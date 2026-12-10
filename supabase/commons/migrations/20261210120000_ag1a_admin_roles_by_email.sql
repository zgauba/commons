-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- AG-1a Give admin roles by email, database half (ROADMAP "AG-1"; contract docs/plans/AG-1a-contract.md, approved by
-- Zee 2026-12-10). The app half (AG-1b) is the Add an Admin screen and the "You're now …" notice.
--
-- 1. Role `marketplace` (Zee 2026-12-10: "Marketplace now") everywhere a per-person role is: the two scope CHECKs and
--    the allow-lists of the link / list / revoke functions (signatures unchanged). Nothing checks it yet: MK will.
-- 2. jc_module_admins.seen_at: null = given by email and not yet acknowledged. Every existing row and every role
--    accepted through a link gets now() (the default), so no current admin is suddenly told.
-- 3. jc_admin_member_find(email): community admins only; exact address (case and outer spaces ignored), members of
--    this community only. Every miss ANSWERS {"error":"NOT_FOUND"} (never raised: a raise would roll back the rate
--    counter, so misses would be free). 30 lookups an hour per admin (bucket admin_find).
-- 4. jc_admin_roles_give(user, scopes[]): community admins only (today's rule, R4a-3); adds the roles not yet held,
--    marked not yet seen; logs user id + roles. All held → ALREADY_ADMIN. 20 gives an hour per admin (bucket
--    admin_give, security review M1).
-- 5. jc_me_get + new_roles; jc_admin_roles_seen(scopes) acknowledges the ones shown (DB review M3: a role given
--    while the notice was open stays new).
-- 6. jc_admin_step_down(scope): the caller leaves a role (and its code unlock), with Remove's last-community-admin
--    guard (same advisory lock) and link cancelling.
-- 7. jc_admins_payload + email_masked (the Admins list, every level).

-- the constraint swaps lock jc_rate / jc_module_admins; never queue behind live traffic for long (DB review M1)
set local lock_timeout = '5s';

-- ---------- 1. marketplace role ----------
alter table public.jc_module_admins drop constraint jc_module_admins_scope_check;
alter table public.jc_module_admins add constraint jc_module_admins_scope_check
  check (scope = any (array['community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace']));
alter table public.jc_module_admin_links drop constraint jc_module_admin_links_scope_check;
alter table public.jc_module_admin_links add constraint jc_module_admin_links_scope_check
  check (scope = any (array['community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace']));

-- ---------- 2. told once ----------
-- an insert that omits it (every link accept) counts as seen; only jc_admin_roles_give writes null on purpose
alter table public.jc_module_admins add column seen_at timestamptz default now();

-- ---------- 3. rate bucket ----------
alter table public.jc_rate drop constraint jc_rate_bucket_check;
alter table public.jc_rate add constraint jc_rate_bucket_check
  check (bucket = any (array['join', 'admin_unlock', 'feedback', 'pet_archive', 'sighting_hide', 'pet_care_add',
                             'cat_log', 'pet_missing', 'admin_find', 'admin_give']));

-- ---------- link / list / revoke: + marketplace (bodies otherwise as live) ----------
CREATE OR REPLACE FUNCTION public.jc_module_admin_link_create(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_token text; v_exp timestamptz; v_id uuid;                  -- R4a-3: + v_id
begin
  v_comm := jc_assert_admin('community');
  -- R4a-3: + community, events; CC-1: + cats, cats_vol; AG-1a: + marketplace
  if coalesce(p_scope, '') not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace') then raise exception 'BAD_SCOPE'; end if;
  -- serializes creators for this community + scope (the open-link cap)
  perform pg_advisory_xact_lock(hashtext('jc_module_admin_link'), hashtext(v_comm || ':' || p_scope));
  -- R4a-3 (security M2): a community link is a root bearer token — at most 3 open, 24 h; other scopes 10, 72 h
  if (select count(*) from jc_module_admin_links
       where community_id = v_comm and scope = p_scope
         and used_at is null and revoked_at is null and expires_at > now())
     >= (case when p_scope = 'community' then 3 else 10 end) then
    raise exception 'TOO_MANY_LINKS';
  end if;
  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  insert into jc_module_admin_links (community_id, scope, token_hash, created_by, expires_at)
  values (v_comm, p_scope, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(),
          now() + case when p_scope = 'community' then interval '24 hours' else interval '72 hours' end)
  returning id, expires_at into v_id, v_exp;
  perform jc_admin_log_add(v_comm, 'module_admin_link', jsonb_build_object(
    'scope', p_scope, 'link_id', v_id, 'expires_at', v_exp));                    -- R4a-3: + link_id, expires_at
  return jsonb_build_object('token', v_token, 'scope', p_scope, 'expires_at', v_exp);
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_module_admin_revoke(p_scope text, p_user uuid, p_link uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_me uuid;                                                   -- R4a-3: + v_me
        v_grant boolean := false; v_code boolean := false; v_links int := 0;      -- R4a-3
begin
  -- R4a-3: removing a community admin is serialized per community (the last-admin guard below). The lock is taken
  -- BEFORE jc_assert_admin, which row-locks the caller's own grant: two admins removing each other then queue on
  -- the advisory lock (clean LAST_ADMIN) instead of deadlocking on each other's rows (database review M1).
  select o_user, o_community into v_me, v_comm from jc_me();
  if p_scope = 'community' and p_user is not null then
    perform pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(v_comm));
  end if;
  v_comm := jc_assert_admin('community');
  -- R4a-3: + community, events; CC-1: + cats, cats_vol; AG-1a: + marketplace
  if coalesce(p_scope, '') not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace') then raise exception 'BAD_SCOPE'; end if;
  if (p_user is null) = (p_link is null) then raise exception 'BAD_FIELDS'; end if;
  if p_user is not null then
    delete from jc_module_admins where user_id = p_user and scope = p_scope and community_id = v_comm;
    v_grant := found;
    -- R4a-3: and their code unlock for this scope (one "Remove" ends both; the shared code itself is untouched)
    delete from jc_admin_grants where user_id = p_user and scope = p_scope and community_id = v_comm;
    v_code := found;
    if not (v_grant or v_code) then raise exception 'NOT_FOUND'; end if;
    if p_scope = 'community' then
      if jc_community_admin_count(v_comm) = 0 then
        raise exception 'LAST_ADMIN';                                             -- rolls the deletes back
      end if;
      v_links := jc_admin_links_cancel_by(p_user, v_comm);                       -- their open links die with them
    end if;
  else
    update jc_module_admin_links set revoked_at = now()
     where id = p_link and scope = p_scope and community_id = v_comm
       and used_at is null and revoked_at is null;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;
  perform jc_admin_log_add(v_comm, 'module_admin_revoke', jsonb_build_object(
    'scope', p_scope, 'user_id', p_user, 'link_id', p_link,
    'grant_removed', v_grant, 'code_unlock_removed', v_code,                       -- R4a-3
    'links_cancelled', v_links));                                                  -- R4a-3
  -- R4a-3: not via jc_module_admins_list — a community admin who just removed themselves (allowed while another
  -- remains) no longer passes its gate. Same payload either way.
  return jc_admins_payload(v_comm, p_scope);
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_module_admins_list(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  -- R4a-3: + community, events; CC-1: + cats, cats_vol; AG-1a: + marketplace
  if coalesce(p_scope, '') not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace') then raise exception 'BAD_SCOPE'; end if;
  return jc_admins_payload(v_comm, p_scope);                                     -- R4a-3 (body moved, + via / idle)
end;
$function$;

-- ---------- 7. Admins list + email_masked ----------
CREATE OR REPLACE FUNCTION public.jc_admins_payload(p_comm text, p_scope text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'scope', p_scope,
    'admins', coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', x.user_id,
               'name', coalesce(a.display_name, jc_mask_email(u.email)),
               'email_masked', jc_mask_email(u.email),                            -- AG-1a: lookalike names
               'village', h.village_key, 'type', h.home_type, 'building', h.building, 'number', h.number_raw,
               'granted_at', x.granted_at, 'last_used_at', x.last_used_at,
               'via', to_jsonb(x.via),
               'idle', x.last_used_at < now() - interval '90 days')
             order by x.granted_at, x.user_id)
        from (select y.user_id, array_agg(y.via order by y.via) as via,
                     min(y.granted_at) as granted_at, max(y.last_used_at) as last_used_at
                from (select ma.user_id, 'invite'::text as via, ma.granted_at, ma.last_used_at
                        from jc_module_admins ma
                       where ma.community_id = p_comm and ma.scope = p_scope
                      union all
                      select g.user_id, 'code', g.granted_at, g.last_used_at
                        from jc_admin_grants g
                        join jc_codes c on c.community_id = g.community_id and c.scope = g.scope
                                       and c.version = g.code_version
                       where g.community_id = p_comm and g.scope = p_scope
                         and g.last_used_at > now() - interval '60 days') y
               group by y.user_id) x
        join jc_accounts a on a.user_id = x.user_id
        join auth.users u on u.id = x.user_id
        left join jc_home_members m on m.user_id = x.user_id
        left join jc_homes h on h.id = m.home_id), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'expires_at', l.expires_at)
                       order by l.created_at, l.id)
        from jc_module_admin_links l
       where l.community_id = p_comm and l.scope = p_scope
         and l.used_at is null and l.revoked_at is null and l.expires_at > now()), '[]'::jsonb));
$function$;

-- ---------- 3. find a member by email ----------
CREATE OR REPLACE FUNCTION public.jc_admin_member_find(p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_email text; v_user uuid;
begin
  v_comm := jc_assert_admin('community');
  -- counted before the look-up, and every miss is an ANSWER (not a raise), so the count always commits
  perform jc_rate_take(auth.uid(), 'admin_find', 30, interval '1 hour');
  v_email := lower(btrim(left(coalesce(p_email, ''), 320)));
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+$' then return jsonb_build_object('error', 'NOT_FOUND'); end if;
  -- this community's accounts first, then their auth row by key (security L2 / DB L4); one pick if two match
  select a.user_id into v_user
    from jc_accounts a join auth.users u on u.id = a.user_id
   where a.community_id = v_comm and lower(u.email) = v_email
   order by a.joined_at, a.user_id limit 1;
  if v_user is null then return jsonb_build_object('error', 'NOT_FOUND'); end if;
  return (
    select jsonb_build_object(
             'user_id', a.user_id,
             'name', coalesce(a.display_name, jc_mask_email(u.email)),
             'named', a.display_name is not null,
             'email_masked', jc_mask_email(u.email),
             'village', h.village_key, 'type', h.home_type, 'building', h.building, 'number', h.number_raw,
             'roles', coalesce((
               select jsonb_agg(s order by s) from (
                 select ma.scope as s from jc_module_admins ma
                  where ma.user_id = a.user_id and ma.community_id = v_comm
                 union
                 select g.scope from jc_admin_grants g
                   join jc_codes c on c.community_id = g.community_id and c.scope = g.scope
                                  and c.version = g.code_version
                  where g.user_id = a.user_id and g.community_id = v_comm
                    and g.last_used_at > now() - interval '60 days') r), '[]'::jsonb))
      from jc_accounts a
      join auth.users u on u.id = a.user_id
      left join jc_home_members m on m.user_id = a.user_id
      left join jc_homes h on h.id = m.home_id
     where a.user_id = v_user);
end;
$function$;

-- ---------- 4. give roles ----------
CREATE OR REPLACE FUNCTION public.jc_admin_roles_give(p_user uuid, p_scopes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_added text[];
begin
  v_comm := jc_assert_admin('community');
  perform jc_rate_take(auth.uid(), 'admin_give', 20, interval '1 hour');
  if p_scopes is null or cardinality(p_scopes) = 0 or cardinality(p_scopes) > 20
     or exists (select 1 from unnest(p_scopes) s
                 where s is null or s not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace')) then
    raise exception 'BAD_SCOPE';
  end if;
  if p_user is null or not exists (select 1 from jc_accounts where user_id = p_user and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  with ins as (
    insert into jc_module_admins (user_id, community_id, scope, granted_by, seen_at)
    select p_user, v_comm, s, auth.uid(), null from (select distinct unnest(p_scopes) as s) x
    on conflict (user_id, scope) do nothing
    returning scope)
  select array_agg(scope order by scope) into v_added from ins;
  if v_added is null then raise exception 'ALREADY_ADMIN'; end if;
  perform jc_admin_log_add(v_comm, 'admin_roles_give', jsonb_build_object('user_id', p_user, 'scopes', to_jsonb(v_added)));
  return jsonb_build_object('added', to_jsonb(v_added));
end;
$function$;

-- ---------- 5. told once ----------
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

CREATE OR REPLACE FUNCTION public.jc_admin_roles_seen(p_scopes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  -- only the roles the notice showed; one given meanwhile stays new (DB review M3)
  update jc_module_admins set seen_at = now()
   where user_id = v_user and community_id = v_comm and seen_at is null and scope = any(coalesce(p_scopes, '{}'));
  return jc_me_get();
end;
$function$;

-- ---------- 6. step down ----------
CREATE OR REPLACE FUNCTION public.jc_admin_step_down(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
        v_grant boolean := false; v_code boolean := false; v_links int := 0;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if coalesce(p_scope, '') not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace') then raise exception 'BAD_SCOPE'; end if;
  -- the same lock as Remove (jc_module_admin_revoke): two community admins leaving at once can't both pass the guard
  if p_scope = 'community' then
    perform pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(v_comm));
  end if;
  delete from jc_module_admins where user_id = v_user and scope = p_scope and community_id = v_comm;
  v_grant := found;
  delete from jc_admin_grants where user_id = v_user and scope = p_scope and community_id = v_comm;
  v_code := found;
  if not (v_grant or v_code) then raise exception 'NOT_FOUND'; end if;
  if p_scope = 'community' then
    if jc_community_admin_count(v_comm) = 0 then raise exception 'LAST_ADMIN'; end if;   -- rolls the deletes back
    v_links := jc_admin_links_cancel_by(v_user, v_comm);
  end if;
  perform jc_admin_log_add(v_comm, 'admin_step_down', jsonb_build_object(
    'scope', p_scope, 'grant_removed', v_grant, 'code_unlock_removed', v_code, 'links_cancelled', v_links));
  return jc_me_get();
end;
$function$;

-- ---------- grants: the 4 new functions, authenticated only ----------
revoke all on function public.jc_admin_member_find(text), public.jc_admin_roles_give(uuid, text[]),
  public.jc_admin_roles_seen(text[]), public.jc_admin_step_down(text) from public, anon;
grant execute on function public.jc_admin_member_find(text), public.jc_admin_roles_give(uuid, text[]),
  public.jc_admin_roles_seen(text[]), public.jc_admin_step_down(text) to authenticated;
