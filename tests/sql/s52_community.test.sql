-- R6a — The Community: Info pages, the `community` module switch, the directory behind it (DB half).
-- Done-when (docs/plans/R6a-contract.md): row 1 CI01–CI08 · row 2 CI10–CI23 · row 3 CI30–CI70 · row 4 CI50–CI57
-- (row 5 is 00_grants). Each fails on the code live before R6a (no jc_info_* functions; no module check on the
-- directory; jc_admin_module_set refuses 'community').
-- Own communities (testville52, testville52b) — never a real one. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000005201';  -- community admin of testville52 (community code)
  r1 uuid := '00000000-0000-4000-8000-000000005202';  -- resident of testville52
  ea uuid := '00000000-0000-4000-8000-000000005203';  -- Events-only admin
  pa uuid := '00000000-0000-4000-8000-000000005204';  -- Pets-only admin
  a2 uuid := '00000000-0000-4000-8000-000000005205';  -- community admin of testville52b
  r2 uuid := '00000000-0000-4000-8000-000000005206';  -- resident of testville52b
  k int := 0; n int; m0 int; v jsonb; w jsonb; e text; s text; f text;
  p1 uuid; p2 uuid; p3 uuid; pb uuid; seen timestamptz; seen2 timestamptz; ids uuid[];
  bad record;
  long61 text := repeat('x', 61); long101 text := repeat('x', 101); long4001 text := repeat('x', 4001);
