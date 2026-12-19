-- CGT — server-side consent gate (docs/plans/CGT-contract.md). CG00–CG13.
-- Row 1 CG01–CG04 (join) · row 2 CG05–CG08 (home claim, invite accept) · row 3 CG09–CG11 (old RPCs) ·
-- row 4 CG12 (nothing else gated) · row 5 CG13 (who can execute what).
-- Every call here names public.* explicitly, so the suite's test wrappers (00_cgt_shim.sql) never stand in for the
-- gate. Works at both rollout stages: with CGT-a only, CG09–CG11 assert the old RPCs still work; with CGT-b, that they
-- refuse with APP_OUTDATED. Fails without CGT (CG00). Own community testville68: never a real one. Rolls back.

do $t$
declare
  ua uuid := '00000000-0000-4000-8000-000000006801';  -- joins; later claims a home alone and loses its consent rows
  ub uuid := '00000000-0000-4000-8000-000000006802';  -- claims a home and invites
  uc uuid := '00000000-0000-4000-8000-000000006803';  -- accepts the invite
  ud uuid := '00000000-0000-4000-8000-000000006804';  -- holds every consent, calls the old RPCs
  ue uuid := '00000000-0000-4000-8000-000000006805';  -- holds only an older join version
  k int := 0; v jsonb; msg text; v_tok text; v_home uuid; stage_b boolean;
  v_join text; v_loc text;   -- the current versions (never hard-coded: a later bump must not break this slice)
