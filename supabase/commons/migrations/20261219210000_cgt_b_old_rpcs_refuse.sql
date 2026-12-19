-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CGT-b — server-side consent gate, step 2 of 2: the old RPCs stop being a bypass. Contract
-- docs/plans/CGT-contract.md rows 3, 5, 9.
--
-- APPLY ONLY AFTER (a) 20261219200000_cgt_a_gated_rpcs.sql is applied, (b) the app that calls jc_join_v2 /
-- jc_home_claim_v2 / jc_invite_accept_v2 is live on commons.ae, and (c) at least 10 minutes have passed since that
-- deploy (update.js: two 2-minute polls + margin), so open pages have reloaded onto the new app.
--
--   1. The original bodies move, unchanged, into jc_private as *_core (ALTER … RENAME + SET SCHEMA: nothing is
--      copied by hand). Only the _v2 RPCs call them; no grant to anon / authenticated / service_role.
--   2. The _v2 RPCs (same signatures) call the *_core functions instead of the public names.
--   3. public.jc_join(text, text), jc_home_claim(text, text, text, text), jc_invite_accept(text) are recreated with
--      the SAME signature, result type and grant (never change a live signup-class RPC's signature), and every call
--      raises APP_OUTDATED: a page still calling them is out of date. The page maps APP_OUTDATED to its update banner.
--      They do not check consent themselves (one gated path).
--
-- Run as ONE transaction (the apply file wraps it in begin; … commit;): run in pieces, public.jc_join could be missing.
-- FROM NOW ON: never `create or replace` public.jc_join / jc_home_claim / jc_invite_accept with a working body (that
-- reopens the bypass; s68 CG10 fails it). Change the body in jc_private.*_core. The old rollback file
-- tests/sql/rollback/20261209120000_sn2a_name_required.down.sql predates this and must not be run after it.
--
-- Rollback, as ONE transaction (puts the originals back exactly; CGT-a stays):
--   drop function public.jc_join(text, text), public.jc_home_claim(text, text, text, text), public.jc_invite_accept(text);
--   alter function jc_private.jc_join_core(text, text) set schema public;
--   alter function public.jc_join_core(text, text) rename to jc_join;
--   (same two lines for jc_home_claim_core / jc_invite_accept_core)
--   grant execute on function public.jc_join(text, text), public.jc_home_claim(text, text, text, text),
--     public.jc_invite_accept(text) to authenticated, service_role;
--   then re-run CGT-a's three `create function public.*_v2` statements as `create or replace` (they call the public names);
--   notify pgrst, 'reload schema';

-- ---------- 1. the original bodies → jc_private ----------
alter function public.jc_join(text, text) rename to jc_join_core;
alter function public.jc_join_core(text, text) set schema jc_private;
alter function public.jc_home_claim(text, text, text, text) rename to jc_home_claim_core;
alter function public.jc_home_claim_core(text, text, text, text) set schema jc_private;
alter function public.jc_invite_accept(text) rename to jc_invite_accept_core;
alter function public.jc_invite_accept_core(text) set schema jc_private;
revoke all on function jc_private.jc_join_core(text, text), jc_private.jc_home_claim_core(text, text, text, text),
  jc_private.jc_invite_accept_core(text) from public, anon, authenticated, service_role;

-- ---------- 2. the gated RPCs call the bodies directly ----------
create or replace function public.jc_join_v2(p_community text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'join') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return jc_private.jc_join_core(p_community, p_code);
end;
$$;

create or replace function public.jc_home_claim_v2(p_village text, p_type text, p_building text, p_number text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'home_location') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return jc_private.jc_home_claim_core(p_village, p_type, p_building, p_number);
end;
$$;

create or replace function public.jc_invite_accept_v2(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and not jc_private.consent_current(v_user, 'home_location') then
    raise exception 'CONSENT_REQUIRED'; end if;
  return jc_private.jc_invite_accept_core(p_token);
end;
$$;

-- ---------- 3. the old names: same signatures, refuse ----------
create function public.jc_join(p_community text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$ begin raise exception 'APP_OUTDATED'; end; $$;

create function public.jc_home_claim(p_village text, p_type text, p_building text, p_number text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$ begin raise exception 'APP_OUTDATED'; end; $$;

create function public.jc_invite_accept(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$ begin raise exception 'APP_OUTDATED'; end; $$;

revoke execute on function public.jc_join(text, text), public.jc_home_claim(text, text, text, text),
  public.jc_invite_accept(text) from public, anon;
grant execute on function public.jc_join(text, text), public.jc_home_claim(text, text, text, text),
  public.jc_invite_accept(text) to authenticated, service_role;

notify pgrst, 'reload schema';
