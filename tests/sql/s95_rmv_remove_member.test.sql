-- s95 — RMV: Remove takes someone out of Commons; nobody else can take the person who runs Commons out of anything.
-- Contract docs/plans/RMV-contract.md rows 1 to 6. Migration: 20261231130000_rmv_remove_member.sql. Own communities (testville95, testville95b).
-- The digest's contact is in s87 ('removed by an admin'). Two real sessions at once are in the review (docs/qa/rmv-db-review-*.md).
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000009510';  -- community admin, home 5
  a2 uuid := '00000000-0000-4000-8000-000000009511';  -- another community admin, home 5
  rm uuid := '00000000-0000-4000-8000-000000009520';  -- home 1, not alone; has one of everything
  m1 uuid := '00000000-0000-4000-8000-000000009521';  -- lives with rm
  so uuid := '00000000-0000-4000-8000-000000009522';  -- home 2, alone; has one of everything
  co uuid := '00000000-0000-4000-8000-000000009523';  -- Cats coordinator, home 3
  ea uuid := '00000000-0000-4000-8000-000000009524';  -- runs one event, home 3
  oa uuid := '00000000-0000-4000-8000-000000009525';  -- an ordinary admin with every role, home 3
  lv uuid := '00000000-0000-4000-8000-000000009526';  -- leaves by themselves, home 4
  nb uuid := '00000000-0000-4000-8000-000000009527';  -- a neighbour, home 4: lends and borrows
  nh uuid := '00000000-0000-4000-8000-000000009528';  -- a member without a home, asks to join one
  og uuid := '00000000-0000-4000-8000-000000009529';  -- organizer without a home
  ow uuid := '00000000-0000-4000-8000-000000009530';  -- runs Commons; every role; home 6
  hw uuid := '00000000-0000-4000-8000-000000009531';  -- lives with ow
  oc uuid := '00000000-0000-4000-8000-000000009532';  -- runs Commons too; admin by code only, no home
  cd uuid := '00000000-0000-4000-8000-000000009533';  -- an ordinary admin by code only
  x1 uuid := '00000000-0000-4000-8000-000000009540';  -- admin of testville95b
  xm uuid := '00000000-0000-4000-8000-000000009541';  -- member there
  seven text[] := array['community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace'];
  listed text[] := array['jc_accounts', 'jc_admin_grants', 'jc_event_admins', 'jc_home_members', 'jc_module_admins', 'jc_platform_owners'];
  -- signed-in functions that don't answer NOT_MEMBER to someone who isn't one, and why that is right:
  -- their own account · what signed-out visitors get too · joining again · retired functions · for the person who runs Commons only
  others jsonb := '{
    "jc_account_delete": "CONFIRM_REQUIRED",
    "jc_config_get": "answered", "jc_health": "NOT_FOUND", "jc_hit": "NOT_FOUND", "jc_hit_v2": "NOT_FOUND", "jc_join_open": "false",
    "jc_consent_record": "BAD_KIND", "jc_join_v2": "{\"error\": \"BAD_CODE\"}",
    "jc_home_claim": "APP_OUTDATED", "jc_invite_accept": "APP_OUTDATED", "jc_join": "APP_OUTDATED",
    "jc_platform_metrics": "NOT_OWNER", "jc_push_numbers": "NOT_OWNER", "jc_digest_health": "NOT_OWNER", "jc_digest_pause": "NOT_OWNER", "jc_digest_resume": "NOT_OWNER", "jc_digest_alarms_seen": "NOT_OWNER", "jc_digest_codes_resume": "NOT_OWNER"}';
  h uuid[]; ev uuid; st uuid; fa uuid; pl uuid; pet uuid; cat uuid; code text; code2 text; tok text; inv uuid; u uuid; w uuid; r record; q text;
  v text; b text; s text; j jsonb; k int := 0; n int; i int; bad text := ''; before jsonb; everyone uuid[];
