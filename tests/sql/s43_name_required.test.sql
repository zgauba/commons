-- SN-2a — name required at sign-up (DB half).
-- Done-when (docs/plans/SN-2a-contract.md): row 1 NR01–NR03 · row 2 NR04–NR09 · row 3 NR10–NR13 · row 4 NR14.
-- Own communities (testville43, testville43b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000004301';  -- community admin (community code)
  r1 uuid := '00000000-0000-4000-8000-000000004302';  -- new resident
  r2 uuid := '00000000-0000-4000-8000-000000004303';  -- resident in the same home
  ea uuid := '00000000-0000-4000-8000-000000004304';  -- Events-only module admin
  ob uuid := '00000000-0000-4000-8000-000000004305';  -- member of testville43b
  old uuid := '00000000-0000-4000-8000-000000004306'; -- an account made before SN-2a (row inserted directly)
  m_r1 text; m_r2 text; v jsonb; x jsonb; k int := 0; n int; e text; tok text; s text;
begin
  execute $f$create function pg_temp.s43_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s43_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s43_as(uuid), pg_temp.s43_err(text) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s43.test'), (r1, 'rone@s43.test'), (r2, 'r2@s43.test'),
    (ea, 'ea@s43.test'), (ob, 'ob@s43.test'), (old, 'old@s43.test');
  m_r1 := jc_mask_email('rone@s43.test'); m_r2 := jc_mask_email('r2@s43.test');
  insert into jc_communities (id, name_en, map_lat, map_lng) values
    ('testville43', 'Testville 43', 24.53, 54.43), ('testville43b', 'Testville 43b', 24.53, 54.43);
  insert into jc_villages (community_id, key, name_en) values ('testville43', 'north', 'North');
  perform jc_code_set('testville43', 'join', 'S43-JOIN-CODE-01');
  perform jc_code_set('testville43', 'community', 'S43-COMMUNITY-01');
  perform jc_code_set('testville43b', 'join', 'S43-JOIN-CODE-02');
  insert into jc_accounts (user_id, community_id) values (old, 'testville43');   -- as before SN-2a: column default

  -- NR01 an account that existed before (no name, inserted without the column) is not marked
  if (select name_needed from jc_accounts where user_id = old) is not false then
    raise exception 'FAIL NR01 a pre-existing account is marked as needing a name'; end if;
  k := k + 1;

  execute 'set local role authenticated';
  perform pg_temp.s43_as(c1); perform jc_join('testville43', 'S43-JOIN-CODE-01'); perform jc_admin_unlock('S43-COMMUNITY-01');
  perform pg_temp.jc_test_role(c1, 'community');   -- FBR M2: only a named community admin adds admins
  perform jc_display_name_set('Cee');

  -- NR02 a new member is marked (jc_me_get says so) until a valid name is saved
  perform pg_temp.s43_as(r1);
  v := jc_join('testville43', 'S43-JOIN-CODE-01');
  if (v #>> '{account,name_needed}')::boolean is not true then
    raise exception 'FAIL NR02 new member not marked: %', v -> 'account'; end if;
  if (jc_me_get() #>> '{account,name_needed}')::boolean is not true then raise exception 'FAIL NR02b jc_me_get'; end if;
  -- a double submit (already a member) still answers, and keeps the mark
  v := jc_join('testville43', 'S43-JOIN-CODE-01');
  if (v #>> '{account,name_needed}')::boolean is not true then raise exception 'FAIL NR02c rejoin cleared the mark'; end if;
  k := k + 3;

  -- NR03 a valid name clears the mark
  v := jc_display_name_set('Rana');
  if (v #>> '{account,name_needed}')::boolean is not false or v #>> '{account,display_name}' <> 'Rana' then
    raise exception 'FAIL NR03 valid name: %', v -> 'account'; end if;
  k := k + 1;

  -- NR04 cleaning: bidi overrides, zero-width, controls removed; inner runs of spaces become one
  v := jc_display_name_set(E'  Ra‮na  ​  K\u0007han⁦  ');
  if v #>> '{account,display_name}' <> 'Rana Khan' then
    raise exception 'FAIL NR04 cleaned name is %', v #>> '{account,display_name}'; end if;
  k := k + 1;

  -- NR05 only the first 200 characters are read: 300 spaces then a name is nothing → BAD_NAME, not "Zee"
  e := pg_temp.s43_err(format('select jc_display_name_set(%L)', repeat(' ', 300) || 'Zee'));
  if e is distinct from 'BAD_NAME' then raise exception 'FAIL NR05 200-character bound: %', e; end if;
  if jc_me_get() #>> '{account,display_name}' <> 'Rana Khan' then raise exception 'FAIL NR05b name changed'; end if;
  k := k + 2;

  -- NR06 empty / only invisible → BAD_NAME (for everyone, including null)
  foreach s in array array['', '   ', E'​‮⁦', E'\t\n'] loop
    e := pg_temp.s43_err(format('select jc_display_name_set(%L)', s));
    if e is distinct from 'BAD_NAME' then raise exception 'FAIL NR06 empty-ish % → %', to_json(s), e; end if;
    k := k + 1;
  end loop;
  -- review fixes: names made only of blank-looking characters (NBSP, soft hyphen, Hangul filler, ideographic space,
  -- word joiner, variation selector, Braille blank) or with no letter or digit at all
  foreach s in array array[E'\u00A0', E'\u00AD', E'\u3164', E'\u3000\u3000', E'\u2060', E'\uFE0F', E'\u2800', '...', '-- --'] loop
    e := pg_temp.s43_err(format('select jc_display_name_set(%L)', s));
    if e is distinct from 'BAD_NAME' then raise exception 'FAIL NR06b blank-looking % → %', to_json(s), e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s43_err('select jc_display_name_set(null)');
  if e is distinct from 'BAD_NAME' then raise exception 'FAIL NR06n null → %', e; end if;
  k := k + 1;

  -- NR07 longer than 40 after cleaning → BAD_NAME; exactly 40 is fine
  e := pg_temp.s43_err(format('select jc_display_name_set(%L)', repeat('a', 41)));
  if e is distinct from 'BAD_NAME' then raise exception 'FAIL NR07 41 chars → %', e; end if;
  v := jc_display_name_set(repeat('b', 40) || E'​​');
  if char_length(v #>> '{account,display_name}') <> 40 then raise exception 'FAIL NR07b 40 chars refused'; end if;
  k := k + 2;

  -- NR08 reserved names (EN + AR, any case, spaces ignored) → RESERVED_NAME
  foreach s in array array['Admin', 'ADMIN', 'ad min', 'Administrator', 'organiser', 'Organizer Tools', 'Moderator',
                           'Commons', 'Official', 'Management', 'Security', 'Support', 'Settings', 'The Community',
                           'Courts', 'Cats', 'المدير', 'مشرف', 'الإدارة', 'أدوات المنظمين', 'القطط', E'Ad\u200Bmin',
                           -- review fixes: invisibles, punctuation, affixes, Arabic spelling variants, fullwidth
                           E'Ad\u00ADmin', E'Admin\u2060', E'Ad\u00A0min', 'Admin.', 'Admin 1', '@Admin', '-Admin-',
                           'Commons Admin', 'The Admin', 'Team Support', 'المـدير', 'الادارة', 'مُدير', 'المشرف ١',
                           E'\uFF21\uFF44\uFF4D\uFF49\uFF4E'] loop
    e := pg_temp.s43_err(format('select jc_display_name_set(%L)', s));
    if e is distinct from 'RESERVED_NAME' then raise exception 'FAIL NR08 % → %', s, e; end if;
    k := k + 1;
  end loop;

  -- NR09 ordinary names are allowed, incl. ones that contain a staff word inside a longer word, other scripts,
  -- apostrophes and hyphens; an NBSP inside a name becomes a plain space
  foreach s in array array['Adminah', 'Padmini', 'Mohammed', 'محمد', 'Иван', 'O''Brien', 'Ana-Maria', 'Zee 2', 'نورة'] loop
    v := jc_display_name_set(s);
    if v #>> '{account,display_name}' <> s then raise exception 'FAIL NR09 % → %', s, v #>> '{account,display_name}'; end if;
    k := k + 1;
  end loop;
  v := jc_display_name_set(E'Rana\u00A0\u00A0Khan');
  if v #>> '{account,display_name}' <> 'Rana Khan' then raise exception 'FAIL NR09b NBSP → %', v #>> '{account,display_name}'; end if;
  v := jc_display_name_set('Rana');
  k := k + 1;

  -- homes for the Households list
  perform jc_home_claim('north', 'villa', null, '43');
  perform pg_temp.s43_as(r2); perform jc_join('testville43', 'S43-JOIN-CODE-01');
  perform pg_temp.s43_as(ea); perform jc_join('testville43', 'S43-JOIN-CODE-01'); perform jc_display_name_set('Eve');
  perform pg_temp.s43_as(c1);
  tok := jc_module_admin_link_create('events') ->> 'token';
  perform pg_temp.s43_as(ea); perform jc_module_admin_accept(tok);
  perform pg_temp.s43_as(ob); perform jc_join('testville43b', 'S43-JOIN-CODE-02'); perform jc_display_name_set('Obi');

  -- NR10 a resident and an Events-only admin are refused NOT_ADMIN; nothing changes
  perform pg_temp.s43_as(r2);
  e := pg_temp.s43_err(format('select jc_admin_member_name_clear(%L)', r1));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL NR10 resident → %', e; end if;
  perform pg_temp.s43_as(ea);
  e := pg_temp.s43_err(format('select jc_admin_member_name_clear(%L)', r1));
  if e is distinct from 'NOT_ADMIN' then raise exception 'FAIL NR10b events admin → %', e; end if;
  k := k + 2;

  -- NR11 another community's member, and a member with no name → NOT_FOUND
  perform pg_temp.s43_as(c1);
  e := pg_temp.s43_err(format('select jc_admin_member_name_clear(%L)', ob));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL NR11 other community → %', e; end if;
  e := pg_temp.s43_err(format('select jc_admin_member_name_clear(%L)', r2));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL NR11b no name → %', e; end if;
  k := k + 2;

  -- NR12 a community admin clears r1's name: name gone, marked again, answer is the Households list
  v := jc_admin_member_name_clear(r1);
  if v -> 'homes' is null or v -> 'pending' is null then raise exception 'FAIL NR12 answer is not the Households list'; end if;
  execute 'reset role';
  if (select display_name from jc_accounts where user_id = r1) is not null
     or (select name_needed from jc_accounts where user_id = r1) is not true then
    raise exception 'FAIL NR12b name not cleared / not marked'; end if;
  if (select display_name from jc_accounts where user_id = ob) <> 'Obi' then raise exception 'FAIL NR12c other community touched'; end if;
  k := k + 3;

  -- NR13 admin log: one member_name_clear row with the user id only (never the old name)
  select count(*) into n from jc_admin_log where community_id = 'testville43' and action = 'member_name_clear';
  select target into x from jc_admin_log where community_id = 'testville43' and action = 'member_name_clear';
  if n <> 1 or x <> jsonb_build_object('user_id', r1) or x::text like '%Rana%' then
    raise exception 'FAIL NR13 admin log: % rows, target %', n, x; end if;
  k := k + 1;

  -- NR14 Households: named + email_masked per member, every old key still there; pending requests carry email_masked
  -- a pending request (r2 accepted an invite to a full home), made directly as postgres
  insert into jc_home_invites (community_id, home_id, token_hash, created_by, requested_by)
  select 'testville43', m.home_id, 's43-pending', r1, r2 from jc_home_members m where m.user_id = r1;
  execute 'set local role authenticated';
  perform pg_temp.s43_as(c1);
  v := jc_admin_homes_list();
  if jsonb_array_length(v -> 'pending') <> 1 or v #>> '{pending,0,email_masked}' <> m_r2
     or v #>> '{pending,0,requester}' <> m_r2 then
    raise exception 'FAIL NR14p pending: %', v -> 'pending'; end if;
  select m into x from jsonb_array_elements(v -> 'homes') h, jsonb_array_elements(h -> 'members') m
   where m ->> 'user_id' = r1::text;
  if x is null or (x ->> 'named')::boolean is not false or x ->> 'email_masked' <> m_r1
     or x ->> 'name' <> m_r1
     or not (x ?& array['user_id', 'name', 'joined_at', 'via']) then
    raise exception 'FAIL NR14 cleared member row: %', x; end if;
  k := k + 3;
  -- the clear marks r1 again: their next jc_me_get says so; saving a name clears it
  perform pg_temp.s43_as(r1);
  if (jc_me_get() #>> '{account,name_needed}')::boolean is not true then raise exception 'FAIL NR12d not asked again'; end if;
  if (jc_display_name_set('Rana') #>> '{account,name_needed}')::boolean is not false then raise exception 'FAIL NR12e'; end if;
  perform pg_temp.s43_as(c1);
  select m into x from jsonb_array_elements(jc_admin_homes_list() -> 'homes') h, jsonb_array_elements(h -> 'members') m
   where m ->> 'user_id' = r1::text;
  if x is null or (x ->> 'named')::boolean is not true or x ->> 'name' <> 'Rana' or x ->> 'email_masked' <> m_r1 then
    raise exception 'FAIL NR14b named member row: %', x; end if;
  k := k + 1;
  execute 'reset role';                                          -- ends as postgres, like every slice

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's43_name_required: % checks passed', k;
end
$t$;
