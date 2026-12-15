-- MK-WA-a — the Marketplace WhatsApp classifieds group link (DB). Contract docs/plans/MK-WA-a-contract.md:
--   row 1 WA01–WA05 · row 2 WA10–WA18 · row 3 WA20–WA21 · row 4 WA30–WA35 (+ 00_grants) · row 5 WA40–WA43 ·
--   row 6 WA50–WA52.
-- Each fails on the code live before MK-WA-a (neither jc_market_group_get nor jc_admin_market_group_set exists).
-- Own communities (testville56, testville56b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000005601';  -- community admin (community code)
  ma uuid := '00000000-0000-4000-8000-000000005602';  -- Marketplace admin (role)
  pa uuid := '00000000-0000-4000-8000-000000005603';  -- Pets admin (role): not a Marketplace admin
  r1 uuid := '00000000-0000-4000-8000-000000005604';  -- resident
  ob uuid := '00000000-0000-4000-8000-000000005605';  -- community admin of testville56b
  good text := 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQr56';
  pets text := 'https://chat.whatsapp.com/PeTsGrOuPlInK5600000';
  v jsonb; k int := 0; n int; msg text; s text;
begin
  execute $f$create function pg_temp.s56_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s56_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s56_as(uuid), pg_temp.s56_err(text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s56.test'), (ma, 'ma@s56.test'), (pa, 'pa@s56.test'),
    (r1, 'r1@s56.test'), (ob, 'ob@s56.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville56', 'Testville 56', 24.53, 54.43, '{"marketplace": {"enabled": true}, "pets": {"enabled": true}}'),
    ('testville56b', 'Testville 56b', 24.53, 54.43, '{"marketplace": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville56', 'north', 'North'), ('testville56b', 'north', 'North');
  perform jc_code_set('testville56', 'join', 'S56-JOIN-CODE-01');
  perform jc_code_set('testville56', 'community', 'S56-COMMUNITY-01');
  perform jc_code_set('testville56b', 'join', 'S56-JOIN-CODE-02');
  perform jc_code_set('testville56b', 'community', 'S56-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s56_as(c1); perform jc_join('testville56', 'S56-JOIN-CODE-01'); perform jc_admin_unlock('S56-COMMUNITY-01');
  perform pg_temp.s56_as(ob); perform jc_join('testville56b', 'S56-JOIN-CODE-02'); perform jc_admin_unlock('S56-COMMUNITY-02');
  foreach s in array array[ma::text, pa::text, r1::text] loop
    perform pg_temp.s56_as(s::uuid); perform jc_join('testville56', 'S56-JOIN-CODE-01');
  end loop;
  perform pg_temp.jc_test_role(ma, 'marketplace');
  perform pg_temp.jc_test_role(pa, 'pets');

  -- ================= row 1: a Marketplace or community admin saves, a blank save clears =================
  perform pg_temp.s56_as(r1);
  if jc_market_group_get() ->> 'link' is not null then raise exception 'FAIL WA01 link before any set'; end if;
  perform pg_temp.s56_as(ma);
  v := jc_admin_market_group_set('  ' || good || '  ');                                   -- spaces around it trimmed
  if v ->> 'link' is distinct from good then raise exception 'FAIL WA02 Marketplace admin set: %', v; end if;
  perform pg_temp.s56_as(c1);
  v := jc_admin_market_group_set('https://chat.whatsapp.com/CoMmUnItYaDmIn5600');
  if v ->> 'link' is distinct from 'https://chat.whatsapp.com/CoMmUnItYaDmIn5600' then raise exception 'FAIL WA03 community admin set: %', v; end if;
  v := jc_admin_market_group_set('   ');
  if v ->> 'link' is not null then raise exception 'FAIL WA04 blank clears: %', v; end if;
  execute 'reset role';
  if (select market_group_link from jc_communities where id = 'testville56') is not null then raise exception 'FAIL WA05 clear stored'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s56_as(ma);
  perform jc_admin_market_group_set(good);
  k := k + 5;

  -- ================= row 2: anything else → BAD_LINK, nothing stored =================
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''http://chat.whatsapp.com/AbCdEfGhIjKlMnOpQr56'')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA10 http: %', msg; end if;
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://wa.me/971500000000'')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA11 wa.me: %', msg; end if;
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQr56?x=<script>'')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA12 trailing text: %', msg; end if;
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/' || repeat('A', 200) || ''')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA13 over 200 characters: %', msg; end if;
  -- WA15–WA18 the invite code's length: 16–40 letters or digits (database review L4)
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/' || repeat('a', 15) || ''')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA15 15-character code: %', msg; end if;
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/' || repeat('B', 41) || ''')');
  if msg is distinct from 'BAD_LINK' then raise exception 'FAIL WA16 41-character code: %', msg; end if;
  execute 'reset role';
  if (select market_group_link from jc_communities where id = 'testville56') is distinct from good then
    raise exception 'FAIL WA14 a refused save changed the stored link'; end if;
  execute 'set local role authenticated';
  if jc_admin_market_group_set('https://chat.whatsapp.com/' || repeat('c', 16)) ->> 'link' is distinct from
     'https://chat.whatsapp.com/' || repeat('c', 16) then raise exception 'FAIL WA17 16-character code refused'; end if;
  if jc_admin_market_group_set('https://chat.whatsapp.com/' || repeat('D', 40)) ->> 'link' is distinct from
     'https://chat.whatsapp.com/' || repeat('D', 40) then raise exception 'FAIL WA18 40-character code refused'; end if;
  perform jc_admin_market_group_set(good);
  k := k + 9;

  -- ================= row 3: a resident or another section's admin → NOT_ADMIN, unchanged =================
  perform pg_temp.s56_as(r1);
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/ReSiDeNtTrIeS5600'')');
  if msg is distinct from 'NOT_ADMIN' then raise exception 'FAIL WA20 resident set the link: %', msg; end if;
  perform pg_temp.s56_as(pa);
  msg := pg_temp.s56_err('select jc_admin_market_group_set(''https://chat.whatsapp.com/PeTsAdMiNtRiEs5600'')');
  if msg is distinct from 'NOT_ADMIN' then raise exception 'FAIL WA21 Pets admin set the Marketplace link: %', msg; end if;
  execute 'reset role';
  if (select market_group_link from jc_communities where id = 'testville56') is distinct from good then
    raise exception 'FAIL WA21b a refused admin changed the stored link'; end if;
  execute 'set local role authenticated';
  k := k + 3;

  -- ================= row 4: members read while Marketplace is on; others never =================
  perform pg_temp.s56_as(r1);
  if jc_market_group_get() ->> 'link' is distinct from good then raise exception 'FAIL WA30 member read'; end if;
  perform pg_temp.s56_as(ob);
  if jc_market_group_get() ->> 'link' is not null then raise exception 'FAIL WA31 another community read the link'; end if;
  execute 'reset role';
  update jc_communities set modules = '{"marketplace": {"enabled": false}, "pets": {"enabled": true}}' where id = 'testville56';
  execute 'set local role authenticated';
  perform pg_temp.s56_as(r1);
  msg := pg_temp.s56_err('select jc_market_group_get()');
  if msg is distinct from 'MODULE_OFF' then raise exception 'FAIL WA32 Marketplace off: %', msg; end if;
  execute 'reset role';
  update jc_communities set modules = '{"marketplace": {"enabled": true}, "pets": {"enabled": true}}' where id = 'testville56';
  if has_function_privilege('anon', 'public.jc_market_group_get()', 'execute') then raise exception 'FAIL WA33 anon can read'; end if;
  if has_function_privilege('anon', 'public.jc_admin_market_group_set(text)', 'execute') then raise exception 'FAIL WA34 anon can set'; end if;
  if jc_config_get('testville56')::text like '%chat.whatsapp.com%' then raise exception 'FAIL WA35 link in the signed-out config'; end if;
  k := k + 6;

  -- ================= row 5: one log row per save / clear, a fingerprint, never the link =================
  select count(*) into n from jc_admin_log where community_id = 'testville56' and action = 'market_group_set';
  if n <> 7 then raise exception 'FAIL WA40 % log rows, expected 7 (set, set, clear, set, set 16, set 40, set)', n; end if;
  if (select target ->> 'ref' from jc_admin_log where community_id = 'testville56' and action = 'market_group_set'
       order by id desc limit 1) is distinct from left(md5(good), 8) then raise exception 'FAIL WA41 no 8-character fingerprint'; end if;
  if exists (select 1 from jc_admin_log where community_id = 'testville56' and target::text like '%whatsapp%') then
    raise exception 'FAIL WA42 the link was written to the admin log'; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville56' and action = 'market_group_set'
                  and (target ->> 'set')::boolean = false and target ->> 'ref' is null) then
    raise exception 'FAIL WA43 the clear was not logged as set = false'; end if;
  k := k + 4;

  -- ================= row 6: the Pets group link is a separate thing =================
  execute 'set local role authenticated';
  perform pg_temp.s56_as(c1);
  perform jc_admin_pets_group_set(pets);
  perform pg_temp.s56_as(r1);
  if jc_market_group_get() ->> 'link' is distinct from good then raise exception 'FAIL WA50 Pets set changed the Marketplace link'; end if;
  if jc_pets_group_get() ->> 'link' is distinct from pets then raise exception 'FAIL WA51 Pets link not its own'; end if;
  perform pg_temp.s56_as(ma);
  perform jc_admin_market_group_set('');
  perform pg_temp.s56_as(r1);
  if jc_pets_group_get() ->> 'link' is distinct from pets then raise exception 'FAIL WA52 clearing Marketplace cleared Pets'; end if;
  execute 'reset role';
  k := k + 3;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
