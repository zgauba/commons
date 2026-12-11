-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- AAC — jc_assert_admin: a code grant counts only in the caller's own community (contract docs/plans/AAC-contract.md;
-- RM-a security review L1). Body = the live definition (pulled 2026-12-11) + one line, marked AAC. Signature, return
-- type, SECURITY DEFINER, search_path and grants unchanged (CREATE OR REPLACE keeps the ACL: postgres + service_role).
-- Latent today: the (user_id, community_id) foreign key to jc_accounts already ties every grant to its holder's one
-- community, so no current grant stops matching.
CREATE OR REPLACE FUNCTION public.jc_assert_admin(p_scope text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; v_ok boolean;   -- R4a-2
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  update jc_admin_grants g set last_used_at = now()
   where g.user_id = v_user
     and g.community_id = v_comm                                                -- AAC: never another community's grant
     and g.scope in (p_scope, 'community')
     and g.last_used_at > now() - interval '60 days'
     and g.code_version = (select c.version from jc_codes c
                            where c.community_id = g.community_id and c.scope = g.scope);
  v_ok := found;                                                                -- R4a-2
  -- R4a-2: a per-person grant. R4a-3: for this scope OR 'community' (a community grant satisfies every scope,
  -- exactly like a community code unlock). Touched even when a code also matched (true last_used_at).
  update jc_module_admins m set last_used_at = now()
   where m.user_id = v_user and m.community_id = v_comm and m.scope in (p_scope, 'community');
  if not (v_ok or found) then raise exception 'NOT_ADMIN'; end if;
  return v_comm;
end;
$function$;
