-- MK-d — Marketplace, Borrow (DB). Contract docs/plans/MK-d-contract.md:
--   row 1 BR01–BR30 · row 2 BR40–BR70 · row 3 BR80–BR90 · row 5 BR100–BR115.
-- Each fails on the code live before MK-d (kind 'borrow' refused, no jc_market_loans, no loan functions).
-- Own communities (testville54, testville54b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000005401';  -- community admin
  ma uuid := '00000000-0000-4000-8000-000000005402';  -- Marketplace admin (moderates Borrow too)
  ln uuid := '00000000-0000-4000-8000-000000005403';  -- lender, home 5
  b1 uuid := '00000000-0000-4000-8000-000000005404';  -- borrower, home 6
  b2 uuid := '00000000-0000-4000-8000-000000005405';  -- home 7
  b3 uuid := '00000000-0000-4000-8000-000000005406';  -- home 8
  b4 uuid := '00000000-0000-4000-8000-000000005407';  -- home 9 (open-request cap)
  b5 uuid := '00000000-0000-4000-8000-000000005408';  -- home 10 (24 h cap)
  b6 uuid := '00000000-0000-4000-8000-000000005409';  -- home 11 (item busy)
  nh uuid := '00000000-0000-4000-8000-00000000540a';  -- member without a home
  ob uuid := '00000000-0000-4000-8000-00000000540b';  -- testville54b, with a home
  lv uuid := '00000000-0000-4000-8000-00000000540c';  -- lender who leaves their home
  dl uuid := '00000000-0000-4000-8000-00000000540d';  -- lender who deletes their account
  cp uuid := '00000000-0000-4000-8000-00000000540e';  -- caps
  l2 uuid := '00000000-0000-4000-8000-00000000540f';  -- second lender, home 12
  i1 uuid := '00000000-0000-4000-8000-0000000054a1';  -- ln: drill (the main handshake)
  i2 uuid := '00000000-0000-4000-8000-0000000054a2';  -- ln: ladder (Lent without a borrower, return-by rules)
  i3 uuid := '00000000-0000-4000-8000-0000000054a3';  -- l2: tent (decline, withdraw, 3-day lapse)
  i4 uuid := '00000000-0000-4000-8000-0000000054a4';  -- l2: 6-monthly check
  ig uuid := '00000000-0000-4000-8000-0000000054a5';  -- lv
  ih uuid := '00000000-0000-4000-8000-0000000054a6';  -- dl
  ir uuid := '00000000-0000-4000-8000-0000000054a7';  -- ln: reported / moderated, photo
  q1 uuid := '00000000-0000-4000-8000-0000000054b1';
  q2 uuid := '00000000-0000-4000-8000-0000000054b2';
  q3 uuid := '00000000-0000-4000-8000-0000000054b3';
  q4 uuid := '00000000-0000-4000-8000-0000000054b4';
  q5 uuid := '00000000-0000-4000-8000-0000000054b5';
  q6 uuid := '00000000-0000-4000-8000-0000000054b6';
  q7 uuid := '00000000-0000-4000-8000-0000000054b7';
  q8 uuid := '00000000-0000-4000-8000-0000000054b8';
  q9 uuid := '00000000-0000-4000-8000-0000000054b9';
  hln uuid; hb1 uuid;
  items uuid[];
  v jsonb; w jsonb; k int := 0; n int; e text; s text; pp text; v_today date;
  v_meta jsonb := '{"size": 2048, "mimetype": "image/jpeg"}';
  c10 text[] := array['furniture_home', 'appliances', 'electronics', 'kids_baby', 'toys_games', 'sports_outdoors',
                      'tools_garden', 'party_events', 'clothing_books', 'other'];
  fns text[] := array['jc_market_lending_set(uuid,text)', 'jc_market_borrow_request(uuid,uuid)',
    'jc_market_borrow_withdraw(uuid)', 'jc_market_request_seen(uuid)', 'jc_market_loan_decide(uuid,boolean,date)',
    'jc_market_loan_lent(uuid,date)', 'jc_market_loan_return_by(uuid,date)', 'jc_market_loan_returned(uuid)'];
  internal text[] := array['jc_market_flag(text)', 'jc_market_home_label(uuid)', 'jc_market_lent(uuid)',
    'jc_market_return_by_ok(text,date)'];
begin
  execute $f$create function pg_temp.s54_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s54_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s54_ids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'id'), '{}') from jsonb_array_elements(d) x $b$$f$;
  execute $f$create function pg_temp.s54_lids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'listing'), '{}') from jsonb_array_elements(d) x $b$$f$;
  -- n open Borrow items by p_poster (their home), inserted directly, posted 2 days ago
  execute $f$create function pg_temp.s54_put(p_poster uuid, p_n int) returns uuid[] language plpgsql as
    $b$ declare r uuid[] := '{}'; i int; v_id uuid; begin
      for i in 1 .. p_n loop
        v_id := gen_random_uuid();
        insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, contact, lending_until, created_at)
        select v_id, m.community_id, p_poster, m.home_id, 'borrow', 'other', 'Thing ' || i, '+971500000000', now() + interval '6 months',
               now() - interval '2 days'                                -- outside the 24 h cap
          from jc_home_members m where m.user_id = p_poster;
        r := r || v_id;
      end loop;
      return r; end $b$$f$;
  execute 'grant execute on function pg_temp.s54_as(uuid), pg_temp.s54_err(text), pg_temp.s54_ids(jsonb), pg_temp.s54_lids(jsonb) to authenticated';
  execute 'grant execute on function pg_temp.s54_err(text) to anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s54.test'), (ma, 'ma@s54.test'), (ln, 'ln@s54.test'),
    (b1, 'b1@s54.test'), (b2, 'b2@s54.test'), (b3, 'b3@s54.test'), (b4, 'b4@s54.test'), (b5, 'b5@s54.test'),
    (b6, 'b6@s54.test'), (nh, 'nh@s54.test'), (ob, 'ob@s54.test'), (lv, 'lv@s54.test'), (dl, 'dl@s54.test'),
    (cp, 'cp@s54.test'), (l2, 'l2@s54.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville54', 'Testville 54', 24.53, 54.43, '{"marketplace": {"enabled": true}, "borrow": {"enabled": true}}'),
    ('testville54b', 'Testville 54b', 24.53, 54.43, '{"marketplace": {"enabled": true}, "borrow": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville54', 'north', 'North'), ('testville54b', 'north', 'North');
  perform jc_code_set('testville54', 'join', 'S54-JOIN-CODE-01');
  perform jc_code_set('testville54', 'community', 'S54-COMMUNITY-01');
  perform jc_code_set('testville54b', 'join', 'S54-JOIN-CODE-02');

  execute 'set local role authenticated';
  perform pg_temp.s54_as(c1); perform jc_join('testville54', 'S54-JOIN-CODE-01'); perform jc_admin_unlock('S54-COMMUNITY-01');
  perform jc_home_claim('north', 'villa', null, '1');
  perform pg_temp.s54_as(ob); perform jc_join('testville54b', 'S54-JOIN-CODE-02'); perform jc_home_claim('north', 'villa', null, '1');
  foreach s in array array[ma::text || ':2', ln::text || ':5', b1::text || ':6', b2::text || ':7', b3::text || ':8',
                           b4::text || ':9', b5::text || ':10', b6::text || ':11', l2::text || ':12', lv::text || ':13',
                           dl::text || ':14', cp::text || ':15', nh::text || ':'] loop
    perform pg_temp.s54_as(split_part(s, ':', 1)::uuid); perform jc_join('testville54', 'S54-JOIN-CODE-01');
    if split_part(s, ':', 2) <> '' then
      v := jc_home_claim('north', 'villa', null, split_part(s, ':', 2));
      if split_part(s, ':', 2) = '5' then hln := (v -> 'home' ->> 'id')::uuid; end if;
      if split_part(s, ':', 2) = '6' then hb1 := (v -> 'home' ->> 'id')::uuid; end if;
    end if;
  end loop;
  perform pg_temp.jc_test_role(ma, 'marketplace');
  execute 'reset role';
  update jc_accounts set display_name = 'Layla Lender' where user_id = ln;
  update jc_accounts set display_name = 'Basel Borrower' where user_id = b1;
  select (now() at time zone 'Asia/Dubai')::date into v_today;
  execute 'set local role authenticated';

  -- ================= row 1: the loan lifecycle =================
  -- BR01 a Borrow item: no price, no expiry, asked every 6 months; on the Borrow board, never on Buy & Sell
  perform pg_temp.s54_as(ln);
  v := jc_market_save(i1, 'borrow', 'tools_garden', 'Cordless drill', 'With two batteries.', null, '+971 50 111 2222');
  if v ->> 'kind' <> 'borrow' or v ? 'price' or v ? 'expires_at' or (v ->> 'lent')::boolean is not false
     or (v ->> 'lending_due')::boolean is not false or v ->> 'contact' <> '+971501112222' then
    raise exception 'FAIL BR01 save: %', v; end if;
  perform pg_temp.s54_as(b1);
  if not (i1::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR01b not on the Borrow board'; end if;
  if i1::text = any(pg_temp.s54_ids(jc_market_list('sell', false))) then raise exception 'FAIL BR01c on Buy & Sell'; end if;
  k := k + 3;
  -- BR02 categories: the 10 allowed, Vehicles / Building refused
  perform pg_temp.s54_as(ln);
  foreach s in array c10 loop
    v := jc_market_save(i1, 'borrow', s, 'Cordless drill', 'With two batteries.', null, '+971501112222');
    if v ->> 'category' <> s then raise exception 'FAIL BR02 category %: %', s, v; end if;
    k := k + 1;
  end loop;
  foreach s in array array['vehicles', 'building'] loop
    e := pg_temp.s54_err(format('select jc_market_save(%L, ''borrow'', %L, ''Cordless drill'', null, null, ''+971501112222'')', i1, s));
    if e is distinct from 'BAD_CATEGORY' then raise exception 'FAIL BR02b % → %', s, e; end if;
    e := pg_temp.s54_err(format('select jc_market_save(gen_random_uuid(), ''borrow'', %L, ''Trailer'', null, null, ''+971501112222'')', s));
    if e is distinct from 'BAD_CATEGORY' then raise exception 'FAIL BR02c new % → %', s, e; end if;
    k := k + 2;
  end loop;
  perform jc_market_save(i1, 'borrow', 'tools_garden', 'Cordless drill', 'With two batteries.', null, '+971501112222');
  -- BR03 a price, no number, no home; a Borrow item can't become For sale
  e := pg_temp.s54_err(format('select jc_market_save(%L, ''borrow'', ''other'', ''Cordless drill'', null, 50, ''+971501112222'')', i1));
  if e is distinct from 'BAD_PRICE' then raise exception 'FAIL BR03 price → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_save(%L, ''borrow'', ''other'', ''Cordless drill'', null, null, ''  '')', i1));
  if e is distinct from 'NUMBER_REQUIRED' then raise exception 'FAIL BR03b number → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_save(%L, ''sale'', ''other'', ''Cordless drill'', null, 50, ''+971501112222'')', i1));
  if e is distinct from 'BAD_KIND' then raise exception 'FAIL BR03c kind change → %', e; end if;
  perform pg_temp.s54_as(nh);
  e := pg_temp.s54_err('select jc_market_save(gen_random_uuid(), ''borrow'', ''other'', ''Ladder'', null, null, ''+971501112222'')');
  if e is distinct from 'NO_HOME' then raise exception 'FAIL BR03d no home → %', e; end if;
  k := k + 4;
  -- BR04 another member reads it: the number while Available, the lender's home, never a name
  perform pg_temp.s54_as(b1);
  v := jc_market_get(i1);
  if v ->> 'contact' <> '+971501112222' or v #>> '{home,number}' <> '5' or v ? 'requests' or v ? 'my_request' or v ? 'loan' then
    raise exception 'FAIL BR04 get: %', v; end if;
  if position('Layla' in v::text) > 0 or position('ln@s54' in v::text) > 0 then raise exception 'FAIL BR04b names the lender: %', v; end if;
  k := k + 2;
  -- BR05 I'm Borrowing This: waiting; a double tap is the same request
  v := jc_market_borrow_request(i1, q1);
  if v #>> '{my_request,state}' <> 'requested' or v #>> '{my_request,id}' <> q1::text then raise exception 'FAIL BR05 request: %', v; end if;
  v := jc_market_borrow_request(i1, q1);
  execute 'reset role';
  select count(*) into n from jc_market_loans where listing_id = i1;
  execute 'set local role authenticated';
  if n <> 1 then raise exception 'FAIL BR05b double tap made % rows', n; end if;
  k := k + 2;
  -- BR06 no home → NO_HOME; own item → OWN_LISTING; another community → NOT_FOUND
  perform pg_temp.s54_as(nh);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', i1));
  if e is distinct from 'NO_HOME' then raise exception 'FAIL BR06 no home → %', e; end if;
  perform pg_temp.s54_as(ln);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', i1));
  if e is distinct from 'OWN_LISTING' then raise exception 'FAIL BR06b own → %', e; end if;
  perform pg_temp.s54_as(ob);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', i1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR06c other community → %', e; end if;
  k := k + 3;
  -- BR07 the lender sees the request with the asker's home only
  perform pg_temp.s54_as(b2); perform jc_market_borrow_request(i1, q2);
  perform pg_temp.s54_as(ln);
  v := jc_market_get(i1);
  if jsonb_array_length(v -> 'requests') <> 2 or v #>> '{requests,0,id}' <> q1::text or v #>> '{requests,0,home,number}' <> '6' then
    raise exception 'FAIL BR07 requests: %', v -> 'requests'; end if;
  if exists (select 1 from jsonb_array_elements(v -> 'requests') r, jsonb_object_keys(r) kk where kk not in ('id', 'home', 'requested_at')) then
    raise exception 'FAIL BR07b request keys: %', v -> 'requests'; end if;
  if position('Basel' in v::text) > 0 or position('b1@s54' in v::text) > 0 or position(b1::text in v::text) > 0 then
    raise exception 'FAIL BR07c names the borrower: %', v; end if;
  k := k + 3;
  -- BR08 Confirm with a return-by: Lent for all, the other request closed as lent_elsewhere (not declined), the number to nobody but the lender
  v := jc_market_loan_decide(q1, true, v_today + 7);
  if (v ->> 'lent')::boolean is not true or v #>> '{loan,id}' <> q1::text or v #>> '{loan,home,number}' <> '6'
     or (v #>> '{loan,return_by}')::date <> v_today + 7 or v ->> 'contact' <> '+971501112222' then
    raise exception 'FAIL BR08 confirm: %', v; end if;
  execute 'reset role';
  if (select state from jc_market_loans where id = q2) is distinct from 'lent_elsewhere' or (select borrower_home from jc_market_loans where id = q2) is not null then
    raise exception 'FAIL BR08b other request not lent_elsewhere (home dropped): %', (select state from jc_market_loans where id = q2); end if;
  execute 'set local role authenticated';
  foreach s in array array[b1::text, b3::text] loop
    perform pg_temp.s54_as(s::uuid);
    v := jc_market_get(i1);
    if v ? 'contact' or (v ->> 'lent')::boolean is not true then raise exception 'FAIL BR08c % sees a number while Lent: %', s, v; end if;
    w := jc_market_list('borrow', false);
    if not exists (select 1 from jsonb_array_elements(w) c where c ->> 'id' = i1::text and (c ->> 'lent')::boolean) then
      raise exception 'FAIL BR08d not Lent on the board: %', w; end if;
    k := k + 2;
  end loop;
  perform pg_temp.s54_as(b1);
  v := jc_market_get(i1);
  if v #>> '{my_request,state}' <> 'active' or (v #>> '{my_request,return_by}')::date <> v_today + 7 or v ? 'loan' or v ? 'requests' then
    raise exception 'FAIL BR08e borrower view: %', v; end if;
  k := k + 3;
  -- BR09 asking again after a Decline → DECLINED_RECENTLY (7 days); a Lent item takes no new request
  perform pg_temp.s54_as(b2);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, %L)', i1, q3));
  if e is distinct from 'NOT_AVAILABLE' then raise exception 'FAIL BR09 request on a Lent item → %', e; end if;
  perform pg_temp.s54_as(b3);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', i1));
  if e is distinct from 'NOT_AVAILABLE' then raise exception 'FAIL BR09b → %', e; end if;
  k := k + 2;
  -- BR10 a second Confirm → ALREADY_LENT; a declined one → NOT_WAITING; Mark as Lent while Lent → ALREADY_LENT
  execute 'reset role';
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state) values (q4, i1, 'testville54', b3, null, 'requested');
  execute 'set local role authenticated';
  perform pg_temp.s54_as(ln);
  e := pg_temp.s54_err(format('select jc_market_loan_decide(%L, true, null)', q4));
  if e is distinct from 'ALREADY_LENT' then raise exception 'FAIL BR10 second confirm → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_loan_decide(%L, true, null)', q2));
  if e is distinct from 'NOT_WAITING' then raise exception 'FAIL BR10b confirm a declined one → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_loan_lent(%L, null)', i1));
  if e is distinct from 'ALREADY_LENT' then raise exception 'FAIL BR10c lent while Lent → %', e; end if;
  v := jc_market_loan_decide(q1, true, v_today + 7);                                   -- a double tap: no error
  if v #>> '{loan,id}' <> q1::text then raise exception 'FAIL BR10d double confirm: %', v; end if;
  execute 'reset role'; delete from jc_market_loans where id = q4; execute 'set local role authenticated';
  k := k + 4;
  -- BR11 the borrower can't cancel after Confirm; only the lender marks Returned
  perform pg_temp.s54_as(b1);
  e := pg_temp.s54_err(format('select jc_market_borrow_withdraw(%L)', q1));
  if e is distinct from 'NOT_WAITING' then raise exception 'FAIL BR11 withdraw after confirm → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_loan_returned(%L)', i1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR11b borrower marks returned → %', e; end if;
  e := pg_temp.s54_err(format('select jc_market_loan_return_by(%L, %L)', q1, v_today + 3));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR11c borrower changes return-by → %', e; end if;
  k := k + 3;
  -- BR12 the lender moves the return-by (90 days at most), then marks Returned → Available, the number back
  perform pg_temp.s54_as(ln);
  v := jc_market_loan_return_by(q1, v_today + 10);
  if (v #>> '{loan,return_by}')::date <> v_today + 10 then raise exception 'FAIL BR12 return-by: %', v; end if;
  e := pg_temp.s54_err(format('select jc_market_loan_return_by(%L, %L)', q1, v_today + 91));
  if e is distinct from 'BAD_RETURN_BY' then raise exception 'FAIL BR12b +91 → %', e; end if;
  v := jc_market_loan_returned(i1);
  v := jc_market_loan_returned(i1);                                                    -- again: no-op
  perform pg_temp.s54_as(b3);
  v := jc_market_get(i1);
  if (v ->> 'lent')::boolean is not false or v ->> 'contact' <> '+971501112222' then raise exception 'FAIL BR12c available again: %', v; end if;
  execute 'reset role';
  if (select state from jc_market_loans where id = q1) <> 'returned' or (select returned_at from jc_market_loans where id = q1) is null then
    raise exception 'FAIL BR12d loan row'; end if;
  execute 'set local role authenticated';
  k := k + 4;
  -- BR12e (Zeeshan 2026-12-15 "No wait"): the neighbour who lost out to another loan is told "lent to someone else"
  -- and can ask again as soon as it's back — no 7-day wait (that is only for a real Decline, BR15c)
  perform pg_temp.s54_as(b2);
  v := jc_market_for_me() #> '{borrow,lapsed_requests}';
  if not exists (select 1 from jsonb_array_elements(v) x where x ->> 'loan' = q2::text and x ->> 'state' = 'lent_elsewhere') then
    raise exception 'FAIL BR12e lost-out request not shown as lent_elsewhere: %', v; end if;
  if jc_market_get(i1) #>> '{my_request,state}' is distinct from 'lent_elsewhere' then
    raise exception 'FAIL BR12f my_request: %', jc_market_get(i1); end if;
  v := jc_market_borrow_request(i1, gen_random_uuid());
  if v #>> '{my_request,state}' is distinct from 'requested' then raise exception 'FAIL BR12g ask again at once: %', v; end if;
  if exists (select 1 from jsonb_array_elements(jc_market_for_me() #> '{borrow,lapsed_requests}') x where x ->> 'loan' = q2::text) then
    raise exception 'FAIL BR12h asking again clears the old notice'; end if;
  perform jc_market_borrow_withdraw((v #>> '{my_request,id}')::uuid);
  execute 'reset role';
  if (select borrower_home from jc_market_loans where id = (v #>> '{my_request,id}')::uuid) is not null then
    raise exception 'FAIL BR12i a withdrawn request keeps the home'; end if;
  execute 'set local role authenticated';
  k := k + 4;
  -- BR13 the return-by is optional; when given, today … +90 days
  perform pg_temp.s54_as(b3); perform jc_market_borrow_request(i1, q5);
  perform pg_temp.s54_as(ln);
  foreach s in array array[(v_today - 1)::text, (v_today + 91)::text] loop
    e := pg_temp.s54_err(format('select jc_market_loan_decide(%L, true, %L::date)', q5, s));
    if e is distinct from 'BAD_RETURN_BY' then raise exception 'FAIL BR13 return-by % → %', s, e; end if;
    k := k + 1;
  end loop;
  v := jc_market_loan_decide(q5, true, null);
  if (v ->> 'lent')::boolean is not true or v #> '{loan}' ? 'return_by' then raise exception 'FAIL BR13b no return-by: %', v; end if;
  perform pg_temp.s54_as(b3);
  v := jc_market_for_me();
  if jsonb_array_length(v #> '{borrow,borrowed}') <> 0 or not (i1::text = any(pg_temp.s54_lids(v #> '{borrowing,out}'))) then
    raise exception 'FAIL BR13c no reminder without a return-by: %', v; end if;
  perform pg_temp.s54_as(ln); perform jc_market_loan_returned(i1);
  k := k + 2;
  -- BR14 Mark as Lent without naming anyone: Lent, no borrower, no home; waiting requests declined
  perform jc_market_save(i2, 'borrow', 'tools_garden', 'Aluminium ladder', null, null, '+971501112222');
  perform pg_temp.s54_as(b1); perform jc_market_borrow_request(i2, q6);
  perform pg_temp.s54_as(ln);
  v := jc_market_loan_lent(i2, v_today + 5);
  if (v ->> 'lent')::boolean is not true or v #> '{loan}' ? 'home' or (v #>> '{loan,return_by}')::date <> v_today + 5 then
    raise exception 'FAIL BR14 lent: %', v; end if;
  execute 'reset role';
  if (select state from jc_market_loans where id = q6) is distinct from 'lent_elsewhere' or (select borrower_home from jc_market_loans where id = q6) is not null then
    raise exception 'FAIL BR14b waiting request not lent_elsewhere (home dropped)'; end if;
  if (select borrower from jc_market_loans where listing_id = i2 and state = 'active') is not null then raise exception 'FAIL BR14c a borrower'; end if;
  execute 'set local role authenticated';
  perform jc_market_loan_returned(i2);
  -- BR14d Lent / Returned in a loop: 10 a day per item, then RATE_LIMITED (security review M2)
  for n in 1..9 loop perform jc_market_loan_lent(i2, null); perform jc_market_loan_returned(i2); end loop;
  e := pg_temp.s54_err(format('select jc_market_loan_lent(%L, null)', i2));
  if e is distinct from 'RATE_LIMITED' then raise exception 'FAIL BR14d an 11th Lent in a day → %', e; end if;
  execute 'reset role'; update jc_market_loans set decided_at = now() - interval '2 days' where listing_id = i2;
  execute 'set local role authenticated';
  k := k + 4;
  -- BR15 Decline: the asker can't ask again for 7 days; after that they can
  perform pg_temp.s54_as(l2);
  perform jc_market_save(i3, 'borrow', 'sports_outdoors', 'Camping tent', null, null, '+971502223333');
  perform pg_temp.s54_as(b2); perform jc_market_borrow_request(i3, q7);
  perform pg_temp.s54_as(l2);
  v := jc_market_loan_decide(q7, false, null);
  if (v ->> 'lent')::boolean is not false or jsonb_array_length(v -> 'requests') <> 0 then raise exception 'FAIL BR15 decline: %', v; end if;
  perform pg_temp.s54_as(b2);
  v := jc_market_get(i3);
  if v #>> '{my_request,state}' <> 'declined' then raise exception 'FAIL BR15b borrower sees the decline: %', v; end if;
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', i3));
  if e is distinct from 'DECLINED_RECENTLY' then raise exception 'FAIL BR15c ask again → %', e; end if;
  execute 'reset role'; update jc_market_loans set decided_at = now() - interval '8 days', requested_at = now() - interval '8 days' where id = q7;
  execute 'set local role authenticated';
  v := jc_market_borrow_request(i3, q8);
  if v #>> '{my_request,state}' <> 'requested' then raise exception 'FAIL BR15d ask again after 7 days: %', v; end if;
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, %L)', i3, q7));      -- security review L1
  if e is distinct from 'NOT_WAITING' then raise exception 'FAIL BR15e an old declined id replayed → %', e; end if;
  k := k + 5;
  -- BR16 withdraw while waiting: gone from the lender's requests
  v := jc_market_borrow_withdraw(q8);
  if v ->> 'state' <> 'withdrawn' then raise exception 'FAIL BR16 withdraw: %', v; end if;
  perform pg_temp.s54_as(l2);
  if jsonb_array_length(jc_market_get(i3) -> 'requests') <> 0 then raise exception 'FAIL BR16b still listed'; end if;
  k := k + 2;
  -- BR17 loan rows deleted: returned 30 days after return; declined / withdrawn / lapsed after 7 days
  execute 'reset role';
  update jc_market_loans set returned_at = now() - interval '31 days' where id = q1;
  update jc_market_loans set returned_at = now() - interval '29 days' where id = q5;
  update jc_market_loans set decided_at = now() - interval '8 days' where id in (q2, q8);
  update jc_market_loans set decided_at = now() - interval '6 days' where id = q6;
  perform jc_market_retention();
  if exists (select 1 from jc_market_loans where id in (q1, q2, q7, q8)) then raise exception 'FAIL BR17 old loan rows kept'; end if;
  if (select count(*) from jc_market_loans where id in (q5, q6)) <> 2 then raise exception 'FAIL BR17b recent loan rows deleted'; end if;
  execute 'set local role authenticated';
  k := k + 2;

  -- ================= row 2: limits and lifetime =================
  -- BR40 a 4th open request → TOO_MANY_REQUESTS
  execute 'reset role'; items := pg_temp.s54_put(l2, 6); execute 'set local role authenticated';
  perform pg_temp.s54_as(b4);
  for n in 1 .. 3 loop perform jc_market_borrow_request(items[n], gen_random_uuid()); end loop;
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', items[4]));
  if e is distinct from 'TOO_MANY_REQUESTS' then raise exception 'FAIL BR40 4th open → %', e; end if;
  k := k + 1;
  -- BR41 an 11th in 24 h → TOO_MANY_REQUESTS (10 already, all withdrawn)
  execute 'reset role';
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, decided_at)
  select gen_random_uuid(), items[5], 'testville54', b5, null, 'withdrawn', now() from generate_series(1, 10);
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b5);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', items[6]));
  if e is distinct from 'TOO_MANY_REQUESTS' then raise exception 'FAIL BR41 11th in 24 h → %', e; end if;
  k := k + 1;
  -- BR42 a 6th waiting on one item → ITEM_BUSY
  execute 'reset role';
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state)
  select gen_random_uuid(), items[6], 'testville54', u, null, 'requested' from unnest(array[b1, b2, b3, ma, c1]) u;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b6);
  e := pg_temp.s54_err(format('select jc_market_borrow_request(%L, gen_random_uuid())', items[6]));
  if e is distinct from 'ITEM_BUSY' then raise exception 'FAIL BR42 6th on one item → %', e; end if;
  execute 'reset role'; delete from jc_market_loans where listing_id = items[6]; execute 'set local role authenticated';
  k := k + 1;
  -- BR43 a request unanswered 3 days: can't be confirmed (before the job), shown to the borrower until seen; the job
  -- marks it lapsed
  perform pg_temp.s54_as(b6); perform jc_market_borrow_request(i3, q9);
  execute 'reset role'; update jc_market_loans set requested_at = now() - interval '3 days 1 hour' where id = q9;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(l2);
  e := pg_temp.s54_err(format('select jc_market_loan_decide(%L, true, null)', q9));
  if e is distinct from 'NOT_WAITING' then raise exception 'FAIL BR43 confirm a lapsed request → %', e; end if;
  if jsonb_array_length(jc_market_get(i3) -> 'requests') <> 0 then raise exception 'FAIL BR43b lapsed still listed to the lender'; end if;
  if q9::text in (select y ->> 'loan' from jsonb_array_elements(jc_market_for_me() #> '{borrow,to_answer}') y) then
    raise exception 'FAIL BR43c lapsed in to_answer'; end if;
  perform pg_temp.s54_as(b6);
  v := jc_market_for_me() #> '{borrow,lapsed_requests}';
  if not (i3::text = any(pg_temp.s54_lids(v))) or v #>> '{0,state}' <> 'lapsed' or v #>> '{0,lender_home,number}' <> '12' then
    raise exception 'FAIL BR43d lapsed_requests: %', v; end if;
  if jc_market_get(i3) #>> '{my_request,state}' <> 'lapsed' then raise exception 'FAIL BR43e my_request not lapsed'; end if;
  execute 'reset role'; perform jc_market_retention();
  if (select state from jc_market_loans where id = q9) <> 'lapsed' then raise exception 'FAIL BR43f job didn''t mark it lapsed'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b6);
  perform jc_market_request_seen(q9);
  if jsonb_array_length(jc_market_for_me() #> '{borrow,lapsed_requests}') <> 0 then raise exception 'FAIL BR43g seen, still listed'; end if;
  k := k + 7;
  -- BR44 a Borrow item never expires: 200 days on, still listed; the job leaves it open
  execute 'reset role';
  update jc_market_listings set created_at = now() - interval '200 days' where id = i3;
  perform jc_market_retention();
  if (select state from jc_market_listings where id = i3) <> 'open' then raise exception 'FAIL BR44 the job ended a Borrow item'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b1);
  if not (i3::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR44b not listed at 200 days'; end if;
  k := k + 2;
  -- BR45 "Still lending this?": due at 6 months (still listed), hidden 14 days on, Still Lending brings it back at once
  perform pg_temp.s54_as(l2);
  perform jc_market_save(i4, 'borrow', 'party_events', 'Folding tables', null, null, '+971502223333');
  execute 'reset role'; update jc_market_listings set lending_until = now() - interval '1 day' where id = i4;
  execute 'set local role authenticated';
  v := jc_market_for_me() #> '{borrow,still_lending}';
  if not (i4::text = any(pg_temp.s54_lids(v))) or (select (y ->> 'lapsed')::boolean from jsonb_array_elements(v) y where y ->> 'listing' = i4::text) then
    raise exception 'FAIL BR45 still_lending due: %', v; end if;
  perform pg_temp.s54_as(b1);
  if not (i4::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR45b hidden while only due'; end if;
  execute 'reset role'; update jc_market_listings set lending_until = now() - interval '15 days' where id = i4;
  execute 'set local role authenticated';
  if i4::text = any(pg_temp.s54_ids(jc_market_list('borrow', false))) then raise exception 'FAIL BR45c listed 14 days past due'; end if;
  e := pg_temp.s54_err(format('select jc_market_get(%L)', i4));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR45d get past due → %', e; end if;
  perform pg_temp.s54_as(l2);
  if not (select (y ->> 'lapsed')::boolean from jsonb_array_elements(jc_market_for_me() #> '{borrow,still_lending}') y where y ->> 'listing' = i4::text) then
    raise exception 'FAIL BR45e not lapsed'; end if;
  v := jc_market_lending_set(i4, 'still');
  if (v ->> 'lending_due')::boolean then raise exception 'FAIL BR45f still due: %', v; end if;
  if i4::text = any(pg_temp.s54_lids(jc_market_for_me() #> '{borrow,still_lending}')) then raise exception 'FAIL BR45g card stays'; end if;
  perform pg_temp.s54_as(b1);
  if not (i4::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR45h not back'; end if;
  k := k + 8;
  -- BR46 the job: no answer → paused 'unconfirmed'; paused 90 days → closed, number gone
  execute 'reset role';
  update jc_market_listings set lending_until = now() - interval '15 days' where id = i4;
  perform jc_market_retention();
  if (select paused_why from jc_market_listings where id = i4) is distinct from 'unconfirmed' then raise exception 'FAIL BR46 not paused'; end if;
  update jc_market_listings set paused_at = now() - interval '91 days' where id = i4;
  perform jc_market_retention();
  if (select state from jc_market_listings where id = i4) <> 'closed' or (select contact from jc_market_listings where id = i4) is not null then
    raise exception 'FAIL BR46b not closed after 90 days paused'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- BR47 the lender pauses (off the board) and resumes
  perform pg_temp.s54_as(l2);
  v := jc_market_lending_set(i3, 'pause');
  if (v ->> 'paused')::boolean is not true then raise exception 'FAIL BR47 pause: %', v; end if;
  perform pg_temp.s54_as(b1);
  if i3::text = any(pg_temp.s54_ids(jc_market_list('borrow', false))) then raise exception 'FAIL BR47b paused listed'; end if;
  perform pg_temp.s54_as(l2); perform jc_market_lending_set(i3, 'resume');
  perform pg_temp.s54_as(b1);
  if not (i3::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR47c resumed not listed'; end if;
  e := pg_temp.s54_err(format('select jc_market_lending_set(%L, ''still'')', i3));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR47d not the lender → %', e; end if;
  -- BR47e off the board, the number is off the screen for the lender too (MK-a row 2); never paused while Lent (M1)
  perform pg_temp.s54_as(l2); perform jc_market_lending_set(i3, 'pause');
  if jc_market_get(i3) ? 'contact' then raise exception 'FAIL BR47e a number while paused'; end if;
  perform jc_market_lending_set(i3, 'resume');
  execute 'reset role';
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, decided_at)
  values (gen_random_uuid(), items[1], 'testville54', b1, hb1, 'active', now());
  update jc_market_listings set lending_until = now() - interval '200 days' where id = items[1];
  perform jc_market_retention();
  if (select paused_at from jc_market_listings where id = items[1]) is not null then raise exception 'FAIL BR47f job paused a Lent item'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(l2);
  e := pg_temp.s54_err(format('select jc_market_lending_set(%L, ''pause'')', items[1]));
  if e is distinct from 'LENT' then raise exception 'FAIL BR47g pause while Lent → %', e; end if;
  k := k + 7;
  -- BR48 / BR49 the lender leaves their home, or deletes their account: closed, number gone, its loan ended
  perform pg_temp.s54_as(lv); perform jc_market_save(ig, 'borrow', 'kids_baby', 'Baby gate', null, null, '+971503334444');
  perform pg_temp.s54_as(dl); perform jc_market_save(ih, 'borrow', 'kids_baby', 'High chair', null, null, '+971504445555');
  execute 'reset role';
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, decided_at)
  values (gen_random_uuid(), ig, 'testville54', b1, hb1, 'active', now()), (gen_random_uuid(), ih, 'testville54', b1, hb1, 'active', now());
  execute 'set local role authenticated';
  perform pg_temp.s54_as(lv); perform jc_home_leave();
  execute 'reset role';
  delete from auth.users where id = dl;
  perform jc_market_retention();
  if exists (select 1 from jc_market_listings where id in (ig, ih) and (state <> 'closed' or contact is not null)) then
    raise exception 'FAIL BR48 a gone lender''s item still open'; end if;
  if exists (select 1 from jc_market_loans where listing_id in (ig, ih) and state <> 'ended') then raise exception 'FAIL BR49 loan not ended'; end if;
  -- BR49b a deleted borrower's home goes at once; a request ended unlent keeps no home (db review M2, L8)
  insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000054ff', 'gone@s54.test');
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, decided_at)
  values ('00000000-0000-4000-8000-0000000054fe', items[2], 'testville54', '00000000-0000-4000-8000-0000000054ff', hb1, 'active', now());
  delete from auth.users where id = '00000000-0000-4000-8000-0000000054ff';
  perform jc_market_retention();
  if (select borrower_home from jc_market_loans where id = '00000000-0000-4000-8000-0000000054fe') is not null then raise exception 'FAIL BR49b home kept'; end if;
  if exists (select 1 from jc_market_loans where state = 'ended' and returned_at is null and borrower_home is not null) then
    raise exception 'FAIL BR49c an unlent ended request keeps a home'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- BR50 Borrow off: every Borrow call refused, except close and Returned; Buy & Sell keeps working
  perform pg_temp.s54_as(ln);
  perform jc_market_loan_lent(i2, null);
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  foreach s in array array[
      'select jc_market_list(''borrow'', false)', format('select jc_market_get(%L)', i2),
      format('select jc_market_save(%L, ''borrow'', ''other'', ''Aluminium ladder'', null, null, ''+971501112222'')', i2),
      format('select jc_market_lending_set(%L, ''still'')', i2), format('select jc_market_loan_lent(%L, null)', i1),
      format('select jc_market_photo_begin(%L, ''jpg'')', i2), format('select jc_market_report(%L, ''scam'', null)', i2),
      'select jc_market_borrow_withdraw(gen_random_uuid())', 'select jc_market_request_seen(gen_random_uuid())',
      format('select jc_market_borrow_request(%L, gen_random_uuid())', i2),
      format('select jc_market_loan_decide(gen_random_uuid(), true, null)'),
      'select jc_market_loan_return_by(gen_random_uuid(), null)'] loop
    e := pg_temp.s54_err(s);
    if e is distinct from 'MODULE_OFF' then raise exception 'FAIL BR50 % → %', s, e; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s54_as(b1);
  foreach s in array array[format('select jc_market_borrow_request(%L, gen_random_uuid())', i1),
                           format('select jc_market_loan_decide(%L, true, null)', q6)] loop
    e := pg_temp.s54_err(s);
    if e is distinct from 'MODULE_OFF' then raise exception 'FAIL BR50b % → %', s, e; end if;
    k := k + 1;
  end loop;
  v := jc_market_list('sell', false);                                       -- Buy & Sell still works
  perform pg_temp.s54_as(ln);
  v := jc_market_loan_returned(i2);
  if (v ->> 'lent')::boolean is not false then raise exception 'FAIL BR50c returned with Borrow off: %', v; end if;
  v := jc_market_list('sell', true);
  if i2::text = any(pg_temp.s54_ids(v)) then raise exception 'FAIL BR50d Mine lists a Borrow item with Borrow off'; end if;
  v := jc_market_close(i2, 'closed');                                       -- close works with Borrow off
  execute 'reset role';
  if (select state from jc_market_listings where id = i2) <> 'closed' or (select contact from jc_market_listings where id = i2) is not null then
    raise exception 'FAIL BR50e close with Borrow off'; end if;
  execute 'set local role authenticated';
  k := k + 4;
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": true}, "marketplace": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b1);
  if not (i1::text = any(pg_temp.s54_ids(jc_market_list('borrow', false)))) then raise exception 'FAIL BR51 Borrow alone'; end if;
  e := pg_temp.s54_err('select jc_market_list(''sell'', false)');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL BR51b sell with Buy & Sell off → %', e; end if;
  v := jc_market_get(i1);
  e := pg_temp.s54_err('select jc_market_save(gen_random_uuid(), ''sale'', ''other'', ''Old TV'', null, 50, ''+971501112222'')');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL BR51c sale with Buy & Sell off → %', e; end if;
  execute 'reset role'; update jc_communities set modules = modules || '{"marketplace": {"enabled": true}}' where id = 'testville54';
  execute 'set local role authenticated';
  k := k + 3;
  -- BR52 the switch and the name: community admins only; Borrow / Lending / استعارة reserved for another section
  perform pg_temp.s54_as(c1);
  v := jc_admin_module_set('borrow', false);
  if (v #>> '{borrow,enabled}')::boolean is not false then raise exception 'FAIL BR52 off: %', v; end if;
  v := jc_admin_module_set('borrow', true);
  if (v #>> '{borrow,enabled}')::boolean is not true then raise exception 'FAIL BR52b on: %', v; end if;
  v := jc_admin_module_label_set('borrow', 'Lend It', 'إعارة', null, null);
  if v #>> '{borrow,name,en}' <> 'Lend It' then raise exception 'FAIL BR52c rename: %', v; end if;
  perform jc_admin_module_label_set('borrow', null, null, null, null);
  foreach s in array array['Borrow:إعارة', 'Lending:إعارة', 'Swap:استعارة'] loop
    e := pg_temp.s54_err(format('select jc_admin_module_label_set(''marketplace'', %L, %L, null, null)', split_part(s, ':', 1), split_part(s, ':', 2)));
    if e is distinct from 'RESERVED_NAME' then raise exception 'FAIL BR52d % → %', s, e; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s54_as(ma);
  e := pg_temp.s54_err('select jc_admin_module_set(''borrow'', false)');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL BR52e Marketplace admin switches → %', e; end if;
  k := k + 4;
  -- BR53 Borrow items count against the listing caps; a 5th photo → TOO_MANY_PHOTOS
  perform pg_temp.s54_as(cp);
  for n in 1 .. 3 loop perform jc_market_save(gen_random_uuid(), 'borrow', 'other', 'Thing ' || n, null, null, '+971505556666'); end loop;
  e := pg_temp.s54_err('select jc_market_save(gen_random_uuid(), ''borrow'', ''other'', ''Thing 4'', null, null, ''+971505556666'')');
  if e is distinct from 'TOO_MANY_LISTINGS' then raise exception 'FAIL BR53 4th in 24 h → %', e; end if;
  perform pg_temp.s54_as(ln);
  perform jc_market_save(ir, 'borrow', 'electronics', 'Projector', null, null, '+971501112222');
  execute 'reset role';
  insert into jc_pet_photos (path, community_id, listing_id, created_by, state)
  select 'testville54/m/' || ir || '/p' || g || '.jpg', 'testville54', ir, ln, 'current' from generate_series(1, 4) g;
  execute 'set local role authenticated';
  e := pg_temp.s54_err(format('select jc_market_photo_begin(%L, ''jpg'')', ir));
  if e is distinct from 'TOO_MANY_PHOTOS' then raise exception 'FAIL BR53b 5th photo → %', e; end if;
  k := k + 2;
  -- BR54 grants: anon denied every new function, authenticated granted, no internal one callable
  execute 'reset role';
  foreach s in array fns loop
    if has_function_privilege('anon', 'public.' || s, 'execute') then raise exception 'FAIL BR54 anon can run %', s; end if;
    if not has_function_privilege('authenticated', 'public.' || s, 'execute') then raise exception 'FAIL BR54b authenticated can''t run %', s; end if;
    k := k + 2;
  end loop;
  foreach s in array internal loop
    if has_function_privilege('authenticated', 'public.' || s, 'execute') or has_function_privilege('anon', 'public.' || s, 'execute') then
      raise exception 'FAIL BR54c internal % is callable', s; end if;
    k := k + 1;
  end loop;
  -- BR55 the migrations switched nothing: no community that existed before them gained Borrow (HV2a, 2026-12-15:
  -- compared with the builder's snapshot; Borrow is on by hand in the live test community)
  select count(*) into n from jc_communities c join pg_temp.jc_test_modules_before b on b.id = c.id
   where coalesce((c.modules -> 'borrow' ->> 'enabled')::boolean, false)
     and not coalesce((b.modules -> 'borrow' ->> 'enabled')::boolean, false);
  if n <> 0 then raise exception 'FAIL BR55 % communities had borrow switched on by the migrations', n; end if;
  k := k + 1;
  execute 'set local role authenticated';

  -- ================= row 3: the "for you" read =================
  -- BR80 borrowed: from 1 day before the return-by; overdue after it; out = every loan I have out
  execute 'reset role';
  delete from jc_market_loans where listing_id = i1;
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, decided_at)
  values (q1, i1, 'testville54', b1, hb1, 'active', v_today + 2, now());
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b1);
  v := jc_market_for_me();
  if jsonb_array_length(v #> '{borrow,borrowed}') <> 0 or not (i1::text = any(pg_temp.s54_lids(v #> '{borrowing,out}'))) then
    raise exception 'FAIL BR80 two days out: %', v; end if;
  execute 'reset role'; update jc_market_loans set return_by = v_today + 1 where id = q1; execute 'set local role authenticated';
  v := jc_market_for_me() #> '{borrow,borrowed}';
  if v #>> '{0,listing}' <> i1::text or (v #>> '{0,overdue}')::boolean or v #>> '{0,lender_home,number}' <> '5' or v #>> '{0,title}' <> 'Cordless drill' then
    raise exception 'FAIL BR80b due tomorrow: %', v; end if;
  execute 'reset role'; update jc_market_loans set return_by = v_today - 1 where id = q1; execute 'set local role authenticated';
  if (jc_market_for_me() #>> '{borrow,borrowed,0,overdue}')::boolean is not true then raise exception 'FAIL BR80c overdue'; end if;
  k := k + 3;
  -- BR81 to_answer: requests on my items, with the asker's home; waiting: my own requests still waiting
  perform pg_temp.s54_as(b2); perform jc_market_borrow_request(i3, q3);
  v := jc_market_for_me() #> '{borrowing,waiting}';
  if not (i3::text = any(pg_temp.s54_lids(v))) or v #>> '{0,lender_home,number}' <> '12' then raise exception 'FAIL BR81 waiting: %', v; end if;
  perform pg_temp.s54_as(l2);
  v := (select y from jsonb_array_elements(jc_market_for_me() #> '{borrow,to_answer}') y where y ->> 'loan' = q3::text);
  if v is null or v #>> '{home,number}' <> '7' or v ->> 'title' <> 'Camping tent' then
    raise exception 'FAIL BR81b to_answer: %', jc_market_for_me() #> '{borrow,to_answer}'; end if;
  perform pg_temp.s54_as(b1);
  if jsonb_array_length(jc_market_for_me() #> '{borrow,to_answer}') <> 0 then raise exception 'FAIL BR81c another''s requests in to_answer'; end if;
  k := k + 3;
  -- BR82 a Decline is shown in lapsed_requests until seen
  perform pg_temp.s54_as(l2); perform jc_market_loan_decide(q3, false, null);
  perform pg_temp.s54_as(b2);
  v := jc_market_for_me() #> '{borrow,lapsed_requests}';
  if v #>> '{0,loan}' <> q3::text or v #>> '{0,state}' <> 'declined' then raise exception 'FAIL BR82 declined: %', v; end if;
  perform jc_market_request_seen(q3);
  if jsonb_array_length(jc_market_for_me() #> '{borrow,lapsed_requests}') <> 0 then raise exception 'FAIL BR82b seen'; end if;
  e := pg_temp.s54_err(format('select jc_market_request_seen(%L)', q1));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL BR82c seen on someone else''s loan → %', e; end if;
  k := k + 3;
  -- BR83 never a name or an email; a borrower's home only to that loan's lender
  foreach s in array array[b1::text, b2::text, ln::text, l2::text] loop
    perform pg_temp.s54_as(s::uuid);
    v := jc_market_for_me();
    if position('Layla' in v::text) > 0 or position('Basel' in v::text) > 0 or position('@s54' in v::text) > 0 then
      raise exception 'FAIL BR83 % for_me names someone: %', s, v; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s54_as(b2);
  if position(hb1::text in jc_market_for_me()::text) > 0 then raise exception 'FAIL BR83b home id leaked'; end if;
  k := k + 1;
  -- BR84 the sell part unchanged; Borrow off → every Borrow list empty
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b1);
  v := jc_market_for_me();
  if v -> 'borrow' <> '{"borrowed": [], "to_answer": [], "still_lending": [], "lapsed_requests": []}'::jsonb
     or v -> 'borrowing' <> '{"out": [], "waiting": []}'::jsonb
     or not (v -> 'sell' ? 'checkin' and v -> 'sell' ? 'ended') then raise exception 'FAIL BR84 off: %', v; end if;
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": true}}' where id = 'testville54';
  execute 'set local role authenticated';
  k := k + 1;

  -- ================= row 5: personal data, moderation, photos =================
  -- BR100 a non-lender's view never carries requests or the loan; list cards never carry a loan
  perform pg_temp.s54_as(b3);
  v := jc_market_get(i1);
  if v ? 'requests' or v ? 'loan' or v ? 'contact' then raise exception 'FAIL BR100 non-lender view: %', v; end if;
  if exists (select 1 from jsonb_array_elements(jc_market_list('borrow', false)) c where c ? 'loan' or c ? 'requests') then
    raise exception 'FAIL BR100b a card carries a loan'; end if;
  perform pg_temp.s54_as(b1);
  v := jc_market_get(i1);
  if v ? 'requests' or v ? 'loan' then raise exception 'FAIL BR100c borrower sees the lender''s view: %', v; end if;
  k := k + 3;
  -- BR101 3 homes' reports hide a Borrow item; the queue never shows a loan
  foreach s in array array[b1::text, b2::text, b3::text] loop
    perform pg_temp.s54_as(s::uuid); perform jc_market_report(ir, 'scam', null);
  end loop;
  execute 'reset role';
  if (select hidden_reason from jc_market_listings where id = ir) is distinct from 'reports' then raise exception 'FAIL BR101 not hidden'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s54_as(ma);
  v := jc_admin_market_queue('reported');
  if not (ir::text = any(pg_temp.s54_ids(v))) then raise exception 'FAIL BR101b not in the queue'; end if;
  if exists (select 1 from jsonb_array_elements(v) c where c ? 'loan' or c ? 'requests' or c ? 'my_request' or c ? 'contact') then
    raise exception 'FAIL BR101c the queue shows a loan / number: %', v; end if;
  k := k + 3;
  -- BR102 an admin unhides, hides and removes a Borrow item; Remove ends its loan and clears the number
  perform jc_admin_market_unhide(ir);
  perform jc_admin_market_hide(ir, 'banned');
  perform jc_admin_market_unhide(ir);
  perform pg_temp.s54_as(b2); perform jc_market_borrow_request(ir, gen_random_uuid());
  perform pg_temp.s54_as(ln);
  perform jc_market_loan_decide((select (jc_market_get(ir) #>> '{requests,0,id}')::uuid), true, null);
  perform pg_temp.s54_as(ma);
  perform jc_admin_market_remove(ir, 'banned');
  execute 'reset role';
  if (select state from jc_market_listings where id = ir) <> 'removed' or (select contact from jc_market_listings where id = ir) is not null then
    raise exception 'FAIL BR102 remove'; end if;
  if exists (select 1 from jc_market_loans where listing_id = ir and state in ('requested', 'active')) then raise exception 'FAIL BR102b loan open after remove'; end if;
  -- BR103 no log row from MK carries a number, a home or a title
  if exists (select 1 from jc_admin_log where community_id = 'testville54' and action like 'market_%'
              and (target::text ~ '\+971' or target::text ~* 'projector|drill' or target ? 'home')) then
    raise exception 'FAIL BR103 a log row carries personal data'; end if;
  execute 'set local role authenticated';
  k := k + 3;
  -- BR104 photos follow the Borrow switch: readable by members while it is on and the item visible; writable by the
  -- lender only while Borrow is on
  execute 'reset role';
  pp := 'testville54/m/' || i3 || '/a.jpg';
  insert into jc_pet_photos (path, community_id, listing_id, created_by, state) values (pp, 'testville54', i3, l2, 'current');
  execute 'set local role authenticated';
  perform pg_temp.s54_as(b1);
  if not jc_private.pet_photo_can_read(pp) then raise exception 'FAIL BR104 member can''t read a Borrow photo'; end if;
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  if jc_private.pet_photo_can_read(pp) then raise exception 'FAIL BR104b member reads a Borrow photo with Borrow off'; end if;
  perform pg_temp.s54_as(ob);
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": true}}' where id = 'testville54';
  execute 'set local role authenticated';
  if jc_private.pet_photo_can_read(pp) then raise exception 'FAIL BR104c another community reads it'; end if;
  perform pg_temp.s54_as(l2);
  v := jc_market_photo_begin(i3, 'jpg');
  if not jc_private.pet_photo_can_write(v ->> 'path') then raise exception 'FAIL BR104d lender can''t write'; end if;
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  if jc_private.pet_photo_can_write(v ->> 'path') then raise exception 'FAIL BR104e writes with Borrow off'; end if;
  execute 'reset role'; update jc_communities set modules = modules || '{"borrow": {"enabled": true}, "marketplace": {"enabled": false}}' where id = 'testville54';
  execute 'set local role authenticated';
  if not jc_private.pet_photo_can_write(v ->> 'path') then raise exception 'FAIL BR104f Borrow photo needs Buy & Sell'; end if;
  k := k + 6;
  execute 'reset role';

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
