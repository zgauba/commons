-- EVL: an event request that says "Yes, I'd like to organize it" grants nothing by itself (docs/plans/EVL-contract.md
-- row 4). Test only: EVL has no migration; the request is FBR's jc_feedback_send_v2 (s69 covers its rules).
-- Own community testville70, never a real one.
-- EV01: sending a Yes request (and an organizer reading it) adds no row to any admin-role table and gives the sender no
-- admin scope; EV02: the request is stored with the kind, volunteer true and the contact way.

do $t$
declare
  r  uuid := '00000000-0000-4000-8000-000000007001';  -- resident with a home, volunteers to organize
  ev uuid := '00000000-0000-4000-8000-000000007002';  -- events organizer of the same community
  v jsonb; k int := 0; n int; v_id uuid; before_roles bigint; after_roles bigint;
begin
  insert into auth.users (id, email) values (r, 'r@s70.test'), (ev, 'ev@s70.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville70', 'Testville 70', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville70', 'north', 'North');
  perform jc_code_set('testville70', 'join', 'S70-JOIN-CODE-01');
  execute 'set local role authenticated';
  foreach v_id in array array[r, ev] loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
    perform jc_join('testville70', 'S70-JOIN-CODE-01');
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  perform jc_home_claim('north', 'villa', null, '7');
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values (ev, 'testville70', 'events');

  -- every table that can make someone an admin, counted before and after
  select (select count(*) from jc_admin_grants) + (select count(*) from jc_module_admins)
       + (select count(*) from jc_module_admin_links) + (select count(*) from jc_event_admins)
       + (select count(*) from jc_event_admin_links) + (select count(*) from jc_platform_owners)
    into before_roles;

  -- ---------- EV01 a Yes grants nothing ----------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', r, 'role', 'authenticated')::text, true);
  v := jc_feedback_send_v2('event_request', 'A street food night', 'events', 'email', null, 'market', true);
  if v ->> 'area' is distinct from 'events' then raise exception 'FAIL EV01a area: %', v; end if;
  v := jc_me_get();
  if coalesce(jsonb_array_length(v -> 'admin_scopes'), 0) <> 0 or coalesce(jsonb_array_length(v -> 'admin_events'), 0) <> 0 then
    raise exception 'FAIL EV01b the volunteer got admin rights: %', v; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', ev, 'role', 'authenticated')::text, true);
  v := jc_feedback_area_list();                                         -- the organizer reads it: still nothing granted
  if (select count(*) from jsonb_array_elements(v -> 'items') i where i ->> 'topic' = 'market'
        and (i ->> 'volunteer')::boolean and i -> 'contact' ->> 'via' = 'email') <> 1 then
    raise exception 'FAIL EV01c organizer reads the request with its contact: %', v; end if;
  execute 'reset role';
  select (select count(*) from jc_admin_grants) + (select count(*) from jc_module_admins)
       + (select count(*) from jc_module_admin_links) + (select count(*) from jc_event_admins)
       + (select count(*) from jc_event_admin_links) + (select count(*) from jc_platform_owners)
    into after_roles;
  if after_roles <> before_roles then raise exception 'FAIL EV01d admin-role rows % → %', before_roles, after_roles; end if;
  k := k + 4;

  -- ---------- EV02 what is stored ----------
  select count(*) into n from jc_feedback where community_id = 'testville70' and kind = 'event_request' and topic = 'market'
     and volunteer and contact_via = 'email' and contact_user = r;
  if n <> 1 then raise exception 'FAIL EV02 stored kind / volunteer / contact'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's70_evl_requests: % checks passed', k;
end
$t$;
