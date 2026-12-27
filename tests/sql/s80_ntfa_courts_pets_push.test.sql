-- s80 — NTF-a: Courts and Pets push kinds (contract docs/plans/NTF-a-contract.md rows 1–5, 8, 12).
--   row 1 N01–N19 · row 2 N20–N29 · row 3 N30–N39 · row 4 N40–N45 · row 5 N50–N54 · row 8 N60–N69 · row 12 N70–N76 · N80–N83
-- Migration: 20261226130000_ntfa_courts_pets_push.sql. Own communities (testville80*), never a real community.
-- Row 8 for people who chose BEFORE the migration: probes/ntfa_prefs_before.sql + _after.sql (run around it once).
-- Inside one transaction now() never moves: testville80 sits near local noon, testville80q at 23:xx (inside quiet hours),
-- testville80d keeps Asia/Dubai for the reminder at fixed times, testville80o has Courts and Pets switched off.

do $t$
declare
  oa uuid := '00000000-0000-4000-8000-000000008001';  -- community admin, notifications never set up
  p1 uuid := '00000000-0000-4000-8000-000000008002';  -- home H1: the bookings' and the pet's home; everything on
  p2 uuid := '00000000-0000-4000-8000-000000008003';  -- home H1 too; everything on
  r1 uuid := '00000000-0000-4000-8000-000000008004';  -- home H2; everything on
  r2 uuid := '00000000-0000-4000-8000-000000008005';  -- home H3; the five kinds off, Events on
  nd uuid := '00000000-0000-4000-8000-000000008006';  -- home H1; everything on, NO device
  hl uuid := '00000000-0000-4000-8000-000000008007';  -- no home; everything on
  b1 uuid := '00000000-0000-4000-8000-000000008008';  -- testville80b; everything on
  q1 uuid := '00000000-0000-4000-8000-000000008009';  -- testville80q: home HQ (pet, booking, event)
  q2 uuid := '00000000-0000-4000-8000-000000008010';  -- testville80q: no home; community admin
  d1 uuid := '00000000-0000-4000-8000-000000008011';  -- testville80d: home HD
  o1 uuid := '00000000-0000-4000-8000-000000008012';  -- testville80o (sections off): home HO
  o2 uuid := '00000000-0000-4000-8000-000000008013';  -- testville80o: no home
  pk text := repeat('Bx_-', 21) || 'Bx1';
  au text := repeat('Ab-_', 5) || 'Zz';
  five text[] := array['booking_cancelled', 'booking_soon', 'pet_missing', 'pet_seen', 'pet_found'];
  allk text[] := array['event_open', 'event_changed', 'event_starting'] || five;
  h int; o int; tz_day text; tz_q text; seven timestamptz; day0 timestamp := '2031-01-15 00:00';
  h1 uuid; h2 uuid; h3 uuid; hb uuid; hq uuid; hd uuid; ho uuid; fc uuid; fc2 uuid; fb uuid; fq uuid; fd uuid; fo uuid;
  bk uuid; bk2 uuid; bk3 uuid; luna uuid; rex uuid; stray uuid; pq uuid; po uuid; ev uuid; evn uuid;
  v jsonb; item jsonb; k int := 0; cnt int; i int; s text; msg text; who uuid[]; sid bigint; t timestamptz; r record;
