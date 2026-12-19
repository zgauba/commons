-- CGT (docs/plans/CGT-contract.md): test-only routing for the old signup-class names. build_dryrun.sh puts this file
-- in EVERY part, right after the migrations, so it rolls back with the run like everything else.
--
-- Once CGT is in (jc_join_v2 exists), the old public jc_join / jc_home_claim / jc_invite_accept refuse with
-- APP_OUTDATED (after CGT-b), and the gated _v2 RPCs need a current consent. The ~450 calls in the slices predate the
-- gate and test what joining / claiming / accepting DO, not the gate. So this creates three same-named wrappers in a
-- schema put first on the search path: each records the caller's current consent (as the page does) and calls the
-- _v2 RPC as the caller (security invoker: grants still apply, anon is still refused).
-- The gate itself is tested only by s68_cgt_gate.test.sql, which calls public.* names explicitly so this never hides it.
-- Before CGT exists (a dry run of the live schema before CGT is applied) this file does nothing.
do $shim$
begin
  if to_regprocedure('public.jc_join_v2(text, text)') is null then return; end if;
  create schema jc_test_cgt;
  grant usage on schema jc_test_cgt to anon, authenticated;

  create function jc_test_cgt.agree(p_kind text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    insert into jc_consents (user_id, kind, version)
    select auth.uid(), v.kind, v.version from jc_legal_versions v
     where v.kind = p_kind and v.published <= current_date and exists (select 1 from auth.users u where u.id = auth.uid())
     order by v.published desc, v.version desc limit 1
    on conflict do nothing;
  end $f$;

  create function jc_test_cgt.jc_join(p_community text, p_code text) returns jsonb
  language plpgsql set search_path = public, pg_temp as $f$
  begin perform jc_test_cgt.agree('join'); return public.jc_join_v2(p_community, p_code); end $f$;

  create function jc_test_cgt.jc_home_claim(p_village text, p_type text, p_building text, p_number text) returns jsonb
  language plpgsql set search_path = public, pg_temp as $f$
  begin perform jc_test_cgt.agree('home_location');
        return public.jc_home_claim_v2(p_village, p_type, p_building, p_number); end $f$;

  create function jc_test_cgt.jc_invite_accept(p_token text) returns jsonb
  language plpgsql set search_path = public, pg_temp as $f$
  begin perform jc_test_cgt.agree('home_location'); return public.jc_invite_accept_v2(p_token); end $f$;

  grant execute on all functions in schema jc_test_cgt to anon, authenticated;
  -- set_config(…, false) lasts the session but is undone with the transaction, which always rolls back
  perform set_config('search_path', 'jc_test_cgt, ' || current_setting('search_path'), false);
end
$shim$;
