-- DRAFT (FBR planning lane): moves to tests/sql/s69_fbr_feedback.test.sql in the build, and 00_grants.test.sql gains
-- 'jc_feedback_send_v2', 'jc_feedback_area_list', 'jc_feedback_area_done' (authenticated list).
-- FBR behaviour tests: reasons, contact permission, routing to area admins, contact clearing. Own community testville69.
-- Contract rows: #2 (contact stored / not stored), #3 (area admins see only their area), #5 (contact goes with the
-- account and 90 days after handled), #7 (old jc_feedback_send unchanged).

do $t$
declare
  o  uuid := '00000000-0000-4000-8000-000000006901';  -- platform owner
  r  uuid := '00000000-0000-4000-8000-000000006902';  -- resident with a home
  bk uuid := '00000000-0000-4000-8000-000000006903';  -- bookings admin
  ev uuid := '00000000-0000-4000-8000-000000006904';  -- events organizer
  ca uuid := '00000000-0000-4000-8000-000000006905';  -- community admin
  cv uuid := '00000000-0000-4000-8000-000000006906';  -- cats volunteer (not a coordinator)
  x  uuid := '00000000-0000-4000-8000-000000006907';  -- bookings admin of ANOTHER community
  v jsonb; v_err text; k int := 0; n int; v_id uuid;
