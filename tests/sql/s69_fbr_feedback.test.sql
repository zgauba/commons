-- FBR-a: feedback requests. Reasons, contact permission, routing to area admins, contact clearing, old RPC kept.
-- Migration: 20261221100000_fbr_feedback_requests.sql. Own communities testville69 / testville69b, never a real one.
-- Contract rows (docs/plans/FBR-contract.md): #2 FB01–FB02 (what is stored, refusals) · #3 FB03 (who sees what) ·
-- #6 FB04 (contact goes with the account and 90 days after handled; message retention) · #7 FB05 (old jc_feedback_send).

do $t$
declare
  o  uuid := '00000000-0000-4000-8000-000000006901';  -- platform owner
  r  uuid := '00000000-0000-4000-8000-000000006902';  -- resident with a home
  bk uuid := '00000000-0000-4000-8000-000000006903';  -- bookings admin
  ev uuid := '00000000-0000-4000-8000-000000006904';  -- events organizer
  ca uuid := '00000000-0000-4000-8000-000000006905';  -- community admin
  cv uuid := '00000000-0000-4000-8000-000000006906';  -- cats volunteer (not a coordinator)
  x  uuid := '00000000-0000-4000-8000-000000006907';  -- bookings admin of ANOTHER community
  cc uuid := '00000000-0000-4000-8000-000000006908';  -- Cats coordinator
  kc uuid := '00000000-0000-4000-8000-000000006909';  -- holds the shared community admin code, not a named admin
  v jsonb; v_err text; k int := 0; n int; v_id uuid; s text;
