-- RE-2 — the shared `events` organizer code is retired (contract docs/plans/RE-2-contract.md; audit
-- docs/qa/grant-model-audit-2026-12-12.md G1–G4, G6–G8).
-- Done-when → tests: row 1 R01 · row 2 R02 · row 3 R03 · row 4 R04 · row 5 R05 · row 5b R05b · row 6 R06.
-- R01, R02, R03, R05, R05b and R06 fail on the schema live before RE-2; R04 holds before and after.
-- Own communities (testville49, testville49b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).
-- Calls run as postgres with the caller's JWT claims set (how every SECURITY DEFINER RPC sees auth.uid()); the
-- joins run as authenticated, as residents do.

do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000004901';  -- community admin by the community code
  er uuid := '00000000-0000-4000-8000-000000004902';  -- AG-1 `events` role
  pe uuid := '00000000-0000-4000-8000-000000004903';  -- per-event admin of evt only
  rs uuid := '00000000-0000-4000-8000-000000004904';  -- resident with a home (pin target)
  c2 uuid := '00000000-0000-4000-8000-000000004905';  -- community admin by role
  dl uuid := '00000000-0000-4000-8000-000000004906';  -- community admin by role who deletes their account
  st uuid := '00000000-0000-4000-8000-000000004907';  -- community code unlock that goes stale
  sr uuid := '00000000-0000-4000-8000-000000004908';  -- community code unlock whose code is rotated away
  x1 uuid := '00000000-0000-4000-8000-000000004909';  -- account of testville49b (R06)
  x2 uuid := '00000000-0000-4000-8000-000000004910';  -- account of testville49 (R05b)
  ra uuid := '00000000-0000-4000-8000-000000004911';  -- community admin by role (R02 cross-community refresh)
  u3 uuid := '00000000-0000-4000-8000-000000004912';  -- accepts event-admin links
  k int := 0; v jsonb; v_res text; v_code text; s text; evt uuid; v_home uuid;
  t_dl text; t_st text; t_sr text; t_c2 text;
