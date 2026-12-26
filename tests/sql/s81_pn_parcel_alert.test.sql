-- s81 — PN: parcel alert (contract docs/plans/PN-contract.md rows 3–9, 13, 14).
--   P01–P06 privileges · P10–P19 sending, refusals · P20–P29 who sees it (rows 3, 4, 14) · P30–P39 same answer, empty homes (row 5)
--   P40–P46 limits (row 6) · P50–P54 Undo (row 7) · P60–P69 Got It, 7 days, empty homes (row 8) · P70–P75 section off (row 9)
--   P80–P89 the notification: due, night, expiry, re-check (row 13)
-- Migration: 20261226140000_pn_parcel_alert.sql. Own communities (testville81p*), never a real community.
-- Row 13 for people who chose BEFORE the migration: probes/pn_prefs_before.sql + _after.sql (run around it once).
-- Two members sending at the same moment can't be played in one transaction: P46 pins the lock that makes them queue.
-- now() never moves inside the run: testville81p sits near local noon, testville81pq at 23:xx (inside quiet hours).

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000008111';  -- home A (the sender's), pinned
  a2 uuid := '00000000-0000-4000-8000-000000008112';  -- home A too
  b1 uuid := '00000000-0000-4000-8000-000000008113';  -- home B (the parcel's): kind on, device
  b2 uuid := '00000000-0000-4000-8000-000000008114';  -- home B: notifications never set up
  b3 uuid := '00000000-0000-4000-8000-000000008115';  -- home B: kind on, no device
  b4 uuid := '00000000-0000-4000-8000-000000008116';  -- home B: device, everything on but this kind
  c1 uuid := '00000000-0000-4000-8000-000000008117';  -- home C, a neighbour: no notifications in this home at all
  hl uuid := '00000000-0000-4000-8000-000000008118';  -- no home
  oa uuid := '00000000-0000-4000-8000-000000008119';  -- community admin, no home
  x1 uuid := '00000000-0000-4000-8000-000000008120';  -- testville81px, home at the same address as B
  q1 uuid := '00000000-0000-4000-8000-000000008121';  -- testville81pq home QA
  q2 uuid := '00000000-0000-4000-8000-000000008122';  -- testville81pq home QB
  d1 uuid := '00000000-0000-4000-8000-000000008123';  -- home D, an apartment, no pin
  pk text := repeat('Bx_-', 21) || 'Bx1';
  au text := repeat('Ab-_', 5) || 'Zz';
  mods jsonb := '{"community": {"enabled": true}, "events": {"enabled": true}}';
  h int; o int; tz_day text; tz_q text; seven timestamptz;
  ha uuid; hb uuid; hc uuid; hd uuid; hv uuid; hx uuid; hqa uuid; hqb uuid;
  al uuid; al2 uuid; v jsonb; w jsonb; k int := 0; s text; u uuid; def text;
begin
  execute $f$create function pg_temp.s81_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s81_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- as one person: send, and the parcel cards they see
  execute $f$create function pg_temp.s81_send(u uuid, p_type text, p_building text, p_number text) returns jsonb language plpgsql as
    $b$ begin perform pg_temp.s81_as(u); return jc_parcel_send('north', p_type, p_building, p_number); end $b$$f$;
  execute $f$create function pg_temp.s81_cards(u uuid) returns jsonb language plpgsql as
    $b$ begin perform pg_temp.s81_as(u); return jc_home_for_me() -> 'parcels'; end $b$$f$;
  -- make an alert's unsent rows due, claim, say why one person's newest row was closed (null = handed out)
  execute $f$create function pg_temp.s81_claim(p_user uuid, p_ref uuid) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = 'parcel' and ref = p_ref::text and sent_at is null;
      perform jc_push_claim(100);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = 'parcel' and q.ref = p_ref::text order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e;
    end $b$$f$;
  execute 'grant execute on function pg_temp.s81_as(uuid), pg_temp.s81_err(text), pg_temp.s81_send(uuid, text, text, text), pg_temp.s81_cards(uuid) to authenticated';
  execute 'grant execute on function pg_temp.s81_err(text) to anon';

  -- ---------- clocks (as s80) ----------
  h := extract(hour from now() at time zone 'UTC')::int;
  o := 12 - h;
  tz_day := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  o := 23 - h; if o > 14 then o := o - 24; end if;
  tz_q := case when o > 0 then 'Etc/GMT-' || o when o < 0 then 'Etc/GMT+' || (-o) else 'Etc/GMT' end;
  seven := (((now() at time zone tz_q)::date + 1) + time '07:00') at time zone tz_q;

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s81p.test'
    from unnest(array[a1, a2, b1, b2, b3, b4, c1, hl, oa, x1, q1, q2, d1]) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville81p', 'P', 24.53, 54.43, tz_day, mods), ('testville81px', 'PX', 24.53, 54.43, tz_day, mods),
    ('testville81pq', 'PQ', 24.53, 54.43, tz_q, mods);
  insert into jc_villages (community_id, key, name_en) select id, 'north', 'North' from jc_communities where id like 'testville81p%';
  insert into jc_accounts (user_id, community_id) select x, 'testville81p' from unnest(array[a1, a2, b1, b2, b3, b4, c1, hl, oa, d1]) x;
  insert into jc_accounts (user_id, community_id) values (x1, 'testville81px'), (q1, 'testville81pq'), (q2, 'testville81pq');
  insert into jc_module_admins (user_id, community_id, scope) values (oa, 'testville81p', 'community');
  insert into jc_homes (community_id, village_key, home_type, number_raw, lat, lng) values ('testville81p', 'north', 'villa', 'A-1', 24.111, 54.111) returning id into ha;
  insert into jc_homes (community_id, village_key, home_type, number_raw, lat, lng) values ('testville81p', 'north', 'villa', 'B 2', 24.222, 54.222) returning id into hb;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81p', 'north', 'townhouse', '3') returning id into hc;
  insert into jc_homes (community_id, village_key, home_type, building, number_raw) values ('testville81p', 'north', 'apartment', 'Tower 1', '3') returning id into hd;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81p', 'north', 'villa', '9') returning id into hv;   -- nobody left
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81p', 'north', 'villa', '10');                      -- nobody left, and nobody comes
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81px', 'north', 'villa', 'B 2') returning id into hx;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81pq', 'north', 'villa', '1') returning id into hqa;
  insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville81pq', 'north', 'villa', '2') returning id into hqb;
  insert into jc_home_members (user_id, community_id, home_id, via) values
    (a1, 'testville81p', ha, 'claim'), (a2, 'testville81p', ha, 'invite'), (b1, 'testville81p', hb, 'claim'), (b2, 'testville81p', hb, 'invite'),
    (b3, 'testville81p', hb, 'invite'), (b4, 'testville81p', hb, 'invite'), (c1, 'testville81p', hc, 'claim'), (d1, 'testville81p', hd, 'claim'),
    (x1, 'testville81px', hx, 'claim'), (q1, 'testville81pq', hqa, 'claim'), (q2, 'testville81pq', hqb, 'claim');
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select a.user_id, a.community_id, 'https://fcm.googleapis.com/fcm/send/s81p-' || substr(a.user_id::text, 33), pk, au, 'en'
    from jc_accounts a where a.user_id in (a1, a2, b1, b4, x1, q1, q2, d1, oa);
  insert into jc_push_prefs (user_id, kinds)
  select x, case when x = b4 then array['event_open'] else array['event_open', 'parcel'] end
    from unnest(array[a1, a2, b1, b3, b4, x1, q1, q2, d1, oa]) x;

  -- ================= P01: privileges =================
  foreach s in array array['public.jc_parcel_send(text, text, text, text, text)', 'public.jc_parcel_undo(uuid)', 'public.jc_parcel_got(uuid)'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('service_role', s, 'execute')
       or not has_function_privilege('authenticated', s, 'execute') then raise exception 'FAIL P01 % privileges', s; end if;
  end loop;
  if has_function_privilege('authenticated', 'jc_private.parcels_home_empty_trg()', 'execute')
     or has_function_privilege('anon', 'jc_private.parcels_home_empty_trg()', 'execute') then raise exception 'FAIL P02 trigger function callable'; end if;
  foreach s in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(s, 'public.jc_parcel_alerts', 'select,insert,update,delete') then raise exception 'FAIL P03 table open to %', s; end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid = 'public.jc_parcel_alerts'::regclass)
     or exists (select 1 from pg_policy where polrelid = 'public.jc_parcel_alerts'::regclass) then raise exception 'FAIL P04 RLS on, no policy'; end if;
  if (select (module, scope, has_ref) from jc_push_kinds where kind = 'parcel') is distinct from ('community'::text, null::text, true) then
    raise exception 'FAIL P05 the kind'; end if;
  execute 'set local role anon'; perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  if pg_temp.s81_err($q$select jc_parcel_send('north', 'villa', null, 'B 2')$q$) not like 'permission denied%'
     or pg_temp.s81_err('select * from public.jc_parcel_alerts') not like 'permission denied%' then raise exception 'FAIL P06 signed out'; end if;
  k := k + 6;

  -- ================= P10: sending and refusals =================
  execute 'reset role'; execute 'set local role authenticated';
  perform pg_temp.s81_as(hl);
  if pg_temp.s81_err($q$select jc_parcel_send('north', 'villa', null, 'B 2')$q$) is distinct from 'NO_HOME' then raise exception 'FAIL P10 no home'; end if;
  perform pg_temp.s81_as(a1);
  if pg_temp.s81_err($q$select jc_parcel_send('north', 'villa', null, 'a1')$q$) is distinct from 'OWN_HOME' then raise exception 'FAIL P11 own home'; end if;
  if pg_temp.s81_err($q$select jc_parcel_send('north', 'villa', null, '777')$q$) is distinct from 'NOT_FOUND'
     or pg_temp.s81_err($q$select jc_parcel_send('south', 'villa', null, 'B 2')$q$) is distinct from 'NOT_FOUND'
     or pg_temp.s81_err($q$select jc_parcel_send('north', 'townhouse', null, 'B 2')$q$) is distinct from 'NOT_FOUND'
     or pg_temp.s81_err($q$select jc_parcel_send('north', 'apartment', 'Tower 2', '3')$q$) is distinct from 'NOT_FOUND'
     or pg_temp.s81_err($q$select jc_parcel_send(null, null, null, null)$q$) is distinct from 'NOT_FOUND' then raise exception 'FAIL P12 no such home'; end if;
  perform pg_temp.s81_as('00000000-0000-4000-8000-000000008199');
  if pg_temp.s81_err($q$select jc_parcel_send('north', 'villa', null, 'B 2')$q$) is distinct from 'NOT_MEMBER' then raise exception 'FAIL P13 no account'; end if;
  execute 'reset role';
  if exists (select 1 from jc_parcel_alerts where community_id like 'testville81p%') then raise exception 'FAIL P14 a refusal left a row'; end if;
  execute 'set local role authenticated';
  v := pg_temp.s81_send(a1, 'villa', null, 'B 2');
  al := (v ->> 'id')::uuid;
  if v is distinct from jsonb_build_object('ok', true, 'id', al) or al is null then raise exception 'FAIL P15 the answer: %', v; end if;
  execute 'reset role';
  if not exists (select 1 from jc_parcel_alerts where id = al and community_id = 'testville81p' and from_home_id = ha and to_home_id = hb
                    and sender = a1 and created_at = now() and closed_at is null) then raise exception 'FAIL P16 the row'; end if;
  k := k + 7;

  -- ================= P20: who sees it =================
  execute 'set local role authenticated';
  w := jsonb_build_array(jsonb_build_object('id', al, 'at', now(), 'village', 'north', 'type', 'villa', 'building', null,
                                            'number', 'A-1', 'lat', 24.111, 'lng', 54.111, 'whatsapp', null));
  foreach u in array array[b1, b2, b3, b4] loop            -- the whole home, notifications or not; the sender's home and pin, nothing else
    if pg_temp.s81_cards(u) is distinct from w then raise exception 'FAIL P20 card for %: %', u, pg_temp.s81_cards(u); end if;
  end loop;
  foreach u in array array[a1, a2, c1, d1, hl, oa, x1] loop   -- sender's home, neighbours, no home, organizer, another community
    if pg_temp.s81_cards(u) is distinct from '[]'::jsonb then raise exception 'FAIL P21 % sees %', u, pg_temp.s81_cards(u); end if;
  end loop;
  foreach u in array array[a1, c1, hl, oa, x1] loop           -- nor can any of them close it
    perform pg_temp.s81_as(u);
    if pg_temp.s81_err(format('select jc_parcel_got(%L)', al)) is distinct from 'NOT_FOUND' then raise exception 'FAIL P22 % closed it', u; end if;
  end loop;
  foreach u in array array[b1, c1, hl, oa, x1] loop
    perform pg_temp.s81_as(u);
    if pg_temp.s81_err(format('select jc_parcel_undo(%L)', al)) is distinct from 'NOT_FOUND' then raise exception 'FAIL P23 % undid it', u; end if;
  end loop;
  if pg_temp.s81_err('select * from public.jc_parcel_alerts') not like 'permission denied%' then raise exception 'FAIL P24 table read'; end if;
  if pg_temp.s81_err('select jc_parcel_got(null)') is distinct from 'NOT_FOUND' then raise exception 'FAIL P25 null id'; end if;
  -- an apartment with no pin, typed the way a person might: the card says so, with no position
  v := pg_temp.s81_send(d1, 'villa', null, 'b2');
  v := pg_temp.s81_cards(b1);
  if jsonb_array_length(v) <> 2 or not v @> jsonb_build_array(jsonb_build_object('type', 'apartment', 'building', 'Tower 1', 'number', '3', 'lat', null, 'lng', null)) then
    raise exception 'FAIL P26 apartment without a pin: %', v; end if;
  v := pg_temp.s81_send(b1, 'apartment', 'tower-1', '3');
  if jsonb_array_length(pg_temp.s81_cards(d1)) <> 1 then raise exception 'FAIL P27 to an apartment'; end if;
  execute 'reset role'; update jc_homes set flags = flags || '{"pin_far": true}' where id = ha; execute 'set local role authenticated';
  if not pg_temp.s81_cards(b1) @> jsonb_build_array(jsonb_build_object('id', al, 'number', 'A-1', 'lat', null, 'lng', null)) then
    raise exception 'FAIL P28 a pin flagged as far away gives no Directions: %', pg_temp.s81_cards(b1); end if;
  execute 'reset role'; update jc_homes set flags = flags - 'pin_far' where id = ha; execute 'set local role authenticated';
  k := k + 9;

  -- ================= P30: the same answer either way (row 5) =================
  v := pg_temp.s81_send(a1, 'townhouse', null, '3');          -- home C: nobody has notifications
  if v is distinct from jsonb_build_object('ok', true, 'id', v ->> 'id') or jsonb_array_length(pg_temp.s81_cards(c1)) <> 1 then
    raise exception 'FAIL P30 a home without notifications: %', v; end if;
  v := pg_temp.s81_send(c1, 'villa', null, '9');              -- home V: nobody left on Commons
  al2 := (v ->> 'id')::uuid;
  if v is distinct from jsonb_build_object('ok', true, 'id', al2) or al2 is null then raise exception 'FAIL P31 an empty home answers differently: %', v; end if;
  if (pg_temp.s81_send(c1, 'villa', null, '9') ->> 'id')::uuid is distinct from al2 then raise exception 'FAIL P32 sending twice tells an empty home apart'; end if;
  perform pg_temp.s81_as(c1);
  if jc_parcel_undo(al2) is distinct from '{"ok": true}'::jsonb then raise exception 'FAIL P33 undo answers the same too'; end if;
  v := pg_temp.s81_send(c1, 'villa', null, '9');
  if (v ->> 'id')::uuid is not distinct from al2 then raise exception 'FAIL P34 a new one after Undo, as anywhere'; end if;
  al2 := (v ->> 'id')::uuid;
  execute 'reset role';
  if exists (select 1 from jc_push_queue where kind = 'parcel' and ref = al2::text)
     or not exists (select 1 from jc_parcel_alerts where id = al2 and closed_at is null) then raise exception 'FAIL P35 stored open, nobody to notify'; end if;
  insert into jc_home_members (user_id, community_id, home_id, via) values (hl, 'testville81p', hv, 'claim');
  if exists (select 1 from jc_parcel_alerts where to_home_id = hv) then raise exception 'FAIL P36 the first member arriving clears old alerts'; end if;
  execute 'set local role authenticated';
  if pg_temp.s81_cards(hl) is distinct from '[]'::jsonb then raise exception 'FAIL P37 the next family sees the old alert'; end if;
  v := pg_temp.s81_send(c1, 'villa', null, '9');
  execute 'reset role';                                        -- a second member arriving, or the same home written again, clears nothing
  insert into jc_home_members (user_id, community_id, home_id, via) values (oa, 'testville81p', hv, 'invite');
  update jc_home_members set home_id = home_id where home_id = hv;
  delete from jc_home_members where user_id = oa;
  if not exists (select 1 from jc_parcel_alerts where id = (v ->> 'id')::uuid) then raise exception 'FAIL P38 a second member cleared it'; end if;
  execute 'set local role authenticated';
  v := pg_temp.s81_send(a1, 'villa', null, '10');
  if v ->> 'ok' <> 'true' then raise exception 'FAIL P39 home 10'; end if;
  k := k + 10;

  -- ================= P40: limits (row 6) =================
  -- A has sent 3 (B, C, 10). Again to B, from the other member: the same alert, not a second one, nobody told again
  v := pg_temp.s81_send(a2, 'villa', null, 'B 2');
  execute 'reset role';
  if (v ->> 'id')::uuid is distinct from al or (select count(*) from jc_parcel_alerts where from_home_id = ha) <> 3
     or (select max(q.n) from jc_push_queue q where q.kind = 'parcel' and q.ref = al::text) <> 1 then raise exception 'FAIL P40 one open alert per pair: %', v; end if;
  if pg_temp.s81_err(format($q$insert into jc_parcel_alerts (community_id, from_home_id, to_home_id) values ('testville81p', %L, %L)$q$, ha, hb))
     not like 'duplicate key%' then raise exception 'FAIL P41 the index holds it too'; end if;
  execute 'set local role authenticated';
  v := pg_temp.s81_send(a2, 'apartment', 'Tower 1', '3');     -- 4th, by the other member
  perform pg_temp.s81_as(a1); perform jc_parcel_undo((v ->> 'id')::uuid);
  perform pg_temp.s81_as(b2); perform jc_parcel_got(al);
  v := pg_temp.s81_send(a1, 'villa', null, 'B 2');            -- 5th: allowed again once the first is closed
  if (v ->> 'id')::uuid = al then raise exception 'FAIL P42 a new alert after Got It'; end if;
  al := (v ->> 'id')::uuid;
  foreach u in array array[a1, a2] loop
    perform pg_temp.s81_as(u);
    if pg_temp.s81_err($q$select jc_parcel_send('north', 'apartment', 'Tower 1', '3')$q$) is distinct from 'PARCEL_LIMIT' then
      raise exception 'FAIL P43 sixth in a day, Got It and Undo included, for %', u; end if;
  end loop;
  if (pg_temp.s81_send(a2, 'villa', null, 'B 2') ->> 'id')::uuid is distinct from al then raise exception 'FAIL P47 the open one is still reachable at the limit'; end if;
  k := k + 1;
  v := pg_temp.s81_send(c1, 'villa', null, 'A-1');            -- another home has its own five
  if v ->> 'ok' <> 'true' then raise exception 'FAIL P44 per home'; end if;
  execute 'reset role';
  update jc_parcel_alerts set created_at = now() - interval '24 hours' where from_home_id = ha and closed_at is not null;
  execute 'set local role authenticated';
  v := pg_temp.s81_send(a1, 'apartment', 'Tower 1', '3');
  if v ->> 'ok' <> 'true' then raise exception 'FAIL P45 again after 24 hours'; end if;
  execute 'reset role';
  def := pg_get_functiondef('public.jc_parcel_send(text, text, text, text, text)'::regprocedure);
  if position('id in (v_home, v_to) order by id for no key update' in def) = 0
     or position('id in (v_home, v_to) order by id for no key update' in def) > position('select count(*) from jc_parcel_alerts' in def)
     or position('to_home_id = v_to and closed_at is null for update' in def) = 0      -- closed during a second send: a new alert
     or (select provolatile from pg_proc where oid = 'public.jc_parcel_send(text, text, text, text, text)'::regprocedure) <> 'v' then
    raise exception 'FAIL P46 the sending home is locked before its alerts are counted, and the open alert is locked too'; end if;
  k := k + 7;

  -- ================= P50: Undo (row 7) =================
  if pg_temp.s81_claim(b1, al) is not null then raise exception 'FAIL P50 control: an open alert is handed to the sender'; end if;
  update jc_push_queue set claimed_at = null where ref = al::text;
  execute 'set local role authenticated';
  perform pg_temp.s81_as(a2);                                  -- anyone in the sending home
  if jc_parcel_undo(al) is distinct from '{"ok": true}'::jsonb or jc_parcel_undo(al) is distinct from '{"ok": true}'::jsonb then raise exception 'FAIL P51 undo, twice'; end if;
  if pg_temp.s81_cards(b1) @> jsonb_build_array(jsonb_build_object('id', al)) then raise exception 'FAIL P52 the card stayed'; end if;
  execute 'reset role';
  s := pg_temp.s81_claim(b1, al);
  if s is distinct from 'no_row' then raise exception 'FAIL P53 undone before it went out: %', s; end if;
  k := k + 4;

  -- ================= P60: Got It, 7 days, empty homes (row 8) =================
  delete from jc_parcel_alerts where from_home_id = ha;
  execute 'set local role authenticated';
  al := (pg_temp.s81_send(a1, 'villa', null, 'B 2') ->> 'id')::uuid;
  perform pg_temp.s81_as(b2);
  if jc_parcel_got(al) is distinct from '{"ok": true}'::jsonb or jc_parcel_got(al) is distinct from '{"ok": true}'::jsonb then raise exception 'FAIL P60 got it, twice'; end if;
  foreach u in array array[b1, b2, b3, b4] loop
    if pg_temp.s81_cards(u) @> jsonb_build_array(jsonb_build_object('id', al)) then raise exception 'FAIL P61 still shown to %', u; end if;
  end loop;
  execute 'reset role';
  if pg_temp.s81_claim(b1, al) is distinct from 'parcel_gone' then raise exception 'FAIL P63 no push after Got It'; end if;
  execute 'set local role authenticated';
  perform pg_temp.s81_as(a1);
  if jc_parcel_undo(al) is distinct from '{"ok": true}'::jsonb then raise exception 'FAIL P62 undo after Got It must not tell'; end if;
  execute 'reset role';
  perform jc_private.records_retention();
  if not exists (select 1 from jc_parcel_alerts where id = al) then raise exception 'FAIL P64 a closed one counts for its day'; end if;
  update jc_parcel_alerts set created_at = now() - interval '24 hours' where id = al;
  perform jc_private.records_retention();
  if exists (select 1 from jc_parcel_alerts where id = al) then raise exception 'FAIL P65 a closed one is deleted after its day'; end if;
  -- 7 days: not shown from that moment, not sent, gone with the daily run
  execute 'set local role authenticated';
  al := (pg_temp.s81_send(a1, 'villa', null, 'B 2') ->> 'id')::uuid;
  al2 := (pg_temp.s81_send(a1, 'townhouse', null, '3') ->> 'id')::uuid;
  execute 'reset role';
  update jc_parcel_alerts set created_at = now() - interval '7 days' where id = al;
  update jc_parcel_alerts set created_at = now() - interval '7 days' + interval '1 second' where id = al2;
  execute 'set local role authenticated';
  if pg_temp.s81_cards(b1) @> jsonb_build_array(jsonb_build_object('id', al)) or not pg_temp.s81_cards(c1) @> jsonb_build_array(jsonb_build_object('id', al2)) then
    raise exception 'FAIL P66 the 7-day edge'; end if;
  execute 'reset role';
  if pg_temp.s81_claim(b1, al) is distinct from 'parcel_gone' then raise exception 'FAIL P67 no push after 7 days'; end if;
  execute 'set local role authenticated';                      -- over but not yet deleted: it doesn't block a new one
  v := pg_temp.s81_send(a1, 'villa', null, 'B 2');
  execute 'reset role';
  if (v ->> 'id')::uuid = al or exists (select 1 from jc_parcel_alerts where id = al) then raise exception 'FAIL P68 a new alert replaces an old one'; end if;
  update jc_parcel_alerts set created_at = now() - interval '7 days' where id = al2;
  perform jc_private.records_retention();
  if exists (select 1 from jc_parcel_alerts where id = al2) or not exists (select 1 from jc_parcel_alerts where id = (v ->> 'id')::uuid)
     or (select error from jc_maintenance_log where job = 'records_purge' order by id desc limit 1) is not null then raise exception 'FAIL P69 the daily run'; end if;
  k := k + 10;
  -- one of two leaves: stays. The last one leaves: deleted, from the receiving side and the sending side
  -- one of two people with the push on leaves before it goes out: theirs is closed, the other's still goes
  delete from jc_push_queue where kind = 'parcel' and user_id = b1;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values (b3, 'testville81p', 'https://fcm.googleapis.com/fcm/send/s81p-b3', pk, au, 'en');
  execute 'set local role authenticated';
  perform pg_temp.s81_as(a1); perform jc_parcel_undo((v ->> 'id')::uuid);
  al := (pg_temp.s81_send(a1, 'villa', null, 'B 2') ->> 'id')::uuid;
  execute 'reset role';
  perform jc_home_detach(b1, true);
  if pg_temp.s81_claim(b1, al) is distinct from 'parcel_gone' then raise exception 'FAIL P6E the one who left still gets it'; end if;
  if pg_temp.s81_claim(b3, al) is not null then raise exception 'FAIL P6F the one who stayed lost it'; end if;
  k := k + 2;
  perform jc_home_detach(a2, true);
  if not exists (select 1 from jc_parcel_alerts where id = al) then raise exception 'FAIL P6A a member leaving is not the home emptying'; end if;
  perform jc_home_detach(a1, true);
  if exists (select 1 from jc_parcel_alerts where from_home_id = ha or to_home_id = ha) then raise exception 'FAIL P6B the sending home emptied'; end if;
  if not exists (select 1 from jc_parcel_alerts where to_home_id = hb) then raise exception 'FAIL P6C control: B still has the apartment''s alert'; end if;
  delete from auth.users where id in (b1, b2, b3, b4);         -- accounts gone in one go, not through Leave
  if exists (select 1 from jc_parcel_alerts where to_home_id = hb or from_home_id = hb) then raise exception 'FAIL P6D the receiving home emptied'; end if;
  k := k + 4;

  -- ================= P70: section off (row 9) =================
  execute 'set local role authenticated';
  al := (pg_temp.s81_send(c1, 'apartment', 'Tower 1', '3') ->> 'id')::uuid;
  execute 'reset role';
  foreach s in array array['{"events": {"enabled": true}}', '{"community": {"enabled": false}}', '{"community": {"enabled": true, "homes": false}}'] loop
    update jc_communities set modules = s::jsonb where id = 'testville81p';
    execute 'set local role authenticated';
    perform pg_temp.s81_as(d1);
    if pg_temp.s81_err($q$select jc_parcel_send('north', 'townhouse', null, '3')$q$) is distinct from 'MODULE_OFF' then raise exception 'FAIL P70 send with %', s; end if;
    if pg_temp.s81_cards(d1) is distinct from 'null'::jsonb then raise exception 'FAIL P71 card with %: %', s, pg_temp.s81_cards(d1); end if;
    execute 'reset role';
    update jc_push_queue set sent_at = null, error = null where ref = al::text;
    if pg_temp.s81_claim(d1, al) is distinct from (case when s like '%homes%' then 'parcel_gone' else 'module_off' end) then raise exception 'FAIL P72 push with %', s; end if;
    k := k + 3;
  end loop;
  execute 'set local role authenticated';                      -- closing still works while it is off
  perform pg_temp.s81_as(d1);
  if jc_parcel_got(al) is distinct from '{"ok": true}'::jsonb then raise exception 'FAIL P73 closing while off'; end if;
  execute 'reset role';
  update jc_communities set modules = mods where id = 'testville81p';
  k := k + 1;

  -- ================= P80: the notification (row 13) =================
  execute 'set local role authenticated';
  al := (pg_temp.s81_send(c1, 'apartment', 'Tower 1', '3') ->> 'id')::uuid;
  execute 'reset role';
  if (select jsonb_agg(jsonb_build_array(user_id, not_before, expires_at, n)) from jc_push_queue where kind = 'parcel' and ref = al::text)
     is distinct from jsonb_build_array(jsonb_build_array(d1, now() + interval '1 minute', now() + interval '24 hours', 1)) then
    raise exception 'FAIL P80 by day: a minute later, that home only'; end if;
  -- what the sender gets: no home, no name, no number even when there is one
  execute 'set local role authenticated';
  perform pg_temp.s81_as(c1);
  perform jc_parcel_send('north', 'apartment', 'Tower 1', '3', '+971501234567');
  if pg_temp.s81_cards(d1) -> 0 ->> 'whatsapp' is distinct from '+971501234567' then raise exception 'FAIL P81 control: the number is set'; end if;
  execute 'reset role';
  update jc_push_queue set not_before = now() - interval '1 minute' where ref = al::text;
  select i into v from jsonb_array_elements(jc_push_claim(100)) p, jsonb_array_elements(p -> 'items') i where i ->> 'ref' = al::text;
  if v - 'id' is distinct from jsonb_build_object('kind', 'parcel', 'ref', al, 'n', 1, 'title_en', null, 'title_ar', null) then
    raise exception 'FAIL P81 what travels: %', v; end if;
  -- moved out of that home meanwhile; kind switched off meanwhile
  update jc_push_queue set claimed_at = null where ref = al::text;
  update jc_push_prefs set kinds = '{event_open}' where user_id = d1;
  if pg_temp.s81_claim(d1, al) is distinct from 'kind_off' then raise exception 'FAIL P82 switched off meanwhile'; end if;
  update jc_push_prefs set kinds = '{event_open,parcel}' where user_id = d1;
  update jc_push_queue set sent_at = null, error = null where ref = al::text;
  update jc_home_members set home_id = hv where user_id = d1;  -- the apartment empties by a move: its alert goes too
  if exists (select 1 from jc_parcel_alerts where id = al) or pg_temp.s81_claim(d1, al) is distinct from 'parcel_gone' then raise exception 'FAIL P83 moved meanwhile'; end if;
  -- night: the card at once, the phone at 07:00, and a slow sender can't push it earlier
  execute 'set local role authenticated';
  al := (pg_temp.s81_send(q1, 'villa', null, '2') ->> 'id')::uuid;
  if jsonb_array_length(pg_temp.s81_cards(q2)) <> 1 then raise exception 'FAIL P84 the card shows at once at night'; end if;
  execute 'reset role';
  if (select not_before from jc_push_queue where kind = 'parcel' and ref = al::text and user_id = q2) is distinct from seven then raise exception 'FAIL P85 waits until 07:00'; end if;
  if pg_temp.s81_claim(q2, al) is distinct from 'not_claimed' or (select not_before from jc_push_queue where ref = al::text) is distinct from seven then
    raise exception 'FAIL P86 claimed at night'; end if;
  -- past its 24 hours: closed, never sent
  update jc_push_queue set expires_at = now() where ref = al::text;
  if pg_temp.s81_claim(q2, al) is distinct from 'expired' then raise exception 'FAIL P87 sent late'; end if;
  -- a failing queue never stops the alert
  execute 'alter table jc_push_queue add constraint s81_break check (kind <> ''parcel'') not valid';
  delete from jc_parcel_alerts where from_home_id = hqa;
  execute 'set local role authenticated';
  v := pg_temp.s81_send(q1, 'villa', null, '2');
  if v ->> 'ok' <> 'true' or jsonb_array_length(pg_temp.s81_cards(q2)) <> 1 then raise exception 'FAIL P88 the alert was lost'; end if;
  execute 'reset role';
  if not exists (select 1 from jc_admin_notices where community_id = 'testville81pq' and kind = 'push_failed' and detail ->> 'kind' = 'parcel') then
    raise exception 'FAIL P89 no notice'; end if;
  execute 'alter table jc_push_queue drop constraint s81_break';
  k := k + 10;

  -- leaving and claiming the home again resets the sender's five, never the receiver's phone: 6 a day, the card still shows
  delete from jc_push_queue where user_id = q2;
  for i in 1..8 loop
    perform jc_home_detach(q1, true);
    insert into jc_home_members (user_id, community_id, home_id, via) values (q1, 'testville81pq', hqa, 'claim');
    execute 'set local role authenticated';
    v := pg_temp.s81_send(q1, 'villa', null, '2');
    if v ->> 'ok' <> 'true' or pg_temp.s81_cards(q2) -> 0 ->> 'id' is distinct from v ->> 'id' then raise exception 'FAIL P8A the card, time %', i; end if;
    execute 'reset role';
    if (select count(*) from jc_push_queue where user_id = q2 and kind = 'parcel') <> least(i, 6) then raise exception 'FAIL P8B pushes after % alerts', i; end if;
    update jc_push_queue set sent_at = now() where user_id = q2 and sent_at is null;   -- it reached the phone
  end loop;
  -- one closed before it went out, or undone, doesn't use up the six: nobody can mute a phone by sending and undoing
  update jc_push_queue set sent_at = now(), error = 'parcel_gone' where user_id = q2;
  for i in 1..8 loop
    perform jc_home_detach(q1, true);
    insert into jc_home_members (user_id, community_id, home_id, via) values (q1, 'testville81pq', hqa, 'claim');
    execute 'set local role authenticated';
    v := pg_temp.s81_send(q1, 'villa', null, '2');
    if i % 2 = 0 and i < 8 then perform jc_parcel_undo((v ->> 'id')::uuid); end if;      -- undone, or only left behind by leaving
    execute 'reset role';
  end loop;
  if not exists (select 1 from jc_push_queue where user_id = q2 and kind = 'parcel' and sent_at is null and ref = v ->> 'id') then
    raise exception 'FAIL P8C muted by alerts that never reached the phone'; end if;
  delete from jc_parcel_alerts where from_home_id = hqa;
  for i in 1..7 loop                                           -- at night, only left behind by leaving
    perform jc_home_detach(q1, true);
    insert into jc_home_members (user_id, community_id, home_id, via) values (q1, 'testville81pq', hqa, 'claim');
    execute 'set local role authenticated'; v := pg_temp.s81_send(q1, 'villa', null, '2'); execute 'reset role';
  end loop;
  if not exists (select 1 from jc_push_queue where user_id = q2 and kind = 'parcel' and sent_at is null and ref = v ->> 'id') then
    raise exception 'FAIL P8D muted overnight by leaving and claiming again'; end if;
  k := k + 4;

  -- ================= P90: the optional WhatsApp number (rows 17-19) =================
  delete from jc_parcel_alerts where community_id = 'testville81pq';
  delete from jc_push_queue where user_id = q2;
  insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000008124', 'u8124@s81p.test');
  insert into jc_accounts (user_id, community_id) values ('00000000-0000-4000-8000-000000008124', 'testville81pq');
  insert into jc_home_members (user_id, community_id, home_id, via) values ('00000000-0000-4000-8000-000000008124', 'testville81pq', hqa, 'invite');
  execute 'set local role authenticated';
  perform pg_temp.s81_as(q1);
  foreach s in array array['0501234567', '+0501234567', '+97150', 'call me', '+971 50 123 4567 8901 2345', repeat(' ', 40) || '+971501234567'] loop
    if pg_temp.s81_err(format($q$select jc_parcel_send('north', 'villa', null, '2', %L)$q$, s)) is distinct from 'BAD_PHONE' then raise exception 'FAIL P90 took %', s; end if;
  end loop;
  if pg_temp.s81_cards(q2) is distinct from '[]'::jsonb then raise exception 'FAIL P91 a refused number sent an alert'; end if;
  perform pg_temp.s81_as(q1);
  al := (jc_parcel_send('north', 'villa', null, '2', '  ') ->> 'id')::uuid;      -- blank = none
  if pg_temp.s81_cards(q2) -> 0 -> 'whatsapp' is distinct from 'null'::jsonb then raise exception 'FAIL P92 no number given'; end if;
  perform pg_temp.s81_as(q1);
  if (jc_parcel_send('north', 'villa', null, '2', '00971 (50) 123-4567') ->> 'id')::uuid is distinct from al
     or pg_temp.s81_cards(q2) -> 0 ->> 'whatsapp' is distinct from '+971501234567' then raise exception 'FAIL P93 added on sending again'; end if;
  perform pg_temp.s81_send(q1, 'villa', null, '2');                                -- again without one: kept
  if pg_temp.s81_cards(q2) -> 0 ->> 'whatsapp' is distinct from '+971501234567' then raise exception 'FAIL P94 lost on a second tap'; end if;
  if pg_temp.s81_cards(q1) is distinct from '[]'::jsonb then raise exception 'FAIL P95 only the receiving home reads it'; end if;
  execute 'reset role';
  -- the other member adds theirs; then the first leaves (kept), then the one who added it (gone, the alert stays)
  execute 'set local role authenticated';
  perform pg_temp.s81_as('00000000-0000-4000-8000-000000008124');
  perform jc_parcel_send('north', 'villa', null, '2', '+447700900123');
  execute 'reset role';
  perform jc_home_detach(q1, true);
  if (select whatsapp from jc_parcel_alerts where id = al) is distinct from '+447700900123' then raise exception 'FAIL P97 another member leaving'; end if;
  insert into jc_home_members (user_id, community_id, home_id, via) values (q1, 'testville81pq', hqa, 'invite');
  perform jc_home_detach('00000000-0000-4000-8000-000000008124', true);
  if (select (whatsapp, closed_at) from jc_parcel_alerts where id = al) is distinct from (null::text, null::timestamptz)
     or not exists (select 1 from jc_parcel_alerts where id = al) then raise exception 'FAIL P98 left the home, number stayed'; end if;
  -- account deleted
  insert into jc_home_members (user_id, community_id, home_id, via) values ('00000000-0000-4000-8000-000000008124', 'testville81pq', hqa, 'invite');
  execute 'set local role authenticated';
  perform pg_temp.s81_as('00000000-0000-4000-8000-000000008124');
  perform jc_parcel_send('north', 'villa', null, '2', '+447700900123');
  execute 'reset role';
  delete from auth.users where id = '00000000-0000-4000-8000-000000008124';
  if not exists (select 1 from jc_parcel_alerts where id = al and whatsapp is null and sender is null) then raise exception 'FAIL P99 account deleted, number stayed'; end if;
  -- Got It and Undo
  for i in 1..2 loop
    execute 'set local role authenticated';
    perform pg_temp.s81_as(q1);
    al := (jc_parcel_send('north', 'villa', null, '2', '+971501234567') ->> 'id')::uuid;
    if i = 1 then perform pg_temp.s81_as(q2); perform jc_parcel_got(al); else perform jc_parcel_undo(al); end if;
    execute 'reset role';
    if not exists (select 1 from jc_parcel_alerts where id = al and closed_at is not null and whatsapp is null) then raise exception 'FAIL P9A closed, number stayed, %', i; end if;
  end loop;
  k := k + 11;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_push_queue where community_id like 'testville81p%';
  delete from jc_admin_notices where community_id like 'testville81p%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's81_pn_parcel_alert: % checks passed', k;
end
$t$;
