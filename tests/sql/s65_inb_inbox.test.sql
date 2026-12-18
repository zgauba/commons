-- INB-a — For You as the notification inbox (DB). Contract docs/plans/INB-contract.md:
--   row 1 IN01–IN09 + IN38 · row 2 IN10–IN16 · row 3 IN17–IN26 · row 4 IN27–IN34 · row 5 IN35–IN37.
-- Review fixes (docs/qa/inb-review-2026-12-18.md): IN06d / IN34b (security M1), IN36 service_role (security L1),
-- IN38 (DB M1 ms stamps), IN22 / IN22b (DB M2 FK to jc_accounts).
-- Each fails on the code live before INB (no jc_inbox_dismiss, no jc_inbox_seen, no news / org_todo, no found_at /
-- time_changed_at). Own communities testville65 / testville65b: never a real one. now() is frozen inside the dry-run
-- transaction, so "before" and "after" are made by writing timestamps in the past as postgres.

do $t$
declare
  a  uuid := '00000000-0000-4000-8000-000000006501';  -- resident, home 1 (dismisses)
  b  uuid := '00000000-0000-4000-8000-000000006502';  -- second member of home 1 (never dismisses)
  o  uuid := '00000000-0000-4000-8000-000000006503';  -- home 2: owns the missing pet; signed up before the change
  lt uuid := '00000000-0000-4000-8000-000000006504';  -- home 3: signed up after the change
  wd uuid := '00000000-0000-4000-8000-000000006505';  -- home 4: withdrew
  ad uuid := '00000000-0000-4000-8000-000000006506';  -- community admin, home 5
  er uuid := '00000000-0000-4000-8000-000000006507';  -- Events role (by email), home 6
  x  uuid := '00000000-0000-4000-8000-000000006508';  -- testville65b member
  na uuid := '00000000-0000-4000-8000-000000006509';  -- signed in, no account
  gone uuid := '00000000-0000-4000-8000-00000000650a'; -- member who deletes their account
  lv uuid := '00000000-0000-4000-8000-00000000650b';   -- member who leaves the community
  h1 uuid; h2 uuid; h3 uuid; h4 uuid; hx uuid;
  pm uuid; pseen uuid; px uuid; pold uuid; pstill uuid;
  eo uuid; ec uuid; es uuid; eend uuid; ex uuid; eu uuid;
  sl bigint; v jsonb; w jsonb; it jsonb; st text; st2 text; e text; n int; k int := 0; t_ch timestamptz; big jsonb;
  all_on jsonb := '{"pets": {"enabled": true}, "events": {"enabled": true}}';