begin
  execute $f$create function pg_temp.s52_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  -- the error code, then '/' + the error's detail when it has one (BAD_FIELDS names the field)
  execute $f$create function pg_temp.s52_err(q text) returns text language plpgsql as
    $b$ declare d text; begin execute q; return null;
        exception when others then get stacked diagnostics d = pg_exception_detail;
          return sqlerrm || coalesce('/' || nullif(d, ''), ''); end $b$$f$;
  execute 'grant execute on function pg_temp.s52_as(uuid), pg_temp.s52_err(text) to authenticated';
  execute 'grant execute on function pg_temp.s52_err(text) to anon';   -- the refusal must come from the function

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (a1, 'a1@s52.test'), (r1, 'r1@s52.test'), (ea, 'ea@s52.test'),
    (pa, 'pa@s52.test'), (a2, 'a2@s52.test'), (r2, 'r2@s52.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville52', 'Testville 52', 24.53, 54.43,
     '{"events": {"enabled": true}, "pets": {"enabled": true}, "community": {"enabled": true}}'),
    ('testville52b', 'Testville 52b', 24.53, 54.43, '{"community": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville52', 'north', 'North'),
    ('testville52b', 'south', 'South');
  insert into jc_homes (community_id, village_key, home_type, number_raw, lat, lng, pin_set_at) values
    ('testville52', 'north', 'villa', '12', 24.531, 54.431, now()),
    ('testville52', 'north', 'villa', '16', 24.532, 54.432, now());
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville52', 'north', 'villa', '9');
  insert into jc_homes (community_id, village_key, home_type, number_raw, lat, lng, pin_set_at) values
    ('testville52b', 'south', 'villa', '77', 24.6, 54.5, now());
  perform jc_code_set('testville52', 'join', 'S52-JOIN-CODE-01');
  perform jc_code_set('testville52', 'community', 'S52-COMMUNITY-01');
  perform jc_code_set('testville52b', 'join', 'S52-JOIN-CODE-02');
  perform jc_code_set('testville52b', 'community', 'S52-COMMUNITY-02');

  execute 'set local role authenticated';
  perform pg_temp.s52_as(a1); perform jc_join('testville52', 'S52-JOIN-CODE-01'); perform jc_admin_unlock('S52-COMMUNITY-01');
  foreach s in array array[r1::text, ea::text, pa::text] loop
    perform pg_temp.s52_as(s::uuid); perform jc_join('testville52', 'S52-JOIN-CODE-01');
  end loop;
  perform pg_temp.s52_as(a2); perform jc_join('testville52b', 'S52-JOIN-CODE-02'); perform jc_admin_unlock('S52-COMMUNITY-02');
  perform pg_temp.s52_as(r2); perform jc_join('testville52b', 'S52-JOIN-CODE-02');
  perform pg_temp.jc_test_role(ea, 'events');
  perform pg_temp.jc_test_role(pa, 'pets');

  -- ---------- row 2: community admins write Info ----------
  perform pg_temp.s52_as(a1);
  -- CI10 create: appended last, the answer is the admin shape
  v := jc_admin_info_save(null, '{"title_en": "Contacts", "title_ar": "جهات الاتصال", "line_en": "Police, security",
        "body_en": "Call **999**", "rows": [{"name_en": "  Security  ", "line_en": "24 hours",
        "btns": [{"k": "call", "v": " +971 2 000 0000 "}, {"k": "email", "v": "desk@example.org"}]}]}', null, true);
  p1 := (v ->> 'id')::uuid;
  w := jc_admin_info_save(null, '{"title_en": "Buses"}', null, false);  p2 := (w ->> 'id')::uuid;
  w := jc_admin_info_save(null, '{"title_en": "Waste"}', null, false);  p3 := (w ->> 'id')::uuid;
  if (v ->> 'sort')::int <> 1 or (w ->> 'sort')::int <> 3 or v ->> 'hidden' <> 'false' or v ? 'updated_by' then
    raise exception 'FAIL CI10 create: % / %', v, w; end if;
  k := k + 1;
  -- CI23 rows are stored trimmed, blank optional keys dropped
  if v -> 'rows' is distinct from '[{"name_en": "Security", "line_en": "24 hours",
        "btns": [{"k": "call", "v": "+971 2 000 0000"}, {"k": "email", "v": "desk@example.org"}]}]'::jsonb then
    raise exception 'FAIL CI23 rows normalised: %', v -> 'rows'; end if;
  k := k + 1;
  -- CI11 update: fields change, updated_at moves on
  seen := (w ->> 'updated_at')::timestamptz;
  w := jc_admin_info_save(p3, '{"title_en": "Waste & Recycling", "line_en": "Collection days"}', seen, false);
  if w ->> 'title_en' <> 'Waste & Recycling' or w ->> 'line_en' <> 'Collection days'
     or (w ->> 'updated_at')::timestamptz <= seen then
    raise exception 'FAIL CI11 update: %', w; end if;
  k := k + 1;

  -- ---------- row 1: residents read Info ----------
  perform jc_admin_info_hide(p2, true);
  perform pg_temp.s52_as(r1);
  v := jc_info_pages();
  -- CI01 only the visible pages
  if jsonb_array_length(v) <> 2 or v::text like '%' || p2::text || '%' then raise exception 'FAIL CI01 visible only: %', v; end if;
  -- CI02 in admin order
  if (v -> 0 ->> 'id')::uuid <> p1 or (v -> 1 ->> 'id')::uuid <> p3 then raise exception 'FAIL CI02 order: %', v; end if;
  -- CI03 exactly the resident keys
  if (select array_agg(x order by x) from jsonb_object_keys(v -> 0) x) is distinct from
     array['body_ar', 'body_en', 'id', 'line_ar', 'line_en', 'recent', 'rows', 'title_ar', 'title_en', 'updated_at'] then
    raise exception 'FAIL CI03 keys: %', (select array_agg(x) from jsonb_object_keys(v -> 0) x); end if;
  -- CI04 no person's id anywhere in the answer
  if v::text like '%' || a1::text || '%' then raise exception 'FAIL CI04 admin id leaked'; end if;
  -- CI05 marked when saved → recent; CI08 never marked → not recent
  if (v -> 0 ->> 'recent')::boolean is not true then raise exception 'FAIL CI05 recent: %', v -> 0; end if;
  if (v -> 1 ->> 'recent')::boolean is not false then raise exception 'FAIL CI08 unmarked: %', v -> 1; end if;
  k := k + 6;
  -- CI06 marked 6 days ago → recent; 8 days ago → not
  execute 'reset role';
  update jc_info_pages set marked_at = now() - interval '6 days' where id = p1;
  execute 'set local role authenticated'; perform pg_temp.s52_as(r1);
  if (jc_info_pages() -> 0 ->> 'recent')::boolean is not true then raise exception 'FAIL CI06a 6 days'; end if;
  execute 'reset role';
  update jc_info_pages set marked_at = now() - interval '8 days' where id = p1;
  execute 'set local role authenticated'; perform pg_temp.s52_as(r1);
  if (jc_info_pages() -> 0 ->> 'recent')::boolean is not false then raise exception 'FAIL CI06b 8 days'; end if;
  k := k + 2;
  -- CI07 another community's member sees only their own pages
  perform pg_temp.s52_as(a2);
  pb := (jc_admin_info_save(null, '{"title_en": "Other island"}', null, false) ->> 'id')::uuid;
  perform pg_temp.s52_as(r2);
  v := jc_info_pages();
  if jsonb_array_length(v) <> 1 or (v -> 0 ->> 'id')::uuid <> pb then raise exception 'FAIL CI07 other community: %', v; end if;
  k := k + 1;

  -- ---------- row 2 (continued) ----------
  perform pg_temp.s52_as(a1);
  -- CI12 the admin list has the hidden page too
  v := jc_admin_info_list();
  if jsonb_array_length(v) <> 3 or not exists (select 1 from jsonb_array_elements(v) x
       where (x ->> 'id')::uuid = p2 and (x ->> 'hidden')::boolean) then
    raise exception 'FAIL CI12 admin list: %', v; end if;
  k := k + 1;
  -- CI13 show it again: residents see it
  perform jc_admin_info_hide(p2, false);
  perform pg_temp.s52_as(r1);
  if jsonb_array_length(jc_info_pages()) <> 3 then raise exception 'FAIL CI13 shown again'; end if;
  perform pg_temp.s52_as(a1);
  k := k + 1;
  execute 'reset role';
  select count(*) into m0 from jc_admin_log where community_id = 'testville52';
  execute 'set local role authenticated'; perform pg_temp.s52_as(a1);
  -- CI14 move p3 up: order p1, p3, p2
  v := jc_admin_info_move(p3, true);
  select array_agg((x ->> 'id')::uuid order by o) into ids from jsonb_array_elements(v) with ordinality t(x, o);
  if ids is distinct from array[p1, p3, p2] then raise exception 'FAIL CI14 move up: %', ids; end if;
  -- CI15 move p1 down: p3, p1, p2
  v := jc_admin_info_move(p1, false);
  select array_agg((x ->> 'id')::uuid order by o) into ids from jsonb_array_elements(v) with ordinality t(x, o);
  if ids is distinct from array[p3, p1, p2] then raise exception 'FAIL CI15 move down: %', ids; end if;
  -- CI16 first up and CI17 last down change nothing
  v := jc_admin_info_move(p3, true);
  select array_agg((x ->> 'id')::uuid order by o) into ids from jsonb_array_elements(v) with ordinality t(x, o);
  if ids is distinct from array[p3, p1, p2] then raise exception 'FAIL CI16 first up: %', ids; end if;
  v := jc_admin_info_move(p2, false);
  select array_agg((x ->> 'id')::uuid order by o) into ids from jsonb_array_elements(v) with ordinality t(x, o);
  if ids is distinct from array[p3, p1, p2] then raise exception 'FAIL CI17 last down: %', ids; end if;
  -- residents see the new order
  perform pg_temp.s52_as(r1);
  select array_agg((x ->> 'id')::uuid order by o) into ids from jsonb_array_elements(jc_info_pages()) with ordinality t(x, o);
  if ids is distinct from array[p3, p1, p2] then raise exception 'FAIL CI14b resident order: %', ids; end if;
  perform pg_temp.s52_as(a1);
  k := k + 5;
  execute 'reset role';
  -- CI21 moves log nothing
  if (select count(*) from jc_admin_log where community_id = 'testville52') <> m0 then raise exception 'FAIL CI21 move logged'; end if;
  execute 'set local role authenticated'; perform pg_temp.s52_as(a1);
  -- CI20 a hide that changes nothing: no log row
  perform jc_admin_info_hide(p1, false);
  execute 'reset role';
  -- CI18 saves: one row each (4 in testville52), target = page id only, actor = the admin
  select count(*) into n from jc_admin_log where community_id = 'testville52' and action = 'info_save';
  if n <> 4 then raise exception 'FAIL CI18 save log rows: %', n; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville52' and action = 'info_save'
                  and target = jsonb_build_object('page', p1) and actor = a1) then
    raise exception 'FAIL CI18b save log content'; end if;
  -- CI19 hides: two real changes (hide, show), target = page + state
  select count(*) into n from jc_admin_log where community_id = 'testville52' and action = 'info_hide';
  if n <> 2 then raise exception 'FAIL CI19/CI20 hide log rows: %', n; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville52' and action = 'info_hide'
                  and target = jsonb_build_object('page', p2, 'hidden', true) and actor = a1) then
    raise exception 'FAIL CI19b hide log content'; end if;
  k := k + 5;
  -- CI22 admins work while the module is off
  update jc_communities set modules = jsonb_set(modules, '{community,enabled}', 'false') where id = 'testville52';
  execute 'set local role authenticated'; perform pg_temp.s52_as(a1);
  v := jc_admin_info_list();
  w := jc_admin_info_save(null, '{"title_en": "Prepared early"}', null, false);
  if jsonb_array_length(v) <> 3 or w ->> 'title_en' <> 'Prepared early' then raise exception 'FAIL CI22 module off admin'; end if;
  k := k + 1;

  -- ---------- row 4: module switch + directory ----------
  -- CI51 off → residents' Info and the directory are refused
  perform pg_temp.s52_as(r1);
  e := pg_temp.s52_err('select jc_info_pages()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL CI51 info off → %', e; end if;
  e := pg_temp.s52_err('select jc_directory_list()');
  if e is distinct from 'MODULE_OFF' then raise exception 'FAIL CI52 directory off → %', e; end if;
  k := k + 2;
  -- CI53 no `community` key at all = off
  execute 'reset role';
  update jc_communities set modules = modules - 'community' where id = 'testville52';
  execute 'set local role authenticated'; perform pg_temp.s52_as(r1);
  if pg_temp.s52_err('select jc_info_pages()') is distinct from 'MODULE_OFF'
     or pg_temp.s52_err('select jc_directory_list()') is distinct from 'MODULE_OFF' then
    raise exception 'FAIL CI53 missing key'; end if;
  k := k + 1;
  -- CI50 a community admin switches it on: only community.enabled is written, logged module_set
  perform pg_temp.s52_as(a1);
  v := jc_admin_module_set('community', true);
  if v is distinct from '{"events": {"enabled": true}, "pets": {"enabled": true}, "community": {"enabled": true}}'::jsonb then
    raise exception 'FAIL CI50 on: %', v; end if;
  execute 'reset role';
  if not exists (select 1 from jc_admin_log where community_id = 'testville52' and action = 'module_set'
                  and target = '{"module": "community", "on": true}'::jsonb and actor = a1) then
    raise exception 'FAIL CI50b log'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- CI54 on: the directory lists this community's homes, same shape as before (no members, pin apart)
  perform pg_temp.s52_as(r1);
  v := jc_directory_list();
  if jsonb_array_length(v) <> 3 then raise exception 'FAIL CI54 count: %', v; end if;
  if exists (select 1 from jsonb_array_elements(v) x
              where (select array_agg(kk order by kk) from jsonb_object_keys(x) kk)
                    is distinct from array['building', 'lat', 'lng', 'number', 'type', 'village']) then
    raise exception 'FAIL CI54b keys: %', v; end if;
  -- CI55 never another community's homes; CI56 an unpinned home has no pin but keeps its number
  if v::text like '%"77"%' then raise exception 'FAIL CI55 other community home'; end if;
  if not exists (select 1 from jsonb_array_elements(v) x where x ->> 'number' = '9' and x -> 'lat' = 'null'::jsonb
                   and x ->> 'village' = 'north' and x ->> 'type' = 'villa') then
    raise exception 'FAIL CI56 unpinned home: %', v; end if;
  -- residents' Info is back
  if jsonb_array_length(jc_info_pages()) <> 4 then raise exception 'FAIL CI54c info back on'; end if;
  k := k + 4;
  -- CI57 every module key the switch knew still works, community included (off → on round trip)
  perform pg_temp.s52_as(a1);
  foreach s in array array['events', 'bookings', 'pets', 'cats', 'community'] loop
    v := jc_admin_module_set(s, false);
    if coalesce((v -> s ->> 'enabled')::boolean, false) is not false then raise exception 'FAIL CI57 % off: %', s, v; end if;
    v := jc_admin_module_set(s, true);
    if (v -> s ->> 'enabled')::boolean is not true then raise exception 'FAIL CI57 % on: %', s, v; end if;
  end loop;
  k := k + 1;

  -- ---------- row 3: refusals ----------
  -- CI30–CI33 a resident; CI34 an Events-only admin; CI35 a Pets-only admin: NOT_ADMIN on all four admin functions
  foreach s in array array[r1::text, ea::text, pa::text] loop
    perform pg_temp.s52_as(s::uuid);
    foreach f in array array['select jc_admin_info_list()',
                             format('select jc_admin_info_save(null, %L, null, false)', '{"title_en": "X"}'),
                             format('select jc_admin_info_hide(%L, true)', p1),
                             format('select jc_admin_info_move(%L, true)', p1)] loop
      e := pg_temp.s52_err(f);
      if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL CI30-35 % % → %', s, f, e; end if;
      k := k + 1;
    end loop;
  end loop;
  -- CI36 anon: permission denied on every new function
  execute 'set local role anon';
  foreach f in array array['select jc_info_pages()', 'select jc_admin_info_list()',
                           format('select jc_admin_info_save(null, %L, null, false)', '{"title_en": "X"}'),
                           format('select jc_admin_info_hide(%L, true)', p1),
                           format('select jc_admin_info_move(%L, true)', p1)] loop
    e := pg_temp.s52_err(f);
    if e not like 'permission denied for function%' then raise exception 'FAIL CI36 anon % → %', f, e; end if;
    k := k + 1;
  end loop;
  execute 'set local role authenticated';
  -- CI37 another community's admin: NOT_FOUND for this community's page (save, hide, move)
  perform pg_temp.s52_as(a2);
  foreach f in array array[format('select jc_admin_info_save(%L, %L, now(), false)', p1, '{"title_en": "Taken"}'),
                           format('select jc_admin_info_hide(%L, true)', p1),
                           format('select jc_admin_info_move(%L, true)', p1)] loop
    e := pg_temp.s52_err(f);
    if e is distinct from 'NOT_FOUND' then raise exception 'FAIL CI37 % → %', f, e; end if;
    k := k + 1;
  end loop;
  -- CI38 two admins on one page: the second save, made against the old updated_at, is STALE and changes nothing
  perform pg_temp.s52_as(a1);
  select (x ->> 'updated_at')::timestamptz into seen from jsonb_array_elements(jc_admin_info_list()) x where (x ->> 'id')::uuid = p2;
  perform jc_admin_info_save(p2, '{"title_en": "Buses (first admin)"}', seen, false);
  e := pg_temp.s52_err(format('select jc_admin_info_save(%L, %L, %L, false)', p2, '{"title_en": "Buses (second admin)"}', seen));
  select x ->> 'title_en', (x ->> 'updated_at')::timestamptz into s, seen2
    from jsonb_array_elements(jc_admin_info_list()) x where (x ->> 'id')::uuid = p2;
  if e is distinct from 'STALE' or s <> 'Buses (first admin)' then raise exception 'FAIL CI38 stale: % / %', e, s; end if;
  -- CI39 an update without p_seen is STALE too
  e := pg_temp.s52_err(format('select jc_admin_info_save(%L, %L, null, false)', p2, '{"title_en": "No stamp"}'));
  if e is distinct from 'STALE' then raise exception 'FAIL CI39 null seen → %', e; end if;
  k := k + 2;
  -- CI40 the 31st page is refused (4 exist: make 26 more, then one too many)
  for n in 1..26 loop perform jc_admin_info_save(null, jsonb_build_object('title_en', 'Page ' || n), null, false); end loop;
  e := pg_temp.s52_err(format('select jc_admin_info_save(null, %L, null, false)', '{"title_en": "One too many"}'));
  if e is distinct from 'TOO_MANY' then raise exception 'FAIL CI40 31st page → %', e; end if;
  k := k + 1;
  -- CI41–CI64 BAD_FIELDS, field named in the detail (tested as updates of p2, so the page cap doesn't interfere)
  for bad in select * from (values
      ('CI41 empty EN title',       '{"title_en": "   "}',                                    'title_en'),
      ('CI42 61-char EN title',     jsonb_build_object('title_en', long61)::text,             'title_en'),
      ('CI43 61-char AR title',     jsonb_build_object('title_en', 'T', 'title_ar', long61)::text, 'title_ar'),
      ('CI44 101-char EN line',     jsonb_build_object('title_en', 'T', 'line_en', long101)::text, 'line_en'),
      ('CI45 101-char AR line',     jsonb_build_object('title_en', 'T', 'line_ar', long101)::text, 'line_ar'),
      ('CI46 4001-char EN body',    jsonb_build_object('title_en', 'T', 'body_en', long4001)::text, 'body_en'),
      ('CI47 4001-char AR body',    jsonb_build_object('title_en', 'T', 'body_ar', long4001)::text, 'body_ar'),
      ('CI48 rows not an array',    '{"title_en": "T", "rows": {"name_en": "A"}}',            'rows'),
      ('CI49 41 rows',              jsonb_build_object('title_en', 'T', 'rows',
                                      (select jsonb_agg(jsonb_build_object('name_en', 'R' || i)) from generate_series(1, 41) i))::text, 'rows'),
      ('CI58 row without a name',   '{"title_en": "T", "rows": [{"line_en": "no name"}]}',    'rows'),
      ('CI59 61-char row name',     jsonb_build_object('title_en', 'T', 'rows', jsonb_build_array(jsonb_build_object('name_en', long61)))::text, 'rows'),
      ('CI60 101-char row line',    jsonb_build_object('title_en', 'T', 'rows', jsonb_build_array(jsonb_build_object('name_en', 'A', 'line_en', long101)))::text, 'rows'),
      ('CI61 3 buttons',            '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "999"}, {"k": "call", "v": "998"}, {"k": "call", "v": "997"}]}]}', 'rows'),
      ('CI62 kind sms',             '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "sms", "v": "999"}]}]}', 'rows'),
      ('CI63 javascript link',      '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "javascript:alert(1)"}]}]}', 'rows'),
      ('CI64 http link',            '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "http://example.org"}]}]}', 'rows'),
      ('CI64b 301-char link',       jsonb_build_object('title_en', 'T', 'rows', jsonb_build_array(jsonb_build_object('name_en', 'A',
                                      'btns', jsonb_build_array(jsonb_build_object('k', 'link', 'v', 'https://example.org/' || repeat('a', 281))))))::text, 'rows'),
      ('CI64c phone with letters',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "800-CALL"}]}]}', 'rows'),
      ('CI64d phone of 2 digits',   '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "99"}]}]}', 'rows'),
      ('CI64e phone of 21 digits',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "123456789012345678901"}]}]}', 'rows'),
      ('CI64f email without @',     '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "desk.example.org"}]}]}', 'rows'),
      ('CI64g email with two @',    '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "a@b@example.org"}]}]}', 'rows'),
      ('CI64h email with a space',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "a b@example.org"}]}]}', 'rows'),
      ('CI64i 121-char email',      jsonb_build_object('title_en', 'T', 'rows', jsonb_build_array(jsonb_build_object('name_en', 'A',
                                      'btns', jsonb_build_array(jsonb_build_object('k', 'email', 'v', repeat('a', 64) || '@' || repeat('b', 52) || '.org')))))::text, 'rows'),
      ('CI64j pin lat 91',          '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "dir", "v": {"lat": 91, "lng": 54}}]}]}', 'rows'),
      ('CI64k pin lng -181',        '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "dir", "v": {"lat": 24, "lng": -181}}]}]}', 'rows'),
      ('CI64l unknown row key',     '{"title_en": "T", "rows": [{"name_en": "A", "phone_of_resident": "x"}]}', 'rows'),
      ('CI64m unknown button key',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "999", "who": "x"}]}]}', 'rows'),
      ('CI64n unknown page key',    '{"title_en": "T", "owner": "x"}',                         'page'),
      -- reviews 2026-12-14 (database M1 / L5, security M1 / M2 / M3 / L1 / L4)
      ('CI64o null button kind',    '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": null, "v": "desk@example.org"}]}]}', 'rows'),
      ('CI64p scalar row',          '{"title_en": "T", "rows": [1]}',                          'rows'),
      ('CI64q scalar button',       '{"title_en": "T", "rows": [{"name_en": "A", "btns": [1]}]}', 'rows'),
      ('CI64r blank row name',      '{"title_en": "T", "rows": [{"name_en": "   "}]}',         'rows'),
      ('CI64s 101-char row AR line', jsonb_build_object('title_en', 'T', 'rows', jsonb_build_array(jsonb_build_object('name_en', 'A', 'line_ar', long101)))::text, 'rows'),
      ('CI64t email with ?bcc=',    '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "desk@example.org?bcc=x@evil.example"}]}]}', 'rows'),
      ('CI64u email, two people',   '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "desk@example.org,x@evil.example"}]}]}', 'rows'),
      ('CI64v email with a quote',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "email", "v": "de\"sk@example.org"}]}]}', 'rows'),
      ('CI64w link with userinfo',  '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "https://bank.example@evil.example/"}]}]}', 'rows'),
      ('CI64x link with a quote',   '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "https://example.org/a\"b"}]}]}', 'rows'),
      ('CI64y link with backslash', '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "https://example.org\\evil"}]}]}', 'rows'),
      ('CI64z link, zero-width',    '{"title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "https://exa\u200bmple.org/"}]}]}', 'rows'),
      ('CI64z2 title, bidi override', '{"title_en": "Villa \u202e21"}',                     'title_en'),
      ('CI64z3 number as title',    '{"title_en": 5}',                                         'title_en'),
      -- R6c (20261215130000): U+061C, the Arabic letter mark, is an invisible direction mark too
      ('CI64z5 AR title, letter mark', '{"title_en": "T", "title_ar": "فيلا \u061c21"}',     'title_ar'),
      ('CI64z6 row AR name, letter mark', '{"title_en": "T", "rows": [{"name_en": "A", "name_ar": "\u061cالشرطة"}]}', 'rows'),
      ('CI64z4 page over 60000 bytes', jsonb_build_object('title_en', 'T', 'body_en', repeat('b', 4000), 'body_ar', repeat('ب', 4000),
                                      'rows', (select jsonb_agg(jsonb_build_object('name_en', repeat('n', 60), 'name_ar', repeat('ن', 60),
                                         'line_en', repeat('l', 100), 'line_ar', repeat('ل', 100), 'btns', jsonb_build_array(
                                           jsonb_build_object('k', 'link', 'v', 'https://example.org/' || repeat('a', 280)),
                                           jsonb_build_object('k', 'link', 'v', 'https://example.org/' || repeat('c', 280)))))
                                         from generate_series(1, 40) i))::text, 'page')
    ) b(label, page, field) loop
    select (x ->> 'updated_at')::timestamptz into seen from jsonb_array_elements(jc_admin_info_list()) x where (x ->> 'id')::uuid = p2;
    e := pg_temp.s52_err(format('select jc_admin_info_save(%L, %L, %L, false)', p2, bad.page, seen));
    if e is distinct from 'BAD_FIELDS/' || bad.field then raise exception 'FAIL % → %', bad.label, e; end if;
    k := k + 1;
  end loop;
  -- nothing was written by the refused saves
  select x ->> 'title_en' into s from jsonb_array_elements(jc_admin_info_list()) x where (x ->> 'id')::uuid = p2;
  if s <> 'Buses (first admin)' then raise exception 'FAIL CI64z refused save wrote: %', s; end if;
  k := k + 1;
  -- CI65–CI70 valid edge values pass: 60-char titles, 100-char lines, 4000-char bodies, 40 rows, 2 buttons,
  -- 3- and 20-digit phones, a 300-char link, a 120-char email, an in-range pin
  select (x ->> 'updated_at')::timestamptz into seen from jsonb_array_elements(jc_admin_info_list()) x where (x ->> 'id')::uuid = p2;
  v := jc_admin_info_save(p2, jsonb_build_object(
         'title_en', repeat('t', 60), 'title_ar', repeat('ع', 60), 'line_en', repeat('l', 100), 'line_ar', repeat('ل', 100),
         'body_en', repeat('b', 4000), 'body_ar', repeat('ب', 4000),
         'rows', (select jsonb_agg(jsonb_build_object('name_en', 'R' || i)) from generate_series(1, 38) i)
                 || jsonb_build_array(
                      jsonb_build_object('name_en', repeat('n', 60), 'line_en', repeat('l', 100), 'btns', jsonb_build_array(
                        jsonb_build_object('k', 'call', 'v', '999'), jsonb_build_object('k', 'call', 'v', '+' || repeat('1', 20)))),
                      jsonb_build_object('name_en', 'Stop', 'btns', jsonb_build_array(
                        jsonb_build_object('k', 'link', 'v', 'https://example.org/' || repeat('a', 280)),
                        jsonb_build_object('k', 'email', 'v', repeat('a', 64) || '@' || repeat('b', 51) || '.org'))))),
       seen, false);
  if jsonb_array_length(v -> 'rows') <> 40 or char_length(v ->> 'body_en') <> 4000 or char_length(v ->> 'title_en') <> 60 then
    raise exception 'FAIL CI65 edges: %', left(v::text, 300); end if;
  k := k + 1;
  seen := (v ->> 'updated_at')::timestamptz;
  v := jc_admin_info_save(p2, '{"title_en": "Stops", "rows": [{"name_en": "Souk", "btns": [{"k": "dir", "v": {"lat": -90, "lng": 180}}]}]}', seen, false);
  if v #> '{rows,0,btns,0,v}' is distinct from '{"lat": -90, "lng": 180}'::jsonb then raise exception 'FAIL CI66 pin edge: %', v; end if;
  k := k + 1;
  -- CI67 the other pin edges, a pin rounded to 6 decimals, mark-as-updated on an update, a stamp the browser has cut to
  -- milliseconds is not STALE (review database M3)
  seen := date_trunc('milliseconds', (v ->> 'updated_at')::timestamptz);
  v := jc_admin_info_save(p2, '{"title_en": "Stops", "rows": [{"name_en": "Souk", "btns": [{"k": "dir", "v": {"lat": 90, "lng": -180}},
         {"k": "dir", "v": {"lat": 24.123456789, "lng": 54.1}}]}]}', seen, true);
  if v #> '{rows,0,btns,0,v}' is distinct from '{"lat": 90, "lng": -180}'::jsonb
     or v #> '{rows,0,btns,1,v}' is distinct from '{"lat": 24.123457, "lng": 54.1}'::jsonb
     or (v ->> 'recent')::boolean is not true then
    raise exception 'FAIL CI67 edges / mark on update: %', v; end if;
  k := k + 1;
  -- CI68 an admin list never shows another community's pages
  perform pg_temp.s52_as(a2);
  v := jc_admin_info_list();
  if jsonb_array_length(v) <> 1 or (v -> 0 ->> 'id')::uuid <> pb then raise exception 'FAIL CI68 other admin list: %', jsonb_array_length(v); end if;
  -- CI69 hide / move without a direction: BAD_FIELDS
  perform pg_temp.s52_as(a1);
  e := pg_temp.s52_err(format('select jc_admin_info_hide(%L, null)', p1));
  if e is distinct from 'BAD_FIELDS/hidden' then raise exception 'FAIL CI69a null hidden → %', e; end if;
  e := pg_temp.s52_err(format('select jc_admin_info_move(%L, null)', p1));
  if e is distinct from 'BAD_FIELDS/up' then raise exception 'FAIL CI69b null up → %', e; end if;
  k := k + 3;
  -- CI70 a signed-in person who hasn't joined any community gets NOT_MEMBER, not someone's pages
  execute 'reset role';
  insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000005207', 'nm@s52.test');
  execute 'set local role authenticated';
  perform pg_temp.s52_as('00000000-0000-4000-8000-000000005207');
  e := pg_temp.s52_err('select jc_info_pages()');
  if e is distinct from 'NOT_MEMBER' then raise exception 'FAIL CI70 not a member → %', e; end if;
  k := k + 1;
  execute 'reset role';   -- the next slice starts as postgres

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's52_community: % checks passed', k;
end
$t$;
