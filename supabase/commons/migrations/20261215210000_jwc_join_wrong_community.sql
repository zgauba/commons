-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- JWC — Join: wrong-community help (contract docs/plans/JWC-contract.md; incident 2026-11-17-join-code-wrong-community).
-- 1. jc_join: body = the live definition (pulled 2026-12-15 with pg_get_functiondef) + one branch, marked JWC. When the
--    code is not this community's join code but IS another community's, answer WRONG_COMMUNITY instead of BAD_CODE.
--    Never says which community. Same jc_fail_return path (join-failure counter +1) after the same jc_rate_take
--    (10 / hour), so it is counted and limited exactly like BAD_CODE. Signature, return type, SECURITY DEFINER,
--    search_path and grants unchanged (CREATE OR REPLACE keeps the ACL); never change a signup-class RPC's signature.
--    Cost: a failed join now runs one bcrypt check per community with a join code (at most one join row per community:
--    primary key (community_id, scope)); 1 row today. Revisit (e.g. a non-secret prefilter) past ~50 communities.
-- 2. jc_join_open(p_community): a follow-up RPC, callable signed out: true while the community has a join code set.
--    Answers only true / false (false for an unknown id); reveals nothing about any code.
CREATE OR REPLACE FUNCTION public.jc_join(p_community text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := auth.uid(); v_existing text;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  select community_id into v_existing from jc_accounts where user_id = v_uid;
  if v_existing is not null then
    if v_existing = p_community then return jc_me_get(); end if;
    raise exception 'ALREADY_MEMBER_ELSEWHERE';
  end if;
  perform jc_rate_take(v_uid, 'join', 10, interval '1 hour');
  if not jc_code_ok(p_community, 'join', p_code) then
    -- JWC: a valid join code for another community → say so, never which one
    if exists (select 1 from jc_codes c
                where c.scope = 'join' and c.community_id is distinct from p_community
                  and c.code_hash = extensions.crypt(jc_code_canon(p_code), c.code_hash)) then
      return jc_fail_return('WRONG_COMMUNITY');
    end if;
    return jc_fail_return('BAD_CODE');
  end if;
  perform jc_rate_clear(v_uid, 'join');
  begin
    insert into jc_accounts (user_id, community_id, name_needed) values (v_uid, p_community, true);   -- SN-2a
  exception when unique_violation then null;  -- double-submit: the other call won
  end;
  return jc_me_get();
end;
$function$;

-- JWC: is this community taking joins (has a join code)? The landing card shows "Opens Soon" while it isn't.
CREATE OR REPLACE FUNCTION public.jc_join_open(p_community text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from jc_codes where community_id = p_community and scope = 'join');
$function$;

revoke execute on function public.jc_join_open(text) from public;
grant execute on function public.jc_join_open(text) to anon, authenticated;
