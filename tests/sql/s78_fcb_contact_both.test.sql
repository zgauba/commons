-- FCB: be contacted by email, WhatsApp or both (contract docs/plans/FCB-contract.md). FC01–FC21.
-- Fails on the jc_feedback_send_v2 before 20261226100000 (FC01: 'both' is refused with BAD_CONTACT).
-- Email alone, WhatsApp alone, none and the older jc_feedback_send are covered by s69 and s11, unchanged.
-- Own community testville78: never a real one. Run only inside a paste built by tests/sql/build_dryrun.sh.

do $t$
declare
  o  uuid := '00000000-0000-4000-8000-000000007801';  -- platform owner
  r  uuid := '00000000-0000-4000-8000-000000007802';  -- resident who sends
  r2 uuid := '00000000-0000-4000-8000-000000007803';  -- resident who deletes the account
  r3 uuid := '00000000-0000-4000-8000-000000007804';  -- resident who leaves the community
  ev uuid := '00000000-0000-4000-8000-000000007805';  -- events organizer, by name
  ca uuid := '00000000-0000-4000-8000-000000007806';  -- community admin, by name
  kc uuid := '00000000-0000-4000-8000-000000007807';  -- holds the shared community code only
  both_r constant jsonb := '{"via": "email", "email": "r@s78.test", "whatsapp": "+971501234567"}';
  v jsonb; v_err text; k int := 0; u uuid; c record; p record;
