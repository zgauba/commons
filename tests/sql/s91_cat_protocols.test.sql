-- s91 — CC-8a: the pages behind the Protocols tab in Community Cats (contract docs/plans/CC-8a-contract.md rows 1–3).
-- Migration: 20261230160000_cc8a_cat_protocols.sql. Own communities (testville91, testville91b), never a real one.
-- Every page, name and number here is made up.
do $t$
declare
  co uuid := '00000000-0000-4000-8000-000000009101';  -- Cats coordinator
  ca uuid := '00000000-0000-4000-8000-000000009102';  -- community admin
  vo uuid := '00000000-0000-4000-8000-000000009103';  -- Cats volunteer
  re uuid := '00000000-0000-4000-8000-000000009104';  -- resident
  pe uuid := '00000000-0000-4000-8000-000000009105';  -- admins of the other sections
  ev uuid := '00000000-0000-4000-8000-000000009106';
  bo uuid := '00000000-0000-4000-8000-000000009107';
  ma uuid := '00000000-0000-4000-8000-000000009108';
  cb uuid := '00000000-0000-4000-8000-000000009111';  -- testville91b: coordinator, resident
  rb uuid := '00000000-0000-4000-8000-000000009112';
  nm uuid := '00000000-0000-4000-8000-000000009121';  -- signed in, joined nowhere
  full_e jsonb; full_p jsonb; got jsonb; c record; u uuid; v text; f text; k int := 0; n int;
  e1 uuid; p1 uuid; e2 uuid; p2 uuid; e3 uuid; b1 uuid; b2 uuid; seen timestamptz; stamp timestamptz;
  content text[] := array['title_en', 'title_ar', 'line_en', 'line_ar', 'body_en', 'body_ar', 'rows'];
  row_1 jsonb := '{"name_en": "Desk (sample)", "btns": [{"k": "call", "v": "999"}]}';
