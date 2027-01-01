-- s83 — NTF-c: Your home, Cats and Organizer Tools push kinds (contract docs/plans/NTF-c-contract.md rows 1–6, 9–12).
--   privileges, job P80–P83 · row 1 P01–P29 · row 2 P30–P39 · row 3 P40–P45 · row 4 P50–P62 · row 5 P63–P72 · row 6 P73–P76 ·
--   row 9 V01–V12 · row 11 P84–P93 · row 12 P88–P89
-- Migration: 20261228150000_ntfc_cats_home_admin_push.sql. Own communities (testville84*), never a real community.
-- Row 11 for people who chose BEFORE the migration: probes/ntfc_prefs_before.sql + _after.sql.
-- Inside one transaction now() never moves: testville84 sits at 09:xx local (when vet dates go), testville84t at 10:xx,
-- testville84q at 23:xx (quiet hours), testville84b is another community, testville84o has Cats, Marketplace and Borrow off.
-- Everyone has all eight switched on in the table, whatever their role: only the role check keeps a resident's phone quiet.

do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000008401';  -- community admin, home 1
  a2 uuid := '00000000-0000-4000-8000-000000008402';  -- a second community admin, home 2
  co uuid := '00000000-0000-4000-8000-000000008403';  -- Cats coordinator
  vl uuid := '00000000-0000-4000-8000-000000008404';  -- volunteer, lead of station 1
  vf uuid := '00000000-0000-4000-8000-000000008405';  -- volunteer, feeder there
  vb uuid := '00000000-0000-4000-8000-000000008406';  -- volunteer, backup there
  vo uuid := '00000000-0000-4000-8000-000000008407';  -- volunteer on no station
  rs uuid := '00000000-0000-4000-8000-000000008408';  -- resident, home 3
  hm uuid := '00000000-0000-4000-8000-000000008409';  -- lives with rs
  pa uuid := '00000000-0000-4000-8000-00000000840a';  -- Pets organizer
  ko uuid := '00000000-0000-4000-8000-00000000840b';  -- community admin, lives with rs; the eight off
  nd uuid := '00000000-0000-4000-8000-00000000840c';  -- community admin, lives with a2; NO device
  jn uuid := '00000000-0000-4000-8000-00000000840d';  -- no home yet
  x1 uuid := '00000000-0000-4000-8000-00000000840e';  -- testville84b: community admin
  o1 uuid := '00000000-0000-4000-8000-00000000840f';  -- testville84o: community admin
  q1 uuid := '00000000-0000-4000-8000-000000008410';  -- testville84q: community admin
  t1 uuid := '00000000-0000-4000-8000-000000008411';  -- testville84t: community admin
  everyone uuid[];
  eight text[] := array['home_member', 'cat_report', 'cat_vet_due', 'cat_incident', 'admin_pin', 'admin_left', 'admin_reports', 'admin_moderation'];
  cats3 text[] := array['cat_report', 'cat_vet_due', 'cat_incident'];
  pk text := repeat('Bx_-', 21) || 'Bx1';
  au text := repeat('Ab-_', 5) || 'Zz';
  h int; off int; tz9 text; tz10 text; tzq text; day date; seven timestamptz;
  h1 uuid; h2 uuid; h3 uuid; h4 uuid; ar uuid; s1 uuid; s2 uuid; c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid; w1 uuid; w2 uuid;
  a uuid; b uuid; v jsonb; s text; msg text; k int := 0; i int; r record;
