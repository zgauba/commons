-- HV2a — Commons home v2 (DB). Contract docs/plans/HV2a-contract.md:
--   row 1 HF01–HF12 · row 2 HF20–HF24 · row 3 HF30–HF37 · row 4 HF40–HF41.
-- Each fails on the code live before HV2a (no jc_home_for_me; volunteers refused by jc_cat_reports_list and by the
-- report-photo read).
-- Own communities (testville55, testville55b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000005501';  -- community admin, home 1
  co uuid := '00000000-0000-4000-8000-000000005502';  -- Cats coordinator, home 2
  vo uuid := '00000000-0000-4000-8000-000000005503';  -- Cats volunteer, home 3
  pa uuid := '00000000-0000-4000-8000-000000005504';  -- Pets admin, home 4
  r1 uuid := '00000000-0000-4000-8000-000000005505';  -- resident, home 5 (pets seen out, a booking, a loan)
  r2 uuid := '00000000-0000-4000-8000-000000005506';  -- resident, home 6 (two missing pets, a reporter)
  nh uuid := '00000000-0000-4000-8000-000000005507';  -- member without a home
  ob uuid := '00000000-0000-4000-8000-000000005508';  -- testville55b community admin, with a home
  ln uuid := '00000000-0000-4000-8000-000000005509';  -- lender / seller, home 7
  na uuid := '00000000-0000-4000-8000-00000000550a';  -- signed in, not a member anywhere
  vb uuid := '00000000-0000-4000-8000-00000000550b';  -- testville55b Cats volunteer
  q1 uuid := '00000000-0000-4000-8000-0000000055a1';  -- open cat, number + photo, 3 days old
  q2 uuid := '00000000-0000-4000-8000-0000000055a2';  -- open cat, pin, 1 day old
  q3 uuid := '00000000-0000-4000-8000-0000000055a3';  -- open dog
  q4 uuid := '00000000-0000-4000-8000-0000000055a4';  -- closed cat, photo
  q5 uuid := '00000000-0000-4000-8000-0000000055a5';  -- testville55b open cat, photo
  q6 uuid := '00000000-0000-4000-8000-0000000055a6';  -- open cat, reporter left, photo
  s1 uuid := '00000000-0000-4000-8000-0000000055b1';  -- ln's sale listing (check-in due)
  i1 uuid := '00000000-0000-4000-8000-0000000055b2';  -- ln's Borrow item
  lo1 uuid := '00000000-0000-4000-8000-0000000055b3'; -- r1 borrows i1, back tomorrow
  h1 uuid; h5 uuid; h6 uuid; hb uuid; f1 uuid; fb uuid;
  pm1 uuid; pm2 uuid; pmb uuid; pl1 uuid; pl2 uuid; pl3 uuid; pl4 uuid;
  e1 uuid; e2 uuid; e3 uuid; e4 uuid; e5 uuid; e6 uuid; e7 uuid; e8 uuid; eb uuid; b1 uuid;
  v jsonb; w jsonb; x jsonb; t_q1 timestamptz; k int := 0; s text; e text; v_def text; v_today date;
  all_on jsonb := '{"pets": {"enabled": true}, "cats": {"enabled": true}, "events": {"enabled": true},
                    "bookings": {"enabled": true}, "marketplace": {"enabled": true}, "borrow": {"enabled": true}}';
  keys text[] := array['booking', 'cat_reports', 'event', 'failed', 'market', 'missing', 'news', 'org_todo', 'parcels', 'seen_out', 'v'];   -- INB: + news, org_todo; PN: + parcels