begin
  execute $f$create function pg_temp.s91_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  -- a query as this person (null = signed out), through the app's own role: its first value, or the error and its detail
  execute $f$create function pg_temp.s91_do(u uuid, q text) returns text language plpgsql as
    $b$ declare r text; d text; begin
      perform pg_temp.s91_as(u);
      if u is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
      begin execute q into r;
      exception when others then get stacked diagnostics d = pg_exception_detail; r := sqlerrm || coalesce('/' || nullif(d, ''), ''); end;
      execute 'reset role'; perform pg_temp.s91_as(null); return r; end $b$$f$;
  execute $f$create function pg_temp.s91_save(u uuid, id uuid, page jsonb, seen timestamptz default null, mark boolean default false) returns text language sql as
    $b$ select pg_temp.s91_do(u, format('select public.jc_cat_protocol_save(%L, %L, %L, %L)', id, page, seen, mark)) $b$$f$;
  -- a list as this person: the English names in order, or the error
  execute $f$create function pg_temp.s91_names(u uuid, fn text) returns text language plpgsql as
    $b$ declare r text := pg_temp.s91_do(u, format('select public.%I()', fn)); begin
      if r is null or r not like '[%' then return r; end if;
      return (select coalesce(string_agg(x ->> 'title_en', ' ' order by o), '') from jsonb_array_elements(r::jsonb) with ordinality t(x, o)); end $b$$f$;
  -- one page out of a list as this person
  execute $f$create function pg_temp.s91_page(u uuid, fn text, id uuid) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(pg_temp.s91_do(u, format('select public.%I()', fn))::jsonb) x where x ->> 'id' = id::text $b$$f$;
  -- the names of a page's fields; and the page cut down to the given fields
  execute $f$create function pg_temp.s91_keys(p jsonb) returns text language sql as
    $b$ select string_agg(x, ' ' order by x collate "C") from jsonb_object_keys(p) x $b$$f$;
  execute $f$create function pg_temp.s91_cut(p jsonb, ks text[]) returns jsonb language sql as
    $b$ select jsonb_object_agg(x, p -> x) from unnest(ks) x $b$$f$;

  -- ---------- fixtures ----------
  insert into auth.users (id, email) select x, 'u' || right(x::text, 4) || '@s91.test' from unnest(array[co, ca, vo, re, pe, ev, bo, ma, cb, rb, nm]) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  select x, x, 24.53, 54.43, '{"events":{"enabled":true},"bookings":{"enabled":true},"pets":{"enabled":true},"marketplace":{"enabled":true},"cats":{"enabled":true}}'
    from unnest(array['testville91', 'testville91b']) x;
  insert into jc_accounts (user_id, community_id, display_name)
  select x, case when x in (cb, rb) then 'testville91b' else 'testville91' end, 'Person (sample)' from unnest(array[co, ca, vo, re, pe, ev, bo, ma, cb, rb]) x;
  insert into jc_module_admins (user_id, community_id, scope) values (co, 'testville91', 'cats'), (ca, 'testville91', 'community'),
    (vo, 'testville91', 'cats_vol'), (pe, 'testville91', 'pets'), (ev, 'testville91', 'events'), (bo, 'testville91', 'bookings'),
    (ma, 'testville91', 'marketplace'), (cb, 'testville91b', 'cats');

  -- ---------- nothing written yet ----------
  foreach u in array array[re, vo, co] loop
    v := pg_temp.s91_do(u, 'select public.jc_cat_protocols_public()');
    if v is distinct from '[]' then raise exception 'FAIL P01 empty list: %', v; end if;
    k := k + 1;
  end loop;
  v := pg_temp.s91_do(co, 'select public.jc_cat_protocols_programme()');
  if v is distinct from '[]' then raise exception 'FAIL P02 empty programme list: %', v; end if;
  -- the migration wrote no page in any community that was there before
  select count(*) into n from jc_cat_protocols p join pg_temp.jc_test_modules_before b on b.id = p.community_id;
  if n <> 0 then raise exception 'FAIL P03 % pages in communities that existed before', n; end if;
  k := k + 2;

  -- ---------- row 1: two full pages, saved by a coordinator ----------
  full_e := jsonb_build_object('audience', 'everyone', 'title_en', 'E1', 'title_ar', 'قطة مصابة (مثال)',
    'line_en', 'What to do first (sample)', 'line_ar', 'ما العمل أولاً (مثال)',
    'body_en', E'- Keep your distance (sample)\n  - Note the place\n- Call the desk', 'body_ar', E'- ابتعد قليلاً (مثال)\n- اتصل بالمكتب',
    'rows', '[{"name_en": "Desk (sample)", "name_ar": "المكتب (مثال)", "line_en": "All day", "line_ar": "طوال اليوم",
               "btns": [{"k": "call", "v": "+971 2 000 0000"}, {"k": "link", "v": "https://wa.me/97120000000?text=Injured%20cat"}]},
              {"name_en": "Clinic (sample)", "btns": [{"k": "email", "v": "clinic@example.org"}, {"k": "dir", "v": {"lat": 24.531234, "lng": 54.431234}}]},
              {"name_en": "A row without buttons (sample)"}]'::jsonb);
  full_p := full_e || jsonb_build_object('audience', 'programme', 'title_en', 'P1', 'title_ar', 'الإطعام (مثال)',
    'body_en', E'- Programme steps (sample)\n- Second step');
  v := pg_temp.s91_save(co, null, full_e);
  if v not like '{%' then raise exception 'FAIL P04 a coordinator adds a page: %', v; end if;
  e1 := (v::jsonb ->> 'id')::uuid;
  v := pg_temp.s91_save(co, null, full_p);
  if v not like '{%' then raise exception 'FAIL P05 a coordinator adds a programme page: %', v; end if;
  p1 := (v::jsonb ->> 'id')::uuid;
  k := k + 2;
  -- read back complete, by everyone allowed to; P08 is every field their app is given, so a resident's page can't hint at others
  for c in select * from (values
      ('resident',             re, 'jc_cat_protocols_public',    e1, full_e, ''),
      ('volunteer, public',    vo, 'jc_cat_protocols_public',    e1, full_e, ''),
      ('coordinator, public',  co, 'jc_cat_protocols_public',    e1, full_e, ''),
      ('volunteer',            vo, 'jc_cat_protocols_programme', e1, full_e, 'audience '),
      ('volunteer, P1',        vo, 'jc_cat_protocols_programme', p1, full_p, 'audience '),
      ('coordinator',          co, 'jc_cat_protocols_programme', e1, full_e, 'all'),
      ('coordinator, P1',      co, 'jc_cat_protocols_programme', p1, full_p, 'all'),
      ('community admin, P1',  ca, 'jc_cat_protocols_programme', p1, full_p, 'all')) t(who, usr, fn, id, page, extra) loop
    got := pg_temp.s91_page(c.usr, c.fn, c.id);
    if got is null or pg_temp.s91_cut(got, content) is distinct from pg_temp.s91_cut(c.page, content) then
      raise exception 'FAIL P06 % reads back: %', c.who, got; end if;
    if c.extra <> '' and got ->> 'audience' is distinct from c.page ->> 'audience' then raise exception 'FAIL P07 % audience: %', c.who, got; end if;
    v := case c.extra when 'all' then 'audience body_ar body_en created_at hidden id line_ar line_en marked_at recent rows sort title_ar title_en updated_at'
                      else c.extra || 'body_ar body_en id line_ar line_en recent rows title_ar title_en updated_at' end;
    if c.extra <> '' then got := got - 'howto'; end if;   -- CHT: the programme is told where a page came from (s102); a resident never is
    if pg_temp.s91_keys(got) is distinct from v then raise exception 'FAIL P08 % is given: %', c.who, pg_temp.s91_keys(got); end if;
    k := k + case when c.extra = '' then 2 else 3 end;
  end loop;

  -- ---------- row 1: who reads what ----------
  e2 := (pg_temp.s91_save(ca, null, '{"audience": "everyone", "title_en": "E2hid"}')::jsonb ->> 'id')::uuid;   -- a community admin writes too
  p2 := (pg_temp.s91_save(co, null, '{"audience": "programme", "title_en": "P2hid"}')::jsonb ->> 'id')::uuid;
  e3 := (pg_temp.s91_save(co, null, '{"audience": "everyone", "title_en": "E3"}')::jsonb ->> 'id')::uuid;
  b1 := (pg_temp.s91_save(cb, null, '{"audience": "everyone", "title_en": "B1"}')::jsonb ->> 'id')::uuid;
  b2 := (pg_temp.s91_save(cb, null, '{"audience": "programme", "title_en": "B2"}')::jsonb ->> 'id')::uuid;
  v := pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, true) ->> ''hidden''', e2))
    || pg_temp.s91_do(ca, format('select public.jc_cat_protocol_hide(%L, true) ->> ''hidden''', p2));
  if v is distinct from 'truetrue' then raise exception 'FAIL P09 hide: %', v; end if;
  k := k + 1;
  for c in select * from (values
      ('resident',              re, 'E1 E3',    'NOT_ADMIN'),
      ('Pets admin',            pe, 'E1 E3',    'NOT_ADMIN'),
      ('Events admin',          ev, 'E1 E3',    'NOT_ADMIN'),
      ('Bookings admin',        bo, 'E1 E3',    'NOT_ADMIN'),
      ('Marketplace admin',     ma, 'E1 E3',    'NOT_ADMIN'),
      ('volunteer',             vo, 'E1 E3',    'E1 P1 E3'),
      ('coordinator',           co, 'E1 E3',    'E1 P1 E2hid P2hid E3'),
      ('community admin',       ca, 'E1 E3',    'E1 P1 E2hid P2hid E3'),
      ('other coordinator',     cb, 'B1',       'B1 B2'),
      ('other resident',        rb, 'B1',       'NOT_ADMIN'),
      ('joined nowhere',        nm, 'NOT_MEMBER', 'NOT_MEMBER')) t(who, usr, pub, prog) loop
    v := pg_temp.s91_names(c.usr, 'jc_cat_protocols_public');
    if v is distinct from c.pub then raise exception 'FAIL P10 % reads: %', c.who, v; end if;
    v := pg_temp.s91_names(c.usr, 'jc_cat_protocols_programme');
    if v is distinct from c.prog then raise exception 'FAIL P11 % reads the programme''s: %', c.who, v; end if;
    k := k + 2;
  end loop;

  -- ---------- row 2: who writes ----------
  select count(*) into n from jc_admin_log where community_id in ('testville91', 'testville91b');
  if n <> 9 then raise exception 'FAIL P12 % log rows after 7 saves and 2 hides', n; end if;
  if exists (select 1 from jc_admin_log where community_id in ('testville91', 'testville91b')
              and pg_temp.s91_keys(target) is distinct from case action when 'cat_protocol_save' then 'audience page' when 'cat_protocol_hide' then 'hidden page' end) then
    raise exception 'FAIL P13 the log holds more, or less, than the page and who it is for'; end if;
  if (select count(*) from jc_admin_log l join jc_cat_protocols p on p.id::text = l.target ->> 'page' and p.audience = l.target ->> 'audience'
       where l.action = 'cat_protocol_save' and l.community_id in ('testville91', 'testville91b')) <> 7 then raise exception 'FAIL P13b who a page is for, in the log'; end if;
  if (select actor from jc_admin_log where action = 'cat_protocol_save' and target ->> 'page' = e2::text) is distinct from ca then
    raise exception 'FAIL P14 the log''s person'; end if;
  k := k + 4;
  select updated_at into seen from jc_cat_protocols where id = e3;
  -- everything these people may not do; the right p_seen, so only the role can refuse them
  for c in select w.who, w.usr, w.want, q.q from (values
      ('volunteer', vo, 'NOT_ADMIN'), ('resident', re, 'NOT_ADMIN'), ('Pets admin', pe, 'NOT_ADMIN'), ('Events admin', ev, 'NOT_ADMIN'),
      ('Bookings admin', bo, 'NOT_ADMIN'), ('Marketplace admin', ma, 'NOT_ADMIN'), ('other coordinator', cb, 'NOT_FOUND')) w(who, usr, want),
      (values (format('select public.jc_cat_protocol_save(%L, %L, %L, false)', e3, '{"audience": "everyone", "title_en": "Changed"}', seen)),
              (format('select public.jc_cat_protocol_hide(%L, true)', e3)), (format('select public.jc_cat_protocol_hide(%L, false)', e2)),
              (format('select public.jc_cat_protocol_move(%L, true)', e3))) q(q) loop
    v := pg_temp.s91_do(c.usr, c.q);
    if v is distinct from c.want then raise exception 'FAIL P15 % → %: %', c.who, c.q, v; end if;
    k := k + 1;
  end loop;
  foreach u in array array[vo, re, pe, ev, bo, ma] loop
    v := pg_temp.s91_save(u, null, '{"audience": "everyone", "title_en": "New"}');
    if v is distinct from 'NOT_ADMIN' then raise exception 'FAIL P16 % adds a page: %', u, v; end if;
    k := k + 1;
  end loop;
  -- signed out: no function; and nobody reaches the table itself
  foreach f in array array['jc_cat_protocols_public()', 'jc_cat_protocols_programme()', 'jc_cat_protocol_save(null, null, null, null)',
                           'jc_cat_protocol_hide(null, null)', 'jc_cat_protocol_move(null, null)'] loop
    v := pg_temp.s91_do(null, 'select public.' || f);
    if v is null or v not like 'permission denied for function%' then raise exception 'FAIL P17 signed out, %: %', f, v; end if;
    k := k + 1;
  end loop;
  foreach u in array array[null, re, co]::uuid[] loop
    foreach f in array array['select title_en from public.jc_cat_protocols', 'delete from public.jc_cat_protocols returning id::text',
                             'update public.jc_cat_protocols set hidden = false returning id::text',
                             'insert into public.jc_cat_protocols (community_id, audience, title_en) values (''testville91'', ''everyone'', ''X'') returning id::text'] loop
      v := pg_temp.s91_do(u, f);
      if v is null or v not like 'permission denied for table%' then raise exception 'FAIL P18 the table itself, %: %', f, v; end if;
      k := k + 1;
    end loop;
  end loop;
  if pg_temp.s91_names(co, 'jc_cat_protocols_programme') is distinct from 'E1 P1 E2hid P2hid E3'
     or (select count(*) from jc_admin_log where community_id in ('testville91', 'testville91b')) <> 9 then
    raise exception 'FAIL P19 a refused write left something behind'; end if;
  k := k + 1;

  -- ---------- row 2: what is refused, for a new page and for a change ----------
  for c in select * from (values
      ('no choice',              '{"title_en": "T"}'::jsonb,                                            'audience'),
      ('choice null',            '{"title_en": "T", "audience": null}',                                 'audience'),
      ('choice blank',           '{"title_en": "T", "audience": ""}',                                   'audience'),
      ('another choice',         '{"title_en": "T", "audience": "Everyone"}',                           'audience'),
      ('no English name',        '{"audience": "everyone", "title_ar": "مثال"}',                        'title_en'),
      ('blank English name',     '{"audience": "everyone", "title_en": "  "}',                          'title_en'),
      ('61-character name',      jsonb_build_object('audience', 'everyone', 'title_en', repeat('x', 61)), 'title_en'),
      ('61-character AR name',   jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'title_ar', repeat('x', 61)), 'title_ar'),
      ('101-character line',     jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'line_en', repeat('x', 101)), 'line_en'),
      ('101-character AR line',  jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'line_ar', repeat('x', 101)), 'line_ar'),
      ('4,001-character text',   jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'body_en', repeat('x', 4001)), 'body_en'),
      ('4,001-character AR text', jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'body_ar', repeat('x', 4001)), 'body_ar'),
      ('41 rows',                jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'rows', (select jsonb_agg(row_1) from generate_series(1, 41))), 'rows'),
      ('3 buttons',              '{"audience": "everyone", "title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "call", "v": "999"}, {"k": "call", "v": "998"}, {"k": "call", "v": "997"}]}]}', 'rows'),
      ('http link',              '{"audience": "everyone", "title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "http://example.org"}]}]}', 'rows'),
      ('javascript link',        '{"audience": "everyone", "title_en": "T", "rows": [{"name_en": "A", "btns": [{"k": "link", "v": "javascript:alert(1)"}]}]}', 'rows'),
      ('an unknown field',       '{"audience": "everyone", "title_en": "T", "hidden": true}',           'page'),
      ('not a page',             '[]',                                                                  'page'),
      ('nothing',                null,                                                                  'page'),
      ('over 60,000 bytes',      jsonb_build_object('audience', 'everyone', 'title_en', 'T', 'body_en', repeat('x', 60000)), 'page')) t(what, page, field) loop
    v := pg_temp.s91_save(co, null, c.page) || ' ' || pg_temp.s91_save(co, e3, c.page, seen);
    if v is distinct from format('BAD_FIELDS/%s BAD_FIELDS/%s', c.field, c.field) then raise exception 'FAIL P20 %: %', c.what, left(v, 300); end if;
    k := k + 1;
  end loop;
  v := pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, null)', e3)) || ' ' || pg_temp.s91_do(co, format('select public.jc_cat_protocol_move(%L, null)', e3));
  if v is distinct from 'BAD_FIELDS/hidden BAD_FIELDS/up' then raise exception 'FAIL P21 hide and move without a direction: %', v; end if;
  if (select count(*) from jc_cat_protocols where community_id = 'testville91') <> 5
     or not exists (select 1 from jc_cat_protocols where id = e3 and title_en = 'E3' and updated_at = seen) then
    raise exception 'FAIL P22 a refused save wrote'; end if;
  -- the table holds the line by itself too: the choice is required and has no default
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'jc_cat_protocols' and column_name = 'audience'
        and is_nullable = 'NO' and column_default is null) <> 1 then raise exception 'FAIL P23 audience is optional or has a default'; end if;
  k := k + 3;
  -- the largest page allowed is accepted, and an omitted field is cleared by the next save
  v := pg_temp.s91_save(co, e3, jsonb_build_object('audience', 'everyone', 'title_en', repeat('t', 60), 'line_en', repeat('l', 100),
         'body_en', repeat('b', 4000), 'body_ar', repeat('ب', 4000), 'rows', (select jsonb_agg(row_1) from generate_series(1, 40))), seen);
  if v not like '{%' or jsonb_array_length(v::jsonb -> 'rows') <> 40 or char_length(v::jsonb ->> 'body_ar') <> 4000 then
    raise exception 'FAIL P24 the largest page: %', left(v, 300); end if;
  v := pg_temp.s91_save(co, e3, '{"audience": "everyone", "title_en": "E3"}', (v::jsonb ->> 'updated_at')::timestamptz);
  if v not like '{%' or v::jsonb -> 'rows' <> '[]' or v::jsonb ->> 'body_en' is not null then raise exception 'FAIL P25 omitted fields: %', left(v, 300); end if;
  k := k + 2;

  -- ---------- row 2: STALE ----------
  -- an hour-old stamp, so the check never depends on two saves landing in different milliseconds
  update jc_cat_protocols set updated_at = date_trunc('milliseconds', now()) - interval '1 hour' + interval '0.4 milliseconds'
   where id = e3 returning updated_at into seen;
  v := pg_temp.s91_save(co, e3, '{"audience": "everyone", "title_en": "E3"}', null);
  if v is distinct from 'STALE' then raise exception 'FAIL P26 a change without p_seen: %', v; end if;
  v := pg_temp.s91_save(ca, e3, '{"audience": "everyone", "title_en": "E3new"}', date_trunc('milliseconds', seen));   -- what a browser sends back
  if v not like '{%' then raise exception 'FAIL P27 a save with the stamp cut to milliseconds: %', v; end if;
  v := pg_temp.s91_save(co, e3, '{"audience": "programme", "title_en": "E3old"}', seen);
  if v is distinct from 'STALE' then raise exception 'FAIL P28 saving over a newer version: %', v; end if;
  if (select title_en || '/' || audience from jc_cat_protocols where id = e3) is distinct from 'E3new/everyone' then
    raise exception 'FAIL P29 the newer version is gone'; end if;
  k := k + 4;

  -- ---------- hide and show; changing who a page is for ----------
  select updated_at into stamp from jc_cat_protocols where id = e1;
  select count(*) into n from jc_admin_log where community_id = 'testville91' and action = 'cat_protocol_hide';
  v := pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, true) ->> ''hidden''', e1))
    || pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, true) ->> ''hidden''', e1));
  if v is distinct from 'truetrue' or pg_temp.s91_names(re, 'jc_cat_protocols_public') is distinct from 'E3new'
     or pg_temp.s91_names(vo, 'jc_cat_protocols_programme') is distinct from 'P1 E3new' then
    raise exception 'FAIL P30 hidden: % %', v, pg_temp.s91_names(re, 'jc_cat_protocols_public'); end if;
  if (select count(*) from jc_admin_log where community_id = 'testville91' and action = 'cat_protocol_hide') <> n + 1 then
    raise exception 'FAIL P31 hiding twice is logged once'; end if;
  if (select updated_at from jc_cat_protocols where id = e1) is distinct from stamp then raise exception 'FAIL P32 hiding made an open edit stale'; end if;
  v := pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, false) ->> ''hidden''', e1));
  if v is distinct from 'false' or pg_temp.s91_names(re, 'jc_cat_protocols_public') is distinct from 'E1 E3new' then raise exception 'FAIL P33 shown again: %', v; end if;
  v := pg_temp.s91_save(co, e1, full_e || '{"audience": "programme"}', stamp);
  if v not like '{%' or pg_temp.s91_names(re, 'jc_cat_protocols_public') is distinct from 'E3new'
     or pg_temp.s91_names(vo, 'jc_cat_protocols_programme') is distinct from 'E1 P1 E3new' then
    raise exception 'FAIL P34 a page turned programme only: %', left(v, 200); end if;
  if not exists (select 1 from jc_admin_log where action = 'cat_protocol_save' and target = jsonb_build_object('page', e1, 'audience', 'programme')) then
    raise exception 'FAIL P34b the change isn''t in the log'; end if;
  v := pg_temp.s91_save(co, e1, full_e, (v::jsonb ->> 'updated_at')::timestamptz);
  if v not like '{%' or pg_temp.s91_names(re, 'jc_cat_protocols_public') is distinct from 'E1 E3new' then raise exception 'FAIL P35 and back: %', left(v, 200); end if;
  k := k + 7;

  -- ---------- order ----------
  -- equal numbers don't stick; the pages then go by when they were made
  update jc_cat_protocols p set sort = 1, created_at = now() + x.o * interval '1 second'
    from unnest(array[e1, p1, e2, p2, e3]) with ordinality x(id, o) where p.id = x.id;
  for c in select * from (values
      (1, e3, true,  'E1 P1 E2hid E3new P2hid'),
      (2, e1, true,  'E1 P1 E2hid E3new P2hid'),   -- already first
      (3, p2, false, 'E1 P1 E2hid E3new P2hid'),   -- already last
      (4, e1, false, 'P1 E1 E2hid E3new P2hid'),
      (5, e3, true,  'P1 E1 E3new E2hid P2hid'),
      (6, e3, true,  'P1 E3new E1 E2hid P2hid')) t(o, id, up, want) order by o loop
    v := pg_temp.s91_do(co, format('select string_agg(x ->> ''title_en'', '' '' order by o) from jsonb_array_elements(public.jc_cat_protocol_move(%L, %L)) with ordinality t(x, o)', c.id, c.up));
    if v is distinct from c.want then raise exception 'FAIL P36 move %: %', c.o, v; end if;
    k := k + 1;
  end loop;
  if pg_temp.s91_names(re, 'jc_cat_protocols_public') is distinct from 'E3new E1' or pg_temp.s91_names(cb, 'jc_cat_protocols_programme') is distinct from 'B1 B2' then
    raise exception 'FAIL P37 the order residents see'; end if;
  v := pg_temp.s91_do(co, format('select public.jc_cat_protocol_move(%L, true)', b2)) || ' ' || pg_temp.s91_do(co, format('select public.jc_cat_protocol_hide(%L, true)', b2))
    || ' ' || pg_temp.s91_save(co, b2, '{"audience": "everyone", "title_en": "X"}', (select updated_at from jc_cat_protocols where id = b2));
  if v is distinct from 'NOT_FOUND NOT_FOUND NOT_FOUND' then raise exception 'FAIL P38 another community''s page: %', v; end if;
  k := k + 2;

  -- ---------- "Updated" for 7 days, only when asked for ----------
  if (pg_temp.s91_page(re, 'jc_cat_protocols_public', e1) ->> 'recent') is distinct from 'false' then raise exception 'FAIL P39 marked without asking'; end if;
  v := pg_temp.s91_save(co, e1, full_e, (select updated_at from jc_cat_protocols where id = e1), true);
  if (pg_temp.s91_page(re, 'jc_cat_protocols_public', e1) ->> 'recent') is distinct from 'true' then raise exception 'FAIL P40 marked: %', left(v, 200); end if;
  v := pg_temp.s91_save(co, e1, full_e, (select updated_at from jc_cat_protocols where id = e1), false);
  if v not like '{%' or (pg_temp.s91_page(re, 'jc_cat_protocols_public', e1) ->> 'recent') is distinct from 'true' then
    raise exception 'FAIL P40b an ordinary save took the mark away: %', left(v, 200); end if;
  v := pg_temp.s91_save(cb, null, '{"audience": "everyone", "title_en": "B marked"}', null, true);
  if v not like '{%' or (pg_temp.s91_page(rb, 'jc_cat_protocols_public', (v::jsonb ->> 'id')::uuid) ->> 'recent') is distinct from 'true' then
    raise exception 'FAIL P40c a new page saved with the mark: %', left(v, 200); end if;
  update jc_cat_protocols set marked_at = now() - interval '7 days 1 minute' where id = e1;
  if (pg_temp.s91_page(re, 'jc_cat_protocols_public', e1) ->> 'recent') is distinct from 'false' then raise exception 'FAIL P41 still marked after 7 days'; end if;
  k := k + 5;

  -- ---------- row 2: 30 pages, per community ----------
  insert into jc_cat_protocols (community_id, audience, title_en, sort) select 'testville91', 'programme', 'Filler ' || i, 100 + i from generate_series(1, 24) i;
  v := pg_temp.s91_save(co, null, '{"audience": "everyone", "title_en": "Page 30"}');
  if v not like '{%' then raise exception 'FAIL P42 the 30th page: %', v; end if;
  v := pg_temp.s91_save(co, null, '{"audience": "everyone", "title_en": "Page 31"}');
  if v is distinct from 'TOO_MANY' then raise exception 'FAIL P43 the 31st page: %', left(v, 200); end if;
  v := pg_temp.s91_save(cb, null, '{"audience": "everyone", "title_en": "B3"}');
  if v not like '{%' then raise exception 'FAIL P44 another community''s limit: %', v; end if;
  k := k + 3;

  -- ---------- row 2: Cats off ----------
  update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'false') where id = 'testville91';
  for c in select w.usr, q.q, 'MODULE_OFF' as want from (values (co), (ca)) w(usr),
      (values ('select public.jc_cat_protocols_public()'), ('select public.jc_cat_protocols_programme()'),
              ('select public.jc_cat_protocol_save(null, ''{"audience": "everyone", "title_en": "T"}'', null, false)'),
              (format('select public.jc_cat_protocol_hide(%L, true)', e1)), (format('select public.jc_cat_protocol_move(%L, true)', e1))) q(q)
    union all select w.usr, q.q, 'MODULE_OFF' from (values (re), (vo)) w(usr),
      (values ('select public.jc_cat_protocols_public()'), ('select public.jc_cat_protocols_programme()')) q(q)
    -- the role comes first in the writes, as in the other Cats writes
    union all select w.usr, q.q, 'NOT_ADMIN' from (values (re), (vo)) w(usr),
      (values ('select public.jc_cat_protocol_save(null, ''{"audience": "everyone", "title_en": "T"}'', null, false)'),
              (format('select public.jc_cat_protocol_hide(%L, true)', e1)), (format('select public.jc_cat_protocol_move(%L, true)', e1))) q(q) loop
    v := pg_temp.s91_do(c.usr, c.q);
    if v is distinct from c.want then raise exception 'FAIL P45 Cats off, %, not %: %', c.q, c.want, left(v, 200); end if;
    k := k + 1;
  end loop;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's91_cat_protocols: % checks passed', k;
end
$t$;
