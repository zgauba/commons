-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CGT-a — server-side consent gate, step 1 of 2 (ROADMAP R8 "CNS follow-ups", Zeeshan 2026-12-19). Contract
-- docs/plans/CGT-contract.md rows 1, 2, 5.
--
-- Adds the gated follow-up RPCs. The live signup-class RPCs (jc_join, jc_home_claim, jc_invite_accept) are NOT
-- touched here: every page open today keeps working. Safe to apply on its own, and FIRST.
--   1. jc_private.consent_current(user, kind): the account holds the newest listed version of that kind
--      (jc_legal_versions rows already published, i.e. published <= today; newest by published, then version).
--      A VERSION BUMP: ship the page constant (JC_CNS_VERSION) first or together with the new row, never a row first;
--      a row dated in the future is ignored until its date (reviews 2026-12-19: no early lock-out).
--   2. jc_join_v2 / jc_home_claim_v2 / jc_invite_accept_v2: same arguments and results as the originals. Signed in
--      without a current consent → CONSENT_REQUIRED (join needs `join`; claim and invite accept need
--      `home_location`); otherwise the original runs unchanged. Signed out → the original's own NOT_SIGNED_IN.
--
-- STAGED ROLLOUT (contract row 9): this migration → the app that calls the _v2 RPCs is live on commons.ae → wait at
-- least 10 minutes (update.js: two 2-minute polls + margin) → 20261219210000_cgt_b_old_rpcs_refuse.sql.
--
-- Rollback, as ONE transaction (only while CGT-b is NOT applied; after it, roll CGT-b back first):
--   drop function public.jc_join_v2(text, text), public.jc_home_claim_v2(text, text, text, text),
--                 public.jc_invite_accept_v2(text), jc_private.consent_current(uuid, text);

create function jc_private.consent_current(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from jc_consents c
     where c.user_id = p_user and c.kind = p_kind
       and c.version = (select v.version from jc_legal_versions v
                         where v.kind = p_kind and v.published <= current_date
                         order by v.published desc, v.version desc limit 1));
$$;
revoke all on function jc_private.consent_current(uuid, text) from public, anon, authenticated, service_role;

create function public.jc_join_v2(p_community text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'join') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return public.jc_join(p_community, p_code);
end;
$$;

create function public.jc_home_claim_v2(p_village text, p_type text, p_building text, p_number text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'home_location') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return public.jc_home_claim(p_village, p_type, p_building, p_number);
end;
$$;

create function public.jc_invite_accept_v2(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'home_location') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return public.jc_invite_accept(p_token);
end;
$$;

revoke execute on function public.jc_join_v2(text, text), public.jc_home_claim_v2(text, text, text, text),
  public.jc_invite_accept_v2(text) from public, anon;
grant execute on function public.jc_join_v2(text, text), public.jc_home_claim_v2(text, text, text, text),
  public.jc_invite_accept_v2(text) to authenticated;

notify pgrst, 'reload schema';