begin
  execute $f$create function pg_temp.s65_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s65_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- the caller's news item of a kind for a pet / event, or null
  execute $f$create function pg_temp.s65_item(p_kind text, p_ref uuid) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(coalesce(public.jc_home_for_me() -> 'news', '[]')) x
         where x ->> 'kind' = p_kind and x ->> 'ref' = p_ref::text limit 1 $b$$f$;
  execute $f$create function pg_temp.s65_dis(p_kind text, p_ref uuid, p_stamp text) returns jsonb language sql as
    $b$ select public.jc_inbox_dismiss(jsonb_build_array(jsonb_build_object('kind', p_kind, 'ref', p_ref, 'stamp', p_stamp))) $b$$f$;
  execute 'grant execute on function pg_temp.s65_as(uuid), pg_temp.s65_err(text), pg_temp.s65_item(text, uuid),
           pg_temp.s65_dis(text, uuid, text) to authenticated';
  execute 'grant execute on function pg_temp.s65_err(text) to anon';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (a, 'a@s65.test'), (b, 'b@s65.test'), (o, 'o@s65.test'), (lt, 'lt@s65.test'),
    (wd, 'wd@s65.test'), (ad, 'ad@s65.test'), (er, 'er@s65.test'), (x, 'x@s65.test'), (na, 'na@s65.test'), (gone, 'gone@s65.test'), (lv, 'lv@s65.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville65', 'Testville 65', 24.53, 54.43, all_on), ('testville65b', 'Testville 65b', 24.53, 54.43, all_on);
  insert into jc_villages (community_id, key, name_en) values ('testville65', 'north', 'North'), ('testville65b', 'north', 'North');
  perform jc_code_set('testville65', 'join', 'S65-JOIN-CODE-01');
  perform jc_code_set('testville65', 'community', 'S65-COMMUNITY-01');
  perform jc_code_set('testville65b', 'join', 'S65-JOIN-CODE-02');

  execute 'set local role authenticated';
  perform pg_temp.s65_as(a); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  h1 := (jc_home_claim('north', 'villa', null, '1') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s65_as(o); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  h2 := (jc_home_claim('north', 'villa', null, '2') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s65_as(lt); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  h3 := (jc_home_claim('north', 'villa', null, '3') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s65_as(wd); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  h4 := (jc_home_claim('north', 'villa', null, '4') -> 'home' ->> 'id')::uuid;
  perform pg_temp.s65_as(ad); perform jc_join('testville65', 'S65-JOIN-CODE-01'); perform jc_admin_unlock('S65-COMMUNITY-01');
  perform jc_home_claim('north', 'villa', null, '5');
  perform pg_temp.s65_as(er); perform jc_join('testville65', 'S65-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '6');
  perform pg_temp.s65_as(gone); perform jc_join('testville65', 'S65-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '7');
  perform pg_temp.s65_as(lv); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  perform pg_temp.s65_as(b); perform jc_join('testville65', 'S65-JOIN-CODE-01');
  perform pg_temp.s65_as(x); perform jc_join('testville65b', 'S65-JOIN-CODE-02');
  hx := (jc_home_claim('north', 'villa', null, '1') -> 'home' ->> 'id')::uuid;
  perform pg_temp.jc_test_role(er, 'events');
  execute 'reset role';
  insert into jc_home_members (user_id, community_id, home_id, via) values (b, 'testville65', h1, 'invite');   -- b lives in home 1 too

  -- pets: o's missing dog; a's cat seen out an hour ago; testville65b's missing cat
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since, last_seen_note)
    values ('testville65', 'owned', h2, 'dog', 'Rex', true, now() - interval '2 hours', 'By the pool') returning id into pm;
  insert into jc_pets (community_id, kind, home_id, species, name) values ('testville65', 'owned', h1, 'cat', 'Luna') returning id into pseen;
  insert into jc_pet_sightings (community_id, pet_id, seen_at) values ('testville65', pseen, now() - interval '1 hour');
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since)
    values ('testville65b', 'owned', hx, 'cat', 'Far', true, now() - interval '1 hour') returning id into px;

  -- events: eo open (home 1 not in); ec homes 1, 2 in before, 3 after, 4 withdrawn; es starts in an hour (home 1 in);
  -- eend ended yesterday (home 1 in); ex another community's
  insert into jc_events (community_id, slug, title_en, title_ar, status, signups_open, payload_schema, starts_at) values
    ('testville65', 's65-open', 'Open', 'مفتوح', 'live', true, '{"fields": {}}', now() + interval '3 days') returning id into eo;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville65', 's65-changed', 'Changed', 'live', true, '{"fields": {}}', now() + interval '2 days') returning id into ec;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville65', 's65-soon', 'Soon', 'live', false, '{"fields": {}}', now() + interval '1 hour') returning id into es;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at, ends_at, time_changed_at) values
    ('testville65', 's65-ended', 'Ended', 'live', false, '{"fields": {}}', now() - interval '2 days', now() - interval '1 day',
     now() - interval '3 days') returning id into eend;
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville65b', 's65-far', 'Far', 'live', true, '{"fields": {}}', now() + interval '1 day') returning id into ex;
  insert into jc_event_entries (event_id, community_id, home_id, created_at) values
    (ec, 'testville65', h1, now() - interval '2 days'), (ec, 'testville65', h2, now() - interval '2 days'),
    (es, 'testville65', h1, now() - interval '2 days'), (eend, 'testville65', h1, now() - interval '5 days');
  insert into jc_event_entries (event_id, community_id, home_id, status, created_at) values
    (ec, 'testville65', h4, 'withdrawn', now() - interval '2 days');

  -- ================= row 4 (trigger part first): the change stamps =================
  -- IN27 a time change on a live event sets time_changed_at; a draft's does not; a title change does not
  update jc_events set title_en = 'Changed!' where id = ec;
  if (select time_changed_at from jc_events where id = ec) is not null then raise exception 'FAIL IN27a title set it'; end if;
  update jc_events set starts_at = starts_at + interval '1 day' where id = ec;
  select time_changed_at into t_ch from jc_events where id = ec;
  if t_ch is distinct from now() then raise exception 'FAIL IN27 time_changed_at: %', t_ch; end if;
  insert into jc_events (community_id, slug, title_en, status, payload_schema, starts_at) values
    ('testville65', 's65-draft', 'Draft', 'draft', '{"fields": {}}', now() + interval '4 days') returning id into eu;
  update jc_events set starts_at = starts_at + interval '1 hour' where id = eu;
  if (select time_changed_at from jc_events where id = eu) is not null then raise exception 'FAIL IN27b draft stamped'; end if;
  -- home 3 signs up after the change (same instant counts as after)
  insert into jc_event_entries (event_id, community_id, home_id, created_at) values (ec, 'testville65', h3, now());
  k := k + 3;

  -- ================= row 1: stored on the server, per person =================
  execute 'set local role authenticated';
  perform pg_temp.s65_as(a);
  v := jc_home_for_me();
  -- IN01 a's news: the missing pet, a's own pet seen out, sign-ups open for eo, the new time for ec, starting soon for es
  if pg_temp.s65_item('pet_missing', pm) is null or pg_temp.s65_item('pet_seen', pseen) is null
     or pg_temp.s65_item('event_open', eo) is null or pg_temp.s65_item('event_changed', ec) is null
     or pg_temp.s65_item('event_starting', es) is null then raise exception 'FAIL IN01 news: %', v -> 'news'; end if;
  it := pg_temp.s65_item('pet_missing', pm);
  if it ->> 'name' <> 'Rex' or it ->> 'species' <> 'dog' or it ->> 'note' <> 'By the pool' or (it ->> 'back')::boolean
     or (it ->> 'stamp')::timestamptz <> date_trunc('milliseconds', now() - interval '2 hours') then raise exception 'FAIL IN01b pet item: %', it; end if;
  it := pg_temp.s65_item('event_open', eo);
  if it ->> 'title_ar' <> 'مفتوح' or (it ->> 'stamp')::timestamptz <> 'epoch'::timestamptz then raise exception 'FAIL IN01c event item: %', it; end if;
  if (select count(*) from jsonb_array_elements(v -> 'news') y where y ->> 'ref' in (px::text, ex::text)) <> 0
     or v -> 'failed' <> '[]'::jsonb then raise exception 'FAIL IN01d other community / failed: %', v; end if;
  k := k + 4;
  -- IN02 a dismisses the missing pet and sign-ups open → neither is in a's news
  w := jc_inbox_dismiss(jsonb_build_array(
         jsonb_build_object('kind', 'pet_missing', 'ref', pm, 'stamp', pg_temp.s65_item('pet_missing', pm) ->> 'stamp'),
         jsonb_build_object('kind', 'event_open', 'ref', eo, 'stamp', pg_temp.s65_item('event_open', eo) ->> 'stamp')));
  if w <> '{"ok": true, "n": 2}'::jsonb then raise exception 'FAIL IN02a answer: %', w; end if;
  if pg_temp.s65_item('pet_missing', pm) is not null or pg_temp.s65_item('event_open', eo) is not null then
    raise exception 'FAIL IN02 still shown'; end if;
  -- … and the v1 keys still count them (cached pages unchanged: dismissals are ignored there)
  v := jc_home_for_me();
  if (v #>> '{missing,n}')::int <> 1 or v #>> '{event,first,id}' <> eo::text then raise exception 'FAIL IN02b v1 keys: %', v; end if;
  -- IN03 b, in the same home, still has both (a new session / device is just another read)
  perform pg_temp.s65_as(b);
  if pg_temp.s65_item('pet_missing', pm) is null or pg_temp.s65_item('event_open', eo) is null then
    raise exception 'FAIL IN03 b lost them'; end if;
  k := k + 4;
  execute 'reset role';
  -- IN04 one row per item, holding only person, community, kind, item, stamp and time
  if (select count(*) from jc_inbox_seen where user_id = a) <> 2
     or not exists (select 1 from jc_inbox_seen where user_id = a and kind = 'pet_missing' and pet_id = pm and event_id is null
                       and community_id = 'testville65' and stamp = date_trunc('milliseconds', now() - interval '2 hours') and seen_at = now())
     or (select array_agg(column_name::text order by column_name::text) from information_schema.columns
          where table_schema = 'public' and table_name = 'jc_inbox_seen')
        <> array['community_id', 'event_id', 'id', 'kind', 'pet_id', 'seen_at', 'stamp', 'user_id'] then
    raise exception 'FAIL IN04 rows / columns'; end if;
  if has_table_privilege('authenticated', 'public.jc_inbox_seen', 'select') or has_table_privilege('anon', 'public.jc_inbox_seen', 'select')
     or not (select relrowsecurity from pg_class where oid = 'public.jc_inbox_seen'::regclass) then
    raise exception 'FAIL IN04b table reachable'; end if;
  k := k + 2;
  -- IN05 anon cannot call it
  execute 'set local role anon';
  e := pg_temp.s65_err(format('select jc_inbox_dismiss(%L)', jsonb_build_array(jsonb_build_object('kind', 'pet_missing', 'ref', pm, 'stamp', now()))));
  if e is null or e not like 'permission denied%' then raise exception 'FAIL IN05 anon: %', e; end if;
  execute 'set local role authenticated';
  perform pg_temp.s65_as(a);
  -- IN06 another community's pet / event, or no such item → NOT_FOUND
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'pet_missing', px, (now() - interval '1 hour')::text));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL IN06 other pet: %', e; end if;
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'event_open', ex, 'epoch'));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL IN06b other event: %', e; end if;
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'event_open', pm, 'epoch'));   -- a pet id as an event
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL IN06c wrong table: %', e; end if;
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'event_open', eu, 'epoch'));   -- a draft (review security M1)
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL IN06d draft event: %', e; end if;
  -- IN07 unknown kind
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'pet_lost', pm, now()::text));
  if e is distinct from 'BAD_KIND' then raise exception 'FAIL IN07 kind: %', e; end if;
  -- IN08 more than 50 → TOO_MANY; empty, not an array, bad ref / stamp, a stamp ahead of the item → BAD_FIELDS
  select jsonb_agg(jsonb_build_object('kind', 'pet_seen', 'ref', pseen, 'stamp', now())) into big from generate_series(1, 51);
  e := pg_temp.s65_err(format('select jc_inbox_dismiss(%L)', big));
  if e is distinct from 'TOO_MANY' then raise exception 'FAIL IN08 too many: %', e; end if;
  foreach st in array array['[]', '{}', 'null', '[1]',
                            jsonb_build_array(jsonb_build_object('kind', 'pet_seen', 'ref', 'nope', 'stamp', now()))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'pet_seen', 'ref', pseen, 'stamp', 'soon'))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'pet_seen', 'ref', pseen))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'pet_seen', 'ref', pseen, 'stamp', 'infinity'))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'pet_missing', 'ref', pm, 'stamp', now()))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'event_open', 'ref', eo, 'stamp', now()))::text,
                            jsonb_build_array(jsonb_build_object('kind', 'pet_seen', 'ref', pseen, 'stamp', now() + interval '1 day'))::text] loop
    e := pg_temp.s65_err(format('select jc_inbox_dismiss(%L::jsonb)', st));
    if e is distinct from 'BAD_FIELDS' then raise exception 'FAIL IN08b % → %', st, e; end if;
    k := k + 1;
  end loop;
  e := pg_temp.s65_err('select jc_inbox_dismiss(null)');
  if e is distinct from 'BAD_FIELDS' then raise exception 'FAIL IN08c null: %', e; end if;
  -- IN38 stamps are kept in milliseconds: the item's stamp sent with its microseconds (or a Date's ms) hides it
  perform pg_temp.s65_as(b);
  if (select extract(microseconds from (pg_temp.s65_item('pet_seen', pseen) ->> 'stamp')::timestamptz)::bigint % 1000) <> 0 then
    raise exception 'FAIL IN38a stamp not in ms'; end if;
  w := pg_temp.s65_dis('pet_seen', pseen, (now() - interval '1 hour')::text);
  if pg_temp.s65_item('pet_seen', pseen) is not null then raise exception 'FAIL IN38 micro stamp did not hide it'; end if;
  execute 'reset role';
  delete from jc_inbox_seen where user_id = b and pet_id = pseen;
  execute 'set local role authenticated';
  -- IN09 signed in without an account
  perform pg_temp.s65_as(na);
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'pet_seen', pseen, now()::text));
  if e is distinct from 'NOT_MEMBER' then raise exception 'FAIL IN09 non-member: %', e; end if;
  k := k + 8;

  -- ================= row 2: comes back once with the update =================
  perform pg_temp.s65_as(a);
  -- IN10 the organizer moves eo → back for a, marked back
  execute 'reset role';
  update jc_events set starts_at = starts_at + interval '2 hours' where id = eo;
  execute 'set local role authenticated';
  it := pg_temp.s65_item('event_open', eo);
  if it is null or not (it ->> 'back')::boolean or (it ->> 'stamp')::timestamptz <> date_trunc('milliseconds', now()) then raise exception 'FAIL IN10 back: %', it; end if;
  -- IN11 dismissed again → gone; the same stamp again changes nothing (one row, same stamp)
  w := pg_temp.s65_dis('event_open', eo, it ->> 'stamp');
  if pg_temp.s65_item('event_open', eo) is not null then raise exception 'FAIL IN11 still shown'; end if;
  w := pg_temp.s65_dis('event_open', eo, 'epoch');                   -- an older stamp never lowers the stored one
  if pg_temp.s65_item('event_open', eo) is not null then raise exception 'FAIL IN11b older stamp brought it back'; end if;
  execute 'reset role';
  if (select count(*) from jc_inbox_seen where user_id = a and event_id = eo) <> 1
     or (select stamp from jc_inbox_seen where user_id = a and event_id = eo) <> date_trunc('milliseconds', now()) then raise exception 'FAIL IN11c rows'; end if;
  -- and moved yet again (later) → back once more
  update jc_events set time_changed_at = now() + interval '1 minute' where id = eo;
  execute 'set local role authenticated';
  if not (pg_temp.s65_item('event_open', eo) ->> 'back')::boolean then raise exception 'FAIL IN11d moved again'; end if;
  k := k + 4;
  -- IN12 the missing pet is found → a (who dismissed) gets pet_found; the missing item is gone for everyone
  execute 'reset role';
  update jc_pets set missing = false, missing_since = null where id = pm;
  if (select found_at from jc_pets where id = pm) is distinct from now() then raise exception 'FAIL IN12a found_at'; end if;
  execute 'set local role authenticated';
  it := pg_temp.s65_item('pet_found', pm);
  if it is null or it ->> 'name' <> 'Rex' or (it ->> 'back')::boolean or pg_temp.s65_item('pet_missing', pm) is not null then
    raise exception 'FAIL IN12 found for a: %', it; end if;
  -- IN13 b never dismissed it: no found item, and the missing item is gone
  perform pg_temp.s65_as(b);
  if pg_temp.s65_item('pet_found', pm) is not null or pg_temp.s65_item('pet_missing', pm) is not null then
    raise exception 'FAIL IN13 b'; end if;
  -- IN14 a dismisses the found item → gone
  perform pg_temp.s65_as(a);
  w := pg_temp.s65_dis('pet_found', pm, it ->> 'stamp');
  if pg_temp.s65_item('pet_found', pm) is not null then raise exception 'FAIL IN14 found still shown'; end if;
  -- IN15 missing again → back for a, marked back; found_at cleared
  execute 'reset role';
  update jc_pets set missing = true, missing_since = now() where id = pm;
  if (select found_at from jc_pets where id = pm) is not null then raise exception 'FAIL IN15a found_at kept'; end if;
  execute 'set local role authenticated';
  it := pg_temp.s65_item('pet_missing', pm);
  if it is null or not (it ->> 'back')::boolean then raise exception 'FAIL IN15 missing again: %', it; end if;
  -- IN16 b sees it again too, not marked back (b never dismissed)
  perform pg_temp.s65_as(b);
  if (pg_temp.s65_item('pet_missing', pm) ->> 'back')::boolean is distinct from false then raise exception 'FAIL IN16 b back'; end if;
  k := k + 6;

  -- ================= row 3: leaves when the thing ends; dismissals deleted with the item =================
  perform pg_temp.s65_as(a);
  -- IN17 an ended event shows nothing, though home 1 was in and its time had changed
  if (select count(*) from jsonb_array_elements(jc_home_for_me() -> 'news') y where y ->> 'ref' = eend::text) <> 0 then
    raise exception 'FAIL IN17 ended event shown'; end if;
  -- IN18 an archived event shows nothing
  execute 'reset role';
  update jc_events set status = 'archived', archived_at = now() where id = ec;
  execute 'set local role authenticated';
  if pg_temp.s65_item('event_changed', ec) is not null then raise exception 'FAIL IN18 archived event shown'; end if;
  -- IN19 found 8 days ago → no found item
  execute 'reset role';
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since)
    values ('testville65', 'owned', h2, 'cat', 'Old', true, now() - interval '10 days') returning id into pold;
  insert into jc_inbox_seen (user_id, community_id, kind, pet_id, stamp) values (a, 'testville65', 'pet_missing', pold, now() - interval '10 days');
  update jc_pets set missing = false, missing_since = null where id = pold;
  update jc_pets set found_at = now() - interval '8 days' where id = pold;
  execute 'set local role authenticated';
  if pg_temp.s65_item('pet_found', pold) is not null then raise exception 'FAIL IN19 found after 7 days'; end if;
  k := k + 3;
  execute 'reset role';
  -- the retention step: ended / archived events, found > 7 days, seen out > 24 h, not a member → deleted;
  -- a still-missing pet and a live future event → kept
  insert into jc_pets (community_id, kind, home_id, species, name, missing, missing_since)
    values ('testville65', 'owned', h2, 'cat', 'Still', true, now() - interval '3 days') returning id into pstill;
  insert into jc_inbox_seen (user_id, community_id, kind, pet_id, event_id, stamp) values
    (a, 'testville65', 'pet_missing', pstill, null, now() - interval '3 days'),
    (a, 'testville65', 'pet_seen', pseen, null, now() - interval '25 hours'),
    (b, 'testville65', 'pet_seen', pseen, null, now() - interval '1 hour'),
    (a, 'testville65', 'event_changed', null, eend, now() - interval '3 days'),
    (a, 'testville65', 'event_changed', null, ec, now()),
    (b, 'testville65', 'event_open', null, eo, 'epoch'),
    (lv, 'testville65', 'event_open', null, eo, 'epoch');
  perform jc_private.records_retention();
  -- IN20 ended event's and archived event's marks deleted
  if exists (select 1 from jc_inbox_seen where event_id in (eend, ec)) then raise exception 'FAIL IN20 event marks kept'; end if;
  -- IN21 found > 7 days ago deleted; seen out > 24 h deleted, within 24 h kept
  if exists (select 1 from jc_inbox_seen where pet_id = pold) or exists (select 1 from jc_inbox_seen where pet_id = pseen and user_id = a)
     or not exists (select 1 from jc_inbox_seen where pet_id = pseen and user_id = b) then raise exception 'FAIL IN21 pet marks'; end if;
  -- IN22 a mark of someone who leaves the community goes at once (FK to jc_accounts; review DB M2); none can be made for
  --      a community the person is not in
  delete from jc_accounts where user_id = lv;
  if exists (select 1 from jc_inbox_seen where user_id = lv) then raise exception 'FAIL IN22 left member mark kept'; end if;
  e := pg_temp.s65_err(format('insert into jc_inbox_seen (user_id, community_id, kind, event_id, stamp) values (%L, %L, %L, %L, now())',
                              x, 'testville65', 'event_open', eo));
  if e is null or e not like '%foreign key%' then raise exception 'FAIL IN22b cross-community mark: %', e; end if;
  -- IN23 kept: still missing (pstill, pm), live future event (eo), a's found-pet dismissal of pm while missing again
  if not exists (select 1 from jc_inbox_seen where user_id = a and pet_id = pstill)
     or not exists (select 1 from jc_inbox_seen where user_id = a and pet_id = pm and kind = 'pet_missing')
     or (select count(*) from jc_inbox_seen where event_id = eo) <> 2 then raise exception 'FAIL IN23 live marks deleted'; end if;
  if (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1) is not null then
    raise exception 'FAIL IN23b run error'; end if;
  k := k + 6;
  -- IN24 deleting the pet, the event or the account deletes its marks at once
  delete from jc_pets where id = pstill;
  if exists (select 1 from jc_inbox_seen where pet_id = pstill) then raise exception 'FAIL IN24 pet cascade'; end if;
  insert into jc_inbox_seen (user_id, community_id, kind, event_id, stamp) values (gone, 'testville65', 'event_open', eo, 'epoch');
  delete from auth.users where id = gone;
  if exists (select 1 from jc_inbox_seen where user_id = gone) then raise exception 'FAIL IN24b account cascade'; end if;
  delete from jc_event_entries where event_id = eo;
  delete from jc_events where id = eo;
  if exists (select 1 from jc_inbox_seen where event_id = eo) then raise exception 'FAIL IN24c event cascade'; end if;
  k := k + 3;
  -- IN25 step d failing leaves an error on the run's row and the other steps still run
  insert into jc_inbox_seen (user_id, community_id, kind, pet_id, stamp) values (b, 'testville65', 'pet_seen', pold, now() - interval '30 hours');
  insert into jc_state_log (community_id, field, value, at) values ('testville65', 'signup', '"in"', now() - interval '13 months')
    returning id into sl;
  execute $f$create function public.s65_boom() returns trigger language plpgsql as $b$ begin raise exception 'S65 BOOM'; end $b$$f$;
  execute 'create trigger s65_boom before delete on public.jc_inbox_seen for each statement execute function public.s65_boom()';
  perform jc_private.records_retention();
  e := (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1);
  if e is null or e not like '%inbox: %S65 BOOM%' then raise exception 'FAIL IN25 error: %', e; end if;
  if exists (select 1 from jc_state_log where id = sl) then raise exception 'FAIL IN25b other steps stopped'; end if;
  if not exists (select 1 from jc_inbox_seen where pet_id = pold and user_id = b) then raise exception 'FAIL IN25c deleted anyway'; end if;
  -- IN26 a clean run clears it again (later slices check jc_health)
  execute 'drop trigger s65_boom on public.jc_inbox_seen';
  execute 'drop function public.s65_boom()';
  perform jc_private.records_retention();
  if (select error from jc_maintenance_log where job = 'records_purge' order by at desc, id desc limit 1) is not null
     or exists (select 1 from jc_inbox_seen where pet_id = pold) then raise exception 'FAIL IN26 clean run'; end if;
  k := k + 4;

  -- ================= row 4: every push today has its item =================
  -- fresh events for the event kinds (eo / ec are gone or archived above)
  insert into jc_events (community_id, slug, title_en, status, signups_open, payload_schema, starts_at) values
    ('testville65', 's65-changed2', 'Changed 2', 'live', true, '{"fields": {}}', now() + interval '2 days') returning id into ec;
  insert into jc_event_entries (event_id, community_id, home_id, created_at) values
    (ec, 'testville65', h1, now() - interval '2 days'), (ec, 'testville65', h2, now() - interval '2 days');
  insert into jc_event_entries (event_id, community_id, home_id, status, created_at) values (ec, 'testville65', h4, 'withdrawn', now() - interval '2 days');
  update jc_events set ends_at = now() + interval '2 days 3 hours' where id = ec;      -- an end-time change counts too
  insert into jc_event_entries (event_id, community_id, home_id, created_at) values (ec, 'testville65', h3, now());
  update jc_events set time_changed_at = now() - interval '1 hour' where id = es;        -- es changed, and starts soon
  execute 'set local role authenticated';
  -- IN28 new time: homes in before the change (a: home 1, o: home 2); not the late home 3, not withdrawn home 4
  perform pg_temp.s65_as(a);
  if pg_temp.s65_item('event_changed', ec) is null then raise exception 'FAIL IN28 a'; end if;
  perform pg_temp.s65_as(o);
  if pg_temp.s65_item('event_changed', ec) is null then raise exception 'FAIL IN28b o'; end if;
  perform pg_temp.s65_as(lt);
  if pg_temp.s65_item('event_changed', ec) is not null then raise exception 'FAIL IN28c signed up after'; end if;
  perform pg_temp.s65_as(wd);
  if pg_temp.s65_item('event_changed', ec) is not null or pg_temp.s65_item('event_open', ec) is not null then
    raise exception 'FAIL IN28d withdrawn home'; end if;                                -- a withdrawn home has an entry: no open item either
  k := k + 4;
  -- IN29 starting soon: from 160 min before the start, for homes in; it replaces that event's new-time item
  perform pg_temp.s65_as(a);
  it := pg_temp.s65_item('event_starting', es);
  if it is null or (it ->> 'stamp')::timestamptz <> date_trunc('milliseconds', now() + interval '1 hour') or pg_temp.s65_item('event_changed', es) is not null then
    raise exception 'FAIL IN29 starting: %', it; end if;
  perform pg_temp.s65_as(o);
  if pg_temp.s65_item('event_starting', es) is not null then raise exception 'FAIL IN29b not in'; end if;
  -- IN30 a dismisses starting soon (future stamp = the start is allowed) → gone; moved later → back
  perform pg_temp.s65_as(a);
  w := pg_temp.s65_dis('event_starting', es, it ->> 'stamp');
  if pg_temp.s65_item('event_starting', es) is not null then raise exception 'FAIL IN30 still shown'; end if;
  execute 'reset role';
  update jc_events set starts_at = now() + interval '2 hours' where id = es;
  execute 'set local role authenticated';
  if not (pg_temp.s65_item('event_starting', es) ->> 'back')::boolean then raise exception 'FAIL IN30b moved'; end if;
  -- IN31 more than 160 min ahead: no starting item, the new-time item instead
  execute 'reset role';
  update jc_events set starts_at = now() + interval '3 hours' where id = es;
  execute 'set local role authenticated';
  if pg_temp.s65_item('event_starting', es) is not null or pg_temp.s65_item('event_changed', es) is null then
    raise exception 'FAIL IN31 window'; end if;
  k := k + 5;
  -- IN32 organizer to-dos: unresolved over_cap / event_ended / autoclose_failed only, for Events / community admins
  execute 'reset role';
  insert into jc_admin_notices (community_id, kind, detail) values
    ('testville65', 'over_cap', '{}'), ('testville65', 'event_ended', '{}'), ('testville65', 'moderation_spike', '{}');
  insert into jc_admin_notices (community_id, kind, detail, resolved_at) values ('testville65', 'autoclose_failed', '{}', now());
  insert into jc_admin_notices (community_id, kind, detail) values ('testville65b', 'over_cap', '{}');
  execute 'set local role authenticated';
  perform pg_temp.s65_as(ad);
  if jc_home_for_me() -> 'org_todo' <> '{"n": 2}'::jsonb then raise exception 'FAIL IN32 community admin: %', jc_home_for_me() -> 'org_todo'; end if;
  perform pg_temp.s65_as(er);
  if jc_home_for_me() -> 'org_todo' <> '{"n": 2}'::jsonb then raise exception 'FAIL IN32b events role: %', jc_home_for_me() -> 'org_todo'; end if;
  perform pg_temp.s65_as(a);
  if jc_home_for_me() -> 'org_todo' <> 'null'::jsonb then raise exception 'FAIL IN33 resident: %', jc_home_for_me() -> 'org_todo'; end if;
  -- IN34 the found-pet trigger: an archived pet gets no found_at
  execute 'reset role';
  update jc_pets set status = 'archived', missing = false, missing_since = null, last_seen_note = null,
                     archived_at = now(), archived_how = 'household' where id = pm;
  if (select found_at from jc_pets where id = pm) is not null then raise exception 'FAIL IN34 archived pet found'; end if;
  -- IN34b an archived pet cannot be marked (review security M1)
  execute 'set local role authenticated';
  perform pg_temp.s65_as(a);
  e := pg_temp.s65_err(format('select pg_temp.s65_dis(%L, %L, %L)', 'pet_missing', pm, 'epoch'));
  if e is distinct from 'NOT_FOUND' then raise exception 'FAIL IN34b archived pet: %', e; end if;
  execute 'reset role';
  k := k + 7;

  -- ================= row 5: cached pages, grants =================
  -- IN35 jc_home_for_me: same signature, STABLE, definer; v 2; the v1 keys are all there (s55 checks their values)
  if not exists (select 1 from pg_proc p where p.oid = 'public.jc_home_for_me()'::regprocedure and p.provolatile = 's' and p.prosecdef) then
    raise exception 'FAIL IN35 jc_home_for_me'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s65_as(a);
  v := jc_home_for_me();
  if (v ->> 'v')::int <> 2 or not (v ?& array['missing', 'seen_out', 'cat_reports', 'event', 'booking', 'market', 'failed', 'news', 'org_todo']) then
    raise exception 'FAIL IN35b keys: %', v; end if;
  execute 'reset role';
  -- IN36 grants: members call jc_inbox_dismiss, anon does not; the trigger functions are callable by no API role
  if not has_function_privilege('authenticated', 'public.jc_inbox_dismiss(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.jc_inbox_dismiss(jsonb)', 'execute')
     or has_function_privilege('service_role', 'public.jc_inbox_dismiss(jsonb)', 'execute')   -- review security L1
     or has_function_privilege('authenticated', 'jc_private.inb_pet_found_trg()', 'execute')
     or has_function_privilege('authenticated', 'jc_private.inb_event_time_trg()', 'execute') then
    raise exception 'FAIL IN36 grants'; end if;
  -- IN37 jc_inbox_dismiss has one signature (no overloads)
  if (select count(*) from pg_proc where proname = 'jc_inbox_dismiss' and pronamespace = 'public'::regnamespace) <> 1 then
    raise exception 'FAIL IN37 overloads'; end if;
  k := k + 4;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's65_inb_inbox: % checks passed', k;
end
$t$;