begin
  execute $f$create function pg_temp.s83_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s83_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- run one statement as a person, through the app's own functions
  execute $f$create function pg_temp.s83_do(u uuid, q text) returns text language plpgsql as
    $b$ declare e text; begin
      perform pg_temp.s83_as(u); execute 'set local role authenticated';
      e := pg_temp.s83_err(q);
      execute 'reset role'; perform pg_temp.s83_as(null); return e; end $b$$f$;
  -- who is waiting for this kind
  execute $f$create function pg_temp.s83_who(p_kind text) returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue where kind = p_kind and sent_at is null $b$$f$;
  -- make a kind's unsent rows due, claim, say why one person's newest row was closed (null = handed to the sender)
  execute $f$create function pg_temp.s83_claim(p_user uuid, p_kind text) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = p_kind and sent_at is null;
      perform set_config('s83.claim', jc_push_claim(100)::text, true);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = p_kind order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e;
    end $b$$f$;
  -- the item handed to the sender for a queue row of this person
  execute $f$create function pg_temp.s83_item(p_user uuid, p_kind text) returns jsonb language sql as
    $b$ select i - 'id' from jsonb_array_elements(current_setting('s83.claim')::jsonb) p, jsonb_array_elements(p -> 'items') i
         where (i ->> 'id')::bigint = (select max(id) from jc_push_queue where user_id = p_user and kind = p_kind) $b$$f$;
  -- a vet visit in the table: cats, day, what, vaccine, next date, logged when
  execute $f$create function pg_temp.s83_vet(p_cats uuid[], p_on date, p_done text[], p_vac text, p_name text, p_due date, p_logged timestamptz)
    returns uuid language plpgsql as
    $b$ declare w uuid; begin
      insert into jc_cat_vet_visits (community_id, visited_on, done, vaccine, vaccine_name, next_due, logged_at)
      select community_id, p_on, p_done, p_vac, p_name, p_due, p_logged from jc_cats where id = p_cats[1] returning id into w;
      insert into jc_cat_vet_cats (visit_id, cat_id) select w, unnest(p_cats);
      return w; end $b$$f$;
  -- a listing of p_who, old enough to report
  execute $f$create function pg_temp.s83_put(p_who uuid, p_kind text) returns uuid language plpgsql as
    $b$ declare l uuid := gen_random_uuid(); begin
      insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, price_aed, contact, expires_at, lending_until, created_at)
      select l, m.community_id, p_who, m.home_id, p_kind, 'other', 'Lamp', case when p_kind = 'sale' then 10 end, '+971509998877',
             case when p_kind <> 'borrow' then now() + interval '60 days' end, case when p_kind = 'borrow' then now() + interval '3 months' end, now() - interval '2 days'
        from jc_home_members m where m.user_id = p_who;
      return l; end $b$$f$;
  execute 'grant execute on function pg_temp.s83_as(uuid), pg_temp.s83_err(text) to authenticated';

  -- ---------- clocks ----------
  h := extract(hour from now() at time zone 'UTC')::int;
  off := 9 - h; if off < -12 then off := off + 24; end if;
  tz9 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 10 - h; if off < -12 then off := off + 24; end if;
  tz10 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 23 - h; if off > 14 then off := off - 24; end if;
  tzq := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  day := (now() at time zone tz9)::date;
  seven := (((now() at time zone tzq)::date + 1) + time '07:00') at time zone tzq;

  -- ---------- fixtures ----------
  everyone := array[ca, a2, co, vl, vf, vb, vo, rs, hm, pa, ko, nd, jn, x1, o1, q1, t1];
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s83.test' from unnest(everyone) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select c0, c0, 24.53, 54.43, z, (select jsonb_object_agg(m, jsonb_build_object('enabled', c0 <> 'testville84o'))
                                      from unnest(array['cats', 'marketplace', 'borrow', 'pets']) m)
    from (values ('testville84', tz9), ('testville84b', tz9), ('testville84o', tz9), ('testville84q', tzq), ('testville84t', tz10)) x(c0, z);
  insert into jc_villages (community_id, key, name_en) select id, 'north', 'North' from jc_communities where id like 'testville84%';
  insert into jc_accounts (user_id, community_id, display_name)
  select x, case x when x1 then 'testville84b' when o1 then 'testville84o' when q1 then 'testville84q' when t1 then 'testville84t' else 'testville84' end, 'Person'
    from unnest(everyone) x;
  insert into jc_homes (community_id, village_key, home_type, number_raw)
  select 'testville84', 'north', 'villa', 'S83-' || n from generate_series(1, 4) n
  union all select 'testville84' || z, 'north', 'villa', 'S83-1' from unnest(array['b', 'o', 'q', 't']) z;
  select id into h1 from jc_homes where community_id = 'testville84' and number_raw = 'S83-1';
  select id into h2 from jc_homes where community_id = 'testville84' and number_raw = 'S83-2';
  select id into h3 from jc_homes where community_id = 'testville84' and number_raw = 'S83-3';
  select id into h4 from jc_homes where community_id = 'testville84' and number_raw = 'S83-4';
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at)
  select a1.user_id, a1.community_id,
         case when a1.user_id in (rs, hm, ko) then h3 when a1.user_id in (a2, nd) then h2 when a1.user_id in (pa, co) then h4
              when a1.community_id = 'testville84' then h1
              else (select h0.id from jc_homes h0 where h0.community_id = a1.community_id) end, 'claim', now() - interval '30 days'
    from jc_accounts a1 where a1.user_id = any (everyone) and a1.user_id not in (jn, vf, vb, vo);
  insert into jc_module_admins (user_id, community_id, scope, granted_at)
  select x.u, a1.community_id, x.sc, now() - interval '20 days'
    from (values (ca, 'community'), (a2, 'community'), (ko, 'community'), (nd, 'community'), (x1, 'community'), (o1, 'community'),
                 (q1, 'community'), (t1, 'community'), (co, 'cats'), (vl, 'cats_vol'), (vf, 'cats_vol'), (vb, 'cats_vol'),
                 (vo, 'cats_vol'), (pa, 'pets')) x(u, sc) join jc_accounts a1 on a1.user_id = x.u;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select user_id, community_id, 'https://fcm.googleapis.com/fcm/send/s83-' || right(user_id::text, 2), pk, au, 'en'
    from jc_accounts where user_id = any (everyone) and user_id <> nd;
  insert into jc_push_prefs (user_id, kinds) select x, case when x = ko then array['event_open'] else array['event_open'] || eight end from unnest(everyone) x;
  insert into jc_cat_areas (community_id, name) values ('testville84', 'Souk') returning id into ar;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville84', 1, ar, 24.53, 54.43) returning id into s1;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville84', 2, ar, 24.53, 54.44) returning id into s2;
  insert into jc_cat_station_people (station_id, user_id, role, assigned_at)
  values (s1, vl, 'lead', now() - interval '10 days'), (s1, vf, 'feeder', now() - interval '10 days'), (s1, vb, 'backup', now() - interval '10 days');
  insert into jc_cats (community_id, num, name, station_id) values ('testville84', 1, 'Caramel', s1) returning id into c1;
  insert into jc_cats (community_id, num, name, station_id) values ('testville84', 2, 'Gwen', s1) returning id into c2;
  insert into jc_cats (community_id, num, name, station_id) values ('testville84', 3, 'Pepper', s2) returning id into c3;   -- a station nobody is on
  insert into jc_cats (community_id, num, name) values ('testville84', 4, 'Nomad') returning id into c4;                       -- no station
  insert into jc_cats (community_id, num, name, station_id) values ('testville84', 5, 'Double', s1) returning id into c5;
  delete from jc_push_queue where community_id like 'testville84%';

  -- ================= privileges, job =================
  foreach s in array array['push_role_covers(text, text)', 'push_roles(uuid, text)', 'push_has_role(uuid, text, text)', 'push_section_on(jsonb, text, text)',
      'cat_on_station(uuid, uuid)', 'cat_vet_dates(text, uuid)', 'push_vet_cats(uuid, text)', 'push_still_true(text, uuid, text, timestamptz)',
      'push_fan(text, text, uuid[], uuid[], interval, interval, timestamptz)', 'push_members_trg()', 'push_cats_trg()',
      'push_admin_notices_trg()', 'push_reports_trg()', 'push_role_trg()', 'push_vet_scan()'] loop
    if has_function_privilege('anon', 'jc_private.' || s, 'execute') or has_function_privilege('authenticated', 'jc_private.' || s, 'execute')
       or has_function_privilege('service_role', 'jc_private.' || s, 'execute') then raise exception 'FAIL P80 % callable by an API role', s; end if;
    k := k + 1;
  end loop;
  if not exists (select 1 from cron.job where jobname = 'jc-push-cats' and schedule = '*/15 * * * *' and active
                    and command = 'select jc_private.push_vet_scan()') then raise exception 'FAIL P81 cron job jc-push-cats'; end if;
  if (select array_agg(kind order by sort) from jc_push_kinds where sort between 70 and 93 and kind <> 'cat_problem' /* CVP, s104 */) is distinct from eight
     or (select array_agg(kind order by sort) from jc_push_kinds where scope = 'cats_vol') is distinct from cats3
     or (select array_agg(kind order by sort) from jc_push_kinds where scope = 'community' and sort < 94) is distinct from eight[5:8]
     or exists (select 1 from jc_push_kinds where kind = any (eight) and has_ref) then raise exception 'FAIL P82 the eight kinds'; end if;
  k := k + 2;

  -- ================= row 1: who gets what, when =================
  -- your home: an invite accepted → whoever lives there, the inviter too, not the joiner; two who join in 5 minutes are one
  perform pg_temp.s83_as(rs); execute 'set local role authenticated'; s := jc_invite_create() ->> 'token'; execute 'reset role';
  msg := pg_temp.s83_do(jn, format('select jc_invite_accept(%L)', s));
  if msg is not null or pg_temp.s83_who('home_member') is distinct from array[rs, hm] then
    raise exception 'FAIL P01 joined → the others in the home: % %', msg, pg_temp.s83_who('home_member'); end if;
  if exists (select 1 from jc_push_queue where kind = 'home_member' and (ref <> '' or not_before <> now() + interval '5 minutes' or expires_at <> now() + interval '24 hours 5 minutes')) then
    raise exception 'FAIL P02 in 5 minutes, no home named'; end if;
  -- the home is now full (4): vo asks and an admin approves; jn, who joined before, is told as well
  perform pg_temp.s83_as(rs); execute 'set local role authenticated'; s := jc_invite_create() ->> 'token'; execute 'reset role';
  msg := pg_temp.s83_do(vo, format('select jc_invite_accept(%L)', s));
  if msg is not null or exists (select 1 from jc_home_members where user_id = vo) or (select n from jc_push_queue where user_id = rs and kind = 'home_member') <> 1 then
    raise exception 'FAIL P03 waiting for an admin tells the home nothing: %', msg; end if;
  msg := pg_temp.s83_do(ca, format('select jc_admin_invite_decide(%L, true)', (select id from jc_home_invites where requested_by = vo)));
  if msg is not null or pg_temp.s83_who('home_member') is distinct from array[rs, hm, jn] or (select n from jc_push_queue where user_id = rs and kind = 'home_member') <> 2 then
    raise exception 'FAIL P04 approved → the others in the home, as one: % %', msg, pg_temp.s83_who('home_member'); end if;
  delete from jc_home_members where user_id = vo;
  -- claiming an empty home is not joining someone's
  delete from jc_push_queue where community_id = 'testville84';
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville84', 'north', 'villa', 'S83-9');
  insert into jc_home_members (user_id, community_id, home_id, via) select vf, 'testville84', id, 'claim' from jc_homes where number_raw = 'S83-9' and community_id = 'testville84';
  if pg_temp.s83_who('home_member') <> '{}' then raise exception 'FAIL P05 a claim told someone'; end if;
  k := k + 6;

  -- a cat report → coordinator, every volunteer, community admins; not residents, not the Pets organizer, not another community
  msg := pg_temp.s83_do(rs, format('select jc_stray_report_add(%L, %L)', gen_random_uuid(), '{"species":"cat","place":"Behind the souk","note":"Grey cat"}'));
  if msg is not null or pg_temp.s83_who('cat_report') is distinct from array[ca, a2, co, vl, vf, vb, vo] then
    raise exception 'FAIL P06 cat report → the Cats programme: % %', msg, pg_temp.s83_who('cat_report'); end if;
  if exists (select 1 from jc_push_queue where kind = 'cat_report' and (ref <> '' or not_before <> now() + interval '5 minutes')) then raise exception 'FAIL P07 cat report in 5 minutes'; end if;
  delete from jc_push_queue where kind = 'cat_report'; delete from jc_stray_reports where community_id = 'testville84';
  msg := pg_temp.s83_do(vl, format('select jc_stray_report_add(%L, %L)', gen_random_uuid(), '{"species":"cat","place":"Marina"}'));
  if msg is not null or pg_temp.s83_who('cat_report') is distinct from array[ca, a2, co, vf, vb, vo] then
    raise exception 'FAIL P08 not whoever sent the report: % %', msg, pg_temp.s83_who('cat_report'); end if;
  k := k + 3;

  -- a road incident → the programme, not whoever logged it; an old one logged late is silent
  msg := pg_temp.s83_do(vo, format('select jc_cat_incident_add(%L)', jsonb_build_object('happened_at', now() - interval '3 hours', 'lat', 24.53, 'lng', 54.43, 'outcome', 'injured', 'description', 'Grey cat')));
  if msg is not null or pg_temp.s83_who('cat_incident') is distinct from array[ca, a2, co, vl, vf, vb] then
    raise exception 'FAIL P09 incident → the programme: % %', msg, pg_temp.s83_who('cat_incident'); end if;
  if exists (select 1 from jc_push_queue where kind = 'cat_incident' and (ref <> '' or not_before <> now() + interval '5 minutes')) then raise exception 'FAIL P10 incident in 5 minutes'; end if;
  delete from jc_push_queue where kind = 'cat_incident';
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, logged_by) values
    ('testville84', now() - interval '48 hours', 24.53, 54.43, 'killed', 'Old', co);
  if pg_temp.s83_who('cat_incident') <> '{}' then raise exception 'FAIL P11 a 48 h old incident is silent'; end if;
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, logged_by) values
    ('testville84', now() - interval '47 hours 59 minutes', 24.53, 54.43, 'near_miss', 'Recent', co);
  if pg_temp.s83_who('cat_incident') is distinct from array[ca, a2, vl, vf, vb, vo] then raise exception 'FAIL P12 within 48 h'; end if;
  k := k + 4;

  -- vet due, exactly a week before and on the day. c1: station 1 in a week; c3: a station nobody is on; c4: no station
  w1 := pg_temp.s83_vet(array[c1], day - 300, '{vaccination}', 'rabies', null, day + 7, now() - interval '2 days');
  i := jc_private.push_vet_scan();
  if i <> 6 or pg_temp.s83_who('cat_vet_due') is distinct from array[ca, a2, co, vl, vf, vb] then
    raise exception 'FAIL P13 vet due → coordinators, lead, feeder, backup: % %', i, pg_temp.s83_who('cat_vet_due'); end if;
  if exists (select 1 from jc_push_queue where kind = 'cat_vet_due' and (ref <> '' or not_before <> now() or expires_at <> (day + 1)::timestamp at time zone tz9)) then
    raise exception 'FAIL P14 vet due: at once, over at midnight'; end if;
  if pg_temp.s83_claim(co, 'cat_vet_due') is not null
     or pg_temp.s83_item(co, 'cat_vet_due') is distinct from '{"kind":"cat_vet_due","ref":"","n":1,"title_en":null,"title_ar":null,"today":false,"list":true}'::jsonb
     or pg_temp.s83_item(vl, 'cat_vet_due') is distinct from '{"kind":"cat_vet_due","ref":"","n":1,"title_en":null,"title_ar":null,"today":false}'::jsonb || jsonb_build_object('cat', c1) then
    raise exception 'FAIL P15 what the sender gets: % / %', pg_temp.s83_item(co, 'cat_vet_due'), pg_temp.s83_item(vl, 'cat_vet_due'); end if;
  delete from jc_push_queue where kind = 'cat_vet_due';
  w2 := pg_temp.s83_vet(array[c3, c4], day - 90, '{deworming}', null, null, day, now() - interval '2 days');
  perform jc_private.push_vet_scan(); msg := pg_temp.s83_claim(co, 'cat_vet_due');
  if (pg_temp.s83_item(co, 'cat_vet_due') ->> 'today')::boolean is not true or (pg_temp.s83_item(vl, 'cat_vet_due') ->> 'today')::boolean is not false then
    raise exception 'FAIL P16 some today, some in a week → today; a carer hears about their own only'; end if;
  if (select count(*) from jc_push_queue where user_id = co and kind = 'cat_vet_due') <> 1 then raise exception 'FAIL P17 one however many cats'; end if;
  delete from jc_push_queue where kind = 'cat_vet_due';
  delete from jc_cat_vet_visits where id = w1;
  perform jc_private.push_vet_scan();
  if pg_temp.s83_who('cat_vet_due') is distinct from array[ca, a2, co] then raise exception 'FAIL P18 no station, or nobody on it → coordinators only: %', pg_temp.s83_who('cat_vet_due'); end if;
  delete from jc_push_queue where kind = 'cat_vet_due'; delete from jc_cat_vet_visits where id = w2;
  -- the day before, the days between, the day after, overdue: nothing
  foreach i in array array[-30, -1, 1, 2, 6, 8] loop
    w1 := pg_temp.s83_vet(array[c1], day - 300, '{checkup}', null, null, day + i, now() - interval '2 days');
    if jc_private.push_vet_scan() <> 0 then raise exception 'FAIL P19 vet date % days away', i; end if;
    delete from jc_cat_vet_visits where id = w1; k := k + 1;
  end loop;
  -- logged after 09:00 that morning: not told about what they just wrote
  w1 := pg_temp.s83_vet(array[c1], day - 3, '{checkup}', null, null, day + 7, (day + time '09:00') at time zone tz9);
  if jc_private.push_vet_scan() <> 0 then raise exception 'FAIL P20 logged after 09:00'; end if;
  delete from jc_cat_vet_visits where id = w1;
  -- at 10:xx and 23:xx the job does nothing
  insert into jc_cats (community_id, num, name) values ('testville84t', 1, 'Ten') returning id into a; insert into jc_cats (community_id, num, name) values ('testville84q', 1, 'Night') returning id into b;
  perform pg_temp.s83_vet(array[a], day - 300, '{checkup}', null, null, (now() at time zone tz10)::date + 7, now() - interval '2 days');
  perform pg_temp.s83_vet(array[b], day - 300, '{checkup}', null, null, (now() at time zone tzq)::date + 7, now() - interval '2 days');
  if jc_private.push_vet_scan() <> 0 then raise exception 'FAIL P21 only between 09:00 and 10:00'; end if;
  k := k + 8;

  -- a pin flagged → community admins, not whoever set it
  msg := pg_temp.s83_do(ca, 'select jc_home_pin_set(25.9, 55.9)');
  if msg is not null or pg_temp.s83_who('admin_pin') is distinct from array[a2] then raise exception 'FAIL P22 pin far away → admins: % %', msg, pg_temp.s83_who('admin_pin'); end if;
  if exists (select 1 from jc_push_queue where kind = 'admin_pin' and (ref <> '' or not_before <> now() + interval '5 minutes')) then raise exception 'FAIL P23 pin in 5 minutes'; end if;
  msg := pg_temp.s83_do(rs, 'select jc_home_pin_set(24.53, 54.43)');                     -- a good pin
  if msg is not null or (select n from jc_push_queue where user_id = a2 and kind = 'admin_pin') <> 1 then raise exception 'FAIL P24 a good pin says nothing: %', msg; end if;
  msg := pg_temp.s83_do(pa, 'select jc_home_pin_set(24.53, 54.43)');                     -- on top of that home
  if msg is not null or pg_temp.s83_who('admin_pin') is distinct from array[ca, a2] then raise exception 'FAIL P25 a pin on another home''s → admins: %', msg; end if;
  k := k + 4;

  -- someone left → community admins, not the leaver (themselves an admin) nor the admin who removed them, nor the admin removed
  msg := pg_temp.s83_do(a2, 'select jc_home_leave()');
  if msg is not null or pg_temp.s83_who('admin_left') is distinct from array[ca] or exists (select 1 from jc_push_queue where kind = 'admin_left' and (ref <> '' or not_before <> now() + interval '5 minutes')) then
    raise exception 'FAIL P26 left → the other admins: % %', msg, pg_temp.s83_who('admin_left'); end if;
  delete from jc_push_queue where kind = 'admin_left'; update jc_admin_notices set resolved_at = now() where community_id = 'testville84';
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (a2, 'testville84', h2, 'claim', now() - interval '30 days');
  msg := pg_temp.s83_do(ca, format('select jc_admin_member_remove(%L, false)', a2));
  if msg is not null or pg_temp.s83_who('admin_left') <> '{}' then raise exception 'FAIL P27 removed by an admin → neither of the two: % %', msg, pg_temp.s83_who('admin_left'); end if;
  insert into jc_accounts (user_id, community_id, display_name) values (a2, 'testville84', 'Person');   -- RMV: removing took the membership
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (a2, 'testville84', h2, 'claim', now() - interval '30 days');
  insert into jc_module_admins (user_id, community_id, scope, granted_at) values (a2, 'testville84', 'community', now() - interval '20 days');   -- removing took the role
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84';
  msg := pg_temp.s83_do(ca, format('select jc_admin_member_remove(%L, false)', jn));
  if msg is not null or pg_temp.s83_who('admin_left') is distinct from array[a2] then raise exception 'FAIL P28 an admin removes a resident → the other admins: %', pg_temp.s83_who('admin_left'); end if;
  insert into jc_accounts (user_id, community_id, display_name) values (jn, 'testville84', 'Person');   -- RMV
  k := k + 3;

  -- reports spiking: 4 in an hour nothing; the same person again on one listing nothing; the 5th → community admins
  for i in 1 .. 5 loop
    a := pg_temp.s83_put(rs, case when i % 2 = 0 then 'borrow' else 'sale' end);
    msg := pg_temp.s83_do(pa, format('select jc_market_report(%L, %L, null)', a, 'scam'));
    if msg is null and i = 4 then msg := pg_temp.s83_do(pa, format('select jc_market_report(%L, %L, null)', a, 'scam')); end if;
    if msg is not null or pg_temp.s83_who('admin_reports') is distinct from (case when i < 5 then '{}'::uuid[] else array[ca, a2] end) then
      raise exception 'FAIL P29 report %: % %', i, msg, pg_temp.s83_who('admin_reports'); end if;
    k := k + 1;
  end loop;
  if exists (select 1 from jc_push_queue where kind = 'admin_reports' and (ref <> '' or not_before <> now() + interval '5 minutes')) then raise exception 'FAIL P29b in 5 minutes'; end if;
  -- reports are counted one at a time: the lock is held until the save ends, so two at once can't both count 4
  if not exists (select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted and mode = 'ExclusiveLock'
                    and classid::bigint = hashtext('jc_push_reports') & 4294967295 and objid::bigint = hashtext('testville84') & 4294967295) then
    raise exception 'FAIL P29g two reports at once can both miss the 5th'; end if;
  delete from jc_push_queue where kind = 'admin_reports';
  -- 5 over more than an hour; 5 with one already dealt with
  update jc_market_reports set created_at = now() - interval '61 minutes' where id = (select min(id) from jc_market_reports where community_id = 'testville84');
  delete from jc_market_reports where id = (select max(id) from jc_market_reports where community_id = 'testville84');
  msg := pg_temp.s83_do(pa, format('select jc_market_report(%L, %L, null)', a, 'scam'));
  if msg is not null or pg_temp.s83_who('admin_reports') <> '{}' then raise exception 'FAIL P29c spread over more than an hour'; end if;
  update jc_market_reports set created_at = now(), resolved_at = case when created_at < now() then now() end, resolution = case when created_at < now() then 'dismissed' end where community_id = 'testville84';
  delete from jc_market_reports where id = (select max(id) from jc_market_reports where community_id = 'testville84');
  msg := pg_temp.s83_do(pa, format('select jc_market_report(%L, %L, null)', a, 'scam'));
  if msg is not null or pg_temp.s83_who('admin_reports') <> '{}' then raise exception 'FAIL P29d one already dealt with doesn''t count'; end if;
  k := k + 4;

  -- unusual Pets moderation, found by the nightly job → community admins, at once
  insert into jc_admin_log (community_id, action, at) select 'testville84', 'pet_archive', now() - interval '2 hours' from generate_series(1, 9);
  perform jc_moderation_alert();
  if pg_temp.s83_who('admin_moderation') <> '{}' then raise exception 'FAIL P29e 9 pets'; end if;
  insert into jc_admin_log (community_id, action, at) values ('testville84', 'pet_restore', now() - interval '2 hours');
  perform jc_moderation_alert();
  if pg_temp.s83_who('admin_moderation') is distinct from array[ca, a2] or exists (select 1 from jc_push_queue where kind = 'admin_moderation' and (ref <> '' or not_before <> now())) then
    raise exception 'FAIL P29f 10 pets → admins: %', pg_temp.s83_who('admin_moderation'); end if;
  k := k + 2;
  -- the other trigger: 19 sightings hidden or shown again nothing, the 20th → community admins, at once
  delete from jc_push_queue where kind = 'admin_moderation'; delete from jc_admin_log where community_id = 'testville84' and action in ('pet_archive', 'pet_restore');
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  insert into jc_admin_log (community_id, action, at) select 'testville84', case when g % 2 = 0 then 'sighting_hide' else 'sighting_unhide' end, now() - interval '2 hours' from generate_series(1, 19) g;
  perform jc_moderation_alert();
  if pg_temp.s83_who('admin_moderation') <> '{}' then raise exception 'FAIL P29h 19 sightings'; end if;
  insert into jc_admin_log (community_id, action, at) values ('testville84', 'sighting_hide', now() - interval '2 hours');
  perform jc_moderation_alert();
  if pg_temp.s83_who('admin_moderation') is distinct from array[ca, a2] or exists (select 1 from jc_push_queue where kind = 'admin_moderation' and (ref <> '' or not_before <> now())) then
    raise exception 'FAIL P29i 20 sightings → admins: %', pg_temp.s83_who('admin_moderation'); end if;
  delete from jc_admin_log where community_id = 'testville84' and action in ('sighting_hide', 'sighting_unhide');
  k := k + 2;

  -- ================= row 2: only the people entitled =================
  -- at queuing: shown above (the resident, the Pets organizer, testville84b's admin have all eight on and got none).
  if exists (select 1 from jc_push_queue where user_id in (x1, o1, q1, t1)) or exists (
       select 1 from jc_push_queue where user_id in (rs, hm, pa) and kind <> 'home_member') then raise exception 'FAIL P30 someone not entitled was told'; end if;
  -- at sending: the role ended after it was queued
  delete from jc_push_queue where community_id = 'testville84'; delete from jc_stray_reports where community_id = 'testville84';
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  delete from jc_market_reports where community_id = 'testville84'; delete from jc_cat_incidents where community_id = 'testville84';
  delete from jc_admin_log where community_id = 'testville84' and action in ('pet_archive', 'pet_restore');
  insert into jc_stray_reports (id, community_id, reporter, species, place) values (gen_random_uuid(), 'testville84', rs, 'cat', 'Souk');
  delete from jc_module_admins where user_id = vo;
  if pg_temp.s83_claim(vo, 'cat_report') is distinct from 'not_admin' or (select error from jc_push_queue where user_id = vl and kind = 'cat_report') is not null then
    raise exception 'FAIL P31 a volunteer no more'; end if;
  insert into jc_module_admins (user_id, community_id, scope, granted_at) values (vo, 'testville84', 'cats_vol', now() - interval '20 days');
  perform jc_private.push_fan('testville84', x, null, null, interval '0', interval '0') from unnest(array['admin_pin']) x;
  delete from jc_module_admins where user_id = a2;
  if pg_temp.s83_claim(a2, 'admin_pin') is distinct from 'not_admin' then raise exception 'FAIL P32 an admin no more'; end if;
  insert into jc_module_admins (user_id, community_id, scope, granted_at) values (a2, 'testville84', 'community', now() - interval '20 days');
  -- a place on the station ended, or the role was lost and given again later (the old place doesn't come back)
  w1 := pg_temp.s83_vet(array[c1], day - 300, '{vaccination}', 'rabies', null, day, now() - interval '2 days');
  perform jc_private.push_vet_scan();
  delete from jc_cat_station_people where user_id = vb;
  update jc_module_admins set granted_at = now() where user_id = vf;
  if pg_temp.s83_claim(vb, 'cat_vet_due') is distinct from 'over' or pg_temp.s83_claim(vf, 'cat_vet_due') is distinct from 'over'
     or (select error from jc_push_queue where user_id = vl and kind = 'cat_vet_due') is not null then raise exception 'FAIL P33 off the station'; end if;
  insert into jc_cat_station_people (station_id, user_id, role, assigned_at) values (s1, vb, 'backup', now() - interval '10 days');
  update jc_module_admins set granted_at = now() - interval '20 days' where user_id = vf;
  update jc_cat_stations set archived_at = now() where id = s1;
  delete from jc_push_queue where kind = 'cat_vet_due'; perform jc_private.push_vet_scan();
  if pg_temp.s83_who('cat_vet_due') is distinct from array[ca, a2, co] then raise exception 'FAIL P34 an archived station → coordinators only'; end if;
  update jc_cat_stations set archived_at = null where id = s1; delete from jc_push_queue where kind = 'cat_vet_due';
  k := k + 5;
  -- at saving: refused for a role that doesn't allow it, allowed for one that does
  foreach s in array eight[2:8] loop
    foreach a in array array[rs, pa, co, vl, ca] loop
      msg := pg_temp.s83_do(a, format('select jc_push_prefs_set_v2(array[%L], array[%L])', s, s));
      if msg is distinct from (case when a = ca or (a in (co, vl) and s = any (cats3)) then null else 'NOT_ADMIN' end) then
        raise exception 'FAIL P35 % switching on %: %', a, s, msg; end if;
      k := k + 1;
    end loop;
  end loop;
  if pg_temp.s83_do(rs, 'select jc_push_prefs_set_v2(array[''home_member''], array[''home_member''])') is not null then raise exception 'FAIL P36 your home is for everyone'; end if;
  if pg_temp.s83_do(rs, format('select jc_push_prefs_set_v2(array[''event_open''], array[''event_open''] || %L::text[])', eight)) is not null then raise exception 'FAIL P37 switching them off needs no role'; end if;
  update jc_push_prefs set kinds = case when user_id = ko then array['event_open'] else array['event_open'] || eight end where user_id = any (everyone);
  k := k + 2;

  -- ================= row 3: off, no device, section off =================
  if exists (select 1 from jc_push_queue where user_id in (ko, nd)) then raise exception 'FAIL P40 off, or no device'; end if;
  perform jc_private.push_fan('testville84', 'home_member', array[a2, ko, nd], null, interval '0', interval '0');
  if pg_temp.s83_who('home_member') is distinct from array[a2] then raise exception 'FAIL P41 off, or no device'; end if;
  -- switched off, or the device gone, after it was queued
  update jc_push_prefs set kinds = array['event_open'] where user_id = a2;
  if pg_temp.s83_claim(a2, 'home_member') is distinct from 'kind_off' then raise exception 'FAIL P42 switched off since'; end if;
  update jc_push_prefs set kinds = array['event_open'] || eight where user_id = a2;
  -- all three sections off: only the home and Organizer Tools kinds that don't need one
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville84o', 'north', 'villa', 'S83-2') returning id into a;
  foreach s in array eight loop
    i := jc_private.push_fan('testville84o', s, null, null, interval '0', interval '0');
    if i <> (case when s = any (cats3 || 'admin_reports'::text) then 0 else 1 end) then raise exception 'FAIL P43 % with the sections off: %', s, i; end if;
    k := k + 1;
  end loop;
  update jc_communities set modules = jsonb_set(modules, '{borrow,enabled}', 'true') where id = 'testville84o';
  if jc_private.push_fan('testville84o', 'admin_reports', null, null, interval '0', interval '0') <> 1 then raise exception 'FAIL P44 Borrow alone is enough'; end if;
  update jc_communities set modules = jsonb_set(modules, '{borrow,enabled}', 'false') where id = 'testville84o';
  if pg_temp.s83_claim(o1, 'admin_reports') is distinct from 'module_off' then raise exception 'FAIL P45 switched off since'; end if;
  update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'false') where id = 'testville84';
  if pg_temp.s83_claim(co, 'cat_report') is distinct from 'not_claimed' and pg_temp.s83_claim(co, 'cat_report') is distinct from 'module_off' then raise exception 'FAIL P45b Cats off since'; end if;
  perform jc_private.push_vet_scan();
  if pg_temp.s83_who('cat_vet_due') <> '{}' then raise exception 'FAIL P45c Cats off'; end if;
  update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'true') where id = 'testville84';
  delete from jc_push_queue where community_id like 'testville84%'; delete from jc_cat_vet_visits where id = w1;
  delete from jc_stray_reports where community_id = 'testville84';
  k := k + 6;

  -- ================= row 4: no longer true → never sent =================
  -- a report closed
  a := gen_random_uuid(); insert into jc_stray_reports (id, community_id, reporter, species, place) values (a, 'testville84', rs, 'cat', 'Souk');
  msg := pg_temp.s83_do(co, format('select jc_cat_report_close(%L, %L, null)', a, 'not_stray'));
  if msg is not null or pg_temp.s83_claim(ca, 'cat_report') is distinct from 'over' then raise exception 'FAIL P50 a closed report: %', msg; end if;
  -- an incident hidden
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, logged_by) values ('testville84', now(), 24.53, 54.43, 'injured', 'x', vl) returning id into a;
  msg := pg_temp.s83_do(co, format('select jc_cat_log_hide(%L, %L, true)', 'incident', a));
  if msg is not null or pg_temp.s83_claim(ca, 'cat_incident') is distinct from 'over' then raise exception 'FAIL P51 a hidden incident: %', msg; end if;
  -- a vet date: hidden entry; dealt with; the cat adopted, moved away, missing, dead
  foreach s in array array['hidden', 'done', 'adopted', 'transferred', 'missing', 'deceased'] loop
    delete from jc_push_queue where kind = 'cat_vet_due';
    w1 := pg_temp.s83_vet(array[c1], day - 300, '{vaccination}', 'core', null, day, now() - interval '2 days');
    if jc_private.push_vet_scan() <> 6 then raise exception 'FAIL P52 fixture %', s; end if;
    if s = 'hidden' then
      msg := pg_temp.s83_do(co, format('select jc_cat_log_hide(%L, %L, true)', 'vet', w1));
      if msg is not null then raise exception 'FAIL P52b hide: %', msg; end if;
    elsif s = 'done' then w2 := pg_temp.s83_vet(array[c1], day, '{vaccination}', 'core', null, null, now());
    else update jc_cats set status = s where id = c1; end if;
    if pg_temp.s83_claim(co, 'cat_vet_due') is distinct from 'over' or pg_temp.s83_claim(vl, 'cat_vet_due') is distinct from 'over' then raise exception 'FAIL P53 vet date, %', s; end if;
    update jc_cats set status = 'community' where id = c1; delete from jc_cat_vet_visits where id in (w1, w2);
    k := k + 1;
  end loop;
  delete from jc_push_queue where kind = 'cat_vet_due';
  -- a pin corrected; its notice resolved
  update jc_homes set flags = '{}', lat = null, lng = null where community_id = 'testville84';
  msg := pg_temp.s83_do(rs, 'select jc_home_pin_set(25.9, 55.9)'); msg := pg_temp.s83_do(rs, 'select jc_home_pin_set(24.53, 54.43)');
  if pg_temp.s83_claim(ca, 'admin_pin') is distinct from 'over' then raise exception 'FAIL P54 a pin corrected'; end if;
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  delete from jc_push_queue where kind = 'admin_pin';
  msg := pg_temp.s83_do(rs, 'select jc_home_pin_set(25.9, 55.9)');
  msg := pg_temp.s83_do(ca, format('select jc_admin_notice_resolve(%s)', (select id from jc_admin_notices where community_id = 'testville84' and kind = 'pin_flag' and resolved_at is null)));
  if msg is not null or pg_temp.s83_claim(a2, 'admin_pin') is distinct from 'over' then raise exception 'FAIL P55 pin notice resolved: %', msg; end if;
  -- departure and moderation notices resolved
  insert into jc_admin_notices (community_id, kind, home_id) values ('testville84', 'departure', h4), ('testville84', 'moderation_spike', null);
  if pg_temp.s83_who('admin_left') is distinct from array[ca, a2] or pg_temp.s83_who('admin_moderation') is distinct from array[ca, a2] then raise exception 'FAIL P56 fixture'; end if;
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  if pg_temp.s83_claim(ca, 'admin_left') is distinct from 'over' or pg_temp.s83_claim(ca, 'admin_moderation') is distinct from 'over' then raise exception 'FAIL P57 notices resolved'; end if;
  -- the reports behind a spike dealt with: all of them, not one
  insert into jc_market_reports (listing_id, community_id, reporter, reason) select l.id, 'testville84', pa, 'scam' from jc_market_listings l where l.community_id = 'testville84';
  if pg_temp.s83_who('admin_reports') is distinct from array[ca, a2] then raise exception 'FAIL P58 fixture'; end if;
  update jc_market_reports set resolved_at = now(), resolution = 'dismissed' where id = (select min(id) from jc_market_reports where community_id = 'testville84');
  if pg_temp.s83_claim(ca, 'admin_reports') is not null then raise exception 'FAIL P59 one dealt with, four left'; end if;
  update jc_market_reports set resolved_at = now(), resolution = 'dismissed' where community_id = 'testville84' and resolved_at is null;
  if pg_temp.s83_claim(ca, 'admin_reports') is distinct from 'over' then raise exception 'FAIL P60 every one dealt with'; end if;
  -- the new member gone again; the reader gone from that home
  insert into jc_home_members (user_id, community_id, home_id, via) values (jn, 'testville84', h3, 'invite');
  delete from jc_home_members where user_id = hm;
  if pg_temp.s83_claim(hm, 'home_member') is distinct from 'over' or pg_temp.s83_claim(rs, 'home_member') is not null then raise exception 'FAIL P61 the reader left'; end if;
  delete from jc_home_members where user_id = jn;
  if pg_temp.s83_claim(rs, 'home_member') is distinct from 'over' then raise exception 'FAIL P62 the new member left'; end if;
  insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (hm, 'testville84', h3, 'claim', now() - interval '30 days');
  delete from jc_push_queue where community_id = 'testville84';
  k := k + 11;

  -- ================= row 5: repeats, nights =================
  -- one an hour: told 20 minutes ago → the next arrives when the hour is up, and it is still sent
  foreach s in array array['cat_report', 'cat_incident', 'admin_pin', 'admin_left'] loop
    delete from jc_push_queue where community_id = 'testville84';
    insert into jc_push_queue (user_id, community_id, kind, created_at, not_before, expires_at, claimed_at, sent_at)
    values (ca, 'testville84', s, now() - interval '26 minutes', now() - interval '21 minutes', now() + interval '1 day', now() - interval '20 minutes', now() - interval '20 minutes');
    if s = 'cat_report' then insert into jc_stray_reports (id, community_id, reporter, species, place) values (gen_random_uuid(), 'testville84', rs, 'cat', 'Souk');
    elsif s = 'cat_incident' then insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, logged_by) values ('testville84', now(), 24.53, 54.43, 'injured', 'x', vl);
    else
      insert into jc_admin_notices (community_id, kind, home_id) values ('testville84', case s when 'admin_pin' then 'pin_flag' else 'departure' end, h3);
      if s = 'admin_pin' then update jc_homes set flags = '{"pin_far": true}' where id = h3; end if;
    end if;
    if (select not_before from jc_push_queue where user_id = ca and kind = s and sent_at is null) is distinct from now() + interval '40 minutes'
       or (select not_before from jc_push_queue where user_id = a2 and kind = s and sent_at is null) is distinct from now() + interval '5 minutes' then
      raise exception 'FAIL P63 % one an hour each: %', s, (select jsonb_agg(to_jsonb(q)) from jc_push_queue q where kind = s); end if;
    if pg_temp.s83_claim(ca, s) is not null then raise exception 'FAIL P64 % the later one is lost', s; end if;
    -- while that one is on its way out: the next waits an hour, not "again at once"
    if s = 'cat_report' then
      insert into jc_stray_reports (id, community_id, reporter, species, place) values (gen_random_uuid(), 'testville84', rs, 'cat', 'Marina');
      if (select (not_before, claimed_at is null) from jc_push_queue where user_id = ca and kind = s and sent_at is null) is distinct from (now() + interval '1 hour', true) then
        raise exception 'FAIL P65 one more while sending'; end if;
      -- and a third one doesn't bring it forward again
      insert into jc_stray_reports (id, community_id, reporter, species, place) values (gen_random_uuid(), 'testville84', rs, 'cat', 'Park');
      if (select (n, not_before) from jc_push_queue where user_id = ca and kind = s and sent_at is null) is distinct from (3, now() + interval '1 hour') then
        raise exception 'FAIL P65b a third one brings it forward: %', (select not_before - now() from jc_push_queue where user_id = ca and kind = s and sent_at is null); end if;
      k := k + 2;
    end if;
    k := k + 2;
  end loop;
  -- once per home until its notice is resolved
  delete from jc_push_queue where community_id = 'testville84';
  perform jc_notice('testville84', 'pin_flag', h3, '{"pin_far": true}'), jc_notice('testville84', 'departure', h3, '{}');
  if exists (select 1 from jc_push_queue where community_id = 'testville84') then raise exception 'FAIL P66 the same home again'; end if;
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  perform jc_notice('testville84', 'pin_flag', h3, '{"pin_far": true}'), jc_notice('testville84', 'departure', h3, '{}');
  if pg_temp.s83_who('admin_pin') is distinct from array[ca, a2] or pg_temp.s83_who('admin_left') is distinct from array[ca, a2] then raise exception 'FAIL P67 resolved, then again'; end if;
  insert into jc_admin_log (community_id, action, at) select 'testville84', 'pet_archive', now() - interval '2 hours' from generate_series(1, 10);
  perform jc_moderation_alert(); delete from jc_push_queue where kind = 'admin_moderation'; perform jc_moderation_alert();
  if pg_temp.s83_who('admin_moderation') <> '{}' then raise exception 'FAIL P68 moderation, while its notice is open'; end if;
  -- the vet job twice: one row, sent once
  delete from jc_push_queue where community_id = 'testville84';
  w1 := pg_temp.s83_vet(array[c1], day - 300, '{checkup}', null, null, day + 7, now() - interval '2 days');
  if jc_private.push_vet_scan() <> 6 or jc_private.push_vet_scan() <> 0 or pg_temp.s83_claim(co, 'cat_vet_due') is not null or jc_private.push_vet_scan() <> 0 then raise exception 'FAIL P69 the job twice'; end if;
  update jc_push_queue set sent_at = now() where kind = 'cat_vet_due';
  if jc_private.push_vet_scan() <> 0 or (select max(n) from jc_push_queue where kind = 'cat_vet_due') <> 1 then raise exception 'FAIL P70 sent already'; end if;
  delete from jc_cat_vet_visits where id = w1;
  -- a second spike: within 24 hours nothing, after that yes
  delete from jc_market_reports where community_id = 'testville84'; delete from jc_push_queue where community_id = 'testville84';
  insert into jc_push_queue (user_id, community_id, kind, created_at, not_before, expires_at, sent_at)
  values (ca, 'testville84', 'admin_reports', now() - interval '25 hours', now() - interval '25 hours', now(), now() - interval '23 hours 59 minutes'),
         (a2, 'testville84', 'admin_reports', now() - interval '25 hours', now() - interval '25 hours', now(), now() - interval '24 hours 1 minute');
  insert into jc_market_reports (listing_id, community_id, reporter, reason) select l.id, 'testville84', pa, 'scam' from jc_market_listings l where l.community_id = 'testville84';
  if pg_temp.s83_who('admin_reports') is distinct from array[a2] then raise exception 'FAIL P71 once in 24 hours: %', pg_temp.s83_who('admin_reports'); end if;
  insert into jc_market_reports (listing_id, community_id, reporter, reason) select l.id, 'testville84', rs, 'scam' from jc_market_listings l where l.community_id = 'testville84' limit 1;
  if (select n from jc_push_queue where user_id = a2 and kind = 'admin_reports' and sent_at is null) <> 1 then raise exception 'FAIL P71b a 6th while it waits'; end if;
  -- 22:00–07:00: everything waits for 07:00
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville84q', 'north', 'villa', 'S83-2') returning id into a;
  insert into jc_stray_reports (id, community_id, species, place) values (gen_random_uuid(), 'testville84q', 'cat', 'Souk');
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description) values ('testville84q', now(), 24.53, 54.43, 'injured', 'x');
  insert into jc_admin_notices (community_id, kind, home_id) values ('testville84q', 'pin_flag', a), ('testville84q', 'departure', a), ('testville84q', 'moderation_spike', null);
  perform jc_private.push_fan('testville84q', 'admin_reports', null, null, interval '5 minutes', interval '0');
  if (select array_agg(kind order by kind) from jc_push_queue where user_id = q1 and not_before = seven)
     is distinct from array['admin_left', 'admin_moderation', 'admin_pin', 'admin_reports', 'cat_incident', 'cat_report'] then
    raise exception 'FAIL P72 quiet hours: %', (select jsonb_object_agg(kind, not_before) from jc_push_queue where user_id = q1); end if;
  k := k + 9;

  -- ================= row 9: which vet dates still count (one rule for the notification, the group and the cat's page) =================
  delete from jc_cat_vet_visits where community_id = 'testville84'; delete from jc_push_queue where community_id like 'testville84%';
  w1 := pg_temp.s83_vet(array[c1], day - 400, '{vaccination}', 'rabies', null, day - 35, now() - interval '30 days');
  w2 := pg_temp.s83_vet(array[c1], day - 100, '{deworming,checkup}', null, null, day + 7, now() - interval '20 days');
  a := pg_temp.s83_vet(array[c1], day - 10, '{vaccination}', 'other', 'FeLV', day + 8, now() - interval '10 days');
  perform pg_temp.s83_as(co); execute 'set local role authenticated';
  select y into v from jsonb_array_elements(jc_cat_register() -> 'cats') y where y ->> 'id' = c1::text; execute 'reset role';
  if v -> 'vet_due' is distinct from jsonb_build_array(jsonb_build_object('on', day - 35, 'soon', true, 'overdue', true),
       jsonb_build_object('on', day + 7, 'soon', true, 'overdue', false), jsonb_build_object('on', day + 8, 'soon', false, 'overdue', false)) or (v ->> 'yours')::boolean then
    raise exception 'FAIL V01 a coordinator''s cat: % %', v -> 'vet_due', v -> 'yours'; end if;
  perform pg_temp.s83_as(vl); execute 'set local role authenticated';
  select jsonb_object_agg(y ->> 'id', y -> 'yours'), max(y -> 'vet_due' ->> 0) into v, s from jsonb_array_elements(jc_cat_register() -> 'cats') y; execute 'reset role';
  if (v ->> c1::text)::boolean is not true or (v ->> c3::text)::boolean or (v ->> c4::text)::boolean or s is null then raise exception 'FAIL V02 a volunteer sees the date, and which cats are theirs: %', v; end if;
  perform pg_temp.s83_as(rs); execute 'set local role authenticated'; s := jc_cats_public()::text; execute 'reset role'; perform pg_temp.s83_as(null);
  if s ~ '(vet_due|yours)' then raise exception 'FAIL V03 residents see no vet date'; end if;
  k := k + 3;
  for r in select * from (values
      ('V04 same vaccine deals with it', '{vaccination}'::text[], 'rabies', null, 0, 2),
      ('V05 another vaccine doesn''t', '{vaccination}', 'core', null, 0, 3),
      ('V06 "other" by its name', '{vaccination}', 'other', 'felv', 0, 2),
      ('V07 another "other" doesn''t', '{vaccination}', 'other', 'FIV', 0, 3),
      ('V08 one shared kind of treatment', '{checkup,surgery}', null, null, 0, 2),
      ('V09 no shared kind', '{microchip}', null, null, 0, 3),
      ('V10 a vaccine date needs the vaccine, not the word', '{treatment}', 'none', null, 0, 3),
      ('V11 an earlier visit logged later doesn''t', '{vaccination}', 'rabies', null, 500, 3)) x(label, done, vac, vname, ago, want) loop
    b := pg_temp.s83_vet(array[c1], day - r.ago, r.done, nullif(r.vac, 'none'), r.vname, null, now());
    if (select count(*) from jc_private.cat_vet_dates('testville84', c1)) <> r.want then raise exception 'FAIL %: %', r.label, (select jsonb_agg(due) from jc_private.cat_vet_dates('testville84', c1)); end if;
    delete from jc_cat_vet_visits where id = b; k := k + 1;
  end loop;
  -- merged: the survivor carries the other's dates, once
  delete from jc_cat_vet_visits where community_id = 'testville84';
  perform pg_temp.s83_vet(array[c5], day - 300, '{checkup}', null, null, day, now() - interval '2 days');
  update jc_cats set merged_into = c2, merged_at = now() where id = c5;
  if (select jsonb_agg(cat_id) from jc_private.cat_vet_dates('testville84')) is distinct from jsonb_build_array(c2) then raise exception 'FAIL V12 merged cats'; end if;
  perform jc_private.push_vet_scan();
  if pg_temp.s83_claim(vl, 'cat_vet_due') is not null or pg_temp.s83_item(vl, 'cat_vet_due') ->> 'cat' is distinct from c2::text then raise exception 'FAIL V13 a tap opens the surviving cat'; end if;
  delete from jc_cat_vet_visits where community_id = 'testville84'; delete from jc_push_queue where community_id = 'testville84';
  k := k + 2;

  -- ================= row 11: a role given later =================
  update jc_push_prefs set kinds = array['event_open'] where user_id = rs;                    -- notifications on
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville84', 'cats_vol');
  if (select kinds from jc_push_prefs where user_id = rs) is distinct from array['event_open'] || cats3 then raise exception 'FAIL P84 made a volunteer: %', (select kinds from jc_push_prefs where user_id = rs); end if;
  update jc_push_prefs set kinds = array['event_open', 'cat_report'] where user_id = rs;       -- two switched off, then made a coordinator
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville84', 'cats');
  if (select kinds from jc_push_prefs where user_id = rs) is distinct from array['event_open', 'cat_report', 'cat_problem'] /* only what cats_vol never covered (CVP) */ then raise exception 'FAIL P85 a choice made under the old role stays: %', (select kinds from jc_push_prefs where user_id = rs); end if;
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville84', 'community');
  if (select kinds from jc_push_prefs where user_id = rs) is distinct from array['event_open', 'event_todo', 'cat_report', 'cat_problem'] || eight[5:8] || 'admin_full'::text then raise exception 'FAIL P86 made a community admin: %', (select kinds from jc_push_prefs where user_id = rs); end if;
  update jc_push_prefs set kinds = '{}' where user_id = hm; update jc_push_prefs set kinds = array['event_open'] where user_id = nd;
  delete from jc_module_admins where user_id = nd;
  insert into jc_module_admins (user_id, community_id, scope) values (hm, 'testville84', 'community'), (nd, 'testville84', 'community'), (jn, 'testville84', 'pets');
  if (select kinds from jc_push_prefs where user_id = hm) <> '{}' or (select kinds from jc_push_prefs where user_id = nd) <> array['event_open'] then raise exception 'FAIL P87 all off, or no device, stays'; end if;
  delete from jc_module_admins where user_id in (rs, hm, jn);
  k := k + 4;
  -- several roles in one go, as Organizer Tools gives them: each role's kinds, whatever the others cover
  for r in select * from (values
      ('community + cats',        array['community', 'cats'],             array['event_open', 'event_todo'] || cats3 || 'cat_problem'::text || eight[5:8] || 'admin_full'::text),
      ('cats + cats_vol',         array['cats', 'cats_vol'],              array['event_open'] || cats3 || 'cat_problem'::text),
      ('events + cats + cats_vol', array['events', 'cats_vol', 'cats'],   array['event_open', 'event_todo'] || cats3 || 'cat_problem'::text)) x(what, roles, want) loop
    update jc_push_prefs set kinds = array['event_open'] where user_id = rs;
    msg := pg_temp.s83_do(ca, format('select jc_admin_roles_give(%L, %L)', rs, r.roles));
    if msg is not null or (select kinds from jc_push_prefs where user_id = rs) is distinct from r.want then
      raise exception 'FAIL P90 given together, %: % %', r.what, msg, (select kinds from jc_push_prefs where user_id = rs); end if;
    delete from jc_module_admins where user_id = rs;
    k := k + 1;
  end loop;
  -- given together with one they had: what the earlier role covered stays as they left it
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville84', 'cats_vol');
  update jc_push_prefs set kinds = array['event_open', 'cat_report'] where user_id = rs;
  msg := pg_temp.s83_do(ca, format('select jc_admin_roles_give(%L, %L)', rs, array['cats', 'cats_vol', 'events']));
  if msg is not null or (select kinds from jc_push_prefs where user_id = rs) is distinct from array['event_open', 'event_todo', 'cat_report', 'cat_problem'] then   -- cat_problem: cats_vol never covered it (CVP)
    raise exception 'FAIL P91 a choice made under the old role stays: % %', msg, (select kinds from jc_push_prefs where user_id = rs); end if;
  delete from jc_module_admins where user_id = rs;
  -- the community role by code; one whose code has changed since, or unused for 60 days, is no role any more
  insert into jc_codes (community_id, scope, code_hash, version) values ('testville84', 'community', 'not-a-hash', 2);
  update jc_push_prefs set kinds = array['event_open'] where user_id = rs;
  insert into jc_admin_grants (user_id, community_id, scope, code_version) values (rs, 'testville84', 'community', 2);
  if (select kinds from jc_push_prefs where user_id = rs) is distinct from array['event_open', 'event_todo'] || cats3 || 'cat_problem'::text || eight[5:8] || 'admin_full'::text then
    raise exception 'FAIL P92 by code: %', (select kinds from jc_push_prefs where user_id = rs); end if;
  for i in 1 .. 3 loop                                                                          -- 1 = changed since, 2 = unused, 3 = still good
    update jc_admin_grants set code_version = case i when 1 then 1 else 2 end,
           last_used_at = case i when 2 then now() - interval '61 days' else now() end where user_id = rs and scope = 'community';
    update jc_push_prefs set kinds = array['event_open'] where user_id = rs;
    insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville84', 'cats');
    if (select kinds from jc_push_prefs where user_id = rs) is distinct from (case i when 3 then array['event_open'] else array['event_open'] || cats3 || 'cat_problem'::text end) then
      raise exception 'FAIL P93 an old code covers nothing (%): %', i, (select kinds from jc_push_prefs where user_id = rs); end if;
    delete from jc_module_admins where user_id = rs;
    k := k + 1;
  end loop;
  delete from jc_admin_grants where user_id = rs; delete from jc_codes where community_id = 'testville84';
  k := k + 2;

  -- ================= row 12: an app page from before the change =================
  update jc_push_prefs set kinds = array['event_open', 'pet_missing'] || eight where user_id = ca;
  msg := pg_temp.s83_do(ca, 'select jc_push_prefs_set(array[''event_todo''])');
  if msg is not null or (select kinds from jc_push_prefs where user_id = ca) is distinct from array['event_todo', 'pet_missing'] || eight then
    raise exception 'FAIL P88 the first save function keeps the new kinds: %', msg; end if;
  msg := pg_temp.s83_do(ca, format('select jc_push_prefs_set_v2(array[''event_open''], %L)', (select array_agg(kind) from jc_push_kinds where sort between 1 and 69)));
  if msg is not null or (select kinds from jc_push_prefs where user_id = ca) is distinct from array['event_open'] || eight then
    raise exception 'FAIL P89 the second, with NTF-b''s list, keeps them: %', msg; end if;
  k := k + 2;

  -- ================= row 6: a queue failure never stops a save (last: it breaks the queue on purpose) =================
  delete from jc_push_queue where community_id like 'testville84%'; delete from jc_market_reports where community_id = 'testville84';
  update jc_push_prefs set kinds = array['event_open'] || eight where user_id = any (everyone);
  update jc_admin_notices set resolved_at = now() where community_id = 'testville84' and resolved_at is null;
  delete from jc_cat_incidents where community_id = 'testville84'; delete from jc_stray_reports where community_id = 'testville84';
  begin
    perform pg_temp.s83_as(rs); execute 'set local role authenticated'; s := jc_invite_create() ->> 'token'; execute 'reset role';
    execute $f$create or replace function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text, p_not_before timestamptz, p_expires timestamptz)
      returns void language plpgsql as $b$ begin raise exception 'boom' using errcode = 'P0099'; end $b$$f$;
    foreach s in array array['home_member:' || s, 'admin_pin', 'admin_left', 'cat_report', 'cat_incident', 'cat_vet_due', 'admin_reports', 'admin_moderation'] loop
      delete from jc_admin_notices where community_id = 'testville84' and kind = 'push_failed';
      msg := case split_part(s, ':', 1)
        when 'home_member' then pg_temp.s83_do(jn, format('select jc_invite_accept(%L)', split_part(s, ':', 2)))
        when 'admin_pin' then pg_temp.s83_do(rs, 'select jc_home_pin_set(25.8, 55.8)')
        when 'admin_left' then pg_temp.s83_do(jn, 'select jc_home_leave()')
        when 'cat_report' then pg_temp.s83_do(hm, format('select jc_stray_report_add(%L, %L)', gen_random_uuid(), '{"species":"cat","place":"Souk"}'))
        when 'cat_incident' then pg_temp.s83_do(vl, format('select jc_cat_incident_add(%L)', jsonb_build_object('happened_at', now(), 'lat', 24.53, 'lng', 54.43, 'outcome', 'injured', 'description', 'x')))
        when 'cat_vet_due' then pg_temp.s83_do(co, format('select jc_cat_vet_add(%L)', jsonb_build_object('done', jsonb_build_array('checkup'), 'next_due', day + 7, 'cats', jsonb_build_array(c1)))) end;
      if s = 'cat_vet_due' then
        update jc_cat_vet_visits set logged_at = now() - interval '1 day' where community_id = 'testville84'; perform jc_private.push_vet_scan();
      elsif s = 'admin_reports' then
        for a in select id from jc_market_listings where community_id = 'testville84' loop
          msg := coalesce(msg, pg_temp.s83_do(pa, format('select jc_market_report(%L, %L, null)', a, 'scam'))); end loop;
      elsif s = 'admin_moderation' then
        insert into jc_admin_log (community_id, action, at) select 'testville84', 'pet_archive', now() from generate_series(1, 10); perform jc_moderation_alert();
      end if;
      if msg is not null then raise exception 'FAIL P73 % failure stopped the save: %', split_part(s, ':', 1), msg; end if;
      if (select detail - 'error' from jc_admin_notices where community_id = 'testville84' and kind = 'push_failed' and resolved_at is null)
         is distinct from jsonb_build_object('kind', split_part(s, ':', 1)) then
        raise exception 'FAIL P74 % failure not shown in App Health: %', split_part(s, ':', 1), (select jsonb_agg(detail) from jc_admin_notices where community_id = 'testville84' and kind = 'push_failed'); end if;
      k := k + 1;
    end loop;
    if (select count(*) from jc_stray_reports where community_id = 'testville84') <> 1 or (select count(*) from jc_cat_incidents where community_id = 'testville84') <> 1
       or (select count(*) from jc_market_reports where community_id = 'testville84') <> 5 or not (select flags ? 'pin_far' from jc_homes where id = h3)
       or not exists (select 1 from jc_cat_vet_visits where community_id = 'testville84') or not exists (select 1 from jc_home_invites where used_by = jn)
       or exists (select 1 from jc_home_members where user_id = jn) then raise exception 'FAIL P75 a save was lost'; end if;
    raise exception 's83_undo';
  exception when others then if sqlerrm <> 's83_undo' then raise; end if;
  end;
  -- giving a role isn't stopped either
  begin
    execute 'alter table jc_push_prefs rename to jc_push_prefs_gone';
    insert into jc_module_admins (user_id, community_id, scope) values (jn, 'testville84', 'cats');
    if (select detail ->> 'kind' from jc_admin_notices where community_id = 'testville84' and kind = 'push_failed' and resolved_at is null) is distinct from 'admin_role' then raise exception 'FAIL P76 the role trigger failed quietly'; end if;
    raise exception 's83_undo';
  exception when others then if sqlerrm <> 's83_undo' then raise; end if;
  end;
  k := k + 2;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_market_listings where community_id like 'testville84%';
  delete from jc_push_queue where community_id like 'testville84%';
  delete from jc_admin_notices where community_id like 'testville84%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's83_ntfc_cats_home_admin_push: % checks passed', k;
end
$t$;
