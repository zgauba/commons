-- MK-a — Marketplace, Buy & Sell (DB). Contract docs/plans/MK-a-contract.md:
--   row 1 MK01–MK14 · row 2 MK20–MK31 · row 3 MK40–MK55 · row 4 MK60–MK72 · row 5 MK80–MK94 · row 6 MK100–MK112 ·
--   row 7 MK120–MK126 (+ s45 MS11: `marketplace` is no longer refused).
-- Each fails on the code live before MK-a (none of the jc_market_* functions exist).
-- Own communities (testville53, testville53b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000005301';  -- community admin (community code)
  ma uuid := '00000000-0000-4000-8000-000000005302';  -- Marketplace admin (AG-1 role)
  pa uuid := '00000000-0000-4000-8000-000000005303';  -- Pets admin (role)
  cc uuid := '00000000-0000-4000-8000-000000005304';  -- Cats coordinator (role)
  r1 uuid := '00000000-0000-4000-8000-000000005305';  -- resident, home 5
  r2 uuid := '00000000-0000-4000-8000-000000005306';  -- resident, home 6
  r3 uuid := '00000000-0000-4000-8000-000000005307';  -- resident, home 7
  r4 uuid := '00000000-0000-4000-8000-000000005308';  -- resident, r1's home (invite)
  nh uuid := '00000000-0000-4000-8000-000000005309';  -- member without a home
  ob uuid := '00000000-0000-4000-8000-00000000530a';  -- community admin of testville53b, with a home
  lv uuid := '00000000-0000-4000-8000-00000000530b';  -- leaves their home
  dl uuid := '00000000-0000-4000-8000-00000000530c';  -- deletes their account
  cp uuid := '00000000-0000-4000-8000-00000000530d';  -- per-account caps
  hp uuid := '00000000-0000-4000-8000-00000000530e';  -- per-home + per-community caps
  fl uuid := '00000000-0000-4000-8000-00000000530f';  -- filler poster (listings inserted directly)
  rr uuid := '00000000-0000-4000-8000-000000005310';  -- reporter (report cap)
  ph uuid := '00000000-0000-4000-8000-000000005311';  -- photos
  h1 uuid; h2 uuid; hhp uuid; hfl uuid;
  l1 uuid := '00000000-0000-4000-8000-0000000053a1';  -- r1 For sale
  lf uuid := '00000000-0000-4000-8000-0000000053a2';  -- r1 Free
  la uuid := '00000000-0000-4000-8000-0000000053a3';  -- r2 → sold
  lb uuid := '00000000-0000-4000-8000-0000000053a4';  -- r2 → given
  lc uuid := '00000000-0000-4000-8000-0000000053a5';  -- r2 → closed
  ld uuid := '00000000-0000-4000-8000-0000000053a6';  -- r3 → admin remove
  le uuid := '00000000-0000-4000-8000-0000000053a7';  -- r3 → day 90 (job), photo, deleted 30 days on
  lg uuid := '00000000-0000-4000-8000-0000000053a8';  -- lv (leaves home)
  lh uuid := '00000000-0000-4000-8000-0000000053a9';  -- dl (account deleted)
  l3 uuid := '00000000-0000-4000-8000-0000000053aa';  -- r4 check-ins, expiry, relist
  x1 uuid := '00000000-0000-4000-8000-0000000053ab';
  x2 uuid := '00000000-0000-4000-8000-0000000053ac';
  x3 uuid := '00000000-0000-4000-8000-0000000053ad';
  lp uuid := '00000000-0000-4000-8000-0000000053ae';  -- ph photos
  ids uuid[]; fills uuid[]; lr uuid; lhd uuid; lm uuid; lq uuid;
  v jsonb; w jsonb; k int := 0; n int; n2 int; e text; s text; p1 text; p2 text; pp text; v_exp timestamptz; fl_mask text; p0 text;
  v_meta jsonb := '{"size": 2048, "mimetype": "image/jpeg"}';
  c12 text[] := array['furniture_home', 'appliances', 'electronics', 'kids_baby', 'toys_games', 'sports_outdoors',
                      'vehicles', 'tools_garden', 'building', 'party_events', 'clothing_books', 'other'];
  fns text[] := array['jc_market_list(text,boolean)', 'jc_market_get(uuid)',
    'jc_market_save(uuid,text,text,text,text,integer,text)', 'jc_market_still(uuid)', 'jc_market_relist(uuid,text)',
    'jc_market_ended_dismiss(uuid)', 'jc_market_close(uuid,text)', 'jc_market_report(uuid,text,text)',
    'jc_market_photo_begin(uuid,text)', 'jc_market_photo_commit(uuid,text)', 'jc_market_photo_remove(text)',
    'jc_market_for_me()', 'jc_admin_market_queue(text)', 'jc_admin_market_hide(uuid,text)',
    'jc_admin_market_unhide(uuid)', 'jc_admin_market_remove(uuid,text)', 'jc_admin_market_dismiss(uuid)'];
  internal text[] := array['jc_market_visible(jc_market_listings)', 'jc_market_photos(uuid)',
    'jc_market_card(jc_market_listings,boolean)', 'jc_market_phone(text)', 'jc_market_caps(uuid,text,uuid)',
    'jc_market_mod_caps(text)', 'jc_market_retention()'];
begin
  execute $f$create function pg_temp.s53_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s53_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s53_ids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'id'), '{}') from jsonb_array_elements(d) x $b$$f$;
  execute $f$create function pg_temp.s53_lids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'listing'), '{}') from jsonb_array_elements(d) x $b$$f$;
  -- n open listings by p_poster (their home), inserted directly, created p_age ago
  execute $f$create function pg_temp.s53_put(p_poster uuid, p_n int, p_age interval) returns uuid[] language plpgsql as
    $b$ declare r uuid[] := '{}'; i int; v_id uuid; begin
      for i in 1 .. p_n loop
        v_id := gen_random_uuid();
        insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, contact, created_at, expires_at)
        select v_id, m.community_id, p_poster, m.home_id, 'free', 'other', 'Filler ' || i, '+971500000000',
               now() - p_age, now() - p_age + interval '90 days'
          from jc_home_members m where m.user_id = p_poster;
        r := r || v_id;
      end loop;
      return r; end $b$$f$;
  -- move a listing back in time by p_age (every timestamp at once)
  execute $f$create function pg_temp.s53_age(p_id uuid, p_age interval) returns void language sql as
    $b$ update jc_market_listings set created_at = created_at - p_age, relisted_at = relisted_at - p_age,
          last_confirmed_at = last_confirmed_at - p_age, expires_at = expires_at - p_age, closed_at = closed_at - p_age
        where id = p_id $b$$f$;
  execute 'grant execute on function pg_temp.s53_as(uuid), pg_temp.s53_err(text), pg_temp.s53_ids(jsonb), pg_temp.s53_lids(jsonb) to authenticated';
  execute 'grant execute on function pg_temp.s53_err(text) to anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s53.test'), (ma, 'ma@s53.test'), (pa, 'pa@s53.test'),
    (cc, 'cc@s53.test'), (r1, 'r1@s53.test'), (r2, 'r2@s53.test'), (r3, 'r3@s53.test'), (r4, 'r4@s53.test'),
    (nh, 'nh@s53.test'), (ob, 'ob@s53.test'), (lv, 'lv@s53.test'), (dl, 'dl@s53.test'), (cp, 'cp@s53.test'),
    (hp, 'hp@s53.test'), (fl, 'fl@s53.test'), (rr, 'rr@s53.test'), (ph, 'ph@s53.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville53', 'Testville 53', 24.53, 54.43,
     '{"marketplace": {"enabled": true}, "pets": {"enabled": true}, "cats": {"enabled": true}}'),
    ('testville53b', 'Testville 53b', 24.53, 54.43, '{"marketplace": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville53', 'north', 'North'), ('testville53b', 'north', 'North');
  perform jc_code_set('testville53', 'join', 'S53-JOIN-CODE-01');
  perform jc_code_set('testville53', 'community', 'S53-COMMUNITY-01');
  perform jc_code_set('testville53b', 'join', 'S53-JOIN-CODE-02');
  perform jc_code_set('testville53b', 'community', 'S53-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s53_as(c1); perform jc_join('testville53', 'S53-JOIN-CODE-01'); perform jc_admin_unlock('S53-COMMUNITY-01');
  perform jc_home_claim('north', 'villa', null, '1');
  perform pg_temp.s53_as(ob); perform jc_join('testville53b', 'S53-JOIN-CODE-02'); perform jc_admin_unlock('S53-COMMUNITY-02');
  perform jc_home_claim('north', 'villa', null, '1');
  foreach s in array array[ma::text || ':2', pa::text || ':3', cc::text || ':4', r1::text || ':5', r2::text || ':6',
                           r3::text || ':7', lv::text || ':11', dl::text || ':12', cp::text || ':13', hp::text || ':14',
                           fl::text || ':15', rr::text || ':16', ph::text || ':17', r4::text || ':', nh::text || ':'] loop
    perform pg_temp.s53_as(split_part(s, ':', 1)::uuid); perform jc_join('testville53', 'S53-JOIN-CODE-01');
    if split_part(s, ':', 2) <> '' then
      v := jc_home_claim('north', 'villa', null, split_part(s, ':', 2));
      if split_part(s, ':', 2) = '5' then h1 := (v -> 'home' ->> 'id')::uuid; end if;
      if split_part(s, ':', 2) = '14' then hhp := (v -> 'home' ->> 'id')::uuid; end if;
      if split_part(s, ':', 2) = '15' then hfl := (v -> 'home' ->> 'id')::uuid; end if;
    end if;
  end loop;
  perform pg_temp.jc_test_role(ma, 'marketplace');
  perform pg_temp.jc_test_role(pa, 'pets');
  perform pg_temp.jc_test_role(cc, 'cats');
  execute 'reset role';
  insert into jc_home_members (user_id, community_id, home_id, via) values (r4, 'testville53', h1, 'invite');
  update jc_accounts set display_name = 'Rania Resident' where user_id = r1;
  update jc_accounts set display_name = 'Fiona Filler' where user_id = fl;
  fl_mask := jc_mask_email('fl@s53.test');
  execute 'set local role authenticated';

  -- ================= row 1: post, see, refusals, switch off =================
  -- MK01 a For sale listing; the number is cleaned to international form
  perform pg_temp.s53_as(r1);
  v := jc_market_save(l1, 'sale', 'furniture_home', '  Oak   dining table ', 'Seats six. Pick-up only.', 850, '+971 50-123 4567');
  if v ->> 'title' <> 'Oak dining table' or (v ->> 'price')::int <> 850 or v ->> 'contact' <> '+971501234567'
     or v ->> 'kind' <> 'sale' or (v ->> 'mine')::boolean is not true then
    raise exception 'FAIL MK01 save: %', v; end if;
  k := k + 1;
  -- MK02 another member: in the list, never the number, never a name or email
  perform pg_temp.s53_as(r2);
  v := jc_market_list('sell', false);
  if not (l1::text = any(pg_temp.s53_ids(v))) then raise exception 'FAIL MK02 r2 doesn''t see l1: %', v; end if;
  if exists (select 1 from jsonb_array_elements(v) x where x ? 'contact' or x ? 'poster' or x ? 'name' or x ? 'email') then
    raise exception 'FAIL MK02b list carries a number / poster: %', v; end if;
  if position('Rania' in v::text) > 0 or position('r1@s53' in v::text) > 0 or position(r1::text in v::text) > 0 then
    raise exception 'FAIL MK02c list names the poster: %', v; end if;
  k := k + 3;
  -- MK03 get: the number + the home label, never a name / email / account id
  v := jc_market_get(l1);
  if v ->> 'contact' <> '+971501234567' or v -> 'home' ->> 'number' <> '5' or v -> 'home' ->> 'village' <> 'north'
     or v -> 'home' ->> 'type' <> 'villa' or (v ->> 'reported_by_me')::boolean is not false then
    raise exception 'FAIL MK03 get: %', v; end if;
  if position('Rania' in v::text) > 0 or position('r1@s53' in v::text) > 0 or position(r1::text in v::text) > 0
     or v ? 'poster' or v ? 'name' or v ? 'email' then
    raise exception 'FAIL MK03b get names the poster: %', v; end if;
  k := k + 2;
  -- MK04 another community: NOT_FOUND, not listed
  perform pg_temp.s53_as(ob);
  e := pg_temp.s53_err(format('select jc_market_get(%L)', l1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK04 other community get → %', e; end if;
  if l1::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK04b other community lists l1'; end if;
  -- … and can't edit it by guessing its id
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', ''other'', ''Mine now'', null, 1, ''+971500000001'')', l1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK04c other community edit → %', e; end if;
  k := k + 3;
  -- MK05 anon: every new function denied; authenticated: every new function granted, no internal one
  execute 'reset role';
  foreach s in array fns loop
    if has_function_privilege('anon', 'public.' || s, 'execute') then raise exception 'FAIL MK05 anon can run %', s; end if;
    if not has_function_privilege('authenticated', 'public.' || s, 'execute') then raise exception 'FAIL MK05b authenticated can''t run %', s; end if;
    k := k + 2;
  end loop;
  foreach s in array internal loop
    if has_function_privilege('authenticated', 'public.' || s, 'execute') or has_function_privilege('anon', 'public.' || s, 'execute') then
      raise exception 'FAIL MK05c internal % is callable', s; end if;
    k := k + 1;
  end loop;
  execute 'set local role anon';
  e := pg_temp.s53_err('select jc_market_list(''sell'', false)');
  if e is distinct from 'permission denied for function jc_market_list' then raise exception 'FAIL MK05d anon call → %', e; end if;
  execute 'reset role'; execute 'set local role authenticated';
  k := k + 1;
  -- MK06 the same p_id twice = one listing (the second is an edit)
  perform pg_temp.s53_as(r1);
  v := jc_market_save(l1, 'sale', 'furniture_home', 'Oak dining table', 'Seats six. Pick-up only.', 800, '+971501234567');
  execute 'reset role';
  select count(*) into n from jc_market_listings where id = l1;
  if n <> 1 or (v ->> 'price')::int <> 800 then raise exception 'FAIL MK06 same id twice: % rows, %', n, v; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- MK07 the number is required (both kinds) and must be international
  foreach s in array array['null', '''''', '''   '''] loop
    e := pg_temp.s53_err(format('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''A lamp'', null, null, %s)', s));
    if e is distinct from 'NUMBER_REQUIRED' then raise exception 'FAIL MK07 number % → %', s, e; end if;
    k := k + 1;
  end loop;
  foreach s in array array['12345', 'call me', '+97150', '+9715012345678901', '+971 (0)50 123 4567'] loop
    e := pg_temp.s53_err(format('select jc_market_save(gen_random_uuid(), ''sale'', ''other'', ''A lamp'', null, 5, %L)', s));
    if e is distinct from 'BAD_NUMBER' then raise exception 'FAIL MK07b number % → %', s, e; end if;
    k := k + 1;
  end loop;
  -- 00971… is accepted as +971…
  v := jc_market_save(lf, 'free', 'other', 'Moving boxes', null, null, '00971 55 765 4321');
  if v ->> 'contact' <> '+971557654321' or v ? 'price' then raise exception 'FAIL MK07c 00 prefix: %', v; end if;
  k := k + 1;
  -- MK08 no home → NO_HOME (nothing is written)
  perform pg_temp.s53_as(nh);
  e := pg_temp.s53_err('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''A lamp'', null, null, ''+971500000002'')');
  if e is distinct from 'NO_HOME' then raise exception 'FAIL MK08 no home → %', e; end if;
  k := k + 1;
  -- MK09 all 12 categories, For sale and Free (edits of l1 / lf: no new listing, no cap used)
  perform pg_temp.s53_as(r1);
  foreach s in array c12 loop
    v := jc_market_save(l1, 'sale', s, 'Oak dining table', null, 800, '+971501234567');
    w := jc_market_save(lf, 'free', s, 'Moving boxes', null, null, '+971557654321');
    if v ->> 'category' <> s or w ->> 'category' <> s then raise exception 'FAIL MK09 category % : % / %', s, v, w; end if;
    k := k + 1;
  end loop;
  -- MK10 outside the 12 → BAD_CATEGORY; another kind → BAD_KIND
  foreach s in array array['cars', 'Vehicles', '', 'borrow'] loop
    e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', %L, ''Oak dining table'', null, 800, ''+971501234567'')', l1, s));
    if e is distinct from 'BAD_CATEGORY' then raise exception 'FAIL MK10 category % → %', s, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', null, ''Oak dining table'', null, 800, ''+971501234567'')', l1));
  if e is distinct from 'BAD_CATEGORY' then raise exception 'FAIL MK10b null category → %', e; end if;
  foreach s in array array['wanted', 'Sale'] loop   -- MK-d: 'borrow' is a kind now (s54)
    e := pg_temp.s53_err(format('select jc_market_save(%L, %L, ''other'', ''Oak dining table'', null, 800, ''+971501234567'')', l1, s));
    if e is distinct from 'BAD_KIND' then raise exception 'FAIL MK10c kind % → %', s, e; end if;
    k := k + 1;
  end loop;
  foreach s in array array['Sell', '', 'Borrow'] loop   -- MK-d: 'borrow' is a list now (s54)
    e := pg_temp.s53_err(format('select jc_market_list(%L, false)', s));
    if e is distinct from 'BAD_KIND' then raise exception 'FAIL MK10d list kind % → %', s, e; end if;
    k := k + 1;
  end loop;
  k := k + 1;
  -- MK11 price: a car at AED 85,000 and AED 1,000,000 accepted; 1,000,001 / 0 / -5 refused; Free with a price and
  -- For sale without one refused
  v := jc_market_save(l1, 'sale', 'vehicles', 'Family SUV 2019', null, 85000, '+971501234567');
  if (v ->> 'price')::int <> 85000 or v ->> 'category' <> 'vehicles' then raise exception 'FAIL MK11 car price: %', v; end if;
  v := jc_market_save(l1, 'sale', 'vehicles', 'Family SUV 2019', null, 1000000, '+971501234567');
  if (v ->> 'price')::int <> 1000000 then raise exception 'FAIL MK11b 1,000,000: %', v; end if;
  k := k + 2;
  foreach s in array array['1000001', '0', '-5', 'null'] loop
    e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', ''vehicles'', ''Family SUV 2019'', null, %s, ''+971501234567'')', l1, s));
    if e is distinct from 'BAD_PRICE' then raise exception 'FAIL MK11c sale price % → %', s, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''free'', ''other'', ''Moving boxes'', null, 10, ''+971557654321'')', lf));
  if e is distinct from 'BAD_PRICE' then raise exception 'FAIL MK11d free with a price → %', e; end if;
  k := k + 1;
  v := jc_market_save(l1, 'sale', 'furniture_home', 'Oak dining table', 'Seats six. Pick-up only.', 800, '+971501234567');
  -- MK12 title / description / id
  foreach s in array array['ab', repeat('x', 61), '   ', 'null'] loop
    e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', ''other'', %s, null, 5, ''+971501234567'')', l1,
                                case when s = 'null' then 'null' else quote_literal(s) end));
    if e is distinct from 'BAD_TITLE' then raise exception 'FAIL MK12 title % → %', s, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', ''other'', ''Oak dining table'', %L, 5, ''+971501234567'')', l1, repeat('y', 501)));
  if e is distinct from 'BAD_DESCRIPTION' then raise exception 'FAIL MK12b description 501 → %', e; end if;
  e := pg_temp.s53_err('select jc_market_save(null, ''sale'', ''other'', ''Oak dining table'', null, 5, ''+971501234567'')');
  if e is distinct from 'BAD_FIELDS' then raise exception 'FAIL MK12c null id → %', e; end if;
  k := k + 2;

  -- ================= row 2: the number is never kept beyond its purpose =================
  -- MK20 Sold / Given / Closed: number null, out of the list; again = no-op; outcome must fit the kind
  perform pg_temp.s53_as(r2);
  perform jc_market_save(la, 'sale', 'electronics', 'Old laptop', null, 300, '+971500000020');
  perform jc_market_save(lb, 'free', 'kids_baby', 'Baby cot', null, null, '+971500000020');
  perform jc_market_save(lc, 'sale', 'toys_games', 'Board games', null, 40, '+971500000020');
  foreach s in array array[la::text || ':given', la::text || ':borrowed', lb::text || ':sold', lc::text || ':'] loop
    e := pg_temp.s53_err(format('select jc_market_close(%L, %L)', split_part(s, ':', 1), nullif(split_part(s, ':', 2), '')));
    if e is distinct from 'BAD_OUTCOME' then raise exception 'FAIL MK21 outcome % → %', s, e; end if;
    k := k + 1;
  end loop;
  if jc_market_close(la, 'sold') ->> 'state' <> 'sold' or jc_market_close(lb, 'given') ->> 'state' <> 'given'
     or jc_market_close(lc, 'closed') ->> 'state' <> 'closed' then raise exception 'FAIL MK20 close'; end if;
  if jc_market_close(la, 'closed') ->> 'state' <> 'sold' then raise exception 'FAIL MK20b close again changed it'; end if;
  e := pg_temp.s53_err(format('select jc_market_close(%L, ''sold'')', l1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK20c someone else closes l1 → %', e; end if;
  execute 'reset role';
  select count(*) into n from jc_market_listings where id in (la, lb, lc) and (contact is not null or closed_at is null or closed_by <> r2);
  if n <> 0 then raise exception 'FAIL MK20d % closed listings kept a number', n; end if;
  if (select state from jc_market_listings where id = l1) <> 'open' then raise exception 'FAIL MK20e l1 was closed by another'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if pg_temp.s53_ids(jc_market_list('sell', false)) && array[la::text, lb::text, lc::text] then
    raise exception 'FAIL MK20f a closed listing is listed'; end if;
  -- MK22 a closed listing: NOT_FOUND to others, no number to its poster; can't be edited
  e := pg_temp.s53_err(format('select jc_market_get(%L)', la));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK22 closed get by another → %', e; end if;
  perform pg_temp.s53_as(r2);
  v := jc_market_get(la);
  if v ? 'contact' or v ->> 'state' <> 'sold' or not (v ? 'ended_at') then raise exception 'FAIL MK22b own closed get: %', v; end if;
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''sale'', ''electronics'', ''Old laptop'', null, 300, ''+971500000020'')', la));
  if e is distinct from 'NOT_OPEN' then raise exception 'FAIL MK22c edit a sold listing → %', e; end if;
  k := k + 9;
  -- MK23 the table refuses a closed listing with a number and an open one without
  execute 'reset role';
  e := pg_temp.s53_err(format('update jc_market_listings set contact = ''+971500000020'' where id = %L', la));
  if e is null or e not like '%jc_market_listings_contact%' then raise exception 'FAIL MK23 closed + number → %', e; end if;
  e := pg_temp.s53_err(format('update jc_market_listings set contact = null where id = %L', l1));
  if e is null or e not like '%jc_market_listings_contact%' then raise exception 'FAIL MK23b open without number → %', e; end if;
  k := k + 2;
  execute 'set local role authenticated';
  -- MK24 admin Remove: the number goes
  perform pg_temp.s53_as(r3);
  perform jc_market_save(ld, 'sale', 'other', 'Banned thing', null, 10, '+971500000024');
  perform pg_temp.s53_as(ma);
  v := jc_admin_market_remove(ld, 'banned');
  execute 'reset role';
  if (select contact from jc_market_listings where id = ld) is not null
     or (select state from jc_market_listings where id = ld) <> 'removed' then raise exception 'FAIL MK24 remove kept the number'; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- MK25 day 90 before the job: gone from the lists and get at once; the job then clears the number
  perform pg_temp.s53_as(r3);
  perform jc_market_save(le, 'sale', 'sports_outdoors', 'Kayak', null, 900, '+971500000025');
  pp := jc_market_photo_begin(le, 'jpg') ->> 'path';
  execute 'reset role';
  insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', pp, r3, v_meta);
  execute 'set local role authenticated';
  perform jc_market_photo_commit(le, pp);
  execute 'reset role';
  perform pg_temp.s53_age(le, interval '90 days 1 minute');
  update jc_market_listings set last_confirmed_at = now() - interval '5 days' where id = le;   -- answered its check-ins
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if le::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK25 day 90 still listed'; end if;
  e := pg_temp.s53_err(format('select jc_market_get(%L)', le));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK25b day 90 get → %', e; end if;
  k := k + 2;
  -- MK26 the poster left their home / deleted their account: the job closes it, number gone
  perform pg_temp.s53_as(lv);
  perform jc_market_save(lg, 'free', 'other', 'Plant pots', null, null, '+971500000026');
  perform jc_home_leave();
  perform pg_temp.s53_as(dl);
  perform jc_market_save(lh, 'free', 'other', 'Shelf', null, null, '+971500000027');
  perform pg_temp.s53_as(r1);
  if pg_temp.s53_ids(jc_market_list('sell', false)) && array[lg::text] then raise exception 'FAIL MK26 a homeless poster''s listing is listed'; end if;
  execute 'reset role';
  delete from auth.users where id = dl;
  if (select poster from jc_market_listings where id = lh) is not null then raise exception 'FAIL MK26b deleted poster kept'; end if;
  select count(*) into n from jc_maintenance_log where job = 'market_purge' and error is null;
  perform jc_market_retention();
  select count(*) into n2 from jc_maintenance_log where job = 'market_purge' and error is null;
  if n2 <> n + 1 then raise exception 'FAIL MK26c no market_purge row (% → %)', n, n2; end if;
  if (select state || coalesce(contact, '') from jc_market_listings where id = le) <> 'expired' then
    raise exception 'FAIL MK26d day 90 not expired / number kept'; end if;
  if (select count(*) from jc_market_listings where id in (lg, lh) and state = 'closed' and contact is null) <> 2 then
    raise exception 'FAIL MK26e leaver / deleted listings not closed'; end if;
  if (select state from jc_pet_photos where path = pp) <> 'current' then raise exception 'FAIL MK26f expired listing photo not kept'; end if;
  if (select state from jc_market_listings where id = l1) <> 'open' then raise exception 'FAIL MK26g the job closed a live listing'; end if;
  k := k + 7;
  execute 'set local role authenticated';
  -- MK27 the expired listing: the poster sees it with no number; others get NOT_FOUND
  perform pg_temp.s53_as(r3);
  v := jc_market_get(le);
  if v ? 'contact' or v ->> 'state' <> 'expired' or (v ->> 'can_relist')::boolean is not true or jsonb_array_length(v -> 'photos') <> 1 then
    raise exception 'FAIL MK27 own expired get: %', v; end if;
  if not jc_private.pet_photo_can_read(pp) then raise exception 'FAIL MK27b poster can''t read an expired listing''s photo'; end if;
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(pp) then raise exception 'FAIL MK27c a member reads an expired listing''s photo'; end if;
  k := k + 3;

  -- ================= row 3: check-ins, expiry, relist, deletion =================
  perform pg_temp.s53_as(r4);
  perform jc_market_save(l3, 'sale', 'tools_garden', 'Lawn mower', null, 250, '+971500000040');
  execute 'reset role';
  select expires_at into v_exp from jc_market_listings where id = l3;
  perform pg_temp.s53_age(l3, interval '15 days 1 minute');
  v_exp := v_exp - interval '15 days 1 minute';
  execute 'set local role authenticated';
  -- MK40 day 15: a check-in card, still listed
  v := jc_market_for_me();
  if not (l3::text = any(pg_temp.s53_lids(v #> '{sell,checkin}')))
     or (select (x ->> 'lapsed')::boolean from jsonb_array_elements(v #> '{sell,checkin}') x where x ->> 'listing' = l3::text) then
    raise exception 'FAIL MK40 day-15 check-in: %', v; end if;
  perform pg_temp.s53_as(r1);
  if not (l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK40b day 15 not listed'; end if;
  -- the check-in is the poster's alone
  if l3::text = any(pg_temp.s53_lids(jc_market_for_me() #> '{sell,checkin}')) then raise exception 'FAIL MK40c another sees the check-in'; end if;
  k := k + 3;
  -- MK41 day 22 unanswered: hidden from others, lapsed
  execute 'reset role';
  perform pg_temp.s53_age(l3, interval '7 days');
  v_exp := v_exp - interval '7 days';
  execute 'set local role authenticated';
  if l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK41 day 22 still listed'; end if;
  e := pg_temp.s53_err(format('select jc_market_get(%L)', l3));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK41b day 22 get → %', e; end if;
  perform pg_temp.s53_as(r4);
  v := jc_market_for_me();
  if (select (x ->> 'lapsed')::boolean from jsonb_array_elements(v #> '{sell,checkin}') x where x ->> 'listing' = l3::text) is not true then
    raise exception 'FAIL MK41c not lapsed: %', v; end if;
  v := jc_market_get(l3);
  if v ? 'contact' or (v ->> 'checkin_lapsed')::boolean is not true then raise exception 'FAIL MK41d own lapsed view: %', v; end if;
  k := k + 4;
  -- MK42 Still Available: back at once, no check-in, day 90 unchanged
  v := jc_market_still(l3);
  if l3::text = any(pg_temp.s53_lids(jc_market_for_me() #> '{sell,checkin}')) then raise exception 'FAIL MK42 check-in stays'; end if;
  execute 'reset role';
  if (select expires_at from jc_market_listings where id = l3) <> v_exp then raise exception 'FAIL MK42b still moved day 90'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if not (l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK42c not back'; end if;
  e := pg_temp.s53_err(format('select jc_market_still(%L)', l3));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK42d another taps Still → %', e; end if;
  k := k + 4;
  perform pg_temp.s53_as(r4);                                              -- a photo, to prove Relist keeps it
  p0 := jc_market_photo_begin(l3, 'jpg') ->> 'path';
  execute 'reset role';
  insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', p0, r4, v_meta);
  execute 'set local role authenticated';
  perform jc_market_photo_commit(l3, p0);
  -- MK43 it recurs: 15 days after the confirmation, back in check-in (listed); 22 days, hidden again
  execute 'reset role';
  update jc_market_listings set last_confirmed_at = now() - interval '15 days 1 minute' where id = l3;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r4);
  v := jc_market_for_me();
  if (select (x ->> 'lapsed')::boolean from jsonb_array_elements(v #> '{sell,checkin}') x where x ->> 'listing' = l3::text) is distinct from false then
    raise exception 'FAIL MK43 second check-in: %', v; end if;
  perform pg_temp.s53_as(r1);
  if not (l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK43b second check-in unlisted'; end if;
  execute 'reset role';
  update jc_market_listings set last_confirmed_at = now() - interval '22 days 1 minute' where id = l3;
  execute 'set local role authenticated';
  if l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK43c second lapse still listed'; end if;
  perform pg_temp.s53_as(r4);
  v := jc_market_for_me();
  if (select (x ->> 'lapsed')::boolean from jsonb_array_elements(v #> '{sell,checkin}') x where x ->> 'listing' = l3::text) is not true then
    raise exception 'FAIL MK43d second lapse: %', v; end if;
  k := k + 4;
  -- MK44 past day 90 (before the job): in `ended` at once, out of `checkin`; Still refused
  execute 'reset role';
  update jc_market_listings set expires_at = now() - interval '1 minute', last_confirmed_at = now() - interval '3 days',
         created_at = now() - interval '90 days 1 minute' where id = l3;
  execute 'set local role authenticated';
  v := jc_market_for_me();
  if not (l3::text = any(pg_temp.s53_lids(v #> '{sell,ended}'))) or l3::text = any(pg_temp.s53_lids(v #> '{sell,checkin}')) then
    raise exception 'FAIL MK44 ended before the job: %', v; end if;
  e := pg_temp.s53_err(format('select jc_market_still(%L)', l3));
  if e is distinct from 'NOT_OPEN' then raise exception 'FAIL MK44b still after day 90 → %', e; end if;
  if (jc_market_get(l3) ->> 'can_relist')::boolean is not true then raise exception 'FAIL MK44c can''t relist before the job'; end if;
  k := k + 3;
  -- MK45 the job: expired, still in `ended` until dismissed; dismiss only an expired one of mine
  execute 'reset role'; perform jc_market_retention(); execute 'set local role authenticated';
  v := jc_market_for_me();
  if not (l3::text = any(pg_temp.s53_lids(v #> '{sell,ended}'))) then raise exception 'FAIL MK45 ended after the job: %', v; end if;
  e := pg_temp.s53_err(format('select jc_market_ended_dismiss(%L)', le));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK45b dismiss another''s → %', e; end if;
  perform jc_market_ended_dismiss(l3);
  if l3::text = any(pg_temp.s53_lids(jc_market_for_me() #> '{sell,ended}')) then raise exception 'FAIL MK45c dismissed stays'; end if;
  k := k + 3;
  -- MK46 Relist: number required; open again 90 days; counts against the 3-a-day cap
  perform jc_market_save(x1, 'free', 'other', 'Garden hose', null, null, '+971500000040');
  perform jc_market_save(x2, 'free', 'other', 'Rake', null, null, '+971500000040');
  e := pg_temp.s53_err(format('select jc_market_relist(%L, null)', l3));
  if e is distinct from 'NUMBER_REQUIRED' then raise exception 'FAIL MK46 relist without number → %', e; end if;
  v := jc_market_relist(l3, '+971 50 000 0041');
  if v ->> 'state' <> 'open' or v ->> 'contact' <> '+971500000041' or (v ->> 'expires_at')::timestamptz <> now() + interval '90 days'
     or v -> 'photos' <> jsonb_build_array(p0) then
    raise exception 'FAIL MK46b relist: %', v; end if;
  -- a double tap returns the relisted listing, nothing changes
  if jc_market_relist(l3, '+971500000041') ->> 'state' <> 'open' then raise exception 'FAIL MK46e double tap'; end if;
  e := pg_temp.s53_err(format('select jc_market_save(%L, ''free'', ''other'', ''Spade'', null, null, ''+971500000040'')', x3));
  if e is distinct from 'TOO_MANY_LISTINGS' then raise exception 'FAIL MK46c the relist didn''t count → %', e; end if;
  perform pg_temp.s53_as(r1);
  if not (l3::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK46d relisted not listed'; end if;
  k := k + 4;
  -- MK47 relist refused: open, removed, hidden-expired, someone else's
  perform pg_temp.s53_as(r4);
  e := pg_temp.s53_err(format('select jc_market_relist(%L, ''+971500000041'')', x1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK47 relist an open listing → %', e; end if;
  perform pg_temp.s53_as(r3);
  execute 'reset role';
  update jc_market_listings set created_at = created_at - interval '2 days' where poster = r3 and id <> le;
  execute 'set local role authenticated';
  e := pg_temp.s53_err(format('select jc_market_relist(%L, ''+971500000041'')', ld));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK47b relist removed → %', e; end if;
  execute 'reset role';
  update jc_market_listings set hidden_at = now(), hidden_reason = 'scam' where id = le;
  execute 'set local role authenticated';
  e := pg_temp.s53_err(format('select jc_market_relist(%L, ''+971500000041'')', le));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK47c relist hidden → %', e; end if;
  execute 'reset role';
  update jc_market_listings set hidden_at = null, hidden_reason = null where id = le;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  e := pg_temp.s53_err(format('select jc_market_relist(%L, ''+971500000041'')', le));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK47d relist another''s → %', e; end if;
  k := k + 4;
  -- MK48 My listings: own, every state, ended ones for 30 days; never another's
  perform pg_temp.s53_as(r2);
  v := jc_market_list('sell', true);
  if not (pg_temp.s53_ids(v) @> array[la::text, lb::text, lc::text]) or l1::text = any(pg_temp.s53_ids(v)) then
    raise exception 'FAIL MK48 mine: %', v; end if;
  k := k + 1;
  -- MK49 30 days after ending: photos retired, then (once purged) rows deleted; a sold one with no photos goes at once
  execute 'reset role';
  update jc_market_listings set closed_at = now() - interval '31 days' where id in (le, la);
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r3);
  e := pg_temp.s53_err(format('select jc_market_relist(%L, ''+971500000041'')', le));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK49g relist 31 days after expiry → %', e; end if;
  execute 'reset role';
  perform jc_market_retention();
  if (select state from jc_pet_photos where path = pp) <> 'retired' then raise exception 'FAIL MK49 old expired photo not retired'; end if;
  if not exists (select 1 from jc_market_listings where id = le) then raise exception 'FAIL MK49b deleted before its photo was purged'; end if;
  if exists (select 1 from jc_market_listings where id = la) then raise exception 'FAIL MK49c old sold listing kept'; end if;
  if not (pp = any(jc_photo_purge_queue(1000))) then raise exception 'FAIL MK49d photo not queued for the purge'; end if;
  perform jc_photo_purge_done(array[pp], null);
  perform jc_market_retention();
  if exists (select 1 from jc_market_listings where id = le) or exists (select 1 from jc_pet_photos where path = pp) then
    raise exception 'FAIL MK49e purged listing / ledger row kept'; end if;
  if exists (select 1 from jc_market_listings where id = lb) is false then raise exception 'FAIL MK49f a recent ended listing was deleted'; end if;
  k := k + 6;
  -- MK50 maintenance status lists the job; the job is scheduled
  v := jc_maintenance_status();
  if not (v ? 'market_purge') or (v -> 'market_purge' ->> 'never_run')::boolean then raise exception 'FAIL MK50 status: %', v; end if;
  if not exists (select 1 from cron.job where jobname = 'jc-market-purge' and schedule = '40 3 * * *' and active
                   and command = 'select public.jc_market_retention()') then raise exception 'FAIL MK50b cron job'; end if;
  k := k + 2;
  -- MK51 jc_pets_retention leaves listing photos alone
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r4);
  p1 := jc_market_photo_begin(l3, 'webp') ->> 'path';
  execute 'reset role';
  insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', p1, r4, '{"size": 10, "mimetype": "image/webp"}');
  execute 'set local role authenticated';
  perform jc_market_photo_commit(l3, p1);
  execute 'reset role';
  perform jc_pets_retention();
  if (select state from jc_pet_photos where path = p1) <> 'current' then raise exception 'FAIL MK51 pets retention touched a listing photo'; end if;
  k := k + 1;
  execute 'set local role authenticated';
  -- MK52 the Borrow area is there and empty; switched off, Buy & Sell's lists are empty
  perform pg_temp.s53_as(r4);
  v := jc_market_for_me();
  if v -> 'borrow' <> '{"borrowed": [], "to_answer": [], "still_lending": [], "lapsed_requests": []}'::jsonb
     or not (v -> 'sell' ? 'checkin' and v -> 'sell' ? 'ended') then raise exception 'FAIL MK52 shape: %', v; end if;
  k := k + 1;

  -- ================= row 4: caps and reports =================
  -- MK60 3 new a day per account
  perform pg_temp.s53_as(cp);
  for n in 1 .. 3 loop perform jc_market_save(gen_random_uuid(), 'free', 'other', 'Item ' || n, null, null, '+971500000060'); end loop;
  e := pg_temp.s53_err('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''Item 4'', null, null, ''+971500000060'')');
  if e is distinct from 'TOO_MANY_LISTINGS' then raise exception 'FAIL MK60 4th in a day → %', e; end if;
  k := k + 1;
  -- MK61 10 open per account
  execute 'reset role';
  update jc_market_listings set created_at = now() - interval '2 days' where poster = cp;
  perform pg_temp.s53_put(cp, 6, interval '2 days');                       -- 9 open
  execute 'set local role authenticated';
  perform jc_market_save(gen_random_uuid(), 'free', 'other', 'Item 10', null, null, '+971500000060');   -- the 10th
  e := pg_temp.s53_err('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''Item 11'', null, null, ''+971500000060'')');
  if e is distinct from 'TOO_MANY_LISTINGS' then raise exception 'FAIL MK61 11th open → %', e; end if;
  k := k + 1;
  -- MK62 20 open per home
  execute 'reset role';
  fills := pg_temp.s53_put(fl, 20, interval '2 days');
  update jc_market_listings set home_id = hhp where id = any(fills);
  execute 'set local role authenticated';
  perform pg_temp.s53_as(hp);
  e := pg_temp.s53_err('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''Home item'', null, null, ''+971500000062'')');
  if e is distinct from 'TOO_MANY_LISTINGS' then raise exception 'FAIL MK62 21st open per home → %', e; end if;
  execute 'reset role';
  delete from jc_market_listings where id = any(fills);
  -- MK63 60 new a day per community: the 60th is accepted, the 61st → RATE_LIMITED
  select count(*) into n from jc_market_listings
   where community_id = 'testville53' and greatest(created_at, coalesce(relisted_at, created_at)) > now() - interval '1 day';
  fills := pg_temp.s53_put(fl, 59 - n, interval '0');
  execute 'set local role authenticated';
  perform jc_market_save(gen_random_uuid(), 'free', 'other', 'The 60th', null, null, '+971500000063');
  e := pg_temp.s53_err('select jc_market_save(gen_random_uuid(), ''free'', ''other'', ''The 61st'', null, null, ''+971500000063'')');
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL MK63 61st in a community → %', e; end if;
  perform pg_temp.s53_as(ob);                                              -- another community is unaffected
  perform jc_market_save(gen_random_uuid(), 'free', 'other', 'Elsewhere', null, null, '+971500000063');
  execute 'reset role';
  update jc_market_listings set created_at = now() - interval '2 days', expires_at = now() + interval '88 days'
   where community_id = 'testville53' and created_at > now() - interval '1 day' and id not in (l3, x1, x2);
  delete from jc_market_listings where id = any(fills);
  execute 'set local role authenticated';
  k := k + 3;
  -- MK64 4 photos per listing; the 5th → TOO_MANY_PHOTOS
  perform pg_temp.s53_as(ph);
  perform jc_market_save(lp, 'sale', 'electronics', 'Camera', 'Like new', 1200, '+971500000064');
  for n in 1 .. 4 loop
    p2 := jc_market_photo_begin(lp, 'jpg') ->> 'path';
    if p2 !~ ('^testville53/m/' || lp || '/[0-9a-f]{24}\.jpg$') then raise exception 'FAIL MK64 path %', p2; end if;
    execute 'reset role';
    insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', p2, ph, v_meta);
    execute 'set local role authenticated';
    v := jc_market_photo_commit(lp, p2);
  end loop;
  if jsonb_array_length(v -> 'photos') <> 4 then raise exception 'FAIL MK64b 4 photos: %', v; end if;
  e := pg_temp.s53_err(format('select jc_market_photo_begin(%L, ''jpg'')', lp));
  if e is distinct from 'TOO_MANY_PHOTOS' then raise exception 'FAIL MK64c 5th photo → %', e; end if;
  k := k + 3;
  -- MK65 reports: 10 a day per account, the 11th → TOO_MANY_REPORTS
  execute 'reset role';
  ids := pg_temp.s53_put(fl, 11, interval '1 day 1 hour');
  execute 'set local role authenticated';
  perform pg_temp.s53_as(rr);
  for n in 1 .. 10 loop perform jc_market_report(ids[n], 'other', null); end loop;
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''other'', null)', ids[11]));
  if e is distinct from 'TOO_MANY_REPORTS' then raise exception 'FAIL MK65 11th report → %', e; end if;
  -- MK66 twice = one row (and not counted again)
  perform jc_market_report(ids[1], 'scam', 'again');
  execute 'reset role';
  select count(*) into n from jc_market_reports where reporter = rr and listing_id = ids[1];
  if n <> 1 or (select reason from jc_market_reports where reporter = rr and listing_id = ids[1]) <> 'other' then
    raise exception 'FAIL MK66 reported twice: % rows', n; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- MK67 own listing; bad reason / note; a listing that isn't visible
  perform pg_temp.s53_as(fl);
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''scam'', null)', ids[2]));
  if e is distinct from 'OWN_LISTING' then raise exception 'FAIL MK67 own → %', e; end if;
  perform pg_temp.s53_as(r2);
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''spam'', null)', ids[2]));
  if e is distinct from 'BAD_REASON' then raise exception 'FAIL MK67b bad reason → %', e; end if;
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''scam'', %L)', ids[2], repeat('n', 281)));
  if e is distinct from 'BAD_NOTE' then raise exception 'FAIL MK67c long note → %', e; end if;
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''scam'', null)', la));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK67d report a gone listing → %', e; end if;
  perform pg_temp.s53_as(ob);
  e := pg_temp.s53_err(format('select jc_market_report(%L, ''scam'', null)', ids[2]));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK67e other community → %', e; end if;
  k := k + 5;
  -- MK68 two accounts of one home don't hide it; a third home (with rr's) does, at once
  lhd := ids[3];
  perform pg_temp.s53_as(r1); perform jc_market_report(lhd, 'scam', null);
  perform pg_temp.s53_as(r4); perform jc_market_report(lhd, 'scam', null);    -- r1's home again: still 2 homes (rr's + r1's)
  perform pg_temp.s53_as(r2);
  if not (lhd::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK68 hidden by 2 homes'; end if;
  perform jc_market_report(lhd, 'offensive', 'Rude words');               -- 3rd home
  if lhd::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK68b 3 homes didn''t hide it'; end if;
  e := pg_temp.s53_err(format('select jc_market_get(%L)', lhd));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK68c hidden get → %', e; end if;
  perform pg_temp.s53_as(fl);
  v := jc_market_get(lhd);
  if v ->> 'hidden_reason' <> 'reports' or (v ->> 'hidden')::boolean is not true then raise exception 'FAIL MK68d poster view: %', v; end if;
  k := k + 4;
  -- reported_by_me
  perform pg_temp.s53_as(rr);
  if (jc_market_get(ids[4]) ->> 'reported_by_me')::boolean is not true then raise exception 'FAIL MK69 reported_by_me'; end if;
  k := k + 1;

  -- ================= row 5: moderation =================
  lr := ids[4];                                                            -- reported once (rr, 'other')
  perform pg_temp.s53_as(r2); perform jc_market_report(lr, 'wrong_info', 'Price is wrong');
  -- MK80 the queue: count, reasons, notes, poster name + masked email + home; never a reporter
  perform pg_temp.s53_as(ma);
  v := jc_admin_market_queue('reported');
  w := (select x from jsonb_array_elements(v) x where x ->> 'id' = lr::text);
  if w is null or (w ->> 'reports')::int <> 2 or w -> 'reasons' <> '{"other": 1, "wrong_info": 1}'::jsonb
     or w -> 'notes' <> '["Price is wrong"]'::jsonb or w #>> '{poster,name}' <> 'Fiona Filler'
     or w #>> '{poster,email_masked}' is distinct from fl_mask or w #>> '{poster,home,number}' <> '15' then
    raise exception 'FAIL MK80 queue entry: %', w; end if;
  if position('fl@s53.test' in v::text) > 0 or position(rr::text in v::text) > 0 or position(r2::text in v::text) > 0
     or position('reporter' in v::text) > 0 or position('Rania' in v::text) > 0 then
    raise exception 'FAIL MK80b queue shows a reporter / a full email'; end if;
  v := jc_admin_market_queue('hidden');
  if not (lhd::text = any(pg_temp.s53_ids(v))) or lr::text = any(pg_temp.s53_ids(v)) then raise exception 'FAIL MK80c hidden filter: %', v; end if;
  e := pg_temp.s53_err('select jc_admin_market_queue(''all'')');
  if e is distinct from 'BAD_FILTER' then raise exception 'FAIL MK80d filter → %', e; end if;
  k := k + 4;
  -- MK81 community admin too
  perform pg_temp.s53_as(c1);
  if not (lr::text = any(pg_temp.s53_ids(jc_admin_market_queue('reported')))) then raise exception 'FAIL MK81 community admin queue'; end if;
  k := k + 1;
  -- MK82 Pets admin, Cats coordinator, resident: NOT_ADMIN everywhere
  foreach s in array array[pa::text, cc::text, r1::text] loop
    perform pg_temp.s53_as(s::uuid);
    foreach p2 in array array[
      'select jc_admin_market_queue(''reported'')', format('select jc_admin_market_hide(%L, ''scam'')', lr),
      format('select jc_admin_market_unhide(%L)', lhd), format('select jc_admin_market_remove(%L, ''scam'')', lr),
      format('select jc_admin_market_dismiss(%L)', lr)] loop
      e := pg_temp.s53_err(p2);
      if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL MK82 % : % → %', s, p2, e; end if;
      k := k + 1;
    end loop;
  end loop;
  -- MK83 other community's admin → NOT_FOUND
  perform pg_temp.s53_as(ob);
  foreach p2 in array array[format('select jc_admin_market_hide(%L, ''scam'')', lr), format('select jc_admin_market_unhide(%L)', lhd),
      format('select jc_admin_market_remove(%L, ''scam'')', lr), format('select jc_admin_market_dismiss(%L)', lr)] loop
    e := pg_temp.s53_err(p2);
    if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK83 other community % → %', p2, e; end if;
    k := k + 1;
  end loop;
  if lr::text = any(pg_temp.s53_ids(jc_admin_market_queue('reported'))) then raise exception 'FAIL MK83b other community queue'; end if;
  k := k + 1;
  -- MK84 hide: a reason is required
  perform pg_temp.s53_as(ma);
  foreach s in array array['null', '''''', '''  '''] loop
    e := pg_temp.s53_err(format('select jc_admin_market_hide(%L, %s)', lr, s));
    if e is distinct from 'REASON_REQUIRED' then raise exception 'FAIL MK84 hide reason % → %', s, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s53_err(format('select jc_admin_market_hide(%L, ''reports'')', lr));
  if e is distinct from 'BAD_REASON' then raise exception 'FAIL MK84b reason reports → %', e; end if;
  e := pg_temp.s53_err(format('select jc_admin_market_remove(%L, null)', lr));
  if e is distinct from 'REASON_REQUIRED' then raise exception 'FAIL MK84c remove reason → %', e; end if;
  v := jc_admin_market_hide(lr, 'wrong_info');
  perform pg_temp.s53_as(r1);
  if lr::text = any(pg_temp.s53_ids(jc_market_list('sell', false))) then raise exception 'FAIL MK84d hidden still listed'; end if;
  k := k + 3;
  -- MK85 dismiss keeps an admin's hide; unhide brings it back; unhide of a visible one → NOT_HIDDEN
  perform pg_temp.s53_as(ma);
  perform jc_admin_market_dismiss(lr);
  execute 'reset role';
  if (select hidden_reason from jc_market_listings where id = lr) <> 'wrong_info' then raise exception 'FAIL MK85 dismiss lifted an admin hide'; end if;
  execute 'set local role authenticated';
  perform jc_admin_market_unhide(lr);
  e := pg_temp.s53_err(format('select jc_admin_market_unhide(%L)', lr));
  if e is distinct from 'NOT_HIDDEN' then raise exception 'FAIL MK85b unhide visible → %', e; end if;
  perform pg_temp.s53_as(r1);
  if not (lr::text = any(pg_temp.s53_ids(jc_market_list('sell', false)))) then raise exception 'FAIL MK85c unhidden not listed'; end if;
  k := k + 3;
  -- MK86 dismiss lifts the automatic (3 homes) hide and clears the reports
  perform pg_temp.s53_as(c1);
  perform jc_admin_market_dismiss(lhd);
  execute 'reset role';
  if (select hidden_at from jc_market_listings where id = lhd) is not null
     or exists (select 1 from jc_market_reports where listing_id = lhd and resolved_at is null) then
    raise exception 'FAIL MK86 dismiss of an automatic hide'; end if;
  execute 'set local role authenticated';
  k := k + 1;
  -- MK87 remove: number gone, photos retired, gone from lists; again → NOT_OPEN
  perform pg_temp.s53_as(ma);
  perform jc_admin_market_remove(lp, 'scam');
  e := pg_temp.s53_err(format('select jc_admin_market_remove(%L, ''scam'')', lp));
  if e is distinct from 'NOT_OPEN' then raise exception 'FAIL MK87 remove twice → %', e; end if;
  execute 'reset role';
  if (select contact from jc_market_listings where id = lp) is not null
     or exists (select 1 from jc_pet_photos where listing_id = lp and state <> 'retired') then raise exception 'FAIL MK87b remove kept number / photos'; end if;
  k := k + 2;
  -- MK88 the log: one row per action, ids + reason keys only (never the number, the title, a note)
  select count(*) into n from jc_admin_log where community_id = 'testville53' and action like 'market_%';
  if n <> 6 then raise exception 'FAIL MK88 % market log rows (want 6: remove ld, hide, dismiss, unhide, dismiss, remove lp)', n; end if;
  if exists (select 1 from jc_admin_log where community_id = 'testville53' and action like 'market_%'
              and (target::text ~ '\+[0-9]' or target::text ~* '(camera|banned thing|price is wrong|rude)'
                   or exists (select 1 from jsonb_object_keys(target) kk where kk not in ('listing', 'reason')))) then
    raise exception 'FAIL MK88b a log row holds more than ids + reason'; end if;
  if (select target from jc_admin_log where community_id = 'testville53' and action = 'market_hide')
     <> jsonb_build_object('listing', lr, 'reason', 'wrong_info') then raise exception 'FAIL MK88c hide row'; end if;
  k := k + 3;
  -- MK89 21st hide-or-remove in an hour by one admin → RATE_LIMITED; 61st by the community → RATE_LIMITED
  select count(*) into n from jc_admin_log where community_id = 'testville53' and actor = ma and action in ('market_hide', 'market_remove');
  insert into jc_admin_log (community_id, actor, action, target)
  select 'testville53', ma, 'market_hide', jsonb_build_object('listing', gen_random_uuid(), 'reason', 'other') from generate_series(1, 20 - n);
  execute 'set local role authenticated';
  e := pg_temp.s53_err(format('select jc_admin_market_hide(%L, ''scam'')', ids[5]));
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL MK89 21st by one admin → %', e; end if;
  perform pg_temp.s53_as(c1);
  perform jc_admin_market_hide(ids[5], 'scam');                           -- another admin is still fine
  execute 'reset role';
  select count(*) into n from jc_admin_log where community_id = 'testville53' and action in ('market_hide', 'market_remove');
  insert into jc_admin_log (community_id, actor, action, target)
  select 'testville53', null, 'market_remove', jsonb_build_object('listing', gen_random_uuid(), 'reason', 'other') from generate_series(1, 60 - n);
  execute 'set local role authenticated';
  e := pg_temp.s53_err(format('select jc_admin_market_hide(%L, ''scam'')', ids[6]));
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL MK89b 61st in the community → %', e; end if;
  execute 'reset role';
  k := k + 2;

  -- ================= row 6: photo access =================
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r4);
  pp := jc_market_photo_begin(l3, 'png') ->> 'path';
  -- MK100 a pending photo: its uploader only (read + write)
  if not jc_private.pet_photo_can_read(pp) or not jc_private.pet_photo_can_write(pp) then raise exception 'FAIL MK100 uploader pending'; end if;
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(pp) or jc_private.pet_photo_can_write(pp) then raise exception 'FAIL MK100b another reads / writes a pending photo'; end if;
  perform pg_temp.s53_as(ma);
  if jc_private.pet_photo_can_write(pp) then raise exception 'FAIL MK100c an admin writes a pending photo'; end if;
  k := k + 3;
  -- MK101 a current photo (p1 on l3): members, poster, Marketplace + community admins; never another community
  foreach s in array array[r1::text, r2::text, r4::text, ma::text, c1::text] loop
    perform pg_temp.s53_as(s::uuid);
    if not jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK101 % can''t read a visible listing''s photo', s; end if;
    if jc_private.pet_photo_can_write(p1) then raise exception 'FAIL MK101b % can write a current photo', s; end if;
    k := k + 2;
  end loop;
  perform pg_temp.s53_as(ob);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK101c another community reads it'; end if;
  -- MK101d a member without a home (lv left theirs; nh never claimed): no list, no detail, no photo, no report
  foreach s in array array[lv::text, nh::text] loop
    perform pg_temp.s53_as(s::uuid);
    if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK101d % reads a photo', s; end if;
    foreach p2 in array array['select jc_market_list(''sell'', false)', format('select jc_market_get(%L)', l3),
                              format('select jc_market_report(%L, ''scam'', null)', l3)] loop
      e := pg_temp.s53_err(p2);
      if e is distinct from 'NO_HOME' then raise exception 'FAIL MK101e % : % → %', s, p2, e; end if;
      k := k + 1;
    end loop;
    if jsonb_array_length(jc_market_list('sell', true)) <> (case when s = lv::text then 1 else 0 end) then
      raise exception 'FAIL MK101f % own list', s; end if;
    k := k + 2;
  end loop;
  k := k + 1;
  -- MK102 lapsed: members no; poster + admins yes
  execute 'reset role';
  update jc_market_listings set relisted_at = now() - interval '23 days' where id = l3;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK102 member reads a lapsed listing''s photo'; end if;
  perform pg_temp.s53_as(r4);
  if not jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK102b poster can''t read lapsed'; end if;
  perform pg_temp.s53_as(ma);
  if not jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK102c admin can''t read lapsed'; end if;
  execute 'reset role';
  update jc_market_listings set relisted_at = now() where id = l3;
  -- MK103 hidden: members no; poster + admins yes
  update jc_market_listings set hidden_at = now(), hidden_reason = 'other' where id = l3;
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK103 member reads a hidden listing''s photo'; end if;
  perform pg_temp.s53_as(r4);
  if not jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK103b poster can''t read hidden'; end if;
  perform pg_temp.s53_as(c1);
  if not jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK103c community admin can''t read hidden'; end if;
  perform pg_temp.s53_as(pa);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK103d Pets admin reads a hidden listing''s photo'; end if;
  execute 'reset role';
  update jc_market_listings set hidden_at = null, hidden_reason = null where id = l3;
  k := k + 7;
  -- MK104 switched off: members can't read, nobody can write; the RPCs say MODULE_OFF
  update jc_communities set modules = jsonb_set(modules, '{marketplace,enabled}', 'false') where id = 'testville53';
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK104 member reads with the switch off'; end if;
  perform pg_temp.s53_as(r4);
  if jc_private.pet_photo_can_write(pp) then raise exception 'FAIL MK104b write with the switch off'; end if;
  foreach p2 in array array[
      'select jc_market_list(''sell'', false)', 'select jc_market_list(''sell'', true)', format('select jc_market_get(%L)', l3),
      format('select jc_market_save(%L, ''free'', ''other'', ''Garden hose'', null, null, ''+971500000040'')', x1),
      format('select jc_market_still(%L)', l3), format('select jc_market_relist(%L, ''+971500000040'')', l3),
      format('select jc_market_report(%L, ''scam'', null)', lr), format('select jc_market_photo_begin(%L, ''jpg'')', l3),
      format('select jc_market_photo_commit(%L, %L)', l3, pp), format('select jc_market_photo_remove(%L)', p1)] loop
    e := pg_temp.s53_err(p2);
    if e is distinct from 'MODULE_OFF' then raise exception 'FAIL MK13 switched off: % → %', p2, e; end if;
    k := k + 1;
  end loop;
  v := jc_market_for_me();
  if v #> '{sell,checkin}' <> '[]'::jsonb or v #> '{sell,ended}' <> '[]'::jsonb then raise exception 'FAIL MK13b for_me off: %', v; end if;
  -- MK14 switched off, the poster can still close (the number goes)
  if jc_market_close(x2, 'given') ->> 'state' <> 'given' then raise exception 'FAIL MK14 close with the switch off'; end if;
  execute 'reset role';
  if (select contact from jc_market_listings where id = x2) is not null then raise exception 'FAIL MK14b number kept'; end if;
  update jc_communities set modules = jsonb_set(modules, '{marketplace,enabled}', 'true') where id = 'testville53';
  k := k + 4;
  -- MK105 write rules: 15 minutes; commit needs the object; a removed / closed listing; bad ext
  execute 'set local role authenticated';
  perform pg_temp.s53_as(r4);
  e := pg_temp.s53_err(format('select jc_market_photo_commit(%L, %L)', l3, pp));
  if e is distinct from 'PHOTO_MISSING' then raise exception 'FAIL MK105 commit without the object → %', e; end if;
  execute 'reset role';
  update jc_pet_photos set created_at = now() - interval '16 minutes' where path = pp;
  insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', pp, r4, '{"size": 10, "mimetype": "image/png"}');
  execute 'set local role authenticated';
  if jc_private.pet_photo_can_write(pp) then raise exception 'FAIL MK105b write after 15 minutes'; end if;
  e := pg_temp.s53_err(format('select jc_market_photo_commit(%L, %L)', l3, pp));
  if e is distinct from 'PHOTO_EXPIRED' then raise exception 'FAIL MK105c commit after 15 minutes → %', e; end if;
  e := pg_temp.s53_err(format('select jc_market_photo_commit(%L, %L)', l3, 'testville53/m/' || l3 || '/nope.jpg'));
  if e is distinct from 'NO_PENDING_PHOTO' then raise exception 'FAIL MK105d unknown path → %', e; end if;
  e := pg_temp.s53_err(format('select jc_market_photo_begin(%L, ''gif'')', l3));
  if e is distinct from 'BAD_FIELDS' then raise exception 'FAIL MK105e gif → %', e; end if;
  e := pg_temp.s53_err(format('select jc_market_photo_begin(%L, ''jpg'')', lb));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK105f begin on another''s listing → %', e; end if;
  perform pg_temp.s53_as(r2);
  e := pg_temp.s53_err(format('select jc_market_photo_begin(%L, ''jpg'')', lb));
  if e is distinct from 'NOT_OPEN' then raise exception 'FAIL MK105g begin on a closed listing → %', e; end if;
  k := k + 6;
  -- MK106 remove a photo: poster only; retired, queued
  perform pg_temp.s53_as(r1);
  e := pg_temp.s53_err(format('select jc_market_photo_remove(%L)', p1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL MK106 another removes → %', e; end if;
  perform pg_temp.s53_as(r4);
  v := jc_market_photo_remove(p1);
  if v -> 'photos' <> jsonb_build_array(p0) then raise exception 'FAIL MK106b photo still on: %', v; end if;
  perform pg_temp.s53_as(r1);
  if jc_private.pet_photo_can_read(p1) then raise exception 'FAIL MK106c a removed photo is readable'; end if;
  k := k + 3;
  -- MK107 closed: photos retired, unreadable even to the poster
  perform pg_temp.s53_as(r4);
  p2 := jc_market_photo_begin(l3, 'jpg') ->> 'path';
  execute 'reset role';
  insert into storage.objects (bucket_id, name, owner, metadata) values ('pet-photos', p2, r4, v_meta);
  execute 'set local role authenticated';
  perform jc_market_photo_commit(l3, p2);
  perform jc_market_close(l3, 'sold');
  if jc_private.pet_photo_can_read(p2) then raise exception 'FAIL MK107 closed listing photo readable to poster'; end if;
  execute 'reset role';
  if (select state from jc_pet_photos where path = p2) <> 'retired' then raise exception 'FAIL MK107b close didn''t retire'; end if;
  k := k + 2;
  -- MK108 the photo ledger takes exactly one owner
  e := pg_temp.s53_err(format('insert into jc_pet_photos (path, community_id, listing_id, cat_id, created_by) values (''testville53/m/x/y.jpg'', ''testville53'', %L, gen_random_uuid(), %L)', lb, r2));
  if e is null or e not like '%jc_pet_photos_owner%' then raise exception 'FAIL MK108 two owners → %', e; end if;
  e := pg_temp.s53_err(format('insert into jc_pet_photos (path, community_id, listing_id, created_by) values (''testville53b/m/x/z.jpg'', ''testville53b'', %L, %L)', lb, r2));
  if e is null or e not like '%jc_pet_photos_listing_fk%' then raise exception 'FAIL MK108b cross-community ledger row → %', e; end if;
  k := k + 2;

  -- ================= row 7: platform =================
  execute 'set local role authenticated';
  -- MK120 the switch: community admins only
  perform pg_temp.s53_as(c1);
  v := jc_admin_module_set('marketplace', false);
  if (v #>> '{marketplace,enabled}')::boolean is not false then raise exception 'FAIL MK120 switch off: %', v; end if;
  v := jc_admin_module_set('marketplace', true);
  if (v #>> '{marketplace,enabled}')::boolean is not true then raise exception 'FAIL MK120b switch on: %', v; end if;
  perform pg_temp.s53_as(ma);
  e := pg_temp.s53_err('select jc_admin_module_set(''marketplace'', false)');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL MK120c Marketplace admin switches → %', e; end if;
  e := pg_temp.s53_err('select jc_admin_module_set(''borrow'', true)');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL MK120d → %', e; end if;
  perform pg_temp.s53_as(c1);
  v := jc_admin_module_set('borrow', true);                                 -- MK-d: borrow is switchable (s54)
  if (v #>> '{borrow,enabled}')::boolean is not true then raise exception 'FAIL MK120e borrow on: %', v; end if;
  perform jc_admin_module_set('borrow', false);
  k := k + 5;
  -- MK121 the name: renamed; Marketplace / Market / السوق reserved for another section
  v := jc_admin_module_label_set('marketplace', 'Souq', 'سوق', null, null);
  if v #>> '{marketplace,name,en}' <> 'Souq' then raise exception 'FAIL MK121 rename: %', v; end if;
  perform jc_admin_module_label_set('marketplace', null, null, null, null);
  foreach s in array array['Marketplace:سوق', 'Market:سوق', 'Bazaar:السوق'] loop
    e := pg_temp.s53_err(format('select jc_admin_module_label_set(''pets'', %L, %L, null, null)', split_part(s, ':', 1), split_part(s, ':', 2)));
    if e is distinct from 'RESERVED_NAME' then raise exception 'FAIL MK121b % for Pets → %', s, e; end if;
    k := k + 1;
  end loop;
  k := k + 1;
  -- MK122 page hits
  perform jc_hit('testville53', 'marketplace');
  execute 'reset role';
  if not exists (select 1 from jc_hits where community_id = 'testville53' and page = 'marketplace') then raise exception 'FAIL MK122 hit'; end if;
  k := k + 1;
  -- MK123 the migrations switch nothing on: no community that existed before them has Borrow on now unless it had it
  -- before (HV2a, 2026-12-15: compared with the builder's snapshot, since Borrow is now on by hand in the live test
  -- community, which made "Borrow is off everywhere outside the tests" false with no migration under test)
  select count(*) into n from jc_communities c join pg_temp.jc_test_modules_before b on b.id = c.id
   where coalesce((c.modules -> 'borrow' ->> 'enabled')::boolean, false)
     and not coalesce((b.modules -> 'borrow' ->> 'enabled')::boolean, false);
  if n <> 0 then raise exception 'FAIL MK123 % communities had borrow switched on by the migrations', n; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