begin
  -- CG00 the gate exists
  if to_regprocedure('public.jc_join_v2(text, text)') is null
     or to_regprocedure('public.jc_home_claim_v2(text, text, text, text)') is null
     or to_regprocedure('public.jc_invite_accept_v2(text)') is null then
    raise exception 'FAIL CG00 the gated RPCs do not exist'; end if;
  stage_b := to_regprocedure('jc_private.jc_join_core(text, text)') is not null;
  select version into v_join from jc_legal_versions where kind = 'join' and published <= current_date
   order by published desc, version desc limit 1;
  select version into v_loc from jc_legal_versions where kind = 'home_location' and published <= current_date
   order by published desc, version desc limit 1;
  k := k + 1;

  execute $f$create function pg_temp.s68_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else
        json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s68_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s68_as(uuid), pg_temp.s68_err(text) to authenticated, anon';

  insert into auth.users (id, email) values
    (ua, 'a@s68.test'), (ub, 'b@s68.test'), (uc, 'c@s68.test'), (ud, 'd@s68.test'), (ue, 'e@s68.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville68', 'Testville 68', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville68', 'north', 'North');
  perform jc_code_set('testville68', 'join', 'S68-JOIN-CODE-01');

  execute 'set local role authenticated';

  -- ---------- row 1: join ----------
  perform pg_temp.s68_as(ua);
  -- CG01 no consent → CONSENT_REQUIRED, no account
  msg := pg_temp.s68_err($q$select public.jc_join_v2('testville68', 'S68-JOIN-CODE-01')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG01 join without consent: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from jc_accounts where user_id = ua) then raise exception 'FAIL CG01b an account was made'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ua);
  -- CG02 a home_location row is not a join consent
  perform public.jc_consent_record('home_location', v_loc);
  msg := pg_temp.s68_err($q$select public.jc_join_v2('testville68', 'S68-JOIN-CODE-01')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG02 home_location satisfied join: %', msg; end if;
  -- CG03 with the join consent: a wrong code is still BAD_CODE (200 + error), the right code joins
  perform public.jc_consent_record('join', v_join);
  v := public.jc_join_v2('testville68', 'wrong-code-68');
  if v ->> 'error' is distinct from 'BAD_CODE' then raise exception 'FAIL CG03a wrong code: %', v; end if;
  v := public.jc_join_v2('testville68', 'S68-JOIN-CODE-01');
  if v ? 'error' then raise exception 'FAIL CG03b join with consent: %', v; end if;
  execute 'reset role';
  if not exists (select 1 from jc_accounts where user_id = ua and community_id = 'testville68') then
    raise exception 'FAIL CG03c no account after a consented join'; end if;
  execute 'set local role authenticated';
  -- CG04 signed out → the original's NOT_SIGNED_IN
  perform pg_temp.s68_as(null);
  msg := pg_temp.s68_err($q$select public.jc_join_v2('testville68', 'S68-JOIN-CODE-01')$q$);
  if msg is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL CG04 signed out: %', msg; end if;
  k := k + 6;

  -- ---------- row 2: home claim + invite accept ----------
  perform pg_temp.s68_as(ub);
  perform public.jc_consent_record('join', v_join);
  perform public.jc_join_v2('testville68', 'S68-JOIN-CODE-01');
  -- CG05 a member with only `join` cannot claim
  msg := pg_temp.s68_err($q$select public.jc_home_claim_v2('north', 'villa', null, '1')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG05 claim without home_location: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from jc_home_members where user_id = ub) then raise exception 'FAIL CG05b a home was claimed'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ub);
  -- CG06 with home_location: the claim works
  perform public.jc_consent_record('home_location', v_loc);
  v := public.jc_home_claim_v2('north', 'villa', null, '1');
  v_home := (v -> 'home' ->> 'id')::uuid;
  if v_home is null then raise exception 'FAIL CG06 claim with consent: %', v; end if;
  v_tok := public.jc_invite_create() ->> 'token';
  -- CG07 invite accept without home_location → refused, not in the household
  perform pg_temp.s68_as(uc);
  perform public.jc_consent_record('join', v_join);
  perform public.jc_join_v2('testville68', 'S68-JOIN-CODE-01');
  msg := pg_temp.s68_err(format('select public.jc_invite_accept_v2(%L)', v_tok));
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG07 accept without home_location: %', msg; end if;
  execute 'reset role';
  if exists (select 1 from jc_home_members where user_id = uc) then raise exception 'FAIL CG07b joined the household'; end if;
  execute 'set local role authenticated';
  -- CG08 with it: joined the inviter's home
  perform pg_temp.s68_as(uc);
  perform public.jc_consent_record('home_location', v_loc);
  v := public.jc_invite_accept_v2(v_tok);
  if v ->> 'status' is distinct from 'joined' then raise exception 'FAIL CG08 accept with consent: %', v; end if;
  execute 'reset role';
  if not exists (select 1 from jc_home_members where user_id = uc and home_id = v_home) then
    raise exception 'FAIL CG08b not in the inviter''s home'; end if;
  k := k + 6;

  -- ---------- row 3: the old names ----------
  if (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') -> ' || pg_get_function_result(p.oid), ' | ' order by p.proname)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('jc_join', 'jc_home_claim', 'jc_invite_accept'))
     is distinct from 'jc_home_claim(p_village text, p_type text, p_building text, p_number text) -> jsonb | '
                   || 'jc_invite_accept(p_token text) -> jsonb | jc_join(p_community text, p_code text) -> jsonb' then
    raise exception 'FAIL CG09 an old signature changed'; end if;
  if not has_function_privilege('authenticated', 'public.jc_join(text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_home_claim(text, text, text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_invite_accept(text)', 'execute') then
    raise exception 'FAIL CG09b an old RPC lost its authenticated grant'; end if;
  -- ud holds every current consent; a fresh invite from ub
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ub);
  v_tok := public.jc_invite_create() ->> 'token';
  perform pg_temp.s68_as(ud);
  perform public.jc_consent_record('join', v_join);
  perform public.jc_consent_record('home_location', v_loc);
  if stage_b then
    -- CG10 every old call refuses with APP_OUTDATED, even with consents
    msg := pg_temp.s68_err($q$select public.jc_join('testville68', 'S68-JOIN-CODE-01')$q$);
    if msg is distinct from 'APP_OUTDATED' then raise exception 'FAIL CG10a old jc_join: %', msg; end if;
    perform public.jc_join_v2('testville68', 'S68-JOIN-CODE-01');   -- now a member, so claim / accept reach their bodies
    msg := pg_temp.s68_err($q$select public.jc_home_claim('north', 'villa', null, '2')$q$);
    if msg is distinct from 'APP_OUTDATED' then raise exception 'FAIL CG10b old jc_home_claim: %', msg; end if;
    msg := pg_temp.s68_err(format('select public.jc_invite_accept(%L)', v_tok));
    if msg is distinct from 'APP_OUTDATED' then raise exception 'FAIL CG10c old jc_invite_accept: %', msg; end if;
    execute 'reset role';
    -- CG11 nothing was written by the refused calls
    if exists (select 1 from jc_home_members where user_id = ud)
       or exists (select 1 from jc_homes where community_id = 'testville68' and number_norm = jc_norm('2'))
       or (select used_at from jc_home_invites
            where token_hash = encode(extensions.digest(v_tok, 'sha256'), 'hex')) is not null then
      raise exception 'FAIL CG11 a refused old call wrote something'; end if;
  else
    -- CGT-a only: the old RPCs still behave as before
    v := public.jc_join('testville68', 'S68-JOIN-CODE-01');
    if v ? 'error' then raise exception 'FAIL CG10a (stage a) old jc_join: %', v; end if;
    v := public.jc_invite_accept(v_tok);
    if v ->> 'status' is distinct from 'joined' then raise exception 'FAIL CG10c (stage a) old jc_invite_accept: %', v; end if;
    execute 'reset role';
  end if;
  k := k + 5;

  -- ---------- row 4: nothing else gated (ua claims a home alone, then loses every consent row) ----------
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ua);
  v_home := (public.jc_home_claim_v2('north', 'villa', null, '5') -> 'home' ->> 'id')::uuid;   -- ua holds home_location (CG02)
  execute 'reset role';
  delete from jc_consents where user_id = ua;
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ua);
  v := public.jc_me_get();
  if v_home is null or (v -> 'home' ->> 'id')::uuid is distinct from v_home then raise exception 'FAIL CG12a me_get: %', v; end if;
  v := public.jc_home_edit('north', 'villa', null, '5A');
  if v -> 'home' ->> 'number' is distinct from '5A' then raise exception 'FAIL CG12b home_edit: %', v; end if;
  perform public.jc_home_pin_set(24.5301, 54.4301);
  if (public.jc_invite_create() ->> 'token') is null then raise exception 'FAIL CG12d invite_create'; end if;
  execute 'reset role';
  -- CG12e "current" = newest listed AND already published: list a newer version of each kind (published today) and a
  -- future-dated join row; an account holding only the older versions is refused, the newer ones pass, the future row
  -- is ignored (else the 2099-01-01 join below would be refused)
  insert into jc_consents (user_id, kind, version) values (ue, 'join', v_join), (ue, 'home_location', v_loc);
  insert into jc_legal_versions (kind, version, published) values
    ('join', '2099-01-01', current_date), ('home_location', '2099-01-01', current_date), ('join', '2099-12-31', '2099-12-31');
  execute 'set local role authenticated';
  perform pg_temp.s68_as(ue);
  msg := pg_temp.s68_err($q$select public.jc_join_v2('testville68', 'S68-JOIN-CODE-01')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG12e older join version accepted: %', msg; end if;
  perform public.jc_consent_record('join', '2099-01-01');
  v := public.jc_join_v2('testville68', 'S68-JOIN-CODE-01');
  if v ? 'error' then raise exception 'FAIL CG12f newest join version refused (or the future row counted): %', v; end if;
  msg := pg_temp.s68_err($q$select public.jc_home_claim_v2('north', 'villa', null, '7')$q$);
  if msg is distinct from 'CONSENT_REQUIRED' then raise exception 'FAIL CG12g older home_location version accepted: %', msg; end if;
  perform public.jc_consent_record('home_location', '2099-01-01');
  v := public.jc_home_claim_v2('north', 'villa', null, '7');
  if v -> 'home' ->> 'id' is null then raise exception 'FAIL CG12h newest home_location version refused: %', v; end if;
  execute 'reset role';
  -- put the version list back, so later slices see only the real versions
  delete from jc_consents where version like '2099-%';
  delete from jc_legal_versions where version like '2099-%';
  k := k + 8;

  -- ---------- row 5: who can execute what ----------
  if has_function_privilege('anon', 'public.jc_join_v2(text, text)', 'execute')
     or has_function_privilege('anon', 'public.jc_home_claim_v2(text, text, text, text)', 'execute')
     or has_function_privilege('anon', 'public.jc_invite_accept_v2(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_join_v2(text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_home_claim_v2(text, text, text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_invite_accept_v2(text)', 'execute') then
    raise exception 'FAIL CG13a _v2 grants'; end if;
  if has_function_privilege('authenticated', 'jc_private.consent_current(uuid, text)', 'execute')
     or has_function_privilege('anon', 'jc_private.consent_current(uuid, text)', 'execute') then
    raise exception 'FAIL CG13b consent_current is callable'; end if;
  if stage_b and (
        has_function_privilege('authenticated', 'jc_private.jc_join_core(text, text)', 'execute')
     or has_function_privilege('authenticated', 'jc_private.jc_home_claim_core(text, text, text, text)', 'execute')
     or has_function_privilege('authenticated', 'jc_private.jc_invite_accept_core(text)', 'execute')
     or has_function_privilege('service_role', 'jc_private.jc_join_core(text, text)', 'execute')
     or has_function_privilege('anon', 'jc_private.jc_join_core(text, text)', 'execute')) then
    raise exception 'FAIL CG13c a *_core body is callable'; end if;
  k := k + 3;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