begin
  insert into auth.users (id, email) values (o, 'o@s69.test'), (r, 'r@s69.test'), (bk, 'bk@s69.test'),
    (ev, 'ev@s69.test'), (ca, 'ca@s69.test'), (cv, 'cv@s69.test'), (x, 'x@s69.test'), (cc, 'cc@s69.test'),
    (kc, 'kc@s69.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville69', 'Testville 69', 24.53, 54.43,
     '{"events": {"enabled": true}, "bookings": {"enabled": true}, "community": {"enabled": true}, "cats": {"enabled": false}}'),
    ('testville69b', 'Testville 69b', 24.53, 54.43, '{"bookings": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville69', 'north', 'North'), ('testville69b', 'north', 'North');
  perform jc_code_set('testville69', 'join', 'S69-JOIN-CODE-01');
  perform jc_code_set('testville69b', 'join', 'S69-JOIN-CODE-02');
  perform jc_code_set('testville69', 'community', 'S69-COMMUNITY-01');
  insert into jc_platform_owners (user_id) values (o);

  execute 'set local role authenticated';
  foreach v_id in array array[o, r, bk, ev, ca, cv, cc, kc] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
    perform jc_join('testville69', 'S69-JOIN-CODE-01');
  end loop;
  perform jc_admin_unlock('S69-COMMUNITY-01');                          -- kc (last in the loop) becomes a code holder
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  perform jc_home_claim('north', 'villa', null, '9');
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  perform jc_join('testville69b', 'S69-JOIN-CODE-02');
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values
    (bk, 'testville69', 'bookings'), (ev, 'testville69', 'events'), (ca, 'testville69', 'community'),
    (cv, 'testville69', 'cats_vol'), (x, 'testville69b', 'bookings'), (cc, 'testville69', 'cats');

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
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', 'none', null, null, false); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'TOPIC_REQUIRED' then raise exception 'FAIL FB02l event request with no kind: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, null, null, null, true); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_TOPIC' then raise exception 'FAIL FB02m organizer answer off an event request: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'whatsapp', '+971' || repeat(' ', 40) || '501234567'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_PHONE' then raise exception 'FAIL FB02n number over 40 characters: %', v_err; end if;
  perform set_config('request.jwt.claims', '{"role": "authenticated"}', true);
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_SIGNED_IN' then raise exception 'FAIL FB02o signed out: %', v_err; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  perform jc_feedback_send_v2('event_request', 'A quiz night', 'events', 'none', null, 'other', false);   -- No needs no contact
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville69' and body = 'A quiz night'
        and volunteer = false and contact_via is null) <> 1 then raise exception 'FAIL FB02k answered No, no contact'; end if;
  delete from jc_feedback where community_id = 'testville69' and body = 'A quiz night';   -- keeps FB03's counts
  execute 'set local role authenticated';
  k := k + 15;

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
  -- M2 (Zeeshan 2026-12-21): contact only for named admins; a shared-code holder sees the request, not the contact
  if not exists (select 1 from jsonb_array_elements(v -> 'items') i where i ->> 'kind' = 'event_request'
                   and i -> 'contact' ->> 'email' = 'r@s69.test' and (i ->> 'contact_hidden')::boolean is false) then
    raise exception 'FAIL FB03p named community admin sees contact: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', kc, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if jsonb_array_length(v -> 'items') <> 3 then
    raise exception 'FAIL FB03q code holder still sees the 3 area requests: %', v; end if;
  execute 'reset role';                                                -- FB03r joins jc_feedback (no grant to authenticated)
  if exists (select 1 from jsonb_array_elements(v -> 'items') i
              where jsonb_typeof(i -> 'contact') is distinct from 'null')      -- a missing key fails too
     or exists (select 1 from jsonb_array_elements(v -> 'items') i join jc_feedback f on f.id = (i ->> 'id')::uuid
                 where (i ->> 'contact_hidden')::boolean is distinct from (f.contact_via is not null))
     or v::text like '%r@s69.test%' or v::text like '%971501234567%' then
    raise exception 'FAIL FB03r code holder gets no contact, only contact_hidden: %', v; end if;
  -- named for ONE area + code holder: contact only for the named area (sec review 2026-12-21, Low 6a)
  insert into jc_module_admins (user_id, community_id, scope) values (kc, 'testville69', 'events');
  execute 'set local role authenticated';
  v := jc_feedback_area_list();
  if not exists (select 1 from jsonb_array_elements(v -> 'items') i where i ->> 'kind' = 'event_request'
                   and i -> 'contact' ->> 'email' = 'r@s69.test')
     or exists (select 1 from jsonb_array_elements(v -> 'items') i where i ->> 'kind' <> 'event_request'
                   and jsonb_typeof(i -> 'contact') is distinct from 'null') then
    raise exception 'FAIL FB03s named events admin + code: contact for events only: %', v; end if;
  execute 'reset role';
  delete from jc_module_admins where user_id = kc;
  -- a code-only holder can't name anyone, themselves included (sec re-review S2-H1, Zeeshan 2026-12-21: option A)
  execute 'set local role authenticated';
  v_err := null; begin perform jc_admin_roles_give(kc, array['community']); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NAMED_ADMIN_REQUIRED' then raise exception 'FAIL FB03t code holder names self: %', v_err; end if;
  v_err := null; begin perform jc_module_admin_link_create('bookings'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NAMED_ADMIN_REQUIRED' then raise exception 'FAIL FB03u code holder makes admin link: %', v_err; end if;
  v := jc_feedback_area_list();
  if exists (select 1 from jsonb_array_elements(v -> 'items') i where jsonb_typeof(i -> 'contact') is distinct from 'null') then
    raise exception 'FAIL FB03v code holder got contact after trying to name self: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ca, 'role', 'authenticated')::text, true);
  v := jc_admin_roles_give(kc, array['events']);                        -- a named community admin still can
  v := jc_module_admin_link_create('bookings');
  if v ->> 'token' is null then raise exception 'FAIL FB03w named community admin makes a link: %', v; end if;
  execute 'reset role';
  if not exists (select 1 from jc_module_admins where user_id = kc and scope = 'events' and granted_by = ca) then
    raise exception 'FAIL FB03w named community admin gives roles'; end if;
  -- a link made while named stops working once its maker is no longer named, even with the code (S2-1)
  insert into jc_module_admins (user_id, community_id, scope) values (kc, 'testville69', 'community');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', kc, 'role', 'authenticated')::text, true);
  s := jc_module_admin_link_create('events') ->> 'token';
  execute 'reset role';
  delete from jc_module_admins where user_id = kc;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  -- positive control: the maker still passes the OLD gate (fresh code), so only the new "still named" term refuses
  execute 'reset role';
  if not jc_community_admin_is(kc, 'testville69') then raise exception 'FAIL FB03x control: kc lost the code too'; end if;
  execute 'set local role authenticated';
  v_err := null; begin perform jc_module_admin_accept(s); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_LINK' then raise exception 'FAIL FB03x link of an un-named maker: %', v_err; end if;
  execute 'reset role';
  if exists (select 1 from jc_module_admins where user_id = r) then raise exception 'FAIL FB03x resident got a role'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', kc, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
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
  execute 'reset role';
  update jc_feedback set area_done_at = now() - interval '5 days' where id = v_id;
  execute 'set local role authenticated';
  perform jc_feedback_area_done(v_id);                                  -- done again keeps the first mark (90-day clock)
  execute 'reset role';
  if (select area_done_at from jc_feedback where id = v_id) <> now() - interval '5 days' then
    raise exception 'FAIL FB03n done twice moved the mark'; end if;
  execute 'set local role authenticated';
  v := jc_feedback_area_done(v_id, false);
  if (v ->> 'open')::int <> 1 or (v -> 'items' -> 0 ->> 'done')::boolean is not false then raise exception 'FAIL FB03o not done: %', v; end if;
  perform jc_feedback_area_done(v_id);
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  v := jc_feedback_list();
  if (select count(*) from jsonb_array_elements(v -> 'items') i where i ->> 'community' = 'testville69') <> 4
     or not exists (select 1 from jsonb_array_elements(v -> 'items') i
                     where i ->> 'kind' = 'help_question' and i -> 'contact' ->> 'whatsapp' = '+971501234567'
                       and i ->> 'community_name' = 'Testville 69') then
    raise exception 'FAIL FB03j owner sees all 4 with contact: %', v; end if;
  k := k + 21;

  -- Cats coordinators get Volunteer for Cats once Cats is on; a cats volunteer still sees nothing (row #3)
  execute 'reset role';
  update jc_communities set modules = modules || '{"cats": {"enabled": true}}'::jsonb where id = 'testville69';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', cv, 'role', 'authenticated')::text, true);
  v := jc_feedback_send_v2('cats_volunteer', 'Weekends, north side', 'cats', 'email');
  if v ->> 'area' is distinct from 'cats' then raise exception 'FAIL FB03k area: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', cc, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();
  if v -> 'areas' <> '["cats"]'::jsonb or jsonb_array_length(v -> 'items') <> 1
     or v -> 'items' -> 0 ->> 'kind' <> 'cats_volunteer' or v -> 'items' -> 0 -> 'contact' ->> 'email' <> 'cv@s69.test' then
    raise exception 'FAIL FB03l cats coordinator sees the offer with its contact: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', cv, 'role', 'authenticated')::text, true);
  v_err := null; begin perform jc_feedback_area_list(); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'NOT_ADMIN' then raise exception 'FAIL FB03m cats volunteer reads offers: %', v_err; end if;
  execute 'reset role';
  delete from jc_feedback where community_id = 'testville69' and kind = 'cats_volunteer';   -- keeps FB04's counts
  k := k + 3;

  -- ---------- FB04 contact goes (row #6) ----------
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

  -- boundaries, never handled, and the real account-deletion path with a WhatsApp contact (FBR-a reviews)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', bk, 'role', 'authenticated')::text, true);
  perform jc_feedback_send_v2('place_request', 'Boundary 89', 'bookings', 'whatsapp', '+971501112233');
  perform set_config('request.jwt.claims', json_build_object('sub', ev, 'role', 'authenticated')::text, true);
  perform jc_feedback_send_v2('idea', 'Never handled', 'home', 'email');
  perform set_config('request.jwt.claims', json_build_object('sub', ca, 'role', 'authenticated')::text, true);
  perform jc_feedback_send_v2('info_suggest', 'Gone with account', 'community', 'whatsapp', '+971509998877');
  execute 'reset role';
  update jc_feedback set area_done_at = now() - interval '89 days' where community_id = 'testville69' and body = 'Boundary 89';
  update jc_feedback set created_at = now() - interval '181 days' where community_id = 'testville69' and body = 'Never handled';
  update jc_feedback set read_at = now() - interval '366 days' where community_id = 'testville69' and kind = 'event_request';
  update jc_feedback set read_at = now() - interval '366 days' where community_id = 'testville69' and kind = 'help_question';
  perform jc_purge_feedback();
  if not exists (select 1 from jc_feedback where community_id = 'testville69' and body = 'Boundary 89'
                  and contact_whatsapp = '+971501112233') then raise exception 'FAIL FB04g contact cleared before 90 days'; end if;
  if not exists (select 1 from jc_feedback where community_id = 'testville69' and body = 'Never handled' and contact_via is null
                  and contact_user is null) then raise exception 'FAIL FB04h never-handled contact kept past 180 days'; end if;
  if not exists (select 1 from jc_feedback where community_id = 'testville69' and kind = 'event_request') then
    raise exception 'FAIL FB04i owner''s read deleted an area request'; end if;
  if exists (select 1 from jc_feedback where community_id = 'testville69' and kind = 'help_question') then
    raise exception 'FAIL FB04j owner-only message kept 12 months after read'; end if;
  update jc_feedback set created_at = now() - interval '731 days' where community_id = 'testville69' and body = 'Never handled';
  perform jc_purge_feedback();
  if exists (select 1 from jc_feedback where community_id = 'testville69' and body = 'Never handled') then
    raise exception 'FAIL FB04k message kept past 24 months'; end if;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ca, 'role', 'authenticated')::text, true);
  perform jc_account_delete('DELETE');                                  -- the app's own path (FK set null + trigger)
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville69' and body = 'Gone with account'
        and contact_via is null and contact_user is null and contact_whatsapp is null) <> 1 then
    raise exception 'FAIL FB04l WhatsApp contact survived jc_account_delete (or the message went)'; end if;
  delete from jc_accounts where user_id = bk and community_id = 'testville69';   -- left the community, user remains
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  v := jc_feedback_list();
  if not exists (select 1 from jsonb_array_elements(v -> 'items') i where i ->> 'body' = 'Boundary 89' and i -> 'contact' = 'null'::jsonb) then
    raise exception 'FAIL FB04m contact shown for a sender no longer in the community: %', v; end if;
  execute 'reset role';
  delete from jc_feedback where community_id = 'testville69' and body in ('Boundary 89', 'Gone with account');
  k := k + 7;

  -- ---------- FB05 the old RPC is unchanged (row #7) ----------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ev, 'role', 'authenticated')::text, true);
  v := jc_feedback_send('idea', 'old page still works');
  foreach s in array array['place_request', 'event_request', 'info_suggest', 'cats_volunteer', 'help_question'] loop
    v_err := null; begin perform jc_feedback_send(s, 'x'); exception when others then v_err := sqlerrm; end;
    if v_err is distinct from 'BAD_KIND' then raise exception 'FAIL FB05a old RPC widened to %: %', s, v_err; end if;
  end loop;
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville69' and body = 'old page still works' and kind = 'idea' and contact_via is null) <> 1 then
    raise exception 'FAIL FB05b old send'; end if;
  k := k + 2;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's69_fbr_feedback: % checks passed', k;
end
$t$;
