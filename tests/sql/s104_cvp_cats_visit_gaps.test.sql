-- s104 — CVP: a flagged problem reaches the Cats coordinators, and a vet visit updates the cat (contract docs/plans/CVP-contract.md).
--   row 1 C01–C06 · row 2 C07–C10 · row 3 C11–C16 · row 6 C17–C19 · row 7 C20–C27 · row 9 C30–C43
-- Migration: 20270107100000_cvp_cats_visit_gaps.sql. Own communities (testville104*), never a real community.
-- Row 6 for people who chose BEFORE the migration: probes/cvp_prefs_before.sql + _after.sql.
-- now() never moves inside the transaction: testville104 sits at 09:xx local, testville104q at 23:xx (quiet hours).
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000010401';  -- community admin
  co uuid := '00000000-0000-4000-8000-000000010402';  -- Cats coordinator
  c2 uuid := '00000000-0000-4000-8000-000000010403';  -- a second coordinator
  cf uuid := '00000000-0000-4000-8000-000000010404';  -- coordinator, this kind off
  nd uuid := '00000000-0000-4000-8000-000000010405';  -- coordinator, no device
  vo uuid := '00000000-0000-4000-8000-000000010406';  -- volunteer: logs the visits
  v2 uuid := '00000000-0000-4000-8000-000000010407';  -- another volunteer
  ev uuid := '00000000-0000-4000-8000-000000010408';  -- Events organizer
  pe uuid := '00000000-0000-4000-8000-000000010409';  -- Pets organizer
  rs uuid := '00000000-0000-4000-8000-00000001040a';  -- resident
  xb uuid := '00000000-0000-4000-8000-00000001040b';  -- another community's coordinator
  qc uuid := '00000000-0000-4000-8000-00000001040c';  -- testville104q: coordinator
  qv uuid := '00000000-0000-4000-8000-00000001040d';  -- testville104q: volunteer
  everyone uuid[]; prob jsonb := '{"problem": "The water bowl is broken"}';
  h int; off int; tz9 text; tzq text; seven timestamptz; ar uuid; st uuid; sq uuid; k1 uuid; k2 uuid; k3 uuid;
  a uuid; b uuid; c uuid; msg text; s text; k int := 0;