begin
  -- ---------- setup (as postgres) ----------
  execute $f$create function pg_temp.s78_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s78_item(d jsonb, b text) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(d -> 'items') x where x ->> 'body' = b $b$$f$;
  execute 'grant execute on function pg_temp.s78_as(uuid), pg_temp.s78_item(jsonb, text) to authenticated';
  insert into auth.users (id, email) values (o, 'o@s78.test'), (r, 'r@s78.test'), (r2, 'r2@s78.test'), (r3, 'r3@s78.test'),
    (ev, 'ev@s78.test'), (ca, 'ca@s78.test'), (kc, 'kc@s78.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testville78', 'Testville 78', 24.53, 54.43, '{"events": {"enabled": true}, "community": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville78', 'north', 'North');
  perform jc_code_set('testville78', 'join', 'S78-JOIN-CODE-01');
  perform jc_code_set('testville78', 'community', 'S78-COMMUNITY-01');
  insert into jc_platform_owners (user_id) values (o);
  execute 'set local role authenticated';
  foreach u in array array[o, r, r2, r3, ev, ca, kc] loop
    perform pg_temp.s78_as(u);
    perform jc_join('testville78', 'S78-JOIN-CODE-01');
  end loop;
  perform jc_admin_unlock('S78-COMMUNITY-01');                          -- kc, last in the loop
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values (ev, 'testville78', 'events'), (ca, 'testville78', 'community');

  -- ---------- send and store (rows 3, 4) ----------
  execute 'set local role authenticated';
  perform pg_temp.s78_as(r);
  v_err := null; begin perform jc_feedback_send_v2('event_request', 'S78 both', 'events', 'both', '+971 50 123-4567', 'market', true);
  exception when others then v_err := sqlerrm; end;
  if v_err is not null then raise exception 'FAIL FC01 both is refused: %', v_err; end if;
  perform jc_feedback_send_v2('idea', 'S78 both idea', 'home', 'both', '00971501234567');
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'both'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_PHONE' then raise exception 'FAIL FC02 both without a number: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'both', '0501234567'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_PHONE' then raise exception 'FAIL FC03 both, no country code: %', v_err; end if;
  v_err := null; begin perform jc_feedback_send_v2('idea', 'x', null, 'email', '+971501234567'); exception when others then v_err := sqlerrm; end;
  if v_err is distinct from 'BAD_CONTACT' then raise exception 'FAIL FC04 email with a number: %', v_err; end if;
  perform jc_feedback_send_v2('event_request', 'S78 email', 'events', 'email', null, 'market', false);
  perform jc_feedback_send_v2('event_request', 'S78 whatsapp', 'events', 'whatsapp', '+971501234567', 'market', false);
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville78' and body in ('S78 both', 'S78 both idea')
        and contact_via = 'both' and contact_user = r and contact_whatsapp = '+971501234567') <> 2 then
    raise exception 'FAIL FC05 both = the account link + the number (+ and 00 forms)'; end if;
  if exists (select 1 from jc_feedback f where f.community_id = 'testville78' and f::text like '%@s78.test%') then
    raise exception 'FAIL FC06 a copy of the email address is stored'; end if;
  v_err := null; begin update jc_feedback set contact_whatsapp = null where community_id = 'testville78' and body = 'S78 both';
  exception when check_violation then v_err := 'refused'; end;
  if v_err is null then raise exception 'FAIL FC07 the table takes both without a number'; end if;
  v_err := null; begin
    insert into jc_feedback (community_id, kind, body, contact_via, contact_whatsapp) values ('testville78', 'idea', 'x', 'both', '+971501234567');
  exception when check_violation then v_err := 'refused'; end;
  if v_err is null then raise exception 'FAIL FC08 the table takes both without the account'; end if;
  v_err := null; begin
    insert into jc_feedback (community_id, kind, body, contact_user, contact_whatsapp) values ('testville78', 'idea', 'x', r, '+971501234567');
  exception when check_violation then v_err := 'refused'; end;
  if v_err is null then raise exception 'FAIL FC21 the table takes details with no contact_via (the purge would miss them)'; end if;
  k := k + 9;

  -- ---------- who is sent what (rows 5, 6, 8) ----------
  foreach u in array array[ev, ca] loop
    execute 'set local role authenticated';
    perform pg_temp.s78_as(u);
    v := jc_feedback_area_list();
    if pg_temp.s78_item(v, 'S78 both') -> 'contact' is distinct from both_r
       or (pg_temp.s78_item(v, 'S78 both') ->> 'contact_hidden')::boolean is not false then
      raise exception 'FAIL FC09 a named admin gets both, via email for cached pages: %', pg_temp.s78_item(v, 'S78 both'); end if;
    if pg_temp.s78_item(v, 'S78 email') -> 'contact' is distinct from '{"via": "email", "email": "r@s78.test"}'::jsonb then
      raise exception 'FAIL FC10 email alone changed: %', pg_temp.s78_item(v, 'S78 email'); end if;
    if pg_temp.s78_item(v, 'S78 whatsapp') -> 'contact' is distinct from '{"via": "whatsapp", "whatsapp": "+971501234567"}'::jsonb then
      raise exception 'FAIL FC11 WhatsApp alone changed: %', pg_temp.s78_item(v, 'S78 whatsapp'); end if;
    execute 'reset role';
  end loop;
  execute 'set local role authenticated';
  perform pg_temp.s78_as(o);
  v := jc_feedback_list();
  if pg_temp.s78_item(v, 'S78 both') -> 'contact' is distinct from both_r
     or pg_temp.s78_item(v, 'S78 both idea') -> 'contact' is distinct from both_r then
    raise exception 'FAIL FC12 the owner gets both'; end if;
  perform pg_temp.s78_as(kc);
  v := jc_feedback_area_list();
  if pg_temp.s78_item(v, 'S78 both') -> 'contact' is distinct from 'null'::jsonb
     or (pg_temp.s78_item(v, 'S78 both') ->> 'contact_hidden')::boolean is not true
     or v::text like '%r@s78.test%' or v::text like '%971501234567%' then
    raise exception 'FAIL FC13 a code holder gets neither, only contact_hidden: %', pg_temp.s78_item(v, 'S78 both'); end if;
  k := k + 5;

  -- ---------- when it goes (row 7) ----------
  perform pg_temp.s78_as(r2);
  perform jc_feedback_send_v2('idea', 'S78 deletes', 'home', 'both', '+971501112233');
  perform jc_feedback_send_v2('idea', 'S78 day 181', 'home', 'both', '+971501112233');
  perform jc_feedback_send_v2('info_suggest', 'S78 day 89', 'community/info', 'both', '+971501112233');
  perform jc_feedback_send_v2('info_suggest', 'S78 day 91', 'community/info', 'both', '+971501112233');
  perform pg_temp.s78_as(r3);
  perform jc_feedback_send_v2('info_suggest', 'S78 leaves', 'community/info', 'both', '+971501112244');
  execute 'reset role';
  update jc_feedback set area_done_at = now() - interval '89 days' where community_id = 'testville78' and body = 'S78 day 89';
  update jc_feedback set area_done_at = now() - interval '91 days' where community_id = 'testville78' and body = 'S78 day 91';
  update jc_feedback set created_at = now() - interval '181 days' where community_id = 'testville78' and body = 'S78 day 181';
  perform jc_purge_feedback();
  if (select count(*) from jc_feedback where community_id = 'testville78' and body = 'S78 day 89'
        and contact_via = 'both' and contact_user = r2 and contact_whatsapp = '+971501112233') <> 1 then
    raise exception 'FAIL FC14 cleared before 90 days'; end if;
  if (select count(*) from jc_feedback where community_id = 'testville78' and body in ('S78 day 91', 'S78 day 181')
        and contact_via is null and contact_user is null and contact_whatsapp is null) <> 2 then
    raise exception 'FAIL FC15 kept past 90 days after handling, or 180 unhandled'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s78_as(r2);
  perform jc_account_delete('DELETE');                                  -- the app's own path
  execute 'reset role';
  if (select count(*) from jc_feedback where community_id = 'testville78' and body in ('S78 deletes', 'S78 day 89')
        and contact_via is null and contact_user is null and contact_whatsapp is null) <> 2 then
    raise exception 'FAIL FC16 both survived the account, or the message went'; end if;
  delete from jc_accounts where user_id = r3 and community_id = 'testville78';   -- left the community, the user remains
  execute 'set local role authenticated';
  perform pg_temp.s78_as(ca);
  v := jc_feedback_area_list();
  if pg_temp.s78_item(v, 'S78 leaves') -> 'contact' is distinct from 'null'::jsonb
     or v::text like '%r3@s78.test%' or v::text like '%971501112244%' then
    raise exception 'FAIL FC17 contact of a sender who left: %', pg_temp.s78_item(v, 'S78 leaves'); end if;
  execute 'reset role';
  k := k + 4;

  -- ---------- the functions are otherwise the same (row 11) ----------
  select * into p from pg_proc where oid = to_regprocedure('public.jc_feedback_send_v2(text, text, text, text, text, text, boolean)');
  if p.prorettype <> 'jsonb'::regtype or p.provolatile <> 'v' or not p.prosecdef or p.proconfig <> array['search_path=public, pg_temp']
     or (select count(*) from pg_proc where proname = 'jc_feedback_send_v2') <> 1
     or not has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute') then
    raise exception 'FAIL FC18 jc_feedback_send_v2 changed beyond its body'; end if;
  select * into p from pg_proc where oid = to_regprocedure('jc_private.feedback_item(public.jc_feedback)');
  if p.prorettype <> 'jsonb'::regtype or p.provolatile <> 's' or not p.prosecdef or p.proconfig <> array['search_path=public, pg_temp']
     or has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')
     or has_function_privilege('service_role', p.oid, 'execute') then
    raise exception 'FAIL FC19 feedback_item changed beyond its body'; end if;
  select count(*) filter (where convalidated) as n into c from pg_constraint
   where conrelid = 'public.jc_feedback'::regclass and conname in ('jc_feedback_contact_via_check', 'jc_feedback_contact_check');
  if c.n <> 2 then raise exception 'FAIL FC20 the two contact CHECKs: %', c.n; end if;
  k := k + 3;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's78_fcb_contact_both: % checks passed', k;
end
$t$;
