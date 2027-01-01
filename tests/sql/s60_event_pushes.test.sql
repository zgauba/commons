-- WP-d — the v1 Events push kinds start queuing. Contract docs/plans/WP-d-contract.md:
--   row 1 E01–E10 · row 2 E20–E27 · row 3 E30–E35 · row 4 E40–E45 + E42b · row 5 E50–E58 · row 6 E60–E69 · row 6b E70 + E81
--   · row 7 E80–E82 · row 12 E90–E92b.
-- Each fails on the code live before WP-d (no trigger queues anything; no push_due_at / push_starting_scan).
-- Migrations: 20261216150000_wpd_event_pushes.sql + 20261216160000_wpd_drop_over_cap.sql (over_cap no longer pushes:
-- E42 fails on 20261216150000 alone).
-- Own communities (testville60, testville60b, testville60d, testville60q) — never a real community.
-- Inside one transaction now() never moves. testville60 / 60b get a whole-hour UTC offset that puts now() near
-- local noon (holds never meet quiet hours); testville60q one that puts it at 23:xx (inside quiet hours);
-- testville60d keeps Asia/Dubai (fixed-time checks of the due-time rule) and has Events switched off.

do $t$
declare
  oa uuid := '00000000-0000-4000-8000-000000006001';  -- Events organizer (role) of testville60, event_todo on
  ca uuid := '00000000-0000-4000-8000-000000006002';  -- community admin of testville60, event_todo on
  r1 uuid := '00000000-0000-4000-8000-000000006003';  -- home H1 (in everywhere), every event kind on
  rk uuid := '00000000-0000-4000-8000-000000006004';  -- home H1 too, every kind OFF
  r2 uuid := '00000000-0000-4000-8000-000000006005';  -- home H2 (withdrawn), every event kind on
  r3 uuid := '00000000-0000-4000-8000-000000006006';  -- no home, no role; event_open, event_changed AND event_todo on
  nd uuid := '00000000-0000-4000-8000-000000006007';  -- home H3 (in), every kind on, NO device
  b1 uuid := '00000000-0000-4000-8000-000000006008';  -- testville60b: community admin + home in; every kind on
  q1 uuid := '00000000-0000-4000-8000-000000006009';  -- testville60q (quiet hours now), event_open on
  d1 uuid := '00000000-0000-4000-8000-000000006010';  -- testville60d (Events off), home in; every event kind on
  oo uuid := '00000000-0000-4000-8000-000000006011';  -- Events organizer of testville60 with every kind OFF
  ar uuid := '00000000-0000-4000-8000-000000006012';  -- home H4 whose entries are archived; every event kind on
  q2 uuid := '00000000-0000-4000-8000-000000006013';  -- testville60q: community admin + home HQ in; every kind on
  pk  text := repeat('Bx_-', 21) || 'Bx1';
  au  text := repeat('Ab-_', 5) || 'Zz';
  allk text[] := array['event_open', 'event_changed', 'event_starting'];
  h integer; o int; tz_day text; tz_q text;
  h1 uuid; h2 uuid; h3 uuid; hb uuid; hd uuid; h4 uuid; hq uuid; evS90 uuid; evS160x uuid; evQ3 uuid; evQ4 uuid; evQ5 uuid; evF2 uuid;
  evA uuid; evCS uuid; evD uuid; evOff uuid; evB uuid; evBb uuid; evS uuid; evS80 uuid; evS160 uuid; evSd uuid;
  evSb uuid; evSoff uuid; evQ uuid; evQ2 uuid; evF uuid; evAn uuid; nf bigint;
  v jsonb; k int := 0; cnt int; tot int; s text; who uuid[]; x timestamptz; msg text;