begin
  execute $f$create function pg_temp.s55_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s55_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s55_ids(d jsonb) returns text[] language sql as
    $b$ select coalesce(array_agg(x ->> 'id' order by o), '{}') from jsonb_array_elements(d) with ordinality t(x, o) $b$$f$;
  execute 'grant execute on function pg_temp.s55_as(uuid), pg_temp.s55_err(text), pg_temp.s55_ids(jsonb) to authenticated';
  execute 'grant execute on function pg_temp.s55_err(text) to anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s55.test'), (co, 'co@s55.test'), (vo, 'vo@s55.test'),
    (pa, 'pa@s55.test'), (r1, 'r1@s55.test'), (r2, 'r2@s55.test'), (nh, 'nh@s55.test'), (ob, 'ob@s55.test'),
    (ln, 'ln@s55.test'), (na, 'na@s55.test'), (vb, 'vb@s55.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville55', 'Testville 55', 24.53, 54.43, all_on), ('testville55b', 'Testville 55b', 24.53, 54.43, all_on);
  insert into jc_villages (community_id, key, name_en) values ('testville55', 'north', 'North'), ('testville55b', 'north', 'North');
  perform jc_code_set('testville55', 'join', 'S55-JOIN-CODE-01');
  perform jc_code_set('testville55', 'community', 'S55-COMMUNITY-01');
  perform jc_code_set('testville55b', 'join', 'S55-JOIN-CODE-02');
  perform jc_code_set('testville55b', 'community', 'S55-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s55_as(c1); perform jc_join('testville55', 'S55-JOIN-CODE-01'); perform jc_admin_unlock('S55-COMMUNITY-01');
  h1 := (jc_home_claim('north', 'villa', null, '1') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s55_as(ob); perform jc_join('testville55b', 'S55-JOIN-CODE-02'); perform jc_admin_unlock('S55-COMMUNITY-02');
  hb := (jc_home_claim('north', 'villa', null, '1') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s55_as(vb); perform jc_join('testville55b', 'S55-JOIN-CODE-02'); perform jc_home_claim('north', 'villa', null, '2');
  foreach s in array array[co::text || ':2', vo::text || ':3', pa::text || ':4', r1::text || ':5', r2::text || ':6',
                           ln::text || ':7', nh::text || ':'] loop
    perform pg_temp.s55_as(split_part(s, ':', 1)::uuid); perform jc_join('testville55', 'S55-JOIN-CODE-01');
    if split_part(s, ':', 2) <> '' then
      v := jc_home_claim('north', 'villa', null, split_part(s, ':', 2));
      if split_part(s, ':', 2) = '5' then h5 := (v -> 'home' ->> 'id')::uuid; end if;
      if split_part(s, ':', 2) = '6' then h6 := (v -> 'home' ->> 'id')::uuid; end if;
    end if;
  end loop;
  perform pg_temp.jc_test_role(co, 'cats');
  perform pg_temp.jc_test_role(vo, 'cats_vol');
  perform pg_temp.jc_test_role(pa, 'pets');
  perform pg_temp.jc_test_role(vb, 'cats_vol');
  execute 'reset role';
  select (now() at time zone 'Asia/Dubai')::date into v_today;

  -- pets: r2's two missing (dog newest), testville55b's one; r1's four (three seen in 24 h, one 2 days ago)
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since, last_seen_note)
  values ('testville55', 'owned', h6, 'dog', 'Biscuit', true, now() - interval '2 hours', 'Near the souk') returning id into pm1;
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since)
  values ('testville55', 'owned', h6, 'cat', 'Mango', true, now() - interval '1 day') returning id into pm2;
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since)
  values ('testville55b', 'owned', hb, 'cat', 'Faraway', true, now() - interval '1 hour') returning id into pmb;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville55', 'owned', h5, 'cat', 'Luna') returning id into pl1;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville55', 'owned', h5, 'dog', 'Milo') returning id into pl2;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville55', 'owned', h5, 'cat', 'Coco') returning id into pl3;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville55', 'owned', h5, 'cat', 'Old') returning id into pl4;
  insert into jc_pet_sightings (community_id, pet_id, reporter, seen_at) values
    ('testville55', pl1, r2, now() - interval '1 hour'), ('testville55', pl2, r2, now() - interval '2 hours'),
    ('testville55', pl3, r2, now() - interval '3 hours'), ('testville55', pl4, r2, now() - interval '2 days'),
    ('testville55', pm2, r1, now() - interval '30 minutes');
  insert into jc_pet_sightings (community_id, pet_id, reporter, seen_at, hidden) values
    ('testville55', pl4, r2, now() - interval '10 minutes', true);                      -- hidden: never counts

  -- stray reports
  insert into jc_stray_reports (id, community_id, reporter, species, note, place, contact, photo_path, created_at) values
    (q1, 'testville55', r2, 'cat', 'Thin ginger', 'Behind the souk', '+971501234567', 'testville55/r/' || q1 || '/p.jpg', now() - interval '3 days');
  insert into jc_stray_reports (id, community_id, reporter, species, lat, lng, created_at) values
    (q2, 'testville55', r1, 'cat', 24.531, 54.431, now() - interval '1 day');
  insert into jc_stray_reports (id, community_id, reporter, species, place, photo_path) values
    (q3, 'testville55', r1, 'dog', 'Gate', 'testville55/r/' || q3 || '/p.jpg');
  insert into jc_stray_reports (id, community_id, reporter, species, place, state, closed_at, photo_path) values
    (q4, 'testville55', r2, 'cat', 'Pool', 'not_stray', now(), 'testville55/r/' || q4 || '/p.jpg');
  insert into jc_stray_reports (id, community_id, reporter, species, place, photo_path) values
    (q5, 'testville55b', ob, 'cat', 'Elsewhere', 'testville55b/r/' || q5 || '/p.jpg');
  insert into jc_stray_reports (id, community_id, reporter, species, place, photo_path) values
    (q6, 'testville55', null, 'cat', 'Left', 'testville55/r/' || q6 || '/p.jpg');
  select created_at into t_q1 from jc_stray_reports where id = q1;

  -- events
  insert into jc_events (community_id, slug, title_en, title_ar, status, signups_open, payload_schema, starts_at) values
    ('testville55', 'beach', 'Beach clean', 'تنظيف الشاطئ', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into e1;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville55', 'quiz', 'Quiz', 'live', true, '{"fields": {}}', now() + interval '1 day') returning id into e2;
  insert into jc_events (community_id, slug, title_en, status, signups_open, coming_soon, payload_schema, starts_at) values
    ('testville55', 'soon', 'Soon', 'live', false, true, '{"fields": {}}', now() + interval '2 hours') returning id into e3;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at, ends_at) values
    ('testville55', 'ended', 'Ended', 'live', true, '{"fields": {}}', now() - interval '2 days', now() - interval '1 day') returning id into e4;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at, kind, capacity) values
    ('testville55', 'full', 'Full', 'live', true, '{"fields": {}}', now() + interval '4 hours', 'venue', 1) returning id into e5;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville55', 'draft', 'Draft', 'draft', true, '{"fields": {}}', now() + interval '1 hour') returning id into e6;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville55', 'closed', 'Closed', 'live', false, '{"fields": {}}', now() + interval '1 hour') returning id into e7;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville55', 'withdrew', 'Withdrew', 'live', true, '{"fields": {}}', now() + interval '5 days') returning id into e8;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville55b', 'other', 'Other', 'live', true, '{"fields": {}}', now() + interval '12 hours') returning id into eb;
  insert into jc_event_entries (event_id, community_id, home_id) values (e5, 'testville55', h1), (e2, 'testville55', h5);
  insert into jc_event_entries (event_id, community_id, home_id, status) values (e8, 'testville55', h5, 'withdrawn');

  -- bookings: r1's next in window is b1 (a cancelled one sooner, one past the 7 days, one already started)
  insert into jc_facilities (community_id, kind, name_en, name_ar) values ('testville55', 'tennis', 'Court 1', 'الملعب 1') returning id into f1;
  insert into jc_facilities (community_id, kind, name_en) values ('testville55b', 'tennis', 'Far court') returning id into fb;
  insert into jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at) values
    ('testville55', f1, h5, r1, now() + interval '2 days', now() + interval '2 days 1 hour') returning id into b1;
  insert into jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at, status, cancelled_at) values
    ('testville55', f1, h5, r1, now() + interval '1 day', now() + interval '1 day 1 hour', 'cancelled', now());
  insert into jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at) values
    ('testville55', f1, h5, r1, now() + interval '8 days', now() + interval '8 days 1 hour'),
    ('testville55', f1, h5, r1, now() - interval '30 minutes', now() + interval '30 minutes'),
    ('testville55', f1, h1, c1, now() + interval '3 hours', now() + interval '4 hours'),
    ('testville55b', fb, hb, ob, now() + interval '3 hours', now() + interval '4 hours');

  -- marketplace: ln's sale listing due a check-in; ln's Borrow item lent to r1, back tomorrow
  execute 'set local role authenticated';
  perform pg_temp.s55_as(ln);
  perform jc_market_save(s1, 'sale', 'other', 'Lamp', null, 50, '+971501112222');
  perform jc_market_save(i1, 'borrow', 'other', 'Drill', null, null, '+971501112222');
  perform pg_temp.s55_as(r1);
  perform jc_market_borrow_request(i1, lo1);
  perform pg_temp.s55_as(ln);
  perform jc_market_loan_decide(lo1, true, v_today + 1);
  execute 'reset role';
  update jc_market_listings set created_at = now() - interval '16 days' where id = s1;
  execute 'set local role authenticated';

  -- ================= row 1: shape, sections, scope =================
  -- HF01 the shape; a clean answer has failed = []
  perform pg_temp.s55_as(r1);
  v := jc_home_for_me();
  if (select array_agg(kx order by kx) from jsonb_object_keys(v) kx) <> keys or (v ->> 'v')::int <> 2   -- INB: v 2
     or v -> 'failed' <> '[]'::jsonb then raise exception 'FAIL HF01 shape: %', v; end if;
  k := k + 1;
  -- HF02 missing: the community's active owned missing pets, newest first, with species, since, note
  if (v #>> '{missing,n}')::int <> 2 or v #>> '{missing,first,id}' <> pm1::text or v #>> '{missing,first,name}' <> 'Biscuit'
     or v #>> '{missing,first,species}' <> 'dog' or v #>> '{missing,first,note}' <> 'Near the souk'
     or v #> '{missing,first,since}' is null or jsonb_typeof(v #> '{missing,first,since}') <> 'string' then
    raise exception 'FAIL HF02 missing: %', v -> 'missing'; end if;
  if (select array_agg(kx order by kx) from jsonb_object_keys(v #> '{missing,first}') kx)
     <> array['id', 'name', 'note', 'since', 'species'] then                 -- no owner, no home
    raise exception 'FAIL HF02b missing.first keys: %', v #> '{missing,first}'; end if;
  k := k + 2;
  -- HF03 seen_out: own home only, last 24 h, not hidden, newest first, at most 2
  if pg_temp.s55_ids(v -> 'seen_out') <> array[pl1, pl2]::text[] or v #> '{seen_out,0,at}' is null then
    raise exception 'FAIL HF03 seen_out: %', v -> 'seen_out'; end if;
  perform pg_temp.s55_as(r2);
  if jc_home_for_me() -> 'seen_out' <> '[]'::jsonb then raise exception 'FAIL HF03b a missing pet is "seen out"'; end if;
  k := k + 2;
  -- HF04 event: live, open, not coming soon / ended / full / draft, no entry (withdrawn included); soonest first
  perform pg_temp.s55_as(r1);
  if (v #>> '{event,n}')::int <> 1 or v #>> '{event,first,id}' <> e1::text or v #>> '{event,first,title_ar}' <> 'تنظيف الشاطئ'
     or v #>> '{event,first,title_en}' <> 'Beach clean' or v #> '{event,first,starts_at}' is null then
    raise exception 'FAIL HF04 event (r1): %', v -> 'event'; end if;
  perform pg_temp.s55_as(r2);
  w := jc_home_for_me();
  if (w #>> '{event,n}')::int <> 3 or w #>> '{event,first,id}' <> e2::text then raise exception 'FAIL HF04b event (r2): %', w -> 'event'; end if;
  k := k + 2;
  -- HF05 booking: the home's next booked slot within 7 days; none → {n: 0}
  if (v #>> '{booking,n}')::int <> 1 or v #>> '{booking,id}' <> b1::text or v #>> '{booking,facility}' <> 'Court 1'
     or v #>> '{booking,facility_ar}' <> 'الملعب 1' or v #> '{booking,starts_at}' is null or v #> '{booking,ends_at}' is null then
    raise exception 'FAIL HF05 booking: %', v -> 'booking'; end if;
  if w -> 'booking' <> '{"n": 0}'::jsonb then raise exception 'FAIL HF05b no booking: %', w -> 'booking'; end if;
  k := k + 2;
  -- HF06 market = jc_market_for_me() as is; the keys HV2c reads are there
  perform pg_temp.s55_as(r1);
  if v -> 'market' is distinct from jc_market_for_me() then raise exception 'FAIL HF06 market differs: %', v -> 'market'; end if;
  if jsonb_array_length(v #> '{market,borrow,borrowed}') <> 1 or v #>> '{market,borrow,borrowed,0,loan}' <> lo1::text then
    raise exception 'FAIL HF06b borrowed: %', v -> 'market'; end if;
  perform pg_temp.s55_as(ln);
  x := jc_home_for_me() -> 'market';
  if jsonb_typeof(x #> '{sell,checkin}') <> 'array' or jsonb_typeof(x #> '{sell,ended}') <> 'array'
     or jsonb_typeof(x #> '{borrow,borrowed}') <> 'array' or jsonb_typeof(x #> '{borrow,to_answer}') <> 'array'
     or jsonb_typeof(x #> '{borrow,still_lending}') <> 'array' or x #>> '{sell,checkin,0,listing}' <> s1::text then
    raise exception 'FAIL HF06c pinned market keys: %', x; end if;
  k := k + 3;
  -- HF07 no home: missing yes, seen_out [], event null, booking {n: 0}
  perform pg_temp.s55_as(nh);
  v := jc_home_for_me();
  if (v #>> '{missing,n}')::int <> 2 or v -> 'seen_out' <> '[]'::jsonb or v -> 'event' <> 'null'::jsonb
     or v -> 'booking' <> '{"n": 0}'::jsonb or v -> 'failed' <> '[]'::jsonb then raise exception 'FAIL HF07 no home: %', v; end if;
  k := k + 1;
  -- HF08 another community sees only its own: one missing pet, one event, one report, its own booking
  perform pg_temp.s55_as(ob);
  v := jc_home_for_me();
  if (v #>> '{missing,n}')::int <> 1 or v #>> '{missing,first,id}' <> pmb::text or (v #>> '{event,n}')::int <> 1
     or v #>> '{event,first,id}' <> eb::text or (v #>> '{cat_reports,n}')::int <> 1 or v -> 'seen_out' <> '[]'::jsonb
     or v #>> '{booking,facility}' <> 'Far court' or v #> '{market,sell,checkin}' <> '[]'::jsonb then
    raise exception 'FAIL HF08 other community: %', v; end if;
  k := k + 1;
  -- HF09 anon is refused; a signed-in non-member gets NOT_MEMBER
  execute 'set local role anon';
  e := pg_temp.s55_err('select jc_home_for_me()');
  if e is null or e not like 'permission denied%' then raise exception 'FAIL HF09 anon: %', e; end if;
  execute 'set local role authenticated';
  perform pg_temp.s55_as(na);
  e := pg_temp.s55_err('select jc_home_for_me()');
  if e is distinct from 'NOT_MEMBER' then raise exception 'FAIL HF09b non-member: %', e; end if;
  k := k + 2;
  -- HF10 every module off: every section null, no error
  execute 'reset role';
  update jc_communities set modules = '{}' where id = 'testville55';
  execute 'set local role authenticated';
  perform pg_temp.s55_as(c1);
  v := jc_home_for_me();
  if v <> '{"v": 2, "missing": null, "seen_out": null, "cat_reports": null, "event": null, "booking": null, "market": null, "failed": [],
            "news": null, "org_todo": null, "parcels": null}'::jsonb then   -- PN: parcels; INB: v 2, news / org_todo null too
    raise exception 'FAIL HF10 all off: %', v; end if;
  k := k + 1;
  -- HF11 one module at a time: only its own section(s)
  foreach s in array array['pets:missing,news,seen_out', 'cats:cat_reports', 'events:event,news,org_todo', 'bookings:booking',   -- INB: news / org_todo follow their modules
                           'marketplace:market', 'borrow:market', 'community:parcels'] loop   -- PN: parcels
    execute 'reset role';
    update jc_communities set modules = jsonb_build_object(split_part(s, ':', 1), '{"enabled": true}'::jsonb) where id = 'testville55';
    execute 'set local role authenticated';
    v := jc_home_for_me();
    if (select array_agg(kx order by kx) from jsonb_object_keys(v) kx
         where kx not in ('v', 'failed') and v -> kx <> 'null'::jsonb)
       is distinct from (select array_agg(y order by y) from unnest(string_to_array(split_part(s, ':', 2), ',')) y)
       or v -> 'failed' <> '[]'::jsonb then
      raise exception 'FAIL HF11 only % on: %', split_part(s, ':', 1), v; end if;
    k := k + 1;
  end loop;
  -- HF12 STABLE + SECURITY DEFINER (that nothing under it writes is 00_grants G20)
  execute 'reset role';
  if (select provolatile from pg_proc where oid = 'public.jc_home_for_me()'::regprocedure) <> 's'
     or not (select prosecdef from pg_proc where oid = 'public.jc_home_for_me()'::regprocedure) then
    raise exception 'FAIL HF12 not STABLE SECURITY DEFINER'; end if;
  update jc_communities set modules = all_on where id = 'testville55';
  execute 'set local role authenticated';
  k := k + 1;

  -- ================= row 2: the stray-reports to-do =================
  -- HF20 coordinator, volunteer, community admin: {n, oldest_at} over own open cat reports (no dog, no closed)
  foreach s in array array[co::text, vo::text, c1::text] loop
    perform pg_temp.s55_as(s::uuid);
    v := jc_home_for_me() -> 'cat_reports';
    if (v ->> 'n')::int <> 3 or (v ->> 'oldest_at')::timestamptz <> t_q1 then
      raise exception 'FAIL HF20 % cat_reports: %', s, v; end if;
    k := k + 1;
  end loop;
  -- HF21 resident and Pets admin: null
  foreach s in array array[r1::text, pa::text] loop
    perform pg_temp.s55_as(s::uuid);
    if jc_home_for_me() -> 'cat_reports' <> 'null'::jsonb then raise exception 'FAIL HF21 % sees cat_reports', s; end if;
    k := k + 1;
  end loop;
  -- HF22 no reports open → {n: 0}, still present
  execute 'reset role';
  update jc_stray_reports set state = 'expired', closed_at = now(), contact = null where community_id = 'testville55' and state = 'open';
  execute 'set local role authenticated';
  perform pg_temp.s55_as(vo);
  if jc_home_for_me() -> 'cat_reports' <> '{"n": 0, "oldest_at": null}'::jsonb then raise exception 'FAIL HF22 none open'; end if;
  execute 'reset role';
  update jc_stray_reports set state = 'open', closed_at = null where id in (q1, q2, q3, q6);
  update jc_stray_reports set contact = '+971501234567' where id = q1;
  execute 'set local role authenticated';
  k := k + 1;
  -- HF23 a volunteer whose role is revoked: null again
  execute 'reset role';
  delete from jc_module_admins where user_id = vo and scope = 'cats_vol';
  execute 'set local role authenticated';
  perform pg_temp.s55_as(vo);
  if jc_home_for_me() -> 'cat_reports' <> 'null'::jsonb then raise exception 'FAIL HF23 ex-volunteer'; end if;
  perform pg_temp.jc_test_role(vo, 'cats_vol');
  k := k + 1;
  -- HF24 another community: its volunteer counts only its own open cat report (ours are 3, theirs 1)
  perform pg_temp.s55_as(vb);
  if jc_home_for_me() -> 'cat_reports' ->> 'n' is distinct from '1' then
    raise exception 'FAIL HF24 other community count: %', jc_home_for_me() -> 'cat_reports'; end if;
  k := k + 1;

  -- ================= row 3: the volunteer's Reports view =================
  -- HF30 open cat reports, oldest first, without the number, the reporter's home or "reporter left"
  perform pg_temp.s55_as(vo);
  v := jc_cat_reports_list('open');
  if pg_temp.s55_ids(v) <> array[q1, q2, q6]::text[] then raise exception 'FAIL HF30 volunteer list: %', pg_temp.s55_ids(v); end if;
  if exists (select 1 from jsonb_array_elements(v) y
              where y ? 'contact' or y ? 'reporter_home' or y ? 'reporter_left' or y ? 'has_contact') then
    raise exception 'FAIL HF30b PII in the volunteer list: %', v; end if;
  x := v -> 0;
  if x ->> 'place' <> 'Behind the souk' or x ->> 'note' <> 'Thin ginger' or x ->> 'photo_path' <> 'testville55/r/' || q1 || '/p.jpg'
     or x ->> 'state' <> 'open' then raise exception 'FAIL HF30c the report a volunteer sees: %', x; end if;
  if v -> 1 ->> 'lat' is null then raise exception 'FAIL HF30d the pin: %', v -> 1; end if;
  k := k + 4;
  -- HF31 closed list, close, bad show
  e := pg_temp.s55_err('select jc_cat_reports_list(''closed'')');
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL HF31 volunteer closed list: %', e; end if;
  e := pg_temp.s55_err(format('select jc_cat_report_close(%L, %L, null)', q2, 'not_stray'));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL HF31b volunteer closes: %', e; end if;
  e := pg_temp.s55_err('select jc_cat_reports_list(''all'')');
  if e is distinct from 'BAD_FIELDS' then raise exception 'FAIL HF31c bad show: %', e; end if;
  k := k + 3;
  -- HF32 photos: an open report's (reporter still a member) yes; closed, reporter-left, other community no
  if not jc_private.pet_photo_can_read('testville55/r/' || q1 || '/p.jpg') then raise exception 'FAIL HF32 volunteer reads an open report photo'; end if;
  if jc_private.pet_photo_can_read('testville55/r/' || q4 || '/p.jpg') then raise exception 'FAIL HF32b volunteer reads a closed report photo'; end if;
  if jc_private.pet_photo_can_read('testville55/r/' || q6 || '/p.jpg') then raise exception 'FAIL HF32c reporter left'; end if;
  if jc_private.pet_photo_can_read('testville55b/r/' || q5 || '/p.jpg') then raise exception 'FAIL HF32d other community'; end if;
  if jc_private.pet_photo_can_read('testville55/r/' || q3 || '/p.jpg') then raise exception 'FAIL HF32e a dog report photo'; end if;
  k := k + 5;
  -- HF32f another community's volunteer: only theirs, nothing of ours
  perform pg_temp.s55_as(vb);
  if pg_temp.s55_ids(jc_cat_reports_list('open')) <> array[q5]::text[] then raise exception 'FAIL HF32f other volunteer list'; end if;
  if jc_private.pet_photo_can_read('testville55/r/' || q1 || '/p.jpg') then raise exception 'FAIL HF32g other volunteer reads our photo'; end if;
  k := k + 2;
  perform pg_temp.s55_as(vo);
  -- HF33 coordinators and community admins unchanged: the number, the reporter's home, the closed list
  foreach s in array array[co::text, c1::text] loop
    perform pg_temp.s55_as(s::uuid);
    v := jc_cat_reports_list('open');
    select y into x from jsonb_array_elements(v) y where y ->> 'id' = q1::text;
    if pg_temp.s55_ids(v) <> array[q1, q2, q6]::text[] or x ->> 'contact' <> '+971501234567' or x -> 'reporter_home' is null
       or x -> 'reporter_left' is null then raise exception 'FAIL HF33 % coordinator view: %', s, x; end if;
    if pg_temp.s55_ids(jc_cat_reports_list('closed')) <> array[q4]::text[] then raise exception 'FAIL HF33b % closed list', s; end if;
    if not jc_private.pet_photo_can_read('testville55/r/' || q4 || '/p.jpg') then raise exception 'FAIL HF33c % closed photo', s; end if;
    k := k + 3;
  end loop;
  -- HF34 residents and Pets admins: NOT_ADMIN, no photo
  foreach s in array array[r1::text, pa::text] loop
    perform pg_temp.s55_as(s::uuid);
    e := pg_temp.s55_err('select jc_cat_reports_list(''open'')');
    if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL HF34 % lists: %', s, e; end if;
    if jc_private.pet_photo_can_read('testville55/r/' || q1 || '/p.jpg') then raise exception 'FAIL HF34b % reads the photo', s; end if;
    k := k + 2;
  end loop;
  -- HF35 another community's admin sees only theirs
  perform pg_temp.s55_as(ob);
  if pg_temp.s55_ids(jc_cat_reports_list('open')) <> array[q5]::text[] then raise exception 'FAIL HF35 other community'; end if;
  k := k + 1;
  -- HF36 Cats off: the volunteer gets MODULE_OFF and no photo
  execute 'reset role';
  update jc_communities set modules = all_on || '{"cats": {"enabled": false}}' where id = 'testville55';
  execute 'set local role authenticated';
  perform pg_temp.s55_as(vo);
  e := pg_temp.s55_err('select jc_cat_reports_list(''open'')');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL HF36 Cats off: %', e; end if;
  if jc_private.pet_photo_can_read('testville55/r/' || q1 || '/p.jpg') then raise exception 'FAIL HF36b photo with Cats off'; end if;
  execute 'reset role';
  update jc_communities set modules = all_on where id = 'testville55';
  execute 'set local role authenticated';
  k := k + 2;
  -- HF37 a coordinator who is also a volunteer keeps the full view
  perform pg_temp.jc_test_role(co, 'cats_vol');
  perform pg_temp.s55_as(co);
  if (select y ->> 'contact' from jsonb_array_elements(jc_cat_reports_list('open')) y where y ->> 'id' = q1::text)
     is distinct from '+971501234567' then raise exception 'FAIL HF37 coordinator + volunteer lost the number'; end if;
  k := k + 1;

  -- ================= row 4: one failing section never hides the rest =================
  -- HF40 jc_market_for_me raising → failed = ["market"], market null, the others answer
  execute 'reset role';
  v_def := pg_get_functiondef('public.jc_market_for_me()'::regprocedure);
  execute $f$create or replace function public.jc_market_for_me() returns jsonb language plpgsql stable security definer
            set search_path = public, pg_temp as $b$ begin raise exception 'S55_FORCED'; end $b$$f$;
  execute 'set local role authenticated';
  perform pg_temp.s55_as(r1);
  v := jc_home_for_me();
  if v -> 'failed' <> '["market"]'::jsonb or v -> 'market' <> 'null'::jsonb or (v #>> '{missing,n}')::int <> 2
     or (v #>> '{event,n}')::int <> 1 or (v #>> '{booking,n}')::int <> 1 or jsonb_array_length(v -> 'seen_out') <> 2 then
    raise exception 'FAIL HF40 forced failure: %', v; end if;
  k := k + 1;
  -- HF41 restored: failed = [] again
  execute 'reset role';
  execute v_def;
  execute 'set local role authenticated';
  if jc_home_for_me() -> 'failed' <> '[]'::jsonb or jc_home_for_me() -> 'market' is null then
    raise exception 'FAIL HF41 after restore'; end if;
  k := k + 1;

  execute 'reset role';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's55_home_for_me: % checks passed', k;
end
$t$;