begin
  insert into auth.users (id, email) values (o, 'o@s69.test'), (r, 'r@s69.test'), (bk, 'bk@s69.test'),
    (ev, 'ev@s69.test'), (ca, 'ca@s69.test'), (cv, 'cv@s69.test'), (x, 'x@s69.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville69', 'Testville 69', 24.53, 54.43,
     '{"events": {"enabled": true}, "bookings": {"enabled": true}, "community": {"enabled": true}, "cats": {"enabled": false}}'),
    ('testville69b', 'Testville 69b', 24.53, 54.43, '{"bookings": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville69', 'north', 'North'), ('testville69b', 'north', 'North');
  perform jc_code_set('testville69', 'join', 'S69-JOIN-CODE-01');
  perform jc_code_set('testville69b', 'join', 'S69-JOIN-CODE-02');
  insert into jc_platform_owners (user_id) values (o);

  execute 'set local role authenticated';
  foreach v_id in array array[o, r, bk, ev, ca, cv] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
    perform jc_join('testville69', 'S69-JOIN-CODE-01');
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  perform jc_home_claim('north', 'villa', null, '9');
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform jc_join('testville69b', 'S69-JOIN-CODE-02');
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values
    (bk, 'testville69', 'bookings'), (ev, 'testville69', 'events'), (ca, 'testville69', 'community'),
    (cv, 'testville69', 'cats_vol'), (x, 'testville69b', 'bookings');

  -- ---------- FB01 send: reasons, contact off by default (row #2) ----------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v := jc_feedback_send_v2('place_request', 'A padel court please', 'bookings');
  if v ->> 'area' is distinct from 'bookings' then raise exception 'FAIL FB01a area: %', v; end if;
  perform jc_feedback_send_v2('event_request', 'A book swap', 'events', 'email', null, 'market', true);
  perform jc_feedback_send_v2('info_suggest', 'Bus times', 'community/info', 'whatsapp', '+971 50 123-4567');
  perform jc_feedback_send_v2('help_question', 'How do I move my pin?', 'help/home', 'whatsapp', '00971501234567');
  execute 'reset role';
  select count(*) into n from jc_feedback where community_id = 'testville69' and kind = 'place_request'
     and contact_via is null and contact_user is null and contact_whatsapp is null and topic is null and volunteer is null;
  if n <> 1 then raise exception 'FAIL FB01b no contact by default'; end if;
  select count(*) into n from jc_feedback where community_id = 'testville69' and kind = 'event_request'
     and contact_via = 'email' and contact_user = r and contact_whatsapp is null and topic = 'market' and volunteer;
  if n <> 1 then raise exception 'FAIL FB01c email = account link only, topic + volunteer kept'; end if;
  select count(*) into n from jc_feedback where community_id = 'testville69' and contact_whatsapp = '+971501234567';
  if n <> 2 then raise exception 'FAIL FB01d whatsapp normalised (+ and 00 forms): %', n; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'jc_feedback'
              and column_name in ('user_id', 'email', 'name')) then raise exception 'FAIL FB01e feedback stores an email/name column'; end if;
  k := k + 5;

  -- ---------- FB02 refusals ----------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v_err := null; begin perform jc_feedback_send_v2('cats_volunteer', 'I can feed', 'cats'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'MODULE_OFF' then raise exception 'FAIL FB02a cats off: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('rant', 'x'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_KIND' then raise exception 'FAIL FB02b kind: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'whatsapp', '0501234567'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_PHONE' then raise exception 'FAIL FB02c no country code: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, null, '+971501234567'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_CONTACT' then raise exception 'FAIL FB02d number without permission: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'phone'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_CONTACT' then raise exception 'FAIL FB02e channel: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, null, null, 'market'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_TOPIC' then raise exception 'FAIL FB02f topic off an event request: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'x', null, null, null, 'Market!'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_TOPIC' then raise exception 'FAIL FB02g topic shape: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', null, null, 'other'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'VOLUNTEER_REQUIRED' then raise exception 'FAIL FB02h no volunteer answer: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', 'none', null, 'other', true); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'CONTACT_REQUIRED' then raise exception 'FAIL FB02i volunteer without contact (none): %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', null, null, 'other', true); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'CONTACT_REQUIRED' then raise exception 'FAIL FB02j volunteer without contact (null): %', v_err; end if;
  perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', 'none', null, 'other', false);   -- No needs no contact
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville69' and body = 'A quiz night'
        and volunteer = false and contact_via is null) <> 1 then raise exception 'FAIL FB02k answered No, no contact'; end if;
  delete from jc_feedback where community_id = 'testville69' and body = 'A quiz night';   -- keeps FB03's counts
  execute 'set local role authenticated';
  k := k + 11;

  -- ---------- FB03 who sees what (row #3) ----------
  perform set_config('request.jwt.claims', json_build_object('sub', bk, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if v -> 'areas' <> '["bookings"]'::jsonb or jsonb_array_length(v -> 'items') <> 1
     or v -> 'items' -> 0 ->> 'kind' <> 'place_request' or v -> 'items' -> 0 ->> 'home' <> 'Villa 9 · North' then
    raise exception 'FAIL FB03a bookings admin: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ev, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if jsonb_array_length(v -> 'items') <> 1 or v -> 'items' -> 0 -> 'contact' ->> 'email' <> 'r@s69.test'
     or v -> 'items' -> 0 ->> 'topic' <> 'market' or (v -> 'items' -> 0 ->> 'volunteer')::boolean is not true then
    raise exception 'FAIL FB03b events organizer sees request + live email: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ca, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if (select count(*) from jsonb_array_elements(v -> 'items') i where i ->> 'kind' = 'help_question') <> 0
     or jsonb_array_length(v -> 'items') <> 3 then
    raise exception 'FAIL FB03c community admin: 3 area requests, never an owner-only one: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', cv, 'role', 'authenticated')::text, true);
  v_err := null; begin perform jc_feedback_area_list(); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_ADMIN' then raise exception 'FAIL FB03d cats volunteer: %', v_err; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v_err := null; begin perform jc_feedback_area_list(); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_ADMIN' then raise exception 'FAIL FB03e resident: %', v_err; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if jsonb_array_length(v -> 'items') <> 0 then raise exception 'FAIL FB03f other community sees ours: %', v; end if;
  execute 'reset role';
  select id into v_id from jc_feedback where community_id = 'testville69' and kind = 'place_request';
  execute 'set local role authenticated';
  v_err := null; begin perform jc_feedback_area_done(v_id); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_FOUND' then raise exception 'FAIL FB03g other community marks ours: %', v_err; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ev, 'role', 'authenticated')::text, true);
  v_err := null; begin perform jc_feedback_area_done(v_id); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_FOUND' then raise exception 'FAIL FB03h wrong area marks: %', v_err; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', bk, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_done(v_id);
  if (v ->> 'open')::int <> 0 or (v -> 'items' -> 0 ->> 'done')::boolean is not true then raise exception 'FAIL FB03i done: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  v := jc_feedback_list();
  if (select count(*) from jsonb_array_elements(v -> 'items') i where i ->> 'community' = 'testville69') <> 4
     or not exists (select 1 from jsonb_array_elements(v -> 'items') i
                     where i ->> 'kind' = 'help_question' and i -> 'contact' ->> 'whatsapp' = '+971501234567'
                       and i ->> 'community_name' = 'Testville 69') then
    raise exception 'FAIL FB03j owner sees all 4 with contact: %', v; end if;
  k := k + 10;

  -- ---------- FB04 contact goes (row #5) ----------
  execute 'reset role';
  update jc_feedback set area_done_at = now() - interval '91 days' where community_id = 'testville69' and kind = 'info_suggest';
  update jc_feedback set read_at = now() - interval '91 days' where community_id = 'testville69' and kind = 'help_question';
  update jc_feedback set read_at = now() - interval '91 days' where community_id = 'testville69' and kind = 'event_request';  -- owner read ≠ area handled
  perform jc_purge_feedback();
  if exists (select 1 from jc_feedback where community_id = 'testville69' and kind in ('info_suggest', 'help_question')
              and (contact_via is not null or contact_whatsapp is not null or contact_user is not null)) then
    raise exception 'FAIL FB04a contact kept 90 days after handled'; end if;
  if (select count(*) from jc_feedback where community_id = 'testville69') <> 4 then raise exception 'FAIL FB04b message deleted early'; end if;
  if not exists (select 1 from jc_feedback where community_id = 'testville69' and kind = 'event_request' and contact_user = r) then
    raise exception 'FAIL FB04c area request cleared on the owner''s read'; end if;
  delete from auth.users where id = r;
  if exists (select 1 from jc_feedback where community_id = 'testville69'
              and (contact_via is not null or contact_whatsapp is not null or contact_user is not null)) then
    raise exception 'FAIL FB04d contact survived the account'; end if;
  if (select count(*) from jc_feedback where community_id = 'testville69') <> 4 then raise exception 'FAIL FB04e message lost with the account'; end if;
  update jc_feedback set area_done_at = now() - interval '366 days' where community_id = 'testville69' and kind = 'info_suggest';
  perform jc_purge_feedback();
  if (select count(*) from jc_feedback where community_id = 'testville69') <> 3 then raise exception 'FAIL FB04f 12 months after done'; end if;
  k := k + 6;

  -- ---------- FB05 the old RPC is unchanged (row #7) ----------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', bk, 'role', 'authenticated')::text, true);
  v := jc_feedback_send('idea', 'old page still works');
  v_err := null; begin perform jc_feedback_send('place_request', 'x'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_KIND' then raise exception 'FAIL FB05a old RPC widened: %', v_err; end if;
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville69' and body = 'old page still works' and kind = 'idea' and contact_via is null) <> 1 then
    raise exception 'FAIL FB05b old send'; end if;
  k := k + 2;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's69_fbr_feedback: % checks passed', k;
end
$t$;