begin
  everyone := array[ca, a2, rm, m1, so, co, ea, oa, lv, nb, nh, og, ow, hw, oc, cd, x1, xm];
  execute $f$create function pg_temp.s95_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  -- a query as this person, through the app's own role: its first value, or the error
  execute $f$create function pg_temp.s95_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; begin
      perform pg_temp.s95_as(u); execute 'set local role authenticated';
      begin execute q into r; exception when others then r := sqlerrm; end;
      execute 'reset role'; perform pg_temp.s95_as(null); return r; end $b$$f$;
  execute $f$create function pg_temp.s95_remove(p_by uuid, u uuid, p_account boolean) returns text language sql as
    $b$ select pg_temp.s95_do(p_by, format('select ''ok'' from public.jc_admin_member_remove(%L, %L)', u, p_account)) $b$$f$;
  -- every row of every table, so that "nothing changed" means nothing
  execute $f$create function pg_temp.s95_all() returns jsonb language plpgsql as
    $b$ declare r record; j jsonb := '{}'; t text; begin
      for r in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' loop
        execute format('select md5(string_agg(t::text, chr(10) order by t::text)) from public.%I t', r.relname) into t;
        j := j || jsonb_build_object(r.relname, t);
      end loop; return j; end $b$$f$;
  -- the same for one person's surroundings: what everybody else has
  execute $f$create function pg_temp.s95_rest(u uuid) returns jsonb language sql as
    $b$ select jsonb_build_object(
          'accounts', (select md5(string_agg(t::text, '|' order by t::text)) from jc_accounts t where user_id <> u),
          'homes', (select md5(string_agg(t::text, '|' order by t::text)) from jc_home_members t where user_id <> u),
          'roles', (select md5(string_agg(t::text, '|' order by t::text)) from jc_module_admins t where user_id <> u),
          'codes', (select md5(string_agg(t::text, '|' order by t::text)) from jc_admin_grants t where user_id <> u),
          'events', (select md5(string_agg(t::text, '|' order by t::text)) from jc_event_admins t where user_id <> u),
          'digest', (select md5(string_agg(t::text, '|' order by t::text)) from jc_digest_prefs t where user_id <> u),
          'links', (select md5(string_agg(t::text, '|' order by t::text)) from jc_home_invites t where created_by <> u),
          'listings', (select md5(string_agg(t::text, '|' order by t::text)) from jc_market_listings t where poster <> u),
          'loans', (select md5(string_agg(t::text, '|' order by t::text)) from jc_market_loans t where borrower <> u)) $b$$f$;
  -- the tables that differ between two of those
  execute $f$create function pg_temp.s95_diff(a jsonb, b jsonb) returns text language sql as
    $b$ select string_agg(x.key, ' ' order by x.key) from jsonb_each(a) x where x.value is distinct from b -> x.key $b$$f$;
  -- a listing: open or expired
  execute $f$create function pg_temp.s95_put(u uuid, p_kind text, p_title text, p_state text) returns uuid language plpgsql as
    $b$ declare l uuid := gen_random_uuid(); begin
      insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, price_aed, contact, state, expires_at, closed_at, lending_until, created_at)
      select l, m.community_id, u, m.home_id, p_kind, 'other', p_title, case when p_kind = 'sale' then 10 end, case when p_state = 'open' then '+971500000000' end, p_state,
             case when p_kind <> 'borrow' then now() + case when p_state = 'open' then interval '60 days' else interval '-1 day' end end,
             case when p_state <> 'open' then now() - interval '1 day' end, case when p_kind = 'borrow' then now() + interval '3 months' end, now() - interval '2 days'
        from jc_home_members m where m.user_id = u;
      return l; end $b$$f$;
  -- as another member sees the board: titles
  execute $f$create function pg_temp.s95_board(u uuid) returns text language sql as
    $b$ select coalesce(string_agg(x ->> 'title', ' ' order by x ->> 'title'), '-') from unnest(array['sell', 'borrow']) g,
          jsonb_array_elements(pg_temp.s95_do(u, format('select public.jc_market_list(%L, false)', g))::jsonb) x $b$$f$;

  -- ---------- fixtures ----------
  insert into auth.users (id, email) select e, 'u' || right(e::text, 4) || '@s95.test' from unnest(everyone) e;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules, digest_on)
  select c, c, 24.53, 54.43, case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end,
         (select jsonb_object_agg(m, '{"enabled":true}'::jsonb) from unnest(array['events', 'bookings', 'pets', 'cats', 'marketplace', 'borrow', 'community']) m), true
    from (select 12 - extract(hour from now() at time zone 'UTC')::int as o) z, unnest(array['testville95', 'testville95b']) c;   -- midday there
  insert into jc_villages (community_id, key, name_en) values ('testville95', 'north', 'North'), ('testville95b', 'north', 'North');
  insert into jc_accounts (user_id, community_id, display_name) select e, case when e in (x1, xm) then 'testville95b' else 'testville95' end, 'P' || right(e::text, 2) from unnest(everyone) e;
  insert into jc_consents (user_id, kind, version)
  select e, g, (select version from jc_legal_versions where kind = g and published <= current_date order by published desc, version desc limit 1)
    from unnest(everyone) e, (select distinct kind as g from jc_legal_versions) z;
  code := 'JOIN-9595-TEST'; code2 := 'ADMN-9595-TEST';
  perform jc_code_set('testville95', 'join', code), jc_code_set('testville95', 'community', code2);
  insert into jc_homes (community_id, village_key, home_type, number_raw) select 'testville95', 'north', 'villa', g::text from generate_series(1, 6) g;
  select array_agg(id order by number_raw) into h from jc_homes where community_id = 'testville95';
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at)
  select x.u, 'testville95', h[x.g], 'claim', now() - interval '30 days'
    from (values (ca, 5), (a2, 5), (rm, 1), (m1, 1), (so, 2), (co, 3), (ea, 3), (oa, 3), (lv, 4), (nb, 4), (ow, 6), (hw, 6)) x(u, g);
  insert into jc_module_admins (user_id, community_id, scope, granted_at)
  select x.u, 'testville95', x.s, now() - interval '20 days' from (values (ca, 'community'), (a2, 'community'), (co, 'cats'), (og, 'pets')) x(u, s)
  union all select e, 'testville95', g, now() - interval '20 days' from unnest(array[oa, ow]) e, unnest(seven) g
  union all select x1, 'testville95b', 'community', now();
  insert into jc_admin_grants (user_id, community_id, scope, code_version)
  select e, 'testville95', 'community', (select version from jc_codes where community_id = 'testville95' and scope = 'community') from unnest(array[ow, oc, cd, oa]) e;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at)
  values ('testville95', 'e95', 'Quiz', 'live', true, '{"fields": {}}', now() + interval '5 days') returning id into ev;
  insert into jc_event_admins (event_id, user_id, community_id) select ev, e, 'testville95' from unnest(array[ea, oa, ow]) e;
  insert into jc_cat_areas (community_id, name) values ('testville95', 'Souk') returning id into w;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville95', 1, w, 24.53, 54.43) returning id into st;
  insert into jc_cat_station_people (station_id, user_id, role, assigned_at) values (st, ow, 'lead', now() - interval '10 days'), (st, oa, 'feeder', now() - interval '10 days');
  insert into jc_facilities (community_id, kind, name_en) values ('testville95', 'tennis', 'Court 1') returning id into fa;
  insert into jc_places (community_id, grp, kind, name_en, lat, lng, status) values ('testville95', 'food', 'cafe', 'Cafe', 24.53, 54.43, 'open') returning id into pl;
  insert into jc_platform_owners (user_id) values (ow), (oc);
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select e, 'testville95', 'https://fcm.googleapis.com/fcm/send/s95-' || right(e::text, 2), repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from unnest(array[rm, so]) e;
  insert into jc_push_prefs (user_id, kinds) select e, array['home_member', 'borrow_due'] from unnest(array[rm, so]) e;

  -- one of everything, for rm (not alone in their home) and so (alone)
  foreach u in array array[rm, so] loop
    s := right(u::text, 2); select home_id into w from jc_home_members where user_id = u;
    insert into jc_pets (community_id, kind, home_id, species, name, created_by) values ('testville95', 'owned', w, 'dog', 'Dog' || s, u) returning id into pet;
    update jc_pets set photo_path = 'testville95/dog' || s || '.jpg' where id = pet;
    insert into jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at)
    values ('testville95', fa, w, u, now() + interval '1 day' * right(s, 1)::int + interval '1 day', now() + interval '1 day' * right(s, 1)::int + interval '25 hours');
    insert into jc_event_entries (event_id, community_id, home_id, status, updated_by) values (ev, 'testville95', w, 'in', u);
    perform pg_temp.s95_put(u, 'sale', 'Open' || s, 'open'), pg_temp.s95_put(u, 'sale', 'Expired' || s, 'expired'), pg_temp.s95_put(u, 'borrow', 'Lends' || s, 'open');
    -- lent to the neighbour; borrowed from the neighbour; asked for something else of theirs
    insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, decided_at)
    select gen_random_uuid(), id, 'testville95', nb, h[4], 'active', current_date + 3, now() from jc_market_listings where title = 'Lends' || s;
    insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, decided_at)
    values (gen_random_uuid(), pg_temp.s95_put(nb, 'borrow', 'Drill' || s, 'open'), 'testville95', u, w, 'active', current_date + 3, now()),
           (gen_random_uuid(), pg_temp.s95_put(nb, 'borrow', 'Tent' || s, 'open'), 'testville95', u, w, 'requested', null, null);
    insert into jc_feedback (community_id, home_id, home_label, kind, body, topic, contact_via, contact_user) values ('testville95', w, 'Home ' || s, 'other', 'Idea' || s, null, 'email', u);
    insert into jc_stray_reports (id, community_id, reporter, species, place, contact, photo_path) values (gen_random_uuid(), 'testville95', u, 'cat', 'Stray' || s, '+971500000000', 'testville95/stray' || s || '.jpg');
    update jc_stray_reports set pending_photo_path = 'testville95/new' || s || '.jpg', pending_photo_by = u, pending_photo_at = now() where reporter = u;
    insert into jc_pet_photos (path, community_id, report_id, created_by) select pending_photo_path, 'testville95', id, u from jc_stray_reports where reporter = u;
    insert into jc_pet_sightings (community_id, pet_id, reporter, note, lat, lng) values ('testville95', pet, u, 'Seen' || s, 24.53, 54.43);
    insert into jc_place_reports (place_id, community_id, home_id, kind) values (pl, 'testville95', w, 'open');
    insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
    values (u, 'testville95', 'daily', 'en', md5('s95' || s), now() - interval '2 hours', now() - interval '1 hour', jc_private.digest_fp(u, (select email from auth.users where id = u)));
    insert into jc_activity_days (user_id, community_id, day) values (u, 'testville95', current_date);
    perform pg_temp.s95_do(u, 'select public.jc_invite_create()');
  end loop;
  -- m1, who lives with rm: an open and an expired listing, and an unanswered request to borrow, for R04b
  perform pg_temp.s95_put(m1, 'sale', 'Open21', 'open'), pg_temp.s95_put(m1, 'sale', 'Expired21', 'expired');
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state)
  values (gen_random_uuid(), pg_temp.s95_put(nb, 'borrow', 'Tent21', 'open'), 'testville95', m1, h[1], 'requested');
  insert into jc_cats (community_id, num, name) values ('testville95', 1, 'Caramel') returning id into cat;
  insert into jc_pet_photos (path, community_id, cat_id, state) values ('testville95/cat.jpg', 'testville95', cat, 'current');
  delete from jc_push_queue where community_id like 'testville95%';
  insert into jc_push_queue (user_id, community_id, kind, not_before, expires_at) select e, 'testville95', 'home_member', now() - interval '1 minute', now() + interval '1 day' from unnest(array[rm, so]) e;
  update jc_admin_log set at = at - interval '1 hour' where community_id = 'testville95';

  -- they may read and add those photos now (or row 1 would prove nothing)
  v := pg_temp.s95_do(rm, 'select jc_private.pet_photo_can_read(''testville95/dog20.jpg'') || '' '' || jc_private.pet_photo_can_read(''testville95/cat.jpg'') || '' '' || jc_private.pet_photo_can_read(''testville95/stray20.jpg'') || '' '' || jc_private.pet_photo_can_write(''testville95/new20.jpg'')');
  if v is distinct from 'true true true true' then raise exception 'FAIL R00 photos before: %', v; end if;
  v := pg_temp.s95_board(nb);
  if v is distinct from 'Drill20 Drill22 Lends20 Lends22 Open20 Open21 Open22 Tent20 Tent21 Tent22' then raise exception 'FAIL R01 the board before: %', v; end if;
  k := k + 1;

  -- ---------- row 4: refused as before, and nothing changed ----------
  before := pg_temp.s95_all();
  for r in select * from (values (ca, ca, 'USE_ACCOUNT_DELETE'), (ca, xm, 'NOT_FOUND'), (ca, null, 'NOT_FOUND'), (co, rm, 'NOT_ADMIN'), (rm, m1, 'NOT_ADMIN')) x(who, whom, want) loop
    foreach v in array array['false', 'true'] loop
      s := pg_temp.s95_remove(r.who, r.whom, v::boolean);
      if s is distinct from r.want or pg_temp.s95_diff(before, pg_temp.s95_all()) is not null then raise exception 'FAIL R02 % removes %: % %', r.who, r.whom, s, pg_temp.s95_diff(before, pg_temp.s95_all()); end if;
      k := k + 1;
    end loop;
  end loop;
  begin   -- the last community admin: Remove can't reach them (whoever removes is an admin who stays), and Step Down still refuses
    delete from jc_module_admins where community_id = 'testville95' and scope = 'community' and user_id <> a2; delete from jc_admin_grants where community_id = 'testville95' and user_id <> cd;
    s := pg_temp.s95_do(a2, 'select ''ok'' from public.jc_admin_step_down(''community'')') || ' ' || pg_temp.s95_do(cd, 'select ''ok'' from public.jc_admin_step_down(''community'')');
    if s is distinct from 'ok LAST_ADMIN' then raise exception 'FAIL R03 the last admin: %', s; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  k := k + 1;

  -- ---------- row 3: what ends and what stays, for someone who doesn't live alone (rm) and someone who does (so) ----------
  foreach u in array array[rm, so] loop
    b := right(u::text, 2); select home_id into w from jc_home_members where user_id = u;
    before := pg_temp.s95_rest(u);
    s := pg_temp.s95_remove(ca, u, false);
    if s is distinct from 'ok' then raise exception 'FAIL R04 remove %: %', b, s; end if;
    if pg_temp.s95_rest(u) is distinct from before then raise exception 'FAIL R04b % removed, and somebody else changed: %', b, pg_temp.s95_diff(before, pg_temp.s95_rest(u)); end if;
    select string_agg(t, ' ') into v from (
      select 'account' as t where exists (select 1 from jc_accounts where user_id = u)
      union all select 'home' where exists (select 1 from jc_home_members where user_id = u)
      union all select 'digest' where exists (select 1 from jc_digest_prefs where user_id = u)
      union all select 'activity' where exists (select 1 from jc_activity_days where user_id = u)
      union all select 'link' where exists (select 1 from jc_home_invites where created_by = u and used_at is null and expires_at > now())
      union all select 'listing' where exists (select 1 from jc_market_listings where poster = u and (state <> 'closed' or contact is not null))
      union all select 'request to borrow' where exists (select 1 from jc_market_loans where borrower = u and state = 'requested')) z;
    if v is not null then raise exception 'FAIL R05 %: still there: %', b, v; end if;
    if (select count(*) from jc_market_listings where poster = u) <> 3 or (select closed_at from jc_market_listings where title = 'Expired' || b) is distinct from now() - interval '1 day' then
      raise exception 'FAIL R06 %: the listings are records for 30 days', b; end if;
    -- kept: sign-in, consent, device and choices, sighting, stray report, feedback, place report, what they have on loan
    select string_agg(t, ' ') into v from (
      select 'sign-in' as t where not exists (select 1 from auth.users where id = u)
      union all select 'consent' where not exists (select 1 from jc_consents where user_id = u)
      union all select 'device' where not exists (select 1 from jc_push_subs where user_id = u)
      union all select 'choices' where not exists (select 1 from jc_push_prefs where user_id = u)
      union all select 'sighting' where not exists (select 1 from jc_pet_sightings where reporter = u)
      union all select 'stray report' where not exists (select 1 from jc_stray_reports where reporter = u)
      union all select 'feedback' where not exists (select 1 from jc_feedback where contact_user = u and home_label = 'Home ' || b)
      union all select 'place report' where not exists (select 1 from jc_place_reports where home_id = w)
      union all select 'loan' where not exists (select 1 from jc_market_loans where borrower = u and state = 'active' and borrower_home = w)) z;
    if v is not null then raise exception 'FAIL R07 %: gone: %', b, v; end if;
    -- the home: with someone left in it everything stays, else it is emptied as before
    select concat_ws(' ', (select status from jc_pets where name = 'Dog' || b), (select status from jc_bookings where home_id = w), (select status from jc_event_entries where home_id = w)) into v;
    if v is distinct from (case when u = rm then 'active booked in' else 'archived cancelled withdrawn' end) then raise exception 'FAIL R08 % home: %', b, v; end if;
    -- the stray report: photo and number hidden from the Cats team at once
    select x::text into v from jsonb_array_elements(pg_temp.s95_do(co, 'select public.jc_cat_reports_list(''open'')')::jsonb) x where x ->> 'place' = 'Stray' || b;
    if v is null or v::jsonb ->> 'photo_path' is not null or v::jsonb ->> 'contact' is not null or v::jsonb ->> 'reporter_left' <> 'true' then raise exception 'FAIL R09 % stray report: %', b, v; end if;
    -- the feedback: no way to answer them
    v := pg_temp.s95_do(ow, 'select public.jc_feedback_list()');
    if v !~ ('Idea' || b) or v ~ ('u95' || b || '@s95') then raise exception 'FAIL R10 % feedback: %', b, v; end if;
    -- the neighbour: the borrowed item still says where it is, and can be marked returned; the request is gone
    select id into w from jc_market_listings where title = 'Drill' || b;
    v := pg_temp.s95_do(nb, format('select public.jc_market_get(%L) ->> ''loan''', w));
    if v is null or v ~ '^[A-Z_]+$' then raise exception 'FAIL R11 % the lender can''t see who has it: %', b, v; end if;
    v := pg_temp.s95_do(nb, format('select ''ok'' from public.jc_market_loan_returned(%L)', w));
    if v is distinct from 'ok' then raise exception 'FAIL R12 % marked returned: %', b, v; end if;
    update jc_market_loans set state = 'active', returned_at = null where listing_id = w and borrower = u;
    k := k + 9;
  end loop;
  if pg_temp.s95_board(nb) is distinct from 'Drill20 Drill22 Open21 Tent20 Tent21 Tent22' then raise exception 'FAIL R13 the board after: %', pg_temp.s95_board(nb); end if;
  perform jc_push_claim(100);
  if (select array_agg(distinct error) from jc_push_queue where user_id in (rm, so)) is distinct from array['not_member'] then
    raise exception 'FAIL R14 a notification already waiting: %', (select array_agg(error) from jc_push_queue where user_id in (rm, so)); end if;
  -- a borrowed item due back tomorrow, at 9 in the morning there (the only hour reminders are made): m1, a member, is
  -- reminded; rm and so, with the same loan, are not
  begin
    n := 9 - extract(hour from now() at time zone 'UTC')::int; if n < -12 then n := n + 24; end if;
    s := case when n > 0 then 'Etc/GMT-' || n when n < 0 then 'Etc/GMT+' || (-n) else 'Etc/GMT' end;
    update jc_communities set tz = s where id = 'testville95';
    insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
    values (m1, 'testville95', 'https://fcm.googleapis.com/fcm/send/s95-21', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en');
    insert into jc_push_prefs (user_id, kinds) values (m1, array['home_member', 'borrow_due']);
    insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, decided_at)
    values (gen_random_uuid(), pg_temp.s95_put(nb, 'borrow', 'Drill21', 'open'), 'testville95', m1, h[1], 'active', current_date, now());
    update jc_market_loans set return_by = (now() at time zone s)::date + 1, decided_at = now() - interval '3 days'
     where listing_id in (select id from jc_market_listings where title in ('Drill20', 'Drill21', 'Drill22'));
    get diagnostics n = row_count;
    delete from jc_push_queue where community_id = 'testville95';
    perform jc_private.push_market_scan();
    select string_agg(right(user_id::text, 2) || ' ' || kind, ', ' order by user_id, kind) into v from jc_push_queue where community_id = 'testville95';
    if n <> 3 or coalesce(v, '') !~ '21 borrow_due' then raise exception 'FAIL R15a the member isn''t reminded, so this proves nothing: % loans, %', n, v; end if;
    if v <> '21 borrow_due' then raise exception 'FAIL R15 a new reminder for someone removed: %', v; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  k := k + 4;

  -- an ordinary admin, a coordinator, someone who runs an event, a member without a home who waits for one
  tok := pg_temp.s95_do(ca, 'select public.jc_invite_create() ->> ''token''');
  insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000956' || g)::uuid, 'f' || g || '@s95.test' from generate_series(1, 2) g;
  insert into jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000000956' || g)::uuid, 'testville95' from generate_series(1, 2) g;
  insert into jc_home_members (user_id, community_id, home_id, via) select ('00000000-0000-4000-8000-00000000956' || g)::uuid, 'testville95', h[5], 'claim' from generate_series(1, 2) g;   -- home 5 is full
  s := pg_temp.s95_do(nh, format('select public.jc_invite_accept_v2(%L) ->> ''status''', tok));
  if s is distinct from 'pending_approval' then raise exception 'FAIL R16 asks: %', s; end if;
  select id into inv from jc_home_invites where requested_by = nh;
  foreach u in array array[oa, co, ea, nh] loop
    begin
      s := pg_temp.s95_remove(ca, u, false);
      select string_agg(relname, ' ') into v from (
        select 'accounts' as relname from jc_accounts where user_id = u union all select 'role' from jc_module_admins where user_id = u
        union all select 'code' from jc_admin_grants where user_id = u union all select 'event' from jc_event_admins where user_id = u
        union all select 'waits' from jc_home_invites where requested_by = u and used_at is null and declined_at is null
        union all select 'notice' from jc_admin_notices where u = nh and kind = 'over_cap' and resolved_at is null and detail ->> 'invite_id' = inv::text) z;
      if s is distinct from 'ok' or v is not null then raise exception 'FAIL R17 %: % %', u, s, v; end if;
      if (select target - 'home_id' from jc_admin_log where community_id = 'testville95' and action = 'member_remove' and at = now() and (target ->> 'user_id')::uuid = u) is distinct from
         jsonb_build_object('user_id', u, 'account_deleted', false, 'links_cancelled', 0, 'event_admin_removed', (u in (oa, ea))::int,
           'module_admin_removed', case u when oa then (select jsonb_agg(x order by x) from unnest(seven) x) when co then '["cats"]'::jsonb else '[]'::jsonb end,
           'code_unlocks_removed', case when u = oa then '["community"]'::jsonb else '[]'::jsonb end) then
        raise exception 'FAIL R18 % the log: %', u, (select target from jc_admin_log where action = 'member_remove' and at = now() and (target ->> 'user_id')::uuid = u); end if;
      raise exception 's95_undo';
    exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
    k := k + 1;
  end loop;

  -- ---------- row 1: every function a signed-in person may call says NOT_MEMBER ----------
  for r in select p.proname, p.oid, (select string_agg('null::' || format_type(t, null), ', ' order by o) from unnest(p.proargtypes) with ordinality a(t, o)) as args
             from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') order by 1 loop
    begin
      v := coalesce(pg_temp.s95_do(rm, format('select public.%I(%s)::text', r.proname, coalesce(r.args, ''))), 'answered');
      raise exception 's95_undo';
    exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
    if v is distinct from 'NOT_MEMBER' and v is distinct from others ->> r.proname then bad := bad || E'\n' || r.proname || ': ' || left(v, 90); end if;
    k := k + 1;
  end loop;
  if bad <> '' then raise exception 'FAIL R20 someone removed gets another answer: %', bad; end if;
  if exists (select 1 from jsonb_object_keys(others) x where not exists (select 1 from pg_proc where proname = x)) then raise exception 'FAIL R21 an exception for a function that is gone'; end if;
  k := k + 1;

  foreach u in array array[rm, so] loop
    b := right(u::text, 2);
    foreach v in array array['dog20.jpg', 'dog22.jpg', 'cat.jpg', 'stray' || b || '.jpg', 'new' || b || '.jpg'] loop
      s := pg_temp.s95_do(u, format('select jc_private.pet_photo_can_read(%L) || '' '' || jc_private.pet_photo_can_write(%L)', 'testville95/' || v, 'testville95/' || v));
      if s is distinct from 'false false' then raise exception 'FAIL R22 % and photo %: %', b, v, s; end if;
      k := k + 1;
    end loop;
  end loop;
  if pg_temp.s95_do(m1, 'select jc_private.pet_photo_can_read(''testville95/dog20.jpg'')') is distinct from 'true' then raise exception 'FAIL R23 the home''s own photo'; end if;
  if (select string_agg(state, ' ') from jc_pet_photos where path ~ '^testville95/new') is distinct from 'retired retired' then raise exception 'FAIL R24 a begun upload stays for good'; end if;
  k := k + 2;

  -- ---------- row 2: deleting the account, and joining again ----------
  for r in select * from (values (rm, 'removed'), ('00000000-0000-4000-8000-000000009569'::uuid, 'never joined')) x(u, who) loop
    begin
      insert into auth.users (id, email) values (r.u, 'n@s95.test') on conflict (id) do nothing;
      v := pg_temp.s95_do(r.u, 'select public.jc_account_delete(''yes'')::text');
      if v is distinct from 'CONFIRM_REQUIRED' or not exists (select 1 from auth.users where id = r.u) then raise exception 'FAIL R30 %: another word: %', r.who, v; end if;
      n := (select count(*) from jc_admin_log);
      v := pg_temp.s95_do(r.u, 'select public.jc_account_delete(''DELETE'')::text');
      if v <> '' or exists (select 1 from auth.users where id = r.u) or exists (select 1 from jc_push_subs where user_id = r.u) or exists (select 1 from jc_consents where user_id = r.u) then
        raise exception 'FAIL R31 % deletes the account: %', r.who, v; end if;
      if (select count(*) from jc_admin_log) <> n or exists (select 1 from jc_admin_log where target::text ~ r.u::text) then raise exception 'FAIL R32 %: the organizer log', r.who; end if;
      raise exception 's95_undo';
    exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
    k := k + 3;
  end loop;
  execute 'set local role authenticated';
  begin perform jc_account_delete('DELETE'); v := 'deleted'; exception when others then v := sqlerrm; end;
  execute 'reset role';
  if v is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL R33 signed out: %', v; end if;
  k := k + 1;

  foreach u in array array[rm, so] loop
    b := right(u::text, 2);
    v := pg_temp.s95_do(u, format('select public.jc_join_v2(''testville95'', %L)', code));
    j := pg_temp.s95_do(u, 'select public.jc_me_get()')::jsonb;
    if j is null or j -> 'home' is distinct from 'null' or j -> 'admin_scopes' <> '[]' or j -> 'admin_events' <> '[]' or j -> 'account' -> 'display_name' is distinct from 'null'
       or j -> 'account' -> 'name_needed' is distinct from 'true' then raise exception 'FAIL R34 % joins again: % %', b, v, j; end if;
    if pg_temp.s95_do(u, 'select public.jc_digest_get() ->> ''state''') is distinct from 'off' then raise exception 'FAIL R35 % digest: %', b, pg_temp.s95_do(u, 'select public.jc_digest_get()'); end if;
    v := pg_temp.s95_do(u, format('select public.jc_home_claim_v2(''north'', ''villa'', null, %L) -> ''home'' ->> ''number''', case when u = so then '2' else '9' end));
    if v is distinct from (case when u = so then '2' else '9' end) then raise exception 'FAIL R36 % claims a home: %', b, v; end if;
    if pg_temp.s95_board(nb) is distinct from 'Drill20 Drill22 Open21 Tent20 Tent21 Tent22' then raise exception 'FAIL R37 % is back, and so are old listings: %', b, pg_temp.s95_board(nb); end if;
    select string_agg((x ->> 'title') || ':' || (x ->> 'state'), ' ' order by x ->> 'title') into v from jsonb_array_elements(pg_temp.s95_do(u, 'select public.jc_market_list(''sell'', true)')::jsonb) x;
    if v is distinct from format('Expired%s:closed Lends%s:closed Open%s:closed', b, b, b) then raise exception 'FAIL R38 % own list: %', b, v; end if;
    for r in select id, title from jc_market_listings where poster = u loop
      v := pg_temp.s95_do(u, format('select public.jc_market_relist(%L, ''+971500000000'')::text', r.id));
      if v is distinct from 'NOT_FOUND' then raise exception 'FAIL R39 % relists %: %', b, r.title, v; end if;
    end loop;
    if exists (select 1 from jc_home_invites where (requested_by = u or created_by = u) and used_at is null and expires_at > now()) then raise exception 'FAIL R40 % an old request or link', b; end if;
    if (select kinds from jc_push_prefs where user_id = u) is distinct from array['home_member', 'borrow_due'] or not exists (select 1 from jc_market_loans where borrower = u and state = 'active') then
      raise exception 'FAIL R41 % what does come back', b; end if;
    k := k + 9;
  end loop;

  -- ---------- row 4a: nobody else takes the person who runs Commons out of anything ----------
  before := pg_temp.s95_all(); n := 0;
  for r in select * from (
      select ca as who, format('select ''ok'' from public.jc_admin_member_remove(%L, false)', ow) as call
      union all select ca, format('select ''ok'' from public.jc_admin_member_remove(%L, true)', ow)
      union all select ca, format('select ''ok'' from public.jc_admin_member_remove(%L, %L)', oc, z) from unnest(array[false, true]) z
      union all select ca, format('select ''ok'' from public.jc_module_admin_revoke(%L, %L, null)', g, ow) from unnest(seven) g
      union all select ca, format('select ''ok'' from public.jc_module_admin_revoke(''community'', %L, null)', oc)
      union all select ca, format('select ''ok'' from public.jc_event_admin_revoke(%L, %L, null)', ev, ow)
      union all select e, format('select ''ok'' from public.jc_cat_station_save(%L, %L)', st, p) from unnest(array[ca, co]) e,
        unnest(array['{"people":[]}', format('{"people":[{"user_id":"%s","role":"lead"}]}', oa)]) p) z loop
    v := pg_temp.s95_do(r.who, r.call);
    if v is distinct from 'RUNS_COMMONS' or pg_temp.s95_diff(before, pg_temp.s95_all()) is not null then raise exception 'FAIL R50 %: % %', r.call, v, pg_temp.s95_diff(before, pg_temp.s95_all()); end if;
    -- the same call works on an ordinary admin
    if r.call !~ oc::text then
      begin
        v := pg_temp.s95_do(r.who, case when r.call ~ 'station_save' then format('select ''ok'' from public.jc_cat_station_save(%L, ''{"people":[{"user_id":"%s","role":"backup"}]}'')', st, ow) else replace(r.call, ow::text, oa::text) end);
        if v is distinct from 'ok' then raise exception 'FAIL R51 on an ordinary admin, %: %', r.call, v; end if;
        raise exception 's95_undo';
      exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
    end if;
    n := n + 1;
  end loop;
  if n <> 17 then raise exception 'FAIL R52 % calls', n; end if;
  k := k + n;
  -- they are still everything they were
  j := pg_temp.s95_do(ow, 'select public.jc_me_get()')::jsonb;
  if j -> 'home' ->> 'number' <> '6' or jsonb_array_length(j -> 'admin_scopes') <> 7 or jsonb_array_length(j -> 'admin_events') <> 1 or j ->> 'is_owner' <> 'true' then raise exception 'FAIL R53 the person who runs Commons: %', j; end if;
  -- a row deleted by hand in the same way a later function would
  foreach v in array listed loop
    perform pg_temp.s95_as(ca);
    begin execute format('delete from public.%I where user_id = %L', v, ow); s := 'deleted'; exception when others then s := sqlerrm; end;
    perform pg_temp.s95_as(null);
    if s is distinct from 'RUNS_COMMONS' then raise exception 'FAIL R54 a row in %: %', v, s; end if;
    k := k + 1;
  end loop;
  k := k + 1;

  -- ---------- row 4b: a new admin code ----------
  begin
    update jc_admin_grants set last_used_at = now() - interval '10 days' where user_id in (oc, oa);
    v := pg_temp.s95_do(cd, 'select ''ok'' from public.jc_admin_code_rotate(''community'')');
    select string_agg(right(user_id::text, 2) || ':' || case when g.code_version = c.version then 'valid' else 'over' end || case when g.last_used_at = now() - interval '10 days' then ' old date' else '' end, ', ' order by user_id) into s
      from jc_admin_grants g join jc_codes c on c.community_id = g.community_id and c.scope = g.scope where g.community_id = 'testville95';
    if v is distinct from 'ok' or s is distinct from '25:over old date, 30:valid, 32:valid old date, 33:valid' then raise exception 'FAIL R60 after a new code: % %', v, s; end if;
    if pg_temp.s95_do(oc, 'select ''ok'' from public.jc_admin_homes_list()') is distinct from 'ok' then raise exception 'FAIL R61 admin by code only, after a new code'; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  begin   -- run out: 61 days, and an older code
    update jc_admin_grants set last_used_at = now() - interval '61 days' where user_id = oc;
    update jc_admin_grants set code_version = code_version - 1 where user_id = ow;
    perform pg_temp.s95_do(cd, 'select ''ok'' from public.jc_admin_code_rotate(''community'')');
    if exists (select 1 from jc_admin_grants g join jc_codes c on c.community_id = g.community_id and c.scope = g.scope and c.version = g.code_version where g.user_id in (ow, oc)) then
      raise exception 'FAIL R62 an unlock that had run out is back'; end if;
    if pg_temp.s95_do(cd, 'select ''ok'' from public.jc_admin_code_rotate(''join'')') is distinct from 'ok' then raise exception 'FAIL R63 the join code'; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  k := k + 4;

  -- ---------- row 4c: they can do it themselves; the jobs aren't stopped ----------
  begin
    v := pg_temp.s95_do(co, format('select ''ok'' from public.jc_cat_station_save(%L, ''{"people":[{"user_id":"%s","role":"backup"}]}'')', st, ow));
    if v is distinct from 'ok' or (select role from jc_cat_station_people where user_id = ow) is distinct from 'backup' then raise exception 'FAIL R70 another role at the station: %', v; end if;
    v := pg_temp.s95_do(ow, format('select ''ok'' from public.jc_cat_station_save(%L, ''{"people":[]}'')', st));
    if v is distinct from 'ok' then raise exception 'FAIL R71 off the station by themselves: %', v; end if;
    select string_agg(pg_temp.s95_do(ow, format('select ''ok'' from public.jc_admin_step_down(%L)', g)), ' ') into v from unnest(seven) g;
    if v is distinct from 'ok ok ok ok ok ok ok' then raise exception 'FAIL R72 steps down: %', v; end if;
    v := pg_temp.s95_do(oc, 'select public.jc_admin_exit()::text');
    if v <> '' or exists (select 1 from jc_admin_grants where user_id = oc) then raise exception 'FAIL R73 leaves the admin code: %', v; end if;
    v := pg_temp.s95_do(ow, 'select ''ok'' from public.jc_home_leave()');
    if v is distinct from 'ok' or exists (select 1 from jc_home_members where user_id = ow) then raise exception 'FAIL R74 leaves home: %', v; end if;
    v := pg_temp.s95_do(ow, 'select public.jc_account_delete(''DELETE'')::text');
    if v <> '' or exists (select 1 from auth.users where id = ow) or exists (select 1 from jc_platform_owners where user_id = ow) then raise exception 'FAIL R75 deletes the account: %', v; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  begin   -- the station: once they gave up their Cats role they can be left out like anyone
    insert into jc_cat_station_people (station_id, user_id, role) values (st, oc, 'backup');
    v := pg_temp.s95_do(co, format('select ''ok'' from public.jc_cat_station_save(%L, ''{"people":[{"user_id":"%s","role":"lead"}]}'')', st, ow));
    if v is distinct from 'ok' then raise exception 'FAIL R76 a station row without a Cats role: %', v; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  begin   -- the last community admin
    delete from jc_module_admins where scope = 'community' and community_id = 'testville95' and user_id <> ow; delete from jc_admin_grants where community_id = 'testville95' and user_id <> ow;
    v := pg_temp.s95_do(ow, 'select public.jc_account_delete(''DELETE'')::text');
    if v is distinct from 'LAST_ADMIN' then raise exception 'FAIL R77 the last admin: %', v; end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  begin   -- no one signed in: a job, or SQL by hand
    n := (select coalesce(max(id), 0) from jc_maintenance_log);
    delete from jc_accounts where user_id in (ow, oc);
    update auth.users set created_at = now() - interval '40 days', last_sign_in_at = now() - interval '40 days' where id = oc;
    perform jc_purge_orphan_users(30), jc_market_retention(), jc_private.records_retention();
    if exists (select 1 from auth.users where id = oc) or exists (select 1 from jc_maintenance_log where id > n and error is not null) then
      raise exception 'FAIL R78 the nightly jobs: %', (select string_agg(job || ' ' || error, ', ') from jc_maintenance_log where id > n); end if;
    raise exception 's95_undo';
  exception when raise_exception then if sqlerrm <> 's95_undo' then raise; end if; end;
  k := k + 9;

  -- ---------- row 4d: what is written later ----------
  select array_agg(c.relname::text order by c.relname) into listed from pg_trigger t join pg_class c on c.oid = t.tgrelid
   where t.tgfoid = to_regprocedure('jc_private.runs_commons_trg()') and t.tgenabled = 'O' and t.tgtype = 11 and t.tgqual is null and c.relnamespace = 'public'::regnamespace;   -- 11: before, delete, each row
  if listed is distinct from array['jc_accounts', 'jc_admin_grants', 'jc_event_admins', 'jc_home_members', 'jc_module_admins', 'jc_platform_owners'] then raise exception 'FAIL R80 the trigger is on: %', listed; end if;
  select string_agg(relname, ' ' order by relname) into v from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relname ~ '_(accounts|admins|grants|members|people|owners)$' and relname <> all (listed);
  if v is distinct from 'jc_cat_station_people' then raise exception 'FAIL R81 a list of people without the check (add the trigger, or say here why not): %', v; end if;
  select string_agg(proname, ' ' order by proname) into v from pg_proc where pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace)
     and prosrc ~* 'delete\s+from\s+(only\s+)?(public\.)?jc_cat_station_people' and prosrc !~ '\n\s*perform jc_private\.runs_commons_guard\(';
  if v is not null then raise exception 'FAIL R82 takes people off a station without the check: %', v; end if;
  if not exists (select 1 from pg_proc where proname = 'jc_cat_station_save' and prosrc ~* 'delete\s+from\s+(only\s+)?(public\.)?jc_cat_station_people') then raise exception 'FAIL R83 row 4d looks for nothing'; end if;
  if exists (select 1 from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) g where p.proname in ('runs_commons_guard', 'runs_commons_trg') and has_function_privilege(g, p.oid, 'execute')) then
    raise exception 'FAIL R84 who may call the check'; end if;
  -- two sessions can't be shown here: the order is read. Their requests end, their account is locked, then the home; the requests again at the end
  if (select prosrc from pg_proc where oid = to_regprocedure('public.jc_admin_member_remove(uuid,boolean)')) !~
     ('\n  update jc_home_invites set requested_by = null\n   where requested_by = p_user and used_at is null and declined_at is null;\n'
      || '.*\n  perform 1 from jc_accounts where user_id = p_user for update;\n  v_home := jc_home_detach\(p_user, false\);\n'
      || '.*\n    delete from jc_accounts where user_id = p_user;\n(    --[^\n]*\n)*    update jc_home_invites set requested_by = null\n     where requested_by = p_user and used_at is null and declined_at is null;\n') then
    raise exception 'FAIL R85 the order of Remove'; end if;
  k := k + 6;

  -- ---------- row 5: nobody else changes ----------
  perform pg_temp.s95_put(lv, 'sale', 'Leaver', 'open');
  if pg_temp.s95_do(lv, 'select ''ok'' from public.jc_home_leave()') is distinct from 'ok' then raise exception 'FAIL R90 leaves a home'; end if;
  foreach u in array array[lv, nh, og] loop
    v := pg_temp.s95_do(u, 'select public.jc_me_get() ->> ''community''') || ' ' || pg_temp.s95_do(u, 'select ''reads'' from public.jc_events_list()');
    if v !~ '^testville95 reads' or (select display_name from jc_accounts where user_id = u) is distinct from 'P' || right(u::text, 2) then raise exception 'FAIL R91 % without a home is still a member: %', u, v; end if;
    k := k + 1;
  end loop;
  if (select state from jc_market_listings where title = 'Leaver') <> 'open' or pg_temp.s95_do(og, 'select public.jc_me_get() -> ''admin_scopes''') is distinct from '["pets"]' then raise exception 'FAIL R92 leaving by themselves, or an organizer without a home'; end if;
  j := pg_temp.s95_do(m1, 'select public.jc_me_get()')::jsonb;
  if j -> 'home' ->> 'number' <> '1' or jsonb_array_length(j -> 'home' -> 'members') <> 1 then raise exception 'FAIL R93 who lived with them: %', j; end if;
  k := k + 3;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville95%';
  delete from jc_admin_notices where community_id like 'testville95%';
  delete from jc_platform_owners where user_id in (ow, oc);
  delete from jc_digest_prefs where community_id = 'testville95'; update jc_communities set digest_on = false where id like 'testville95%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's95_rmv_remove_member: % checks passed', k;
end
$t$;