begin
  execute $f$create function pg_temp.s80_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s80_who(p_kind text, p_ref uuid) returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue
         where kind = p_kind and ref = p_ref::text and sent_at is null $b$$f$;
  execute $f$create function pg_temp.s80_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- make a kind's unsent rows due, claim, return why one person's newest row was closed (null = handed out)
  execute $f$create function pg_temp.s80_claim(p_user uuid, p_kind text, p_ref uuid) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = p_kind and ref = p_ref::text and sent_at is null;
      perform jc_push_claim(100);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = p_kind and q.ref = p_ref::text order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e;
    end $b$$f$;
  execute 'grant execute on function pg_temp.s80_as(uuid), pg_temp.s80_err(text) to authenticated';

  -- ---------- clocks (as s60) ----------
  h := extract(hour from now() at time zone 'UTC')::int;
  o := 12 - h;
  tz_day := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  o := 23 - h; if o > 14 then o := o - 24; end if;
  tz_q := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  seven := (((now() at time zone tz_q)::date + 1) + time '07:00') at time zone tz_q;      -- next 07:00 in testville80q

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s80.test'
    from unnest(array[oa, p1, p2, r1, r2, nd, hl, b1, q1, q2, d1, o1, o2]) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select c, c, 24.53, 54.43, z, jsonb_build_object('events', jsonb_build_object('enabled', true),
           'bookings', jsonb_build_object('enabled', c <> 'testville80o'), 'pets', jsonb_build_object('enabled', c <> 'testville80o'))
    from (values ('testville80', tz_day), ('testville80b', tz_day), ('testville80q', tz_q), ('testville80d', 'Asia/Dubai'),
                 ('testville80o', tz_day)) x(c, z);
  insert into jc_villages (community_id, key, name_en) select id, 'north', 'North' from jc_communities where id like 'testville80%';
  insert into jc_accounts (user_id, community_id) values (oa, 'testville80'), (p1, 'testville80'), (p2, 'testville80'),
    (r1, 'testville80'), (r2, 'testville80'), (nd, 'testville80'), (hl, 'testville80'), (b1, 'testville80b'),
    (q1, 'testville80q'), (q2, 'testville80q'), (d1, 'testville80d'), (o1, 'testville80o'), (o2, 'testville80o');
  insert into jc_module_admins (user_id, community_id, scope) values (oa, 'testville80', 'community'), (q2, 'testville80q', 'community');
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80', 'north', 'villa', 'S80-SECRET1') returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80', 'north', 'villa', 'S80-2') returning id into h2;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80', 'north', 'villa', 'S80-3') returning id into h3;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80b', 'north', 'villa', 'S80-B') returning id into hb;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80q', 'north', 'villa', 'S80-Q') returning id into hq;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80d', 'north', 'villa', 'S80-D') returning id into hd;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80o', 'north', 'villa', 'S80-O') returning id into ho;
  insert into jc_home_members (user_id, community_id, home_id, via) values (p1, 'testville80', h1, 'claim'), (p2, 'testville80', h1, 'invite'),
    (nd, 'testville80', h1, 'invite'), (r1, 'testville80', h2, 'claim'), (r2, 'testville80', h3, 'claim'), (b1, 'testville80b', hb, 'claim'),
    (q1, 'testville80q', hq, 'claim'), (d1, 'testville80d', hd, 'claim'), (o1, 'testville80o', ho, 'claim');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select a.user_id, a.community_id, 'https://fcm.googleapis.com/fcm/send/s80-' || substr(a.user_id::text, 33), pk, au, 'en'
    from jc_accounts a where a.community_id like 'testville80%' and a.user_id not in (nd, oa);
  insert into jc_push_prefs (user_id, kinds)
  select a.user_id, case when a.user_id = r2 then array['event_open'] when a.user_id = q2 then allk || array['event_todo'] else allk end
    from jc_accounts a where a.community_id like 'testville80%' and a.user_id <> oa;
  insert into jc_facilities (community_id, kind, name_en, name_ar, status) values ('testville80', 'tennis', 'Court 80', 'ملعب 80', 'published') returning id into fc;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville80', 'tennis', 'Court 80 two', 'published') returning id into fc2;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville80b', 'tennis', 'Court B', 'published') returning id into fb;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville80q', 'tennis', 'Court Q', 'published') returning id into fq;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville80d', 'tennis', 'Court D', 'published') returning id into fd;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville80o', 'tennis', 'Court O', 'published') returning id into fo;
  execute $f$create function pg_temp.s80_book(p_fac uuid, p_home uuid, p_start timestamptz, p_made timestamptz) returns uuid language sql as
    $b$ insert into jc_bookings (community_id, facility_id, home_id, starts_at, ends_at, created_at)
        select community_id, p_fac, p_home, p_start, p_start + interval '1 minute', p_made from jc_facilities where id = p_fac returning id $b$$f$;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80', 'owned', h1, 'cat', 'Luna') returning id into luna;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80', 'owned', h1, 'dog', 'Rex') returning id into rex;
  insert into jc_pets (community_id, kind, species, name, care_state) values ('testville80', 'stray', 'cat', 'Whiskers', 'known_fine') returning id into stray;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80q', 'owned', hq, 'dog', 'Nox') returning id into pq;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80o', 'owned', ho, 'dog', 'Off') returning id into po;

  -- ================= N80: privileges, job =================
  foreach s in array array['jc_private.push_prefs_save(uuid, text[], text[])', 'jc_private.push_bookings_trg()', 'jc_private.push_pets_trg()',
                           'jc_private.push_sightings_trg()', 'jc_private.push_booking_scan(timestamptz)'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('authenticated', s, 'execute')
       or has_function_privilege('service_role', s, 'execute') then raise exception 'FAIL N80 % callable by an API role', s; end if;
  end loop;
  if has_function_privilege('anon', 'public.jc_push_prefs_set_v2(text[], text[])', 'execute')
     or not has_function_privilege('authenticated', 'public.jc_push_prefs_set_v2(text[], text[])', 'execute') then
    raise exception 'FAIL N81 jc_push_prefs_set_v2 privileges'; end if;
  if has_table_privilege('anon', 'public.jc_push_kinds', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.jc_push_kinds', 'select,insert,update,delete')
     or not (select relrowsecurity from pg_class where oid = 'public.jc_push_kinds'::regclass) then
    raise exception 'FAIL N82 jc_push_kinds open to an API role'; end if;
  if not exists (select 1 from cron.job where jobname = 'jc-push-bookings' and schedule = '*/15 * * * *' and active
                    and command = 'select jc_private.push_booking_scan()') then raise exception 'FAIL N83 cron job jc-push-bookings'; end if;
  k := k + 4;

  -- ================= row 1: booking_cancelled =================
  -- an organizer cancels one booking, with their own words
  bk := pg_temp.s80_book(fc, h1, now() + interval '3 days', now() - interval '1 day');
  bk2 := pg_temp.s80_book(fc, h2, now() + interval '3 days 1 hour', now() - interval '1 day');
  execute 'set local role authenticated'; perform pg_temp.s80_as(oa);
  perform jc_admin_booking_cancel(bk, 'SECRET2 repairs');
  execute 'reset role';
  if pg_temp.s80_who('booking_cancelled', bk) is distinct from array[p1, p2] then
    raise exception 'FAIL N01 one booking cancelled by an organizer → its home, with a device: %', pg_temp.s80_who('booking_cancelled', bk); end if;
  if exists (select 1 from jc_push_queue where ref = bk::text and (not_before <> now() or expires_at <> now() + interval '24 hours')) then
    raise exception 'FAIL N02 due now, expires +24 h'; end if;
  -- a block: every booking under it, each home its own
  bk := pg_temp.s80_book(fc, h1, now() + interval '4 hours', now() - interval '1 day');
  bk3 := pg_temp.s80_book(fc, h3, now() + interval '5 hours', now() - interval '1 day');       -- r2: kind off
  execute 'set local role authenticated';
  perform jc_admin_block_create(fc, now() + interval '3 hours', now() + interval '6 hours', 'SECRET3 party');
  execute 'reset role';
  if pg_temp.s80_who('booking_cancelled', bk) is distinct from array[p1, p2] or pg_temp.s80_who('booking_cancelled', bk3) <> '{}'
     or pg_temp.s80_who('booking_cancelled', bk2) <> '{}' then raise exception 'FAIL N03 a block → the blocked homes only, kind on'; end if;
  if (select max(expires_at) from jc_push_queue where ref = bk::text) <> now() + interval '4 hours' then
    raise exception 'FAIL N04 expires at the start when that is sooner'; end if;
  -- a court unpublished, then one retired
  execute 'set local role authenticated';
  perform jc_admin_facility_status(fc, 'draft');
  execute 'reset role';
  if pg_temp.s80_who('booking_cancelled', bk2) is distinct from array[r1] then raise exception 'FAIL N05 unpublished court'; end if;
  bk := pg_temp.s80_book(fc2, h2, now() + interval '2 days', now() - interval '1 day');
  bk3 := pg_temp.s80_book(fc2, h1, now() + interval '4 minutes', now() - interval '1 day');
  execute 'set local role authenticated';
  perform jc_admin_facility_status(fc2, 'retired');
  execute 'reset role';
  if pg_temp.s80_who('booking_cancelled', bk) is distinct from array[r1] then raise exception 'FAIL N06 retired court'; end if;
  if pg_temp.s80_who('booking_cancelled', bk3) is distinct from array[p1, p2] then raise exception 'FAIL N07 a booking 4 minutes away still tells the home'; end if;
  bk3 := pg_temp.s80_book(fc2, h1, now() - interval '30 seconds', now() - interval '1 day');            -- already started
  update jc_bookings set status = 'cancelled', cancelled_at = now(), cancel_reason = 'PLACE_RETIRED' where id = bk3;
  if pg_temp.s80_who('booking_cancelled', bk3) <> '{}' then raise exception 'FAIL N07b a booking that has already started'; end if;
  -- not when the household cancels, leaves, or the section is off
  update jc_facilities set status = 'published' where id = fc;
  bk := pg_temp.s80_book(fc, h1, now() + interval '6 days', now() - interval '1 day');
  execute 'set local role authenticated'; perform pg_temp.s80_as(p1);
  perform jc_booking_cancel(bk);
  execute 'reset role';
  bk2 := pg_temp.s80_book(fc, h1, now() + interval '7 days', now() - interval '1 day');
  perform jc_bookings_cancel_range(null, h1, now(), 'infinity', 'Household left');
  bk3 := pg_temp.s80_book(fo, ho, now() + interval '7 days', now() - interval '1 day');
  perform jc_bookings_cancel_range(fo, null, now(), 'infinity', 'PLACE_RETIRED');
  if (select count(*) from jc_bookings where id in (bk, bk2, bk3) and status = 'cancelled') <> 3
     or exists (select 1 from jc_push_queue where ref in (bk::text, bk2::text, bk3::text)) then
    raise exception 'FAIL N08 household cancel / household left / Courts off queued a push'; end if;
  if exists (select 1 from jc_push_queue where user_id in (b1, nd, r2, hl, oa, o1) and kind = 'booking_cancelled') then
    raise exception 'FAIL N09 another community, no device, kind off or no home'; end if;
  k := k + 9;

  -- ================= row 1: booking_soon at now() =================
  for r in select * from (values ('43', h1, 1440), ('44', h1, 1440), ('60', h1, 1440), ('73', h2, 1440), ('74', h1, 1440), ('61', h1, 60), ('62', h1, 90), ('63', h3, 1440))
             x(m, home, ahead) loop
    perform pg_temp.s80_book(fc, r.home, now() + make_interval(mins => r.m::int),
                             now() + make_interval(mins => r.m::int) - make_interval(mins => case when r.ahead = 60 then 89 else r.ahead end));
  end loop;
  perform pg_temp.s80_book(fb, hb, now() + interval '60 minutes', now() - interval '1 day');
  perform pg_temp.s80_book(fo, ho, now() + interval '60 minutes', now() - interval '1 day');
  perform jc_private.push_booking_scan();
  select string_agg(round(extract(epoch from b.starts_at - now()) / 60)::text || ':' || right(q.user_id::text, 2), ' ' order by b.starts_at, q.user_id) into s
    from jc_push_queue q join jc_bookings b on b.id::text = q.ref where q.kind = 'booking_soon' and q.community_id like 'testville80%';
  if s is distinct from '44:02 44:03 60:02 60:03 60:08 62:02 62:03 73:04' then
    raise exception 'FAIL N10 reminder: 44 to under 74 min, booked 90+ min ahead, the home only, kind + section on: %', s; end if;
  if exists (select 1 from jc_push_queue q join jc_bookings b on b.id::text = q.ref where q.kind = 'booking_soon'
               and q.community_id like 'testville80%' and (q.not_before <> now() or q.expires_at <> b.starts_at)) then
    raise exception 'FAIL N11 reminder due now, expires at the start'; end if;
  k := k + 2;

  -- ================= row 1: pet_missing, pet_seen =================
  execute 'set local role authenticated'; perform pg_temp.s80_as(p1);
  perform jc_pet_missing_set(luna, true, 'SECRET4 by the canal');
  execute 'reset role';
  if pg_temp.s80_who('pet_missing', luna) is distinct from array[r1, hl] then
    raise exception 'FAIL N12 missing → everyone with it on except the pet''s home: %', pg_temp.s80_who('pet_missing', luna); end if;
  if exists (select 1 from jc_push_queue where ref = luna::text and (not_before <> now() + interval '5 minutes' or expires_at <> now() + interval '24 hours')) then
    raise exception 'FAIL N13 missing due +5 min, expires +24 h'; end if;
  execute 'set local role authenticated'; perform pg_temp.s80_as(oa);
  perform jc_admin_pet_missing_set(rex, true, null);                                 -- the team marks it
  execute 'reset role';
  if pg_temp.s80_who('pet_missing', rex) is distinct from array[r1, hl] then raise exception 'FAIL N14 marked by an organizer'; end if;
  update jc_pets set missing = true, missing_since = now() where id = po;
  if exists (select 1 from jc_push_queue where ref = po::text) then raise exception 'FAIL N15 Pets off queued'; end if;
  execute 'set local role authenticated'; perform pg_temp.s80_as(r1);
  perform jc_pet_sighting_add(luna, 'SECRET5 blue gate', 24.5312, 54.4312);
  perform jc_pet_sighting_add(stray, 'a stray', null, null);
  perform pg_temp.s80_as(p2);
  perform jc_pet_sighting_add(rex, 'saw our own', null, null);
  execute 'reset role';
  if pg_temp.s80_who('pet_seen', luna) is distinct from array[p1, p2] then raise exception 'FAIL N16 sighting → the pet''s home: %', pg_temp.s80_who('pet_seen', luna); end if;
  if pg_temp.s80_who('pet_seen', rex) is distinct from array[p1] then raise exception 'FAIL N17 the reporter is left out'; end if;
  if exists (select 1 from jc_push_queue where ref = stray::text) then raise exception 'FAIL N18 a stray has no home to tell'; end if;
  if exists (select 1 from jc_push_queue where kind in ('pet_missing', 'pet_seen') and community_id like 'testville80%'
               and user_id in (b1, nd, r2, oa, o1, o2)) then raise exception 'FAIL N19 another community, no device or kind off'; end if;
  k := k + 8;

  -- ================= row 3: joined sightings =================
  execute 'set local role authenticated'; perform pg_temp.s80_as(hl);
  perform jc_pet_sighting_add(luna, null, null, null);
  execute 'reset role';
  if (select array_agg(q.n order by q.user_id) from jc_push_queue q where kind = 'pet_seen' and ref = luna::text) is distinct from array[2, 2] then
    raise exception 'FAIL N30 two sightings → one row each, n = 2'; end if;

  -- ================= row 5: what the sender receives =================
  update jc_push_queue set not_before = now() - interval '1 minute'
   where community_id = 'testville80' and sent_at is null and user_id in (p1, r1);
  select jsonb_agg(it) into v from jsonb_array_elements(jc_push_claim(100)) pp, jsonb_array_elements(pp -> 'items') it
   where exists (select 1 from jc_push_queue q where q.id = (it ->> 'id')::bigint and q.community_id = 'testville80');
  if (select array_agg(distinct it ->> 'kind' order by it ->> 'kind') from jsonb_array_elements(v) it)
     is distinct from array['booking_cancelled', 'booking_soon', 'pet_missing', 'pet_seen'] then raise exception 'FAIL N50 kinds handed out: %', v; end if;
  for item in select * from jsonb_array_elements(v) loop
    if (select array_agg(x order by x) from jsonb_object_keys(item) x) is distinct from
       (case when item ->> 'kind' like 'pet%' then array['id', 'kind', 'n', 'ref', 'species', 'title_ar', 'title_en']
            else array['at', 'id', 'kind', 'n', 'ref', 'title_ar', 'title_en'] end) then raise exception 'FAIL N51 fields for the sender: %', item; end if;
  end loop;
  if v::text ~ 'SECRET|S80-|24\.53|54\.43' then raise exception 'FAIL N52 a home, note, place or reason reached the sender: %', v; end if;
  if not exists (select 1 from jsonb_array_elements(v) it where it ->> 'ref' = luna::text and it ->> 'title_en' = 'Luna' and it ->> 'species' = 'cat')
     or not exists (select 1 from jsonb_array_elements(v) it join jc_bookings b on b.id::text = it ->> 'ref'
                     where it ->> 'title_en' = 'Court 80' and it ->> 'title_ar' = 'ملعب 80'
                       and it ->> 'at' = to_char(b.starts_at at time zone tz_day, 'YYYY-MM-DD"T"HH24:MI')) then
    raise exception 'FAIL N53 names, species and the local start: %', v; end if;
  k := k + 5;

  -- ================= row 2: no longer true → never sent =================
  update jc_push_queue set claimed_at = null where community_id like 'testville80%' and sent_at is null;
  bk := (select b.id from jc_bookings b where b.facility_id = fc and b.starts_at = now() + interval '60 minutes');
  execute 'set local role authenticated'; perform pg_temp.s80_as(p1);
  perform jc_booking_cancel(bk);
  execute 'reset role';
  msg := pg_temp.s80_claim(p1, 'booking_soon', bk);
  if msg is distinct from 'booking_gone' then raise exception 'FAIL N20 reminder for a cancelled booking: %', msg; end if;
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, false, null);
  execute 'reset role';
  if exists (select 1 from jc_push_queue where kind = 'pet_found' and ref = luna::text) then
    raise exception 'FAIL N21 found told to people who never got the missing alert'; end if;
  msg := pg_temp.s80_claim(r1, 'pet_missing', luna);
  if msg is distinct from 'pet_changed' then raise exception 'FAIL N22 missing alert for a pet already found: %', msg; end if;
  for sid in select id from jc_pet_sightings where pet_id = luna loop
    execute 'set local role authenticated'; perform pg_temp.s80_as(oa);
    perform jc_admin_sighting_hide(sid);
    execute 'reset role';
  end loop;
  msg := pg_temp.s80_claim(p1, 'pet_seen', luna);
  if msg is distinct from 'sighting_gone' then raise exception 'FAIL N23 every sighting hidden: %', msg; end if;
  -- section off, kind off, moved home: closed at the last moment
  update jc_push_queue set claimed_at = null where community_id = 'testville80' and sent_at is null;
  bk2 := (select b.id from jc_bookings b where b.facility_id = fc and b.starts_at = now() + interval '44 minutes');
  update jc_push_prefs set kinds = array_remove(kinds, 'booking_soon') where user_id = p2;
  msg := pg_temp.s80_claim(p2, 'booking_soon', bk2);
  if msg is distinct from 'kind_off' then raise exception 'FAIL N24 kind off: %', msg; end if;
  update jc_push_prefs set kinds = allk where user_id = p2;
  update jc_push_queue set claimed_at = null where community_id = 'testville80' and sent_at is null;
  update jc_home_members set home_id = h2 where user_id = p1;
  msg := pg_temp.s80_claim(p1, 'booking_soon', bk2);
  if msg is distinct from 'booking_gone' then raise exception 'FAIL N25 moved home: %', msg; end if;
  update jc_home_members set home_id = h1 where user_id = p1;
  update jc_push_queue set claimed_at = null where community_id = 'testville80' and sent_at is null;
  bk3 := (select b.id from jc_bookings b where b.facility_id = fc and b.starts_at = now() + interval '73 minutes');
  update jc_communities set modules = jsonb_set(modules, '{bookings,enabled}', 'false') where id = 'testville80';
  msg := pg_temp.s80_claim(r1, 'booking_soon', bk3);
  if msg is distinct from 'module_off' then raise exception 'FAIL N26 Courts switched off: %', msg; end if;
  if (select count(*) from jc_push_queue where user_id = r1 and kind = 'pet_missing' and ref = rex::text and error is not null) <> 0 then
    raise exception 'FAIL N27 switching Courts off closed a Pets push'; end if;
  update jc_communities set modules = jsonb_set(jsonb_set(modules, '{bookings,enabled}', 'true'), '{pets,enabled}', 'false') where id = 'testville80';
  update jc_push_queue set claimed_at = null where community_id = 'testville80' and sent_at is null;
  msg := pg_temp.s80_claim(r1, 'pet_missing', rex);
  if msg is distinct from 'module_off' then raise exception 'FAIL N28 Pets switched off: %', msg; end if;
  update jc_communities set modules = jsonb_set(modules, '{pets,enabled}', 'true') where id = 'testville80';
  k := k + 9;

  -- ================= row 3: nobody is flooded =================
  execute 'set local role authenticated'; perform pg_temp.s80_as(p1);
  perform jc_pet_missing_set(luna, true, null);
  execute 'reset role';
  msg := pg_temp.s80_claim(r1, 'pet_missing', luna);
  if msg is not null then raise exception 'FAIL N31 a true alert is handed out: %', msg; end if;
  -- found and missing again while the alert is on its way: not queued again, and the sender's report still counts
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, false, null); perform jc_pet_missing_set(luna, true, null);
  execute 'reset role';
  select id into sid from jc_push_queue where user_id = r1 and kind = 'pet_missing' and ref = luna::text and sent_at is null;
  if not exists (select 1 from jc_push_queue where id = sid and claimed_at is not null and n = 1) then raise exception 'FAIL N31b an alert on its way was queued again'; end if;
  perform jc_push_done(jsonb_build_object('rows', jsonb_build_array(jsonb_build_object('id', sid, 'outcome', 'sent')), 'devices', '[]'::jsonb));
  if not exists (select 1 from jc_push_queue where id = sid and sent_at is not null and error is null) then raise exception 'FAIL N31c the report was ignored'; end if;
  update jc_push_queue set sent_at = now(), error = null where kind = 'pet_missing' and ref = luna::text and sent_at is null;   -- delivered to hl too
  for i in 1..3 loop
    execute 'set local role authenticated';
    perform jc_pet_missing_set(luna, false, null);
    perform jc_pet_missing_set(luna, true, null);
    execute 'reset role';
  end loop;
  if pg_temp.s80_who('pet_missing', luna) <> '{}' then raise exception 'FAIL N32 a second missing alert within 24 h'; end if;
  if pg_temp.s80_who('pet_found', luna) is distinct from array[r1, hl] then
    raise exception 'FAIL N33 found → those who got the alert: %', pg_temp.s80_who('pet_found', luna); end if;
  msg := pg_temp.s80_claim(r1, 'pet_found', luna);
  if msg is distinct from 'pet_changed' then raise exception 'FAIL N29 found, but missing again: %', msg; end if;
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, false, null);
  execute 'reset role';
  msg := pg_temp.s80_claim(r1, 'pet_found', luna);
  if msg is not null then raise exception 'FAIL N34 found is handed out: %', msg; end if;
  update jc_push_queue set sent_at = now(), error = null where kind = 'pet_found' and ref = luna::text and sent_at is null;
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, true, null); perform jc_pet_missing_set(luna, false, null);
  execute 'reset role';
  if pg_temp.s80_who('pet_found', luna) <> '{}' then raise exception 'FAIL N35 found twice for one alert'; end if;
  -- a day later it may alert again; 8 days later "found" reaches nobody
  update jc_push_queue set sent_at = now() - interval '25 hours' where kind = 'pet_missing' and ref = luna::text and error is null;
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, true, null);
  execute 'reset role';
  if pg_temp.s80_who('pet_missing', luna) is distinct from array[r1, hl] then raise exception 'FAIL N36 missing again after 24 h'; end if;
  delete from jc_push_queue where ref = luna::text and (sent_at is null or kind = 'pet_found');
  update jc_push_queue set sent_at = now() - interval '169 hours' where kind = 'pet_missing' and ref = luna::text and error is null;
  execute 'set local role authenticated';
  perform jc_pet_missing_set(luna, false, null);
  execute 'reset role';
  if exists (select 1 from jc_push_queue where kind = 'pet_found' and ref = luna::text) then raise exception 'FAIL N37 found after more than 7 days'; end if;
  -- one reminder per booking, delivered or not
  select count(*) into cnt from jc_push_queue where kind = 'booking_soon' and community_id like 'testville80%';
  update jc_push_queue set sent_at = now(), error = null where kind = 'booking_soon' and community_id = 'testville80b';
  perform jc_private.push_booking_scan(); perform jc_private.push_booking_scan(now() + interval '15 minutes');
  if (select count(*) from jc_push_queue q join jc_bookings b on b.id::text = q.ref where q.kind = 'booking_soon' and q.community_id like 'testville80%'
        and b.starts_at < now() + interval '74 minutes') <> cnt
     or exists (select 1 from jc_push_queue where kind = 'booking_soon' and community_id like 'testville80%' and n > 1) then
    raise exception 'FAIL N38 a second reminder for one booking'; end if;
  -- an archived pet: no "found", and its unsent alert is closed
  execute 'set local role authenticated'; perform pg_temp.s80_as(p1);
  perform jc_pet_missing_set(rex, false, null);
  perform jc_pet_missing_set(rex, true, null);
  execute 'reset role';
  perform jc_pet_retire(rex, 'household');
  msg := pg_temp.s80_claim(hl, 'pet_missing', rex);
  if msg is distinct from 'pet_changed' then raise exception 'FAIL N39b the alert of an archived pet: %', msg; end if;
  if exists (select 1 from jc_push_queue where kind = 'pet_found' and ref = rex::text) then raise exception 'FAIL N39 archived pet "found"'; end if;
  -- a home's third pet in a day reaches nobody, a new name for it neither; another home's pet does; the save always works
  delete from jc_push_queue where kind = 'pet_missing' and community_id = 'testville80';
  for i in 1..3 loop
    insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80', 'owned', h1, 'dog', 'Many ' || i) returning id into bk;
    update jc_pets set missing = true, missing_since = now() where id = bk;
    if i = 2 then perform jc_pet_retire(bk, 'household'); end if;                    -- archiving one doesn't make room
    if cardinality(pg_temp.s80_who('pet_missing', bk)) <> (case when i <= 2 then 2 else 0 end) then raise exception 'FAIL N39c pet % of one home in a day', i; end if;
  end loop;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80', 'owned', h2, 'dog', 'Other') returning id into bk2;
  update jc_pets set missing = true, missing_since = now() where id = bk2;
  if pg_temp.s80_who('pet_missing', bk2) is distinct from array[p1, p2, hl] then raise exception 'FAIL N39d another home''s pet: %', pg_temp.s80_who('pet_missing', bk2); end if;
  -- the same person in another home: still the same two
  insert into jc_pets (community_id, kind, home_id, species, name, created_by) select 'testville80', 'owned', h3, 'dog', 'Hop ' || g, r2 from generate_series(1, 2) g;
  update jc_pets set missing = true, missing_since = now() where name like 'Hop %' and community_id = 'testville80';
  if (select count(distinct ref) from jc_push_queue q join jc_pets p on p.id::text = q.ref where p.name like 'Hop %') <> 2 then raise exception 'FAIL N39h setup'; end if;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville80', 'north', 'villa', 'S80-9') returning id into bk;
  insert into jc_pets (community_id, kind, home_id, species, name, created_by) values ('testville80', 'owned', bk, 'dog', 'Hopped', r2) returning id into bk;
  update jc_pets set missing = true, missing_since = now() where id = bk;
  if exists (select 1 from jc_push_queue where ref = bk::text) then raise exception 'FAIL N39i a new home reset the limit'; end if;
  -- a row left behind by an outage doesn't block a new alert; "found" for a pet archived meanwhile isn't sent
  update jc_push_queue set not_before = now() - interval '30 hours', expires_at = now() - interval '6 hours' where kind = 'pet_missing' and ref = bk2::text;
  update jc_pets set missing = false, missing_since = null where id = bk2;
  update jc_pets set missing = true, missing_since = now() where id = bk2;
  if (select count(*) from jc_push_queue where kind = 'pet_missing' and ref = bk2::text and sent_at is null and not_before = now() + interval '5 minutes') <> 3 then
    raise exception 'FAIL N39e an expired row blocked a new alert'; end if;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville80', 'owned', h3, 'dog', 'Gone') returning id into bk3;
  perform jc_pet_retire(bk3, 'household');
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values (r1, 'testville80', 'pet_found', bk3::text, now() + interval '1 day');
  msg := pg_temp.s80_claim(r1, 'pet_found', bk3);
  if msg is distinct from 'pet_changed' then raise exception 'FAIL N39f found for an archived pet: %', msg; end if;
  if (select prosrc from pg_proc where oid = 'jc_private.push_pets_trg()'::regprocedure) !~ 'pg_advisory_xact_lock' then
    raise exception 'FAIL N39g two pets marked at the same moment must count each other (lock gone)'; end if;
  -- send-time re-checks: moved into the pet's home; left the community; only an older sighting is left; only their own
  update jc_home_members set home_id = h2 where user_id = p2;
  msg := pg_temp.s80_claim(p2, 'pet_missing', bk2);
  if msg is distinct from 'pet_changed' then raise exception 'FAIL N27b now in the pet''s home: %', msg; end if;
  update jc_home_members set home_id = h1 where user_id = p2;
  update jc_push_queue set community_id = 'testville80b' where user_id = hl and ref = bk2::text;
  msg := pg_temp.s80_claim(hl, 'pet_missing', bk2);
  if msg is distinct from 'not_member' then raise exception 'FAIL N27c no longer in the community: %', msg; end if;
  delete from jc_push_queue where kind = 'pet_seen' and ref = luna::text;
  insert into jc_pet_sightings (community_id, pet_id, reporter, seen_at) values ('testville80', luna, r1, now() - interval '3 days');
  insert into jc_pet_sightings (community_id, pet_id, reporter) values ('testville80', luna, p2);
  if pg_temp.s80_who('pet_seen', luna) is distinct from array[p1, p2] then raise exception 'FAIL N27d setup: %', pg_temp.s80_who('pet_seen', luna); end if;
  msg := pg_temp.s80_claim(p2, 'pet_seen', luna);
  if msg is distinct from 'sighting_gone' then raise exception 'FAIL N27e only their own new sighting is left: %', msg; end if;
  delete from jc_push_queue where kind = 'pet_seen' and ref = luna::text;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at) values (p2, 'testville80', 'pet_seen', luna::text, now() + interval '1 day');
  msg := pg_temp.s80_claim(p2, 'pet_seen', luna);
  if msg is distinct from 'sighting_gone' then raise exception 'FAIL N27f only a sighting from before the alert is left: %', msg; end if;
  -- a full round: whoever only waits for a missing alert goes last, however long they waited
  delete from jc_push_queue where community_id like 'testville80%';
  insert into jc_push_queue (user_id, community_id, kind, ref, not_before, expires_at) values
    (hl, 'testville80', 'pet_missing', bk2::text, now() - interval '2 hours', now() + interval '1 day'),
    (r1, 'testville80', 'test', '', now() - interval '1 minute', now() + interval '1 day');
  perform jc_push_claim(1);
  if not exists (select 1 from jc_push_queue where user_id = r1 and kind = 'test' and claimed_at = now())
     or exists (select 1 from jc_push_queue where user_id = hl and claimed_at is not null) then raise exception 'FAIL N27g a missing alert held up the rest'; end if;
  k := k + 24;

  -- ================= rows 3 + 12: the reminder over a whole day at fixed times (Asia/Dubai) =================
  for i in 0..95 loop
    perform pg_temp.s80_book(fd, hd, (day0 + make_interval(mins => i * 15)) at time zone 'Asia/Dubai', now());
  end loop;
  for i in -8..95 loop
    perform jc_private.push_booking_scan((day0 + make_interval(mins => i * 15, secs => 2)) at time zone 'Asia/Dubai');   -- cron runs just after
  end loop;
  for r in select (b.starts_at at time zone 'Asia/Dubai')::time st, b.starts_at, count(q.id) c, min(q.not_before) nb, min(q.n) qn, min(q.expires_at) ex
             from jc_bookings b left join jc_push_queue q on q.kind = 'booking_soon' and q.ref = b.id::text
            where b.facility_id = fd group by b.id loop
    if r.c <> (case when r.st > '07:00' and r.st < '23:00' then 1 else 0 end) then
      raise exception 'FAIL N70 a % booking has % reminders', r.st, r.c; end if;
    if r.c = 1 and r.nb <> (case when r.st < '08:00' then (day0 + time '07:00') at time zone 'Asia/Dubai' else r.starts_at - interval '1 hour' + interval '2 seconds' end) then
      raise exception 'FAIL N71 a % booking is reminded at %', r.st, r.nb at time zone 'Asia/Dubai'; end if;
    if r.c = 1 and (r.nb at time zone 'Asia/Dubai')::time not between '07:00' and '21:59:59' then raise exception 'FAIL N72 a reminder in quiet hours'; end if;
  end loop;
  k := k + 3;

  -- ================= row 12: queued at night waits until 07:00; out of date by then is never sent =================
  bk := pg_temp.s80_book(fq, hq, seven + interval '3 hours', now() - interval '1 day');
  bk2 := pg_temp.s80_book(fq, hq, seven - interval '1 hour', now() - interval '1 day');        -- starts before 07:00
  perform jc_bookings_cancel_range(fq, null, now(), 'infinity', 'PLACE_RETIRED');
  update jc_pets set missing = true, missing_since = now() where id = pq;
  insert into jc_pet_sightings (community_id, pet_id, reporter) values ('testville80q', pq, q2);
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville80q', 's80-q', 'Night', 'live', false, '{"fields": {}}', now() + interval '3 days') returning id into ev;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville80q', 's80-n', 'Before dawn', 'live', false, '{"fields": {}}', now() + interval '2 hours') returning id into evn;
  insert into jc_event_entries (event_id, community_id, home_id, status) values (ev, 'testville80q', hq, 'in'), (evn, 'testville80q', hq, 'in');
  update jc_events set signups_open = true where id in (ev, evn);
  update jc_events set starts_at = starts_at + interval '5 minutes' where id in (ev, evn);
  perform jc_private.push_starting_scan();
  insert into jc_admin_notices (community_id, kind, detail) values ('testville80q', 'autoclose_failed', '{"slug": "s80-q"}');
  select string_agg(distinct kind, ' ' order by kind) into s from jc_push_queue where community_id = 'testville80q';
  if s is distinct from 'booking_cancelled event_changed event_open event_todo pet_missing pet_seen' then raise exception 'FAIL N73 queued at night: %', s; end if;
  if exists (select 1 from jc_push_queue where community_id = 'testville80q' and not_before <> seven) then
    raise exception 'FAIL N74 a night row not held until 07:00: %', (select jsonb_agg(jsonb_build_object('k', kind, 'at', not_before))
      from jc_push_queue where community_id = 'testville80q' and not_before <> seven); end if;
  if exists (select 1 from jc_push_queue where ref in (bk2::text, evn::text)) then
    raise exception 'FAIL N75 something that starts before 07:00 was queued'; end if;
  update jc_push_queue set sent_at = now(), error = null where kind = 'pet_missing' and ref = pq::text;
  update jc_pets set missing = false, missing_since = null where id = pq;
  if (select not_before from jc_push_queue where kind = 'pet_found' and ref = pq::text) is distinct from seven then raise exception 'FAIL N76 found at night waits'; end if;
  -- every kind in the list (PN: + parcel, and any later one): a row past its time is closed, never handed out
  for r in select kind, has_ref from jc_push_kinds where kind <> 'test' order by sort loop
    delete from jc_push_queue where user_id = q2 and kind = r.kind;
    insert into jc_push_queue (user_id, community_id, kind, ref, not_before, expires_at)
    values (q2, 'testville80q', r.kind, case when r.has_ref then ev::text else '' end, now() - interval '8 hours', now() - interval '1 second');
  end loop;
  v := jc_push_claim(100);
  if (select count(*) from jc_push_queue where user_id = q2 and error = 'expired' and sent_at = now())
     <> (select count(*) from jc_push_kinds where kind <> 'test') then
    raise exception 'FAIL N77 out of date rows: %', (select jsonb_agg(jsonb_build_object('k', kind, 'e', error)) from jc_push_queue where user_id = q2); end if;
  -- a row that came due by day but is claimed at night waits for 07:00; Send Me a Test doesn't
  delete from jc_push_queue where user_id = q2;
  insert into jc_push_queue (user_id, community_id, kind, ref, not_before, expires_at) values
    (q2, 'testville80q', 'event_todo', '', now() - interval '1 hour', now() + interval '20 hours'),
    (q2, 'testville80q', 'test', '', now() - interval '1 minute', now() + interval '1 hour');
  v := jc_push_claim(100);
  if not exists (select 1 from jc_push_queue where user_id = q2 and kind = 'event_todo' and not_before = seven and claimed_at is null and sent_at is null) then
    raise exception 'FAIL N78a due by day, claimed at night: %', (select jsonb_agg(to_jsonb(q)) from jc_push_queue q where user_id = q2); end if;
  if not exists (select 1 from jc_push_queue where user_id = q2 and kind = 'test' and claimed_at = now()) then
    raise exception 'FAIL N78b a test is handed out at night'; end if;
  -- event_starting, the ninth kind: only an event 90 to 160 minutes away is queued, so stand at 05:xx, with a start after 07:00
  o := 5 - h; if o < -12 then o := o + 24; end if;
  s := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  update jc_communities set tz = s where id = 'testville80q';
  t := ((now() at time zone s)::date + time '07:00') at time zone s;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville80q', 's80-e', 'Breakfast', 'live', false, '{"fields": {}}', now() + interval '150 minutes') returning id into evn;
  insert into jc_event_entries (event_id, community_id, home_id, status) values (evn, 'testville80q', hq, 'in');
  perform jc_private.push_starting_scan();
  if (select array_agg(not_before) from jc_push_queue where kind = 'event_starting' and ref = evn::text) is distinct from array[t] then
    raise exception 'FAIL N79 starting soon, queued before 07:00, waits until 07:00: %', (select jsonb_agg(to_jsonb(q)) from jc_push_queue q where ref = evn::text); end if;
  update jc_communities set tz = tz_q where id = 'testville80q';
  k := k + 9;

  -- ================= row 4: a queue failure never stops a save =================
  delete from jc_push_queue where community_id like 'testville80%';
  bk := pg_temp.s80_book(fc, h1, now() + interval '9 days', now() - interval '1 day');
  perform pg_temp.s80_book(fc, h1, now() + interval '64 minutes', now() - interval '1 day');
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, sent_at) values (r1, 'testville80', 'pet_missing', luna::text, now(), now() - interval '30 hours');
  begin
    execute $f$create or replace function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text, p_not_before timestamptz, p_expires timestamptz)
      returns void language plpgsql as $b$ begin raise exception 'boom' using errcode = 'P0099'; end $b$$f$;
    for r in select * from (values ('booking_cancelled'), ('booking_soon'), ('pet_missing'), ('pet_seen'), ('pet_found')) x(kd) loop
      delete from jc_admin_notices where community_id = 'testville80' and kind = 'push_failed';
      execute 'set local role authenticated'; perform pg_temp.s80_as(oa);
      if r.kd = 'booking_cancelled' then perform jc_admin_booking_cancel(bk, 'closed today');
      elsif r.kd = 'pet_missing' then perform jc_admin_pet_missing_set(luna, true, null);
      elsif r.kd = 'pet_found' then perform jc_admin_pet_missing_set(luna, false, null);
      elsif r.kd = 'pet_seen' then perform pg_temp.s80_as(r1); perform jc_pet_sighting_add(luna, 'kept', null, null);
      end if;
      execute 'reset role';
      if r.kd = 'booking_soon' then perform jc_private.push_booking_scan(); end if;
      if (select detail ->> 'kind' from jc_admin_notices where community_id = 'testville80' and kind = 'push_failed' and resolved_at is null) is distinct from r.kd then
        raise exception 'FAIL N40 % failure not shown in App Health', r.kd; end if;
      if (select detail from jc_admin_notices where community_id = 'testville80' and kind = 'push_failed') ?| array['title', 'event_id'] then
        raise exception 'FAIL N41 the notice names something'; end if;
      k := k + 1;
    end loop;
    if (select status from jc_bookings where id = bk) <> 'cancelled' or (select missing from jc_pets where id = luna)
       or not exists (select 1 from jc_pet_sightings where pet_id = luna and note = 'kept') then raise exception 'FAIL N42 a save was lost'; end if;
    k := k + 1;
    raise exception 's80_undo';
  exception when others then
    if sqlerrm <> 's80_undo' then raise; end if;
  end;

  -- ================= row 8: choices =================
  update jc_push_prefs set kinds = allk where user_id = r1;
  execute 'set local role authenticated'; perform pg_temp.s80_as(r1);
  -- a page from before NTF-a turns an Events kind off: the five stay
  v := jc_push_prefs_set(array['event_open']);
  if v -> 'kinds' <> to_jsonb(array['event_open'] || five) then raise exception 'FAIL N60 an old page dropped the new kinds: %', v; end if;
  v := jc_push_prefs_set_v2(array['event_open', 'pet_missing'], array['event_todo', 'event_open', 'event_changed', 'event_starting'] || five);
  if v -> 'kinds' <> '["event_open", "pet_missing"]' or v -> 'devices' <> '1' then raise exception 'FAIL N61 v2 saves exactly what was chosen: %', v; end if;
  if jc_push_status(null) -> 'kinds' <> '["event_open", "pet_missing"]' then raise exception 'FAIL N62 status after v2'; end if;
  v := jc_push_prefs_set_v2(array['event_changed'], array['event_open', 'event_changed', 'some_later_kind']);
  if v -> 'kinds' <> '["event_changed", "pet_missing"]' then raise exception 'FAIL N63 a kind the page doesn''t know is kept: %', v; end if;
  foreach s in array array['array[''bogus''], array[''bogus'']', 'array[''test''], array[''test'']', 'array[''pet_seen''], array[''event_open'']',
                           'null, array[''event_open'']', 'array[''event_open''], null', 'array[null]::text[], array[''event_open'', null]'] loop
    msg := pg_temp.s80_err('select jc_push_prefs_set_v2(' || s || ')');
    if msg is distinct from 'BAD_KIND' then raise exception 'FAIL N64 v2(%) → %', s, msg; end if;
  end loop;
  msg := pg_temp.s80_err('select jc_push_prefs_set_v2(array[''event_todo''], array[''event_todo''])');
  if msg is distinct from 'NOT_ADMIN' then raise exception 'FAIL N65 event_todo for a resident: %', msg; end if;
  if jc_push_status(null) -> 'kinds' <> '["event_changed", "pet_missing"]' then raise exception 'FAIL N66 a refused save changed something'; end if;
  execute 'reset role';
  k := k + 7;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville80%';
  delete from jc_admin_notices where community_id like 'testville80%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's80_ntfa_courts_pets_push: % checks passed', k;
end
$t$;