begin
  execute $f$create function pg_temp.s49_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s49_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s49_as(uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values
    (ca, 'ca@s49.test'), (er, 'er@s49.test'), (pe, 'pe@s49.test'), (rs, 'rs@s49.test'), (c2, 'c2@s49.test'),
    (dl, 'dl@s49.test'), (st, 'st@s49.test'), (sr, 'sr@s49.test'), (x1, 'x1@s49.test'), (x2, 'x2@s49.test'),
    (ra, 'ra@s49.test'), (u3, 'u3@s49.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville49',  'Testville 49',  24.53, 54.43, '{"events": {"enabled": true}}'),
    ('testville49b', 'Testville 49b', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville49', 'north', 'North'), ('testville49b', 'north', 'North');
  perform jc_code_set('testville49',  'join',      'S49-JOIN-CODE-01');
  perform jc_code_set('testville49',  'community', 'S49-COMMUNITY-01');
  perform jc_code_set('testville49b', 'join',      'S49B-JOIN-CODE-01');
  perform jc_code_set('testville49b', 'community', 'S49B-COMMUNITY-1');

  execute 'set local role authenticated';
  foreach s in array array[ca::text, er::text, pe::text, rs::text, c2::text, dl::text, st::text, sr::text, x2::text, ra::text, u3::text] loop
    perform pg_temp.s49_as(s::uuid); perform jc_join('testville49', 'S49-JOIN-CODE-01');
  end loop;
  perform pg_temp.s49_as(rs); perform jc_home_claim('north', 'villa', null, '1');
  perform pg_temp.s49_as(x1); perform jc_join('testville49b', 'S49B-JOIN-CODE-01');
  perform pg_temp.s49_as(ca); perform jc_admin_unlock('S49-COMMUNITY-01');
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values
    (er, 'testville49', 'events'), (c2, 'testville49', 'community'), (dl, 'testville49', 'community'),
    (ra, 'testville49', 'community');
  insert into jc_events (community_id, slug, title_en, status) values ('testville49', 's49-night', 'S49 night', 'live')
  returning id into evt;
  insert into jc_event_admins (event_id, user_id, community_id, granted_by) values (evt, pe, 'testville49', c2);
  select h.id into v_home from jc_homes h join jc_home_members m on m.home_id = h.id where m.user_id = rs;
  if (select count(*) from jc_admin_grants where community_id = 'testville49') <> 1 or v_home is null then
    raise exception 'FAIL R00 fixture: % grants, home %',
      (select count(*) from jc_admin_grants where community_id = 'testville49'), v_home; end if;

  -- ---------- R01 no retired-scope code or code grant exists, and the schema refuses one (row 1) ----------
  if exists (select 1 from jc_codes where scope not in ('join', 'community'))
     or exists (select 1 from jc_admin_grants where scope <> 'community') then
    raise exception 'FAIL R01a a retired-scope code or grant is left'; end if;
  foreach s in array array['events', 'bookings', 'pets'] loop
    begin
      insert into jc_codes (community_id, scope, code_hash) values ('testville49', s, 'not-a-hash');
      v_res := 'stored';
    exception when check_violation then v_res := 'refused';
    end;
    if v_res is distinct from 'refused' then raise exception 'FAIL R01b a % code row was stored', s; end if;
  end loop;
  begin
    insert into jc_admin_grants (user_id, community_id, scope, code_version) values (er, 'testville49', 'events', 1);
    v_res := 'stored';
  exception when check_violation then v_res := 'refused';
  end;
  if v_res is distinct from 'refused' then raise exception 'FAIL R01c an events code grant was stored'; end if;
  if (select pg_get_constraintdef(oid) from pg_constraint where conname = 'jc_codes_scope_check')
       is distinct from 'CHECK ((scope = ANY (ARRAY[''join''::text, ''community''::text])))'
     or (select pg_get_constraintdef(oid) from pg_constraint where conname = 'jc_admin_grants_scope_check')
       is distinct from 'CHECK ((scope = ''community''::text))' then
    raise exception 'FAIL R01d CHECK definitions: % / %',
      (select pg_get_constraintdef(oid) from pg_constraint where conname = 'jc_codes_scope_check'),
      (select pg_get_constraintdef(oid) from pg_constraint where conname = 'jc_admin_grants_scope_check'); end if;
  k := k + 4;

  -- ---------- R02 rotate: join and community only; the refresh touches the caller's own community only (row 2) ----------
  perform pg_temp.s49_as(ca);
  foreach s in array array['events', 'bookings', 'pets'] loop
    v_res := pg_temp.s49_err(format('select jc_admin_code_rotate(%L)', s));
    if v_res is distinct from 'BAD_SCOPE' then raise exception 'FAIL R02a rotate %: %', s, v_res; end if;
  end loop;
  if (select array_agg(scope order by scope) from jc_codes where community_id = 'testville49')
     is distinct from array['community', 'join'] then
    raise exception 'FAIL R02b a code row was minted: %', (select array_agg(scope) from jc_codes where community_id = 'testville49'); end if;
  v := jc_admin_code_rotate('community');
  v_code := v ->> 'code';
  if v_code is null or (v ->> 'version')::int <> 2
     or (select code_version from jc_admin_grants where user_id = ca) is distinct from 2 then
    raise exception 'FAIL R02c community rotation: % / grant v%', v - 'code', (select code_version from jc_admin_grants where user_id = ca); end if;
  v := jc_admin_code_rotate('join');
  if v ->> 'code' is null or (v ->> 'version')::int <> 2 then raise exception 'FAIL R02d join rotation'; end if;
  -- a community grant recorded for another community is never refreshed by this community's rotation. No RPC can
  -- make that row (the (user_id, community_id) key ties a grant to its holder's account), so the key is dropped inside
  -- this sub-block only; raising at its end rolls the sub-block back (as s47 A01). lock_timeout keeps live traffic out.
  begin
    set local lock_timeout = '2s';
    alter table jc_admin_grants drop constraint jc_admin_grants_user_id_community_id_fkey;
    insert into jc_admin_grants (user_id, community_id, scope, code_version)
    select ra, 'testville49b', 'community', c.version from jc_codes c where c.community_id = 'testville49b' and c.scope = 'community';
    perform pg_temp.s49_as(ra);
    perform jc_admin_code_rotate('community');                                -- ra is a community admin of 49 by role
    raise exception 'S49_UNDO v=%', (select code_version from jc_admin_grants where user_id = ra);
  exception when others then v_res := sqlerrm;
  end;
  if v_res is distinct from 'S49_UNDO v=1' then raise exception 'FAIL R02e another community''s grant refreshed: %', v_res; end if;
  if (select (select version from jc_codes where community_id = 'testville49' and scope = 'community')) <> 2
     or exists (select 1 from jc_admin_grants where user_id = ra) then
    raise exception 'FAIL R02f sub-block not rolled back'; end if;
  k := k + 6;

  -- ---------- R03 the lock: only the community code unlocks; signatures unchanged (row 3) ----------
  -- a leftover events code row: the schema refuses it now; before RE-2 it was stored and unlocked events
  begin
    insert into jc_codes (community_id, scope, code_hash)
    values ('testville49', 'events', extensions.crypt(jc_code_canon('S49-OLD-EVENTS-01'), extensions.gen_salt('bf', 4)));
  exception when check_violation then null;
  end;
  perform pg_temp.s49_as(rs);
  v := jc_admin_unlock('S49-OLD-EVENTS-01');
  if v is distinct from '{"error": "BAD_ADMIN"}'::jsonb then raise exception 'FAIL R03a old events code: %', v; end if;
  if exists (select 1 from jc_admin_grants where user_id = rs) then raise exception 'FAIL R03b a grant was recorded'; end if;
  perform pg_temp.s49_as(x2);
  v := jc_admin_unlock(v_code);                                                -- the rotated community code (R02c)
  if v is distinct from '["community"]'::jsonb
     or (select community_id || ':' || code_version from jc_admin_grants where user_id = x2) is distinct from 'testville49:2' then
    raise exception 'FAIL R03c community code: %', v; end if;
  if pg_get_function_identity_arguments('jc_admin_unlock'::regproc) <> 'p_code text'
     or pg_get_function_result('jc_admin_unlock'::regproc) <> 'jsonb'
     or pg_get_function_identity_arguments('jc_admin_code_rotate'::regproc) <> 'p_scope text'
     or pg_get_function_result('jc_admin_code_rotate'::regproc) <> 'jsonb'
     or not has_function_privilege('authenticated', 'jc_admin_unlock(text)', 'execute')
     or not has_function_privilege('authenticated', 'jc_admin_code_rotate(text)', 'execute')
     or has_function_privilege('anon', 'jc_admin_unlock(text)', 'execute')
     or has_function_privilege('anon', 'jc_admin_code_rotate(text)', 'execute') then
    raise exception 'FAIL R03d signature or grants changed'; end if;
  k := k + 4;

  -- ---------- R04 events role and community admin run the events-wide tools; a per-event admin doesn't (row 4) ----------
  foreach s in array array[er::text, ca::text] loop
    perform pg_temp.s49_as(s::uuid);
    v := jc_admin_event_save(null, format('{"slug": "s49-%s", "title_en": "S49 draft"}', left(s, 8) || right(s, 2))::jsonb);
    if not exists (select 1 from jsonb_array_elements(v) e where e ->> 'slug' = 's49-' || left(s, 8) || right(s, 2)) then
      raise exception 'FAIL R04a % create', s; end if;
    foreach v_res in array array[
        format('select jc_admin_event_publish(%L)', evt),
        format('select jc_admin_event_announce(%L)', evt),
        format('select jc_admin_broadcast_set_event(''S49 notice'', %L)', evt)] loop
      if pg_temp.s49_err(v_res) is not distinct from 'NOT_ADMIN' then raise exception 'FAIL R04b % refused: %', s, v_res; end if;
    end loop;
    v_res := pg_temp.s49_err(format('select jc_admin_home_pin_set(%L, 24.53, 54.43)', v_home));
    if v_res is not null then raise exception 'FAIL R04c % home pin: %', s, v_res; end if;
  end loop;
  perform pg_temp.s49_as(pe);
  if pg_temp.s49_err('select jc_admin_event_save(null, ''{"slug": "s49-pe", "title_en": "Nope"}'')') is distinct from 'NOT_ADMIN'
     or pg_temp.s49_err(format('select jc_admin_event_publish(%L)', evt)) is distinct from 'NOT_ADMIN'
     or pg_temp.s49_err(format('select jc_admin_event_announce(%L)', evt)) is distinct from 'NOT_ADMIN' then
    raise exception 'FAIL R04d per-event admin reached an events-wide tool'; end if;
  if pg_temp.s49_err(format('select jc_admin_event_save(%L, ''{"title_en": "S49 night (edited)"}'')', evt)) is not null then
    raise exception 'FAIL R04e per-event admin can''t run their own event'; end if;
  k := k + 5;

  -- ---------- R05 an event-admin link dies with its creator's authority (row 5) ----------
  perform pg_temp.s49_as(st); perform jc_admin_unlock(v_code);              -- the current community code (R02c)
  perform pg_temp.s49_as(sr); perform jc_admin_unlock(v_code);
  perform pg_temp.s49_as(dl); t_dl := jc_event_admin_link_create(evt) ->> 'token';
  perform pg_temp.s49_as(st); t_st := jc_event_admin_link_create(evt) ->> 'token';
  perform pg_temp.s49_as(sr); t_sr := jc_event_admin_link_create(evt) ->> 'token';
  perform pg_temp.s49_as(c2); t_c2 := jc_event_admin_link_create(evt) ->> 'token';
  if t_dl is null or t_st is null or t_sr is null or t_c2 is null then raise exception 'FAIL R05 fixture: a link was not made'; end if;
  delete from auth.users where id = dl;                                         -- (a) the creator's account is deleted
  update jc_admin_grants set last_used_at = now() - interval '61 days' where user_id = st;   -- (b) grant gone stale
  perform pg_temp.s49_as(u3);
  if pg_temp.s49_err(format('select jc_event_admin_accept(%L)', t_dl)) is distinct from 'BAD_LINK' then
    raise exception 'FAIL R05a deleted creator''s link accepted'; end if;
  if pg_temp.s49_err(format('select jc_event_admin_accept(%L)', t_st)) is distinct from 'BAD_LINK' then
    raise exception 'FAIL R05s stale creator''s link accepted'; end if;
  perform jc_code_set('testville49', 'community', 'S49-COMMUNITY-03');         -- (c) sr's code rotated away
  perform pg_temp.s49_as(u3);
  if pg_temp.s49_err(format('select jc_event_admin_accept(%L)', t_sr)) is distinct from 'BAD_LINK' then
    raise exception 'FAIL R05r rotated-away creator''s link accepted'; end if;
  if exists (select 1 from jc_event_admins where user_id = u3) then raise exception 'FAIL R05d u3 became an event admin'; end if;
  v := jc_event_admin_accept(t_c2);
  if (v ->> 'event_id')::uuid is distinct from evt
     or not exists (select 1 from jc_event_admins where user_id = u3 and event_id = evt) then
    raise exception 'FAIL R05e a current admin''s link: %', v; end if;
  k := k + 5;

  -- ---------- R05b the community unlock never keeps a grant recorded under another community (row 5b) ----------
  begin
    set local lock_timeout = '2s';
    alter table jc_admin_grants drop constraint jc_admin_grants_user_id_community_id_fkey;
    update jc_admin_grants set community_id = 'testville49b' where user_id = x2;   -- x2's account is in testville49
    perform pg_temp.s49_as(x2);
    v := jc_admin_unlock('S49-COMMUNITY-03');
    raise exception 'S49_UNDO %', (select community_id from jc_admin_grants where user_id = x2);
  exception when others then v_res := sqlerrm;
  end;
  if v_res is distinct from 'S49_UNDO testville49' then raise exception 'FAIL R05b stale community kept: %', v_res; end if;
  if (select community_id from jc_admin_grants where user_id = x2) is distinct from 'testville49'
     or not exists (select 1 from pg_constraint where conname = 'jc_admin_grants_user_id_community_id_fkey') then
    raise exception 'FAIL R05b2 sub-block not rolled back'; end if;
  k := k + 2;

  -- ---------- R06 a grant or role recorded for another community never counts (row 6) ----------
  -- x1's account is in testville49b; give x1 a current community code grant and an events role recorded for
  -- testville49 (keys dropped inside the sub-block only, as above)
  begin
    set local lock_timeout = '2s';
    alter table jc_admin_grants drop constraint jc_admin_grants_user_id_community_id_fkey;
    alter table jc_module_admins drop constraint jc_module_admins_user_id_community_id_fkey;
    insert into jc_admin_grants (user_id, community_id, scope, code_version)
    select x1, 'testville49', 'community', c.version from jc_codes c where c.community_id = 'testville49' and c.scope = 'community';
    insert into jc_module_admins (user_id, community_id, scope) values (x1, 'testville49', 'events');
    perform pg_temp.s49_as(x1);
    raise exception 'S49_UNDO has_events=% has_community=% organizer=% scopes=%',
      jc_admin_has('events'), jc_admin_has('community'), jc_events_organizer(), jc_me_get() -> 'admin_scopes';
  exception when others then v_res := sqlerrm;
  end;
  if v_res is distinct from 'S49_UNDO has_events=f has_community=f organizer=f scopes=[]' then
    raise exception 'FAIL R06 another community''s grant or role counted: %', v_res; end if;
  if exists (select 1 from jc_admin_grants where user_id = x1) or exists (select 1 from jc_module_admins where user_id = x1)
     or not exists (select 1 from pg_constraint where conname = 'jc_module_admins_user_id_community_id_fkey') then
    raise exception 'FAIL R06b sub-block not rolled back'; end if;
  -- the same caller's own-community answers still work (no false negatives from the new filter)
  perform pg_temp.s49_as(er);
  if not jc_admin_has('events') or jc_admin_has('community') or not jc_events_organizer()
     or jc_me_get() -> 'admin_scopes' is distinct from '["events"]'::jsonb then
    raise exception 'FAIL R06c own-community role'; end if;
  perform pg_temp.s49_as(x2); perform jc_admin_unlock('S49-COMMUNITY-03');   -- R05's rotation ended x2's v2 grant
  if not jc_admin_has('pets') or not jc_events_organizer() or jc_me_get() -> 'admin_scopes' is distinct from '["community"]'::jsonb then
    raise exception 'FAIL R06d own-community code grant'; end if;
  perform set_config('request.jwt.claims', '', true);
  if jc_admin_has('events') or jc_events_organizer() then raise exception 'FAIL R06e signed out counted as admin'; end if;
  k := k + 5;

  perform set_config('request.jwt.claims', '', true);
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's49_retire_events_code: % checks passed', k;
end
$t$;