begin
  execute $f$create function pg_temp.s60_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute 'grant execute on function pg_temp.s60_as(uuid) to authenticated';
  -- who has an unsent row of this kind / ref, sorted
  execute $f$create function pg_temp.s60_who(p_kind text, p_ref text) returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue
         where kind = p_kind and ref = p_ref and sent_at is null and community_id like 'testville60%' $b$$f$;

  -- ---------- clocks: a whole-hour offset puts now() at ~12:xx (day) or ~23:xx (quiet) local ----------
  h := extract(hour from now() at time zone 'UTC')::int;
  o := 12 - h;                                     -- UTC offset in hours, -11 .. 12
  tz_day := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  o := 23 - h; if o > 14 then o := o - 24; end if;  -- -1 .. 14 (Etc/GMT-14 = UTC+14 exists)
  tz_q := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (oa, 'oa@s60.test'), (ca, 'ca@s60.test'), (r1, 'r1@s60.test'),
    (rk, 'rk@s60.test'), (r2, 'r2@s60.test'), (r3, 'r3@s60.test'), (nd, 'nd@s60.test'), (b1, 'b1@s60.test'),
    (q1, 'q1@s60.test'), (d1, 'd1@s60.test'), (oo, 'oo@s60.test'), (ar, 'ar@s60.test'), (q2, 'q2@s60.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville60',  'Testville 60',  24.53, 54.43, tz_day, '{"events": {"enabled": true}}'),
    ('testville60b', 'Testville 60b', 24.53, 54.43, tz_day, '{"events": {"enabled": true}}'),
    ('testville60q', 'Testville 60q', 24.53, 54.43, tz_q, '{"events": {"enabled": true}}'),
    ('testville60d', 'Testville 60d', 24.53, 54.43, 'Asia/Dubai', '{"events": {"enabled": false}}');
  insert into jc_villages (community_id, key, name_en) values ('testville60', 'north', 'North'),
    ('testville60b', 'north', 'North'), ('testville60q', 'north', 'North'), ('testville60d', 'north', 'North');
  insert into jc_accounts (user_id, community_id) values (oa, 'testville60'), (ca, 'testville60'), (r1, 'testville60'),
    (rk, 'testville60'), (r2, 'testville60'), (r3, 'testville60'), (nd, 'testville60'), (oo, 'testville60'),
    (b1, 'testville60b'), (q1, 'testville60q'), (d1, 'testville60d'), (ar, 'testville60'), (q2, 'testville60q');
  insert into jc_module_admins (user_id, community_id, scope) values
    (oa, 'testville60', 'events'), (oo, 'testville60', 'events'), (ca, 'testville60', 'community'),
    (b1, 'testville60b', 'community'), (q2, 'testville60q', 'community');
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60', 'north', 'villa', 'S60-1')
    returning id into h1;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60', 'north', 'villa', 'S60-2')
    returning id into h2;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60', 'north', 'villa', 'S60-3')
    returning id into h3;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60b', 'north', 'villa', 'S60-B')
    returning id into hb;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60d', 'north', 'villa', 'S60-D')
    returning id into hd;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60', 'north', 'villa', 'S60-4')
    returning id into h4;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville60q', 'north', 'villa', 'S60-Q')
    returning id into hq;
  insert into jc_home_members (user_id, community_id, home_id, via) values
    (r1, 'testville60', h1, 'claim'), (rk, 'testville60', h1, 'invite'), (r2, 'testville60', h2, 'claim'),
    (nd, 'testville60', h3, 'claim'), (b1, 'testville60b', hb, 'claim'), (d1, 'testville60d', hd, 'claim'),
    (ar, 'testville60', h4, 'claim'), (q2, 'testville60q', hq, 'claim');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select u, c, 'https://fcm.googleapis.com/fcm/send/s60-' || substr(u::text, 33), pk, au, 'en'
    from (values (oa, 'testville60'), (ca, 'testville60'), (r1, 'testville60'), (rk, 'testville60'),
                 (r2, 'testville60'), (r3, 'testville60'), (oo, 'testville60'), (b1, 'testville60b'),
                 (q1, 'testville60q'), (d1, 'testville60d'), (ar, 'testville60'), (q2, 'testville60q')) d(u, c);
  insert into jc_push_prefs (user_id, kinds) values
    (oa, array['event_todo']), (ca, array['event_todo']), (r1, allk), (rk, '{}'), (r2, allk),
    (r3, array['event_open', 'event_changed', 'event_todo']), (nd, allk), (b1, allk || array['event_todo']),
    (q1, array['event_open']), (d1, allk), (oo, '{}'), (ar, array['event_changed', 'event_starting']),
    (q2, allk || array['event_todo']);

  -- ================= row 7 (part): privileges, triggers, job =================
  foreach s in array array['jc_private.push_due_at(text, timestamptz)', 'jc_private.push_fail(text, text, uuid, text, text)',
                           'jc_private.push_events_trg()', 'jc_private.push_notices_trg()', 'jc_private.push_starting_scan()'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('authenticated', s, 'execute')
       or has_function_privilege('service_role', s, 'execute') then raise exception 'FAIL E80 % callable by an API role', s; end if;
  end loop;
  if (select array_agg(c.relname || '.' || t.tgname order by c.relname, t.tgname) from pg_trigger t
        join pg_class c on c.oid = t.tgrelid join pg_namespace ns on ns.oid = c.relnamespace
       where not t.tgisinternal and ns.nspname = 'public'
         and t.tgname <> 'jc_digest_prefs_code_clear' /* DIG-b3, absent after its undo; not a push (s92) */
         and t.tgname not in ('jc_home_invites_let_go', 'jc_home_members_joined') /* SMF, absent after its undo; not pushes (s94) */
         and t.tgname <> 'jc_cat_howto_add' /* CHT, absent after its undo; not a push (s102) */
         and t.tgname not like '%\_runs\_commons' /* RMV, absent after its undo; not pushes (s95) */)
     is distinct from array['jc_admin_grants.jc_admin_grants_push', 'jc_admin_notices.jc_admin_notices_push', 'jc_admin_notices.jc_admin_notices_push_admins',   -- NTF-c: + a role given, new notices
                            'jc_bookings.jc_bookings_push', 'jc_cat_incidents.jc_cat_incidents_push', 'jc_cat_visits.jc_cat_visits_push' /* CVP */, 'jc_digest_prefs.jc_digest_prefs_day' /* DIG-a4 */, 'jc_events.jc_events_digest_opened' /* DIG-a2 */, 'jc_events.jc_events_inb_time', 'jc_events.jc_events_push',
                            /* === FBR === */ 'jc_feedback.jc_feedback_contact_gone',   /* === end FBR === */
                            'jc_home_members.jc_home_members_parcels',   -- PN: an emptied home keeps no parcel alerts
                            'jc_home_members.jc_home_members_push', 'jc_home_members.jc_home_members_push_left',   -- NTF-c
                            'jc_market_loans.jc_market_loans_push_answer', 'jc_market_loans.jc_market_loans_push_ask',   -- NTF-b
                            'jc_market_reports.jc_market_reports_push', 'jc_module_admins.jc_module_admins_push',   -- NTF-c
                            'jc_parcel_alerts.jc_parcel_alerts_sender_gone',   -- PN: the number goes when its sender's account does
                            'jc_pet_sightings.jc_pet_sightings_push', 'jc_pets.jc_pets_inb_found', 'jc_pets.jc_pets_push',
                            'jc_stray_reports.jc_stray_reports_push'] then   -- INB: + the two item-version triggers (BEFORE UPDATE); NTF-a: + bookings, pets, sightings
    raise exception 'FAIL E81 user triggers in public (the listed ones only, none on jc_event_entries): %',
      (select array_agg(c.relname || '.' || t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid
         join pg_namespace ns on ns.oid = c.relnamespace where not t.tgisinternal and ns.nspname = 'public');
  end if;
  if not exists (select 1 from cron.job where jobname = 'jc-push-starting' and schedule = '0 * * * *' and active
                    and command = 'select jc_private.push_starting_scan()') then
    raise exception 'FAIL E82 cron job jc-push-starting'; end if;
  k := k + 3;

  -- ================= row 5: the due-time rule at fixed times (Asia/Dubai = UTC+4) =================
  if jc_private.push_due_at('testville60d', '2026-12-20 17:55+00') <> '2026-12-20 17:55+00'::timestamptz then
    raise exception 'FAIL E50 21:55 moved'; end if;
  if jc_private.push_due_at('testville60d', '2026-12-20 18:00+00') <> '2026-12-21 03:00+00'::timestamptz then
    raise exception 'FAIL E51 22:00 → 07:00 next morning: %', jc_private.push_due_at('testville60d', '2026-12-20 18:00+00'); end if;
  if jc_private.push_due_at('testville60d', '2026-12-20 19:30+00') <> '2026-12-21 03:00+00'::timestamptz then
    raise exception 'FAIL E52 23:30 → 07:00 next morning'; end if;
  if jc_private.push_due_at('testville60d', '2026-12-20 02:59+00') <> '2026-12-20 03:00+00'::timestamptz then
    raise exception 'FAIL E53 06:59 → 07:00 same morning'; end if;
  if jc_private.push_due_at('testville60d', '2026-12-20 03:00+00') <> '2026-12-20 03:00+00'::timestamptz then
    raise exception 'FAIL E54 07:00 moved'; end if;
  k := k + 5;

  -- ================= row 1: event_open =================
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-a', 'Open me', 'draft', false, '{"fields": {}}', now() + interval '3 days') returning id into evA;
  insert into jc_events (community_id, slug, title_en, status, signups_open, coming_soon, payload_schema, starts_at) values
    ('testville60', 's60-cs', 'Soon', 'live', false, true, '{"fields": {}}', now() + interval '3 days') returning id into evCS;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-d', 'Draft', 'draft', false, '{"fields": {}}', now() + interval '3 days') returning id into evD;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60d', 's60-off', 'Off', 'live', false, '{"fields": {}}', now() + interval '3 days') returning id into evOff;

  execute 'set local role authenticated';
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_save(evD, '{"title_en": "Draft renamed", "starts_at": "2031-01-01T10:00:00Z"}');
  execute 'reset role';
  if exists (select 1 from jc_push_queue where community_id like 'testville60%') then
    raise exception 'FAIL E01 a draft save queued a push'; end if;

  execute 'set local role authenticated';
  perform jc_admin_event_publish(evA);
  execute 'reset role';
  who := pg_temp.s60_who('event_open', evA::text);
  if who is distinct from (select array_agg(u order by u) from unnest(array[r1, r2, r3]) u) then
    raise exception 'FAIL E02 publish → event_open for r1, r2, r3 only (kind on + device, this community): %', who; end if;
  if exists (select 1 from jc_push_queue where kind = 'event_open' and ref = evA::text
               and (not_before <> now() + interval '5 minutes' or expires_at <> now() + interval '24 hours'
                    or n <> 1 or community_id <> 'testville60')) then
    raise exception 'FAIL E03 event_open due +5 min, expires +24 h (start is 3 days away)'; end if;

  execute 'set local role authenticated';
  perform jc_admin_event_signups(evA, false);
  execute 'reset role';
  if (select count(*) from jc_push_queue where community_id like 'testville60%') <> 3
     or exists (select 1 from jc_push_queue where community_id like 'testville60%' and n <> 1) then
    raise exception 'FAIL E04 closing sign-ups queued something'; end if;
  execute 'set local role authenticated';
  perform jc_admin_event_signups(evA, true);
  execute 'reset role';
  if (select count(*) from jc_push_queue where kind = 'event_open' and ref = evA::text) <> 3
     or exists (select 1 from jc_push_queue where kind = 'event_open' and ref = evA::text and n <> 2) then
    raise exception 'FAIL E05 reopening while unsent keeps one row each (n = 2)'; end if;
  -- r1's push delivered; close + reopen: nothing new for r1, r2's unsent row coalesces
  update jc_push_queue set claimed_at = now(), sent_at = now(), error = null
   where kind = 'event_open' and ref = evA::text and user_id = r1;
  execute 'set local role authenticated';
  perform jc_admin_event_signups(evA, false);
  perform jc_admin_event_signups(evA, true);
  execute 'reset role';
  if (select count(*) from jc_push_queue where kind = 'event_open' and ref = evA::text and user_id = r1) <> 1 then
    raise exception 'FAIL E06 once per event per person (delivered → not queued again)'; end if;
  if (select n from jc_push_queue where kind = 'event_open' and ref = evA::text and user_id = r2 and sent_at is null) <> 3 then
    raise exception 'FAIL E07 r2 coalesced to n = 3'; end if;

  execute 'set local role authenticated';
  perform jc_admin_event_signups(evCS, true);     -- a Coming Soon event opened
  execute 'reset role';
  if pg_temp.s60_who('event_open', evCS::text) is distinct from (select array_agg(u order by u) from unnest(array[r1, r2, r3]) u) then
    raise exception 'FAIL E08 coming soon opened: %', pg_temp.s60_who('event_open', evCS::text); end if;

  update jc_events set signups_open = true where id = evOff;   -- Events off in testville60d
  if exists (select 1 from jc_push_queue where community_id = 'testville60d') then
    raise exception 'FAIL E09 Events-off community queued a push'; end if;
  if exists (select 1 from jc_push_queue where user_id in (b1, q1, d1, nd, rk, oa, ca, oo) and kind = 'event_open') then
    raise exception 'FAIL E10 event_open for another community / no device / kind off'; end if;
  k := k + 10;

  -- ================= row 2: event_changed =================
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-b', 'Changing', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into evB;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60b', 's60-bb', 'Elsewhere', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into evBb;
  insert into jc_event_entries (event_id, community_id, home_id, status) values
    (evB, 'testville60', h1, 'in'), (evB, 'testville60', h2, 'withdrawn'), (evB, 'testville60', h3, 'in'),
    (evBb, 'testville60b', hb, 'in');
  insert into jc_event_entries (event_id, community_id, home_id, status, archived_at) values
    (evB, 'testville60', h4, 'in', now());                                          -- archived: ar gets nothing

  execute 'set local role authenticated';
  perform jc_admin_event_save(evB, jsonb_build_object('starts_at', now() + interval '20 hours'));
  execute 'reset role';
  if pg_temp.s60_who('event_changed', evB::text) is distinct from array[r1] then
    raise exception 'FAIL E20 time change → r1 only (not archived ar, withdrawn r2, kind-off rk, no-device nd, homeless r3, other community b1): %',
      pg_temp.s60_who('event_changed', evB::text); end if;
  if (select not_before from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> now() + interval '10 minutes'
     or (select expires_at from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> now() + interval '20 hours' then
    raise exception 'FAIL E21 due +10 min, expires at the new start (20 h)'; end if;
  execute 'set local role authenticated';
  perform jc_admin_event_save(evB, jsonb_build_object('starts_at', now() + interval '22 hours'));
  perform jc_admin_event_save(evB, jsonb_build_object('starts_at', now() + interval '18 hours'));
  execute 'reset role';
  if (select count(*) from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> 1
     or (select n from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> 3
     or (select expires_at from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> now() + interval '18 hours' then
    raise exception 'FAIL E22 three edits → one row, n = 3, expiry = latest start (18 h): %',
      (select jsonb_agg(to_jsonb(q) - 'user_id') from jc_push_queue q where kind = 'event_changed' and ref = evB::text); end if;
  execute 'set local role authenticated';
  perform jc_admin_event_save(evB, '{"title_en": "Changing (renamed)", "description_en": "New words"}');
  execute 'reset role';
  if (select n from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> 3 then
    raise exception 'FAIL E23 a title / description save counted as a change'; end if;
  execute 'set local role authenticated';
  perform jc_admin_event_save(evB, jsonb_build_object('ends_at', now() + interval '19 hours'));
  execute 'reset role';
  if (select n from jc_push_queue where kind = 'event_changed' and ref = evB::text) <> 4 then
    raise exception 'FAIL E24 an end-time change'; end if;
  update jc_events set starts_at = now() + interval '2 days' where id = evBb;
  if pg_temp.s60_who('event_changed', evBb::text) is distinct from array[b1] then
    raise exception 'FAIL E25 second community: b1 only'; end if;
  if exists (select 1 from jc_push_queue where kind = 'event_changed' and ref = evD::text) then
    raise exception 'FAIL E26 a draft time change queued'; end if;
  -- an earlier start caps the event's unsent event_open rows (r2's row for evA expired at +24 h)
  execute 'set local role authenticated';
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_save(evA, jsonb_build_object('starts_at', now() + interval '2 hours'));
  execute 'reset role';
  if (select expires_at from jc_push_queue where kind = 'event_open' and ref = evA::text and user_id = r2 and sent_at is null)
     <> now() + interval '2 hours' then
    raise exception 'FAIL E27 an earlier start did not cap the unsent event_open row'; end if;
  k := k + 8;

  -- ================= row 3: event_starting =================
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-s', 'Soon starts', 'live', true, '{"fields": {}}', now() + interval '2 hours') returning id into evS;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-s80', 'Too close', 'live', true, '{"fields": {}}', now() + interval '80 minutes') returning id into evS80;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-s160', 'Too far', 'live', true, '{"fields": {}}', now() + interval '170 minutes') returning id into evS160;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-s90', 'Edge', 'live', true, '{"fields": {}}', now() + interval '90 minutes') returning id into evS90;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-s160x', 'Edge out', 'live', true, '{"fields": {}}', now() + interval '160 minutes') returning id into evS160x;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-sd', 'Draft soon', 'draft', false, '{"fields": {}}', now() + interval '2 hours') returning id into evSd;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60b', 's60-sb', 'B soon', 'live', true, '{"fields": {}}', now() + interval '100 minutes') returning id into evSb;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60d', 's60-soff', 'Off soon', 'live', true, '{"fields": {}}', now() + interval '2 hours') returning id into evSoff;
  insert into jc_event_entries (event_id, community_id, home_id, status) values
    (evS, 'testville60', h1, 'in'), (evS, 'testville60', h2, 'withdrawn'), (evS, 'testville60', h3, 'in'),
    (evS80, 'testville60', h1, 'in'), (evS160, 'testville60', h1, 'in'), (evSd, 'testville60', h1, 'in'),
    (evSb, 'testville60b', hb, 'in'), (evSoff, 'testville60d', hd, 'in'), (evS90, 'testville60', h1, 'in'), (evS160x, 'testville60', h1, 'in');
  insert into jc_event_entries (event_id, community_id, home_id, status, archived_at) values
    (evS, 'testville60', h4, 'in', now());
  cnt := jc_private.push_starting_scan();
  if pg_temp.s60_who('event_starting', evS::text) is distinct from array[r1]
     or pg_temp.s60_who('event_starting', evSb::text) is distinct from array[b1]
     or pg_temp.s60_who('event_starting', evS90::text) is distinct from array[r1] then
    raise exception 'FAIL E30 starting: r1 for evS and the 90-minute edge, b1 for evSb (not archived ar)'; end if;
  if exists (select 1 from jc_push_queue where kind = 'event_starting'
               and ref in (evS80::text, evS160::text, evS160x::text, evSd::text, evSoff::text)) then
    raise exception 'FAIL E31 80 / exactly 160 / 170 minutes, a draft or an Events-off community queued'; end if;
  if (select count(*) from jc_push_queue where kind = 'event_starting' and community_id like 'testville60%') <> 3 or cnt <> 3 then
    raise exception 'FAIL E32 exactly three starting rows (scan said %)', cnt; end if;
  if (select expires_at from jc_push_queue where kind = 'event_starting' and ref = evS::text) <> now() + interval '2 hours'
     or (select not_before from jc_push_queue where kind = 'event_starting' and ref = evS::text) <> now() then
    raise exception 'FAIL E33 starting due now, expires at the start'; end if;
  cnt := jc_private.push_starting_scan();
  if cnt <> 0 or (select sum(q.n) from jc_push_queue q where kind = 'event_starting' and community_id like 'testville60%') <> 3 then
    raise exception 'FAIL E34 a rerun changed something (% rows)', cnt; end if;
  update jc_push_queue set claimed_at = now(), sent_at = now(), error = null where kind = 'event_starting' and ref = evS::text;
  cnt := jc_private.push_starting_scan();
  if cnt <> 0 or (select count(*) from jc_push_queue where kind = 'event_starting' and ref = evS::text) <> 1 then
    raise exception 'FAIL E35 a rerun after the push was sent queued again'; end if;
  k := k + 6;

  -- ================= row 4: event_todo =================
  insert into jc_admin_notices (community_id, kind, detail)          -- as the autoclose job writes it
  values ('testville60', 'event_ended', jsonb_build_object('event_id', evB, 'slug', 's60-b', 'title', 'Changing'));
  if pg_temp.s60_who('event_todo', '') is distinct from (select array_agg(u order by u) from unnest(array[oa, ca]) u) then
    raise exception 'FAIL E40 event_todo for the organizers oa + ca only (not r3 without the scope, oo kind off, b1): %',
      pg_temp.s60_who('event_todo', ''); end if;
  if exists (select 1 from jc_push_queue where kind = 'event_todo' and community_id like 'testville60%'
               and (not_before <> now() + interval '10 minutes' or expires_at <> now() + interval '24 hours' or n <> 1)) then
    raise exception 'FAIL E41 event_todo due +10 min, expires +24 h'; end if;
  -- over_cap (household invite over the member limit) is not an Events to-do (Zeeshan 2026-12-16, "drop over_cap")
  perform jc_notice('testville60', 'over_cap', h1, '{"invite_id": "00000000-0000-4000-8000-000000006099"}');
  if exists (select 1 from jc_push_queue where kind = 'event_todo' and community_id = 'testville60' and n <> 1)
     or (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'over_cap') <> 1 then
    raise exception 'FAIL E42 an over_cap notice counted as an organizer to-do (or the notice was lost)'; end if;
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60', 'autoclose_failed', '{"slug": "s60-b"}');
  if exists (select 1 from jc_push_queue where kind = 'event_todo' and community_id = 'testville60' and n <> 2)
     or (select count(*) from jc_push_queue where kind = 'event_todo' and community_id = 'testville60') <> 2 then
    raise exception 'FAIL E42b a second Events notice (autoclose_failed) → n = 2 for oa and ca'; end if;
  perform jc_notice('testville60', 'departure', h2, '{}');
  perform jc_notice('testville60', 'pin_flag', h3, '{}');
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60', 'moderation_spike', '{}');
  if exists (select 1 from jc_push_queue where kind = 'event_todo' and community_id = 'testville60' and n <> 2) then
    raise exception 'FAIL E43 departure / pin_flag / moderation_spike counted'; end if;
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60b', 'autoclose_failed', '{"slug": "s60-bb"}');
  if pg_temp.s60_who('event_todo', '') is distinct from (select array_agg(u order by u) from unnest(array[oa, ca, b1]) u)
     or (select community_id from jc_push_queue where user_id = b1 and kind = 'event_todo') <> 'testville60b'
     or (select n from jc_push_queue where user_id = b1 and kind = 'event_todo') <> 1 then
    raise exception 'FAIL E44 second community autoclose_failed → b1 only, n = 1'; end if;
  perform jc_notice('testville60', 'over_cap', h1, '{"invite_id": "00000000-0000-4000-8000-000000006098"}');
  if exists (select 1 from jc_push_queue where kind = 'event_todo' and community_id = 'testville60' and n <> 2) then
    raise exception 'FAIL E45 a later over_cap pushed'; end if;
  k := k + 7;

  -- ================= row 5 (trigger level): quiet hours in testville60q =================
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60q', 's60-q', 'Night', 'live', false, '{"fields": {}}', now() + interval '3 days') returning id into evQ;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60q', 's60-q2', 'Too soon', 'live', false, '{"fields": {}}', now() + interval '1 hour') returning id into evQ2;
  update jc_events set signups_open = true where id in (evQ, evQ2);
  x := (((now() at time zone tz_q)::date + 1) + time '07:00') at time zone tz_q;
  if (select not_before from jc_push_queue where user_id = q1 and kind = 'event_open' and ref = evQ::text) is distinct from x then
    raise exception 'FAIL E55 23:xx local → 07:00 next morning local (% vs %)',
      (select not_before from jc_push_queue where user_id = q1 and ref = evQ::text), x; end if;
  if exists (select 1 from jc_push_queue where ref = evQ2::text) then
    raise exception 'FAIL E56 an event starting before 07:00 queued a push it could never send'; end if;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60q', 's60-q3', 'Night change', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into evQ3;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60q', 's60-q4', 'Night soon', 'live', true, '{"fields": {}}', now() + interval '3 hours') returning id into evQ4;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60q', 's60-q5', 'Night start', 'live', true, '{"fields": {}}', now() + interval '2 hours') returning id into evQ5;
  insert into jc_event_entries (event_id, community_id, home_id, status) values
    (evQ3, 'testville60q', hq, 'in'), (evQ4, 'testville60q', hq, 'in'), (evQ5, 'testville60q', hq, 'in');
  update jc_events set starts_at = now() + interval '2 days' where id = evQ3;
  update jc_events set starts_at = now() + interval '50 minutes' where id = evQ4;     -- "01:00 event changed at 23:00"
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60q', 'event_ended', '{"slug": "s60-q3"}');
  perform jc_private.push_starting_scan();
  if (select not_before from jc_push_queue where user_id = q2 and kind = 'event_changed' and ref = evQ3::text) is distinct from x
     or (select not_before from jc_push_queue where user_id = q2 and kind = 'event_todo') is distinct from x then
    raise exception 'FAIL E57 event_changed / event_todo at night → 07:00 next morning'; end if;
  if exists (select 1 from jc_push_queue where ref in (evQ4::text, evQ5::text)) then
    raise exception 'FAIL E58 a change or a starting push due after the event starts was queued'; end if;
  k := k + 4;

  -- ================= row 6b: community-wide news never pushed =================
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-an', 'Announce me', 'draft', false, '{"fields": {}}', now() + interval '3 days') returning id into evAn;
  select count(*), sum(q.n) into cnt, tot from jc_push_queue q where community_id like 'testville60%';
  execute 'set local role authenticated';
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_announce(evAn);
  perform jc_admin_event_save(evA, '{"title_en": "Open me (new name)", "description_en": "Words", "look": "gathering"}');
  execute 'reset role';
  if (select count(*) from jc_push_queue q where community_id like 'testville60%') <> cnt
     or (select sum(q.n) from jc_push_queue q where community_id like 'testville60%') <> tot then
    raise exception 'FAIL E70 an announcement or a text / looks save queued a push'; end if;
  k := k + 1;

  -- ================= row 6: a failing enqueue never blocks the organizer =================
  delete from jc_push_queue where community_id like 'testville60%';
  alter table jc_push_queue add constraint s60_refuse check (kind = 'test') not valid;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-f', 'Fails', 'draft', false, '{"fields": {}}', now() + interval '3 days') returning id into evF;
  execute 'set local role authenticated';
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_publish(evF);
  execute 'reset role';
  if (select status from jc_events where id = evF) <> 'live' or not (select signups_open from jc_events where id = evF) then
    raise exception 'FAIL E60 publish blocked by a failing enqueue'; end if;
  if (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed' and resolved_at is null) <> 1
     or (select detail from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed')
        is distinct from jsonb_build_object('kind', 'event_open', 'event_id', evF, 'title', 'Fails', 'error', '23514') then
    raise exception 'FAIL E61 one push_failed notice (kind, event, title, code only): %',
      (select jsonb_agg(detail) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed'); end if;
  execute 'set local role authenticated';
  perform jc_admin_event_signups(evF, false);
  perform jc_admin_event_signups(evF, true);
  perform jc_admin_event_save(evB, jsonb_build_object('starts_at', now() + interval '30 hours', 'ends_at', now() + interval '31 hours'));
  execute 'reset role';
  if not (select signups_open from jc_events where id = evF)
     or (select starts_at from jc_events where id = evB) <> now() + interval '30 hours' then
    raise exception 'FAIL E62 sign-ups / time change blocked'; end if;
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60', 'autoclose_failed', '{"slug": "s60-f"}')
    returning id into nf;
  if not exists (select 1 from jc_admin_notices where id = nf) then raise exception 'FAIL E63 notice insert blocked'; end if;
  if exists (select 1 from jc_push_queue where community_id like 'testville60%') then
    raise exception 'FAIL E64 something was queued while the queue refuses rows'; end if;
  if (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed') <> 1
     or (select detail ->> 'kind' from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed') <> 'event_todo'
     or exists (select 1 from jc_admin_notices where kind = 'push_failed' and community_id = 'testville60'
                  and (exists (select 1 from jsonb_object_keys(detail) j where j not in ('kind', 'event_id', 'title', 'error'))
                       or detail ->> 'error' !~ '^[0-9A-Z]{5}$')) then
    raise exception 'FAIL E65 repeat failures refresh the one notice, codes only'; end if;
  -- each community's admin sees only its own
  execute 'set local role authenticated';
  perform pg_temp.s60_as(ca);
  v := jc_admin_notices_list();
  if not exists (select 1 from jsonb_array_elements(v) e where e ->> 'kind' = 'push_failed') then
    raise exception 'FAIL E66 testville60 admin does not see push_failed'; end if;
  perform pg_temp.s60_as(b1);
  v := jc_admin_notices_list();
  if exists (select 1 from jsonb_array_elements(v) e where e ->> 'kind' = 'push_failed') then
    raise exception 'FAIL E67 testville60b admin sees testville60''s push_failed'; end if;
  execute 'reset role';
  select id into nf from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed';
  execute 'set local role authenticated';
  perform pg_temp.s60_as(ca);
  perform jc_admin_notice_resolve(nf);
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_signups(evF, false);
  perform jc_admin_event_signups(evF, true);
  execute 'reset role';
  if (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed') <> 2
     or (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed' and resolved_at is null) <> 1 then
    raise exception 'FAIL E68 after resolve, the next failure is a new notice'; end if;
  -- even the notice can't be written: the save still goes through, nothing written, nothing raised
  alter table jc_admin_notices add constraint s60_nonotice check (kind <> 'push_failed') not valid;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville60', 's60-f2', 'Fails twice', 'draft', false, '{"fields": {}}', now() + interval '3 days') returning id into evF2;
  select count(*) into cnt from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed';
  execute 'set local role authenticated';
  perform pg_temp.s60_as(oa);
  perform jc_admin_event_publish(evF2);
  perform jc_admin_event_save(evF2, jsonb_build_object('starts_at', now() + interval '4 days'));
  execute 'reset role';
  if (select status from jc_events where id = evF2) <> 'live'
     or (select starts_at from jc_events where id = evF2) <> now() + interval '4 days'
     or (select count(*) from jc_admin_notices where community_id = 'testville60' and kind = 'push_failed') <> cnt then
    raise exception 'FAIL E68b with the notice refused too, the organizer was blocked or a notice slipped in'; end if;
  alter table jc_admin_notices drop constraint s60_nonotice;
  alter table jc_push_queue drop constraint s60_refuse;
  insert into jc_admin_notices (community_id, kind, detail) values ('testville60', 'push_failed', '{"kind": "event_open"}');
  if exists (select 1 from jc_push_queue where community_id like 'testville60%') then
    raise exception 'FAIL E69 a push_failed notice queued a push'; end if;
  delete from jc_admin_notices where community_id like 'testville60%' and kind = 'push_failed';
  k := k + 11;

  -- ================= row 12: rollback statements run cleanly and stop the queuing =================
  begin
    perform cron.unschedule('jc-push-starting');
    drop trigger jc_events_push on public.jc_events;
    drop trigger jc_admin_notices_push on public.jc_admin_notices;
    drop function jc_private.push_events_trg(), jc_private.push_notices_trg(), jc_private.push_starting_scan(),
      jc_private.push_fail(text, text, uuid, text, text), jc_private.push_due_at(text, timestamptz);
    alter table public.jc_admin_notices drop constraint jc_admin_notices_kind_check;
    alter table public.jc_admin_notices add constraint jc_admin_notices_kind_check check
      (kind = any (array['departure', 'over_cap', 'pin_flag', 'event_ended', 'autoclose_failed', 'moderation_spike']));
    update jc_events set starts_at = now() + interval '40 hours', ends_at = now() + interval '41 hours' where id = evB;
    update jc_events set signups_open = false where id = evA;
    update jc_events set signups_open = true where id = evA;
    insert into jc_admin_notices (community_id, kind, detail) values ('testville60', 'event_ended', '{}');
    if exists (select 1 from jc_push_queue where community_id like 'testville60%') then
      raise exception 'FAIL E90 queued after the rollback statements'; end if;
    if exists (select 1 from cron.job where jobname = 'jc-push-starting') then raise exception 'FAIL E91 job left'; end if;
    raise exception 's60_rollback_ok';
  exception when others then
    if sqlerrm <> 's60_rollback_ok' then raise exception 'FAIL E92 rollback: %', sqlerrm; end if;
  end;
  if not exists (select 1 from cron.job where jobname = 'jc-push-starting')
     or not exists (select 1 from pg_trigger where tgname = 'jc_events_push') then
    raise exception 'FAIL E92b the rollback test did not undo itself'; end if;
  k := k + 3;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville60%';

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's60_event_pushes: % checks passed', k;
end
$t$;