begin
  execute $f$create function pg_temp.s104_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s104_err(q text) returns text language plpgsql as
    $b$ declare r jsonb; begin execute q into r; perform set_config('s104.out', coalesce(r::text, ''), true); return null;
      exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s104_do(u uuid, q text) returns text language plpgsql as
    $b$ declare e text; begin
      perform pg_temp.s104_as(u); execute 'set local role authenticated'; e := pg_temp.s104_err(q);
      execute 'reset role'; perform pg_temp.s104_as(null); return e; end $b$$f$;
  -- a feeding visit, saved through the app's own function
  execute $f$create function pg_temp.s104_visit(u uuid, p_station uuid, p_fields jsonb) returns text language sql as
    $b$ select pg_temp.s104_do(u, format('select jc_cat_visit_add(%L, %L)', p_station, p_fields)) $b$$f$;
  execute $f$create function pg_temp.s104_who() returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue where kind = 'cat_problem' and sent_at is null $b$$f$;
  execute $f$create function pg_temp.s104_claim(p_user uuid) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = 'cat_problem' and sent_at is null;
      perform set_config('s104.claim', jc_push_claim(100)::text, true);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = 'cat_problem' order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e; end $b$$f$;
  execute $f$create function pg_temp.s104_clear() returns void language sql as
    $b$ delete from jc_push_queue where community_id like 'testville104%'; delete from jc_cat_visits where community_id like 'testville104%';
        delete from jc_admin_notices where community_id like 'testville104%'; $b$$f$;
  -- a vet visit by the coordinator, through the app's own function; its id
  execute $f$create function pg_temp.s104_vet(u uuid, p_cats uuid[], p_done text[], p_clinic text) returns uuid language plpgsql as
    $b$ declare e text; begin
      e := pg_temp.s104_do(u, format('select jc_cat_vet_add(%L)', jsonb_build_object('cats', to_jsonb(p_cats), 'done', to_jsonb(p_done), 'clinic', p_clinic)
             || case when 'vaccination' = any (p_done) then '{"vaccine": "rabies"}'::jsonb else '{}'::jsonb end));
      if e is not null then raise exception 'FAIL C00 vet fixture: %', e; end if;
      return (current_setting('s104.out')::jsonb #>> '{vet,id}')::uuid; end $b$$f$;
  execute $f$create function pg_temp.s104_hide(u uuid, p_id uuid, p_hidden boolean) returns text language sql as
    $b$ select pg_temp.s104_do(u, format('select jc_cat_log_hide(''vet'', %L, %L)', p_id, p_hidden)) $b$$f$;
  -- the six fields a visit could touch, as one line: sterilised/source/chip/number/ear tip/TNVR/status
  execute $f$create function pg_temp.s104_cat(p uuid) returns text language sql as
    $b$ select concat_ws('/', sterilised, coalesce(sterilised_source, '-'), chip, coalesce(chip_number, '-'), ear_tip, tnvr, status) from jc_cats where id = p $b$$f$;
  execute $f$create function pg_temp.s104_fresh(p uuid) returns void language sql as
    $b$ delete from jc_cat_vet_visits where community_id = 'testville104'; delete from jc_rate where user_id::text like '%-0000000104__';
        update jc_cats set sterilised = 'unknown', sterilised_source = null, chip_number = null, chip = 'unscanned', ear_tip = 'unclear', tnvr = 'none' where community_id = 'testville104' and (p is null or id = p) $b$$f$;
  execute 'grant execute on function pg_temp.s104_as(uuid), pg_temp.s104_err(text) to authenticated';

  h := extract(hour from now() at time zone 'UTC')::int;
  off := 9 - h; if off < -12 then off := off + 24; end if;
  tz9 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 23 - h; if off > 14 then off := off - 24; end if;
  tzq := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  seven := (((now() at time zone tzq)::date + 1) + time '07:00') at time zone tzq;

  everyone := array[ca, co, c2, cf, nd, vo, v2, ev, pe, rs, xb, qc, qv];
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s104.test' from unnest(everyone) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select c0, c0, 24.53, 54.43, z, '{"events":{"enabled":true},"pets":{"enabled":true},"cats":{"enabled":true}}'
    from (values ('testville104', tz9), ('testville104b', tz9), ('testville104q', tzq)) x(c0, z);
  insert into jc_accounts (user_id, community_id, display_name)
  select x, case when x = xb then 'testville104b' when x in (qc, qv) then 'testville104q' else 'testville104' end, 'Person' from unnest(everyone) x;
  insert into jc_module_admins (user_id, community_id, scope)
  select x.u, a1.community_id, x.sc from (values (ca, 'community'), (co, 'cats'), (c2, 'cats'), (cf, 'cats'), (nd, 'cats'), (vo, 'cats_vol'), (v2, 'cats_vol'),
         (ev, 'events'), (pe, 'pets'), (xb, 'cats'), (qc, 'cats'), (qv, 'cats_vol')) x(u, sc) join jc_accounts a1 on a1.user_id = x.u;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select user_id, community_id, 'https://fcm.googleapis.com/fcm/send/s104-' || right(user_id::text, 2), repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en'
    from jc_accounts where user_id = any (everyone) and user_id <> nd;
  -- everyone has the kind on in the table, whatever their role: only the role check keeps the others quiet
  insert into jc_push_prefs (user_id, kinds) select x, case when x = cf then array['event_open'] else array['event_open', 'cat_problem'] end from unnest(everyone) x;
  insert into jc_cat_areas (community_id, name) values ('testville104', 'Souk') returning id into ar;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville104', 1, ar, 24.53, 54.43) returning id into st;
  insert into jc_cat_areas (community_id, name) values ('testville104q', 'Souk') returning id into ar;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville104q', 1, ar, 24.53, 54.43) returning id into sq;
  insert into jc_cats (community_id, num, name) values ('testville104', 1, 'Caramel') returning id into k1;
  insert into jc_cats (community_id, num, name) values ('testville104', 2, 'Gwen') returning id into k2;
  insert into jc_cats (community_id, num, name) values ('testville104', 3, 'Pepper') returning id into k3;
  perform pg_temp.s104_clear();

  -- ---------- row 1: who, when ----------
  if (select (module, scope, sort, has_ref) from jc_push_kinds where kind = 'cat_problem') is distinct from ('cats'::text, 'cats'::text, 83::int, false) then
    raise exception 'FAIL C01 the kind: last under Cats, coordinators, names nothing'; end if;
  msg := pg_temp.s104_visit(vo, st, prob);
  if msg is not null or pg_temp.s104_who() is distinct from array[ca, co, c2] then raise exception 'FAIL C02 coordinators and community admins with it on and a device: % %', msg, pg_temp.s104_who(); end if;
  if exists (select 1 from jc_push_queue where kind = 'cat_problem' and (ref <> '' or n <> 1 or not_before <> now() + interval '5 minutes')) then raise exception 'FAIL C03 in 5 minutes, nothing named'; end if;
  perform pg_temp.s104_clear();
  msg := pg_temp.s104_visit(co, st, prob);
  if msg is not null or pg_temp.s104_who() is distinct from array[ca, c2] then raise exception 'FAIL C04 not whoever logged it, though a coordinator: % %', msg, pg_temp.s104_who(); end if;
  perform pg_temp.s104_clear();
  msg := coalesce(pg_temp.s104_visit(vo, st, '{"food": true, "note": "All fine"}'), pg_temp.s104_visit(vo, st, '{"problem": null}'), pg_temp.s104_visit(vo, st, '{"problem": "   "}'));
  if msg is not null or pg_temp.s104_who() <> '{}' or (select count(*) from jc_cat_visits where community_id = 'testville104') <> 3 then raise exception 'FAIL C05 no problem, no notification: % %', msg, pg_temp.s104_who(); end if;
  perform pg_temp.s104_clear();
  msg := pg_temp.s104_visit(vo, st, prob);
  if msg is not null or exists (select 1 from jc_push_queue where community_id = 'testville104b' or user_id = xb) or not exists (select 1 from jc_push_queue where user_id = co) then raise exception 'FAIL C06 another community: %', msg; end if;
  perform pg_temp.s104_clear();
  k := k + 6;

  -- ---------- row 2: repeats, nights ----------
  msg := coalesce(pg_temp.s104_visit(vo, st, prob), pg_temp.s104_visit(v2, st, prob));
  if msg is not null or (select (count(*), max(n)) from jc_push_queue where user_id = co and kind = 'cat_problem') is distinct from (1::bigint, 2) then raise exception 'FAIL C07 two within 5 minutes are one: %', msg; end if;
  perform pg_temp.s104_clear();
  insert into jc_push_queue (user_id, community_id, kind, created_at, not_before, expires_at, claimed_at, sent_at)
  values (co, 'testville104', 'cat_problem', now() - interval '16 minutes', now() - interval '11 minutes', now() + interval '1 day', now() - interval '10 minutes', now() - interval '10 minutes');
  msg := pg_temp.s104_visit(vo, st, prob);
  if msg is not null or (select not_before from jc_push_queue where user_id = co and kind = 'cat_problem' and sent_at is null) is distinct from now() + interval '50 minutes'
     or (select not_before from jc_push_queue where user_id = c2 and kind = 'cat_problem' and sent_at is null) is distinct from now() + interval '5 minutes' then
    raise exception 'FAIL C08 one an hour, for each person: % %', msg, (select jsonb_agg(to_jsonb(q)) from jc_push_queue q where kind = 'cat_problem'); end if;
  if pg_temp.s104_claim(co) is not null then raise exception 'FAIL C09 the later one is lost'; end if;
  msg := pg_temp.s104_visit(qv, sq, prob);
  if msg is not null or (select not_before from jc_push_queue where user_id = qc and kind = 'cat_problem') is distinct from seven then raise exception 'FAIL C10 at night it waits for 07:00: %', msg; end if;
  k := k + 4;

  -- ---------- row 3: changed before it is sent ----------
  foreach s in array array['waiting', 'hidden', 'role', 'volunteer', 'module'] loop
    perform pg_temp.s104_clear();
    msg := pg_temp.s104_visit(vo, st, prob);
    if msg is not null or not (co = any (pg_temp.s104_who())) then raise exception 'FAIL C11 fixture %: %', s, msg; end if;
    begin
      if s = 'hidden' then msg := pg_temp.s104_do(vo, format('select jc_cat_log_hide(''visit'', %L, true)', (select id from jc_cat_visits where community_id = 'testville104')));
      elsif s = 'role' then delete from jc_module_admins where user_id = co;
      elsif s = 'volunteer' then update jc_module_admins set scope = 'cats_vol' where user_id = co;
      elsif s = 'module' then update jc_communities set modules = jsonb_set(modules, '{cats,enabled}', 'false') where id = 'testville104'; end if;
      if msg is not null then raise exception 'FAIL C12 %: %', s, msg; end if;
      msg := pg_temp.s104_claim(co);
      if msg is distinct from (case s when 'hidden' then 'over' when 'role' then 'not_admin' when 'volunteer' then 'not_admin' when 'module' then 'module_off' end) then
        raise exception 'FAIL C13 % → %', s, msg; end if;
      if s = 'waiting' and (select i - 'id' from jsonb_array_elements(current_setting('s104.claim')::jsonb) p, jsonb_array_elements(p -> 'items') i
            where (i ->> 'id')::bigint = (select max(id) from jc_push_queue where user_id = co and kind = 'cat_problem'))
          is distinct from '{"kind":"cat_problem","ref":"","n":1,"title_en":null,"title_ar":null}'::jsonb then raise exception 'FAIL C14 what the sender gets names nothing'; end if;
      raise exception 's104_undo';
    exception when others then if sqlerrm <> 's104_undo' then raise; end if;
    end;
    k := k + 1;
  end loop;
  perform pg_temp.s104_clear();
  begin
    execute $f$create or replace function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text, p_not_before timestamptz, p_expires timestamptz)
      returns void language plpgsql as $b$ begin raise exception 'boom' using errcode = 'P0099'; end $b$$f$;
    msg := pg_temp.s104_visit(vo, st, prob);
    if msg is not null or not exists (select 1 from jc_cat_visits where community_id = 'testville104') then raise exception 'FAIL C15 the failure stopped the visit: %', msg; end if;
    if (select detail - 'error' from jc_admin_notices where community_id = 'testville104' and kind = 'push_failed') is distinct from '{"kind":"cat_problem"}'::jsonb then raise exception 'FAIL C16 not shown in App Health'; end if;
    raise exception 's104_undo';
  exception when others then if sqlerrm <> 's104_undo' then raise; end if;
  end;
  k := k + 3;

  -- ---------- row 6: a role given later; saving the choice ----------
  update jc_push_prefs set kinds = array['event_open'] where user_id in (rs, v2);
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville104', 'cats');
  if not ('cat_problem' = any ((select kinds from jc_push_prefs where user_id = rs)::text[])) then raise exception 'FAIL C17 made a coordinator: switched on'; end if;
  update jc_module_admins set scope = 'cats_vol' where user_id = rs; delete from jc_module_admins where user_id = rs;
  update jc_push_prefs set kinds = array['event_open'] where user_id = rs;
  insert into jc_module_admins (user_id, community_id, scope) values (rs, 'testville104', 'cats_vol');
  if 'cat_problem' = any ((select kinds from jc_push_prefs where user_id = rs)::text[]) then raise exception 'FAIL C18 made a volunteer: stays off'; end if;
  delete from jc_module_admins where user_id = rs;
  if pg_temp.s104_do(v2, 'select to_jsonb(jc_push_prefs_set_v2(array[''cat_problem''], array[''cat_problem'']))') is distinct from 'NOT_ADMIN'
     or pg_temp.s104_do(cf, 'select to_jsonb(jc_push_prefs_set_v2(array[''cat_problem''], array[''cat_problem'']))') is not null then raise exception 'FAIL C19 only a coordinator can switch it on'; end if;
  k := k + 3;

  -- ---------- row 7: what a vet visit changes ----------
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1, k2], '{sterilisation,microchip}', 'Jubail Vet');
  if pg_temp.s104_cat(k1) is distinct from 'yes/Jubail Vet/chipped/-/unclear/none/community' or pg_temp.s104_cat(k2) is distinct from pg_temp.s104_cat(k1) then
    raise exception 'FAIL C20 both, on each cat: % %', pg_temp.s104_cat(k1), pg_temp.s104_cat(k2); end if;
  if pg_temp.s104_cat(k3) is distinct from 'unknown/-/unscanned/-/unclear/none/community' then raise exception 'FAIL C21 a cat not on the visit'; end if;
  if (select updated_by from jc_cats where id = k1) is distinct from co then raise exception 'FAIL C22 who changed it'; end if;
  perform pg_temp.s104_fresh(null);
  update jc_cats set sterilised = 'no', sterilised_source = 'Neighbour says', chip = 'none' where id = k1;
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation}', null);
  if pg_temp.s104_cat(k1) is distinct from 'yes/-/none/-/unclear/none/community' then raise exception 'FAIL C23 no clinic, no source, and the chip stays: %', pg_temp.s104_cat(k1); end if;
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(ca, array[k1], '{microchip}', 'Jubail Vet');
  if pg_temp.s104_cat(k1) is distinct from 'unknown/-/chipped/-/unclear/none/community' then raise exception 'FAIL C24 a microchip alone, by a community admin: %', pg_temp.s104_cat(k1); end if;
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1], '{checkup,vaccination,deworming,parasites,treatment,surgery,other}', 'Jubail Vet');
  if pg_temp.s104_cat(k1) is distinct from 'unknown/-/unscanned/-/unclear/none/community' then raise exception 'FAIL C25 anything else changes nothing: %', pg_temp.s104_cat(k1); end if;
  update jc_cats set sterilised = 'yes', sterilised_source = 'Old card', chip = 'chipped', chip_number = '784123456789012', ear_tip = 'present', tnvr = 'clinic' where id = k1;
  a := pg_temp.s104_vet(co, array[k1, k2], '{sterilisation,microchip}', 'Jubail Vet');
  if pg_temp.s104_cat(k1) is distinct from 'yes/Old card/chipped/784123456789012/present/clinic/community' or pg_temp.s104_cat(k2) is distinct from 'yes/Jubail Vet/chipped/-/unclear/none/community' then
    raise exception 'FAIL C26 what it says already stays: % %', pg_temp.s104_cat(k1), pg_temp.s104_cat(k2); end if;
  if pg_temp.s104_do(vo, format('select jc_cat_vet_add(%L)', jsonb_build_object('cats', jsonb_build_array(k3), 'done', '["sterilisation"]'::jsonb))) is distinct from 'NOT_ADMIN'
     or pg_temp.s104_cat(k3) not like 'unknown/%' then raise exception 'FAIL C27 a volunteer still can''t'; end if;
  k := k + 8;

  -- ---------- row 9: hiding a mistake ----------
  msg := pg_temp.s104_hide(co, a, true);
  if msg is not null or pg_temp.s104_cat(k1) is distinct from 'yes/Old card/chipped/784123456789012/present/clinic/community' or pg_temp.s104_cat(k2) is distinct from 'unknown/-/unscanned/-/unclear/none/community' then
    raise exception 'FAIL C30 only what the visit changed goes back: % % %', msg, pg_temp.s104_cat(k1), pg_temp.s104_cat(k2); end if;
  msg := pg_temp.s104_hide(co, a, true);
  if msg is not null or pg_temp.s104_cat(k2) not like 'unknown/%' then raise exception 'FAIL C31 hidden twice'; end if;
  msg := pg_temp.s104_hide(co, a, false);
  if msg is not null or pg_temp.s104_cat(k2) is distinct from 'yes/Jubail Vet/chipped/-/unclear/none/community' then raise exception 'FAIL C32 shown again: % %', msg, pg_temp.s104_cat(k2); end if;
  msg := pg_temp.s104_hide(co, a, true);
  if msg is not null or pg_temp.s104_cat(k2) is distinct from 'unknown/-/unscanned/-/unclear/none/community' then raise exception 'FAIL C33 and hidden again: % %', msg, pg_temp.s104_cat(k2); end if;
  -- "no" with a source comes back whole
  perform pg_temp.s104_fresh(null); update jc_cats set sterilised = 'no', sterilised_source = 'Neighbour says', chip = 'none' where id = k1;
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation,microchip}', 'Jubail Vet'); msg := pg_temp.s104_hide(co, a, true);
  if msg is not null or pg_temp.s104_cat(k1) is distinct from 'no/Neighbour says/none/-/unclear/none/community' then raise exception 'FAIL C34 the old answer and its source: %', pg_temp.s104_cat(k1); end if;
  -- changed since: each field on its own
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1, k2], '{sterilisation,microchip}', 'Jubail Vet');
  msg := coalesce(pg_temp.s104_do(c2, format('select jc_cat_save(%L, ''{"sterilised_source": "Seen the card"}'')', k1)),
                  pg_temp.s104_do(c2, format('select jc_cat_save(%L, ''{"chip_number": "784123456789012"}'')', k2)), pg_temp.s104_hide(co, a, true));
  if msg is not null or pg_temp.s104_cat(k1) is distinct from 'yes/Seen the card/unscanned/-/unclear/none/community' or pg_temp.s104_cat(k2) is distinct from 'unknown/-/chipped/784123456789012/unclear/none/community' then
    raise exception 'FAIL C35 changed since, left alone: % % %', msg, pg_temp.s104_cat(k1), pg_temp.s104_cat(k2); end if;
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation}', 'Jubail Vet');
  msg := coalesce(pg_temp.s104_do(c2, format('select jc_cat_save(%L, ''{"sterilised": "no"}'')', k1)), pg_temp.s104_hide(co, a, true));
  if msg is not null or pg_temp.s104_cat(k1) not like 'no/%' then raise exception 'FAIL C36 another answer since: % %', msg, pg_temp.s104_cat(k1); end if;
  -- another visible visit says the same: it takes over, and hiding that one too goes back to the start
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation,microchip}', 'Jubail Vet');
  b := pg_temp.s104_vet(co, array[k1, k2], '{sterilisation,microchip}', 'City Vet');
  msg := pg_temp.s104_hide(co, a, true);
  if msg is not null or pg_temp.s104_cat(k1) is distinct from 'yes/City Vet/chipped/-/unclear/none/community' then raise exception 'FAIL C37 the other visit takes over: % %', msg, pg_temp.s104_cat(k1); end if;
  msg := pg_temp.s104_hide(co, b, true);
  if msg is not null or pg_temp.s104_cat(k1) is distinct from 'unknown/-/unscanned/-/unclear/none/community' or pg_temp.s104_cat(k2) is distinct from pg_temp.s104_cat(k1) then
    raise exception 'FAIL C38 both hidden: % % %', msg, pg_temp.s104_cat(k1), pg_temp.s104_cat(k2); end if;
  -- a hidden one doesn't count as saying the same
  c := pg_temp.s104_vet(co, array[k1], '{sterilisation}', 'Third Vet'); msg := pg_temp.s104_hide(co, c, true);
  if msg is not null or pg_temp.s104_cat(k1) not like 'unknown/%' then raise exception 'FAIL C39 hidden visits don''t count: %', pg_temp.s104_cat(k1); end if;
  if has_function_privilege('authenticated', 'jc_private.cat_vet_apply(uuid)', 'execute') or has_function_privilege('authenticated', 'jc_private.cat_vet_undo(uuid)', 'execute')
     or has_function_privilege('service_role', 'jc_private.cat_vet_apply(uuid)', 'execute') or has_function_privilege('anon', 'public.jc_cat_vet_add(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.jc_cat_log_hide(text, uuid, boolean)', 'execute') then raise exception 'FAIL C40 who may call them'; end if;
  -- the other visit's own "before" is newer, so it is kept
  perform pg_temp.s104_fresh(null);
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation}', 'Jubail Vet');
  msg := pg_temp.s104_do(c2, format('select jc_cat_save(%L, ''{"sterilised": "no"}'')', k1));
  b := pg_temp.s104_vet(co, array[k1], '{sterilisation}', 'Jubail Vet');
  msg := coalesce(msg, pg_temp.s104_hide(co, a, true));
  if msg is not null or pg_temp.s104_cat(k1) not like 'yes/Jubail Vet/%' then raise exception 'FAIL C41 the later visit still says so: % %', msg, pg_temp.s104_cat(k1); end if;
  msg := pg_temp.s104_hide(co, b, true);
  if msg is not null or pg_temp.s104_cat(k1) not like 'no/%' then raise exception 'FAIL C42 back to the coordinator''s "no", not to the start: % %', msg, pg_temp.s104_cat(k1); end if;
  -- a visit on a record since merged into this one says the same: the cat stays as it is
  perform pg_temp.s104_fresh(null); update jc_cats set sterilised = 'unknown', sterilised_source = null, chip = 'unscanned', chip_number = null where id = k3;
  c := pg_temp.s104_vet(co, array[k3], '{sterilisation,microchip}', 'City Vet');
  msg := pg_temp.s104_do(co, format('select jc_cat_merge(%L, %L)', k3, k1));
  a := pg_temp.s104_vet(co, array[k1], '{sterilisation,microchip}', 'Jubail Vet');
  msg := coalesce(msg, pg_temp.s104_hide(co, a, true));
  if msg is not null or (select merged_into from jc_cats where id = k3) is distinct from k1 or pg_temp.s104_cat(k1) not like 'yes/%/chipped/%' then
    raise exception 'FAIL C43 a merged record''s visit counts: % %', msg, pg_temp.s104_cat(k1); end if;
  k := k + 13;

  perform pg_temp.s104_clear(); delete from jc_cat_vet_visits where community_id = 'testville104';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's104_cvp_cats_visit_gaps: % checks passed', k;
end
$t$;
