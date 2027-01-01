-- s105 — CTG: four gaps from the cat team's list (contract docs/plans/CTG-contract.md).
--   row 1 T01–T06 · row 2 T07–T10 · row 3 T11 · row 5 T12–T16 · row 6 T17–T18 · row 7 T19–T24 · row 11 T25
-- Migration: 20270108100000_ctg_cats_team_gaps.sql. Own communities (testville105*), never a real community.
-- Row 5 for cats with a stage from BEFORE the migration: probes/ctg_tnvr_before.sql + _after.sql.
do $t$
declare
  ca uuid := '00000000-0000-4000-8000-000000010501';  -- community admin
  co uuid := '00000000-0000-4000-8000-000000010502';  -- Cats coordinator
  vo uuid := '00000000-0000-4000-8000-000000010503';  -- volunteer: logs the visits
  v2 uuid := '00000000-0000-4000-8000-000000010504';  -- another volunteer
  ev uuid := '00000000-0000-4000-8000-000000010505';  -- Events organizer
  rs uuid := '00000000-0000-4000-8000-000000010506';  -- resident
  xb uuid := '00000000-0000-4000-8000-000000010507';  -- another community's coordinator
  everyone uuid[]; ar uuid; st uuid; k1 uuid; k2 uuid; k3 uuid; a uuid; b uuid; c uuid;
  msg text; s text; r record; j jsonb; ids uuid[]; cur jsonb; n int; u uuid; off int; h int; tz9 text;
begin
  execute $f$create function pg_temp.s105_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $b$$f$;
  execute $f$create function pg_temp.s105_err(q text) returns text language plpgsql as
    $b$ declare r jsonb; begin execute q into r; perform set_config('s105.out', coalesce(r::text, ''), true); return null;
      exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s105_do(u uuid, q text) returns text language plpgsql as
    $b$ declare e text; begin
      perform set_config('s105.out', '', true);
      perform pg_temp.s105_as(u); execute 'set local role authenticated'; e := pg_temp.s105_err(q);
      execute 'reset role'; perform pg_temp.s105_as(null); return e; end $b$$f$;
  execute $f$create function pg_temp.s105_out() returns jsonb language sql as $b$ select nullif(current_setting('s105.out'), '')::jsonb $b$$f$;
  execute $f$create function pg_temp.s105_solve(u uuid, p uuid, yes boolean) returns text language sql as
    $b$ select pg_temp.s105_do(u, format('select jc_cat_problem_solve(%L, %L)', p, yes)) $b$$f$;
  execute $f$create function pg_temp.s105_save(u uuid, p uuid, f jsonb) returns text language sql as
    $b$ select pg_temp.s105_do(u, format('select jc_cat_save(%L, %L)', p, f)) $b$$f$;
  -- the ids one person sees in one list, first page
  execute $f$create function pg_temp.s105_list(u uuid, p_station uuid, p_cat uuid, p_kind text) returns uuid[] language plpgsql as
    $b$ declare e text; begin
      e := pg_temp.s105_do(u, format('select jc_cat_activity(%L, %L, %L, null, null)', p_station, p_cat, p_kind));
      if e is not null then raise exception 'FAIL T00 list: %', e; end if;
      return (select coalesce(array_agg((x ->> 'id')::uuid order by x ->> 'id'), '{}') from jsonb_array_elements(pg_temp.s105_out() -> 'items') x); end $b$$f$;
  -- one cat as one person gets it from the register
  execute $f$create function pg_temp.s105_cat(u uuid, p uuid) returns jsonb language plpgsql as
    $b$ declare e text; begin
      e := pg_temp.s105_do(u, 'select jc_cat_register()');
      if e is not null then raise exception 'FAIL T00 register: %', e; end if;
      return (select x from jsonb_array_elements(pg_temp.s105_out() -> 'cats') x where x ->> 'id' = p::text); end $b$$f$;
  -- what a function answers, with everything it did undone
  execute $f$create function pg_temp.s105_peek(q text) returns text language plpgsql as
    $b$ declare r text; begin execute q into r; raise exception using errcode = 'ZZ105', message = coalesce(r, '');
      exception when sqlstate 'ZZ105' then return 'OK ' || sqlerrm; when others then return 'NO ' || sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s105_as(uuid), pg_temp.s105_err(text), pg_temp.s105_peek(text) to authenticated, anon';

  h := extract(hour from now() at time zone 'UTC')::int; off := 9 - h; if off < -12 then off := off + 24; end if;   -- 09:xx local, no quiet hours
  tz9 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  everyone := array[ca, co, vo, v2, ev, rs, xb];
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s105.test' from unnest(everyone) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select x, x, 24.53, 54.43, tz9, '{"events":{"enabled":true},"pets":{"enabled":true},"cats":{"enabled":true}}' from unnest(array['testville105', 'testville105b']) x;
  insert into jc_accounts (user_id, community_id, display_name)
  select x, case when x = xb then 'testville105b' else 'testville105' end, case x when co then 'Coordinator Solver' when ca then 'Admin Person' else 'Person' end from unnest(everyone) x;
  insert into jc_module_admins (user_id, community_id, scope)
  select x.u, a1.community_id, x.sc from (values (ca, 'community'), (co, 'cats'), (vo, 'cats_vol'), (v2, 'cats_vol'), (ev, 'events'), (xb, 'cats')) x(u, sc)
    join jc_accounts a1 on a1.user_id = x.u;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  values (co, 'testville105', 'https://fcm.googleapis.com/fcm/send/s105-02', repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en');
  insert into jc_push_prefs (user_id, kinds) values (co, array['cat_problem']);
  insert into jc_cat_areas (community_id, name) values ('testville105', 'Souk') returning id into ar;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng) values ('testville105', 1, ar, 24.53, 54.43) returning id into st;
  insert into jc_cats (community_id, num, name) values ('testville105', 1, 'Caramel') returning id into k1;

  msg := pg_temp.s105_do(vo, format('select jc_cat_visit_add(%L, %L)', st, jsonb_build_object('problem', 'The water bowl is broken', 'cats', jsonb_build_array(k1))));
  if msg is not null then raise exception 'FAIL T00 visit fixture: %', msg; end if;
  a := (pg_temp.s105_out() #>> '{visit,id}')::uuid;
  msg := pg_temp.s105_do(vo, format('select jc_cat_visit_add(%L, %L)', st, '{"problem": "Ants in the food"}'::jsonb));
  b := (pg_temp.s105_out() #>> '{visit,id}')::uuid;
  msg := coalesce(msg, pg_temp.s105_do(vo, format('select jc_cat_visit_add(%L, %L)', st, '{"food": true}'::jsonb)));
  c := (pg_temp.s105_out() #>> '{visit,id}')::uuid;
  if msg is not null or a is null or b is null or c is null then raise exception 'FAIL T00 visit fixtures: %', msg; end if;

  -- ---------- row 1: who, and twice ----------
  foreach u in array array[vo, v2, rs, ev, xb] loop
    foreach s in array array[a::text, c::text] loop            -- with and without a problem
      msg := pg_temp.s105_solve(u, s::uuid, true);
      if msg is null or (u <> xb and msg not in ('NOT_ADMIN', 'NOT_MEMBER', 'NOT_CATS')) or (u = xb and msg <> 'NOT_FOUND') then
        raise exception 'FAIL T01 refused for % on %: %', u, s, msg; end if;
    end loop;
  end loop;
  if exists (select 1 from jc_cat_visits where id in (a, c) and solved_at is not null) then raise exception 'FAIL T01b something was marked'; end if;
  if pg_temp.s105_solve(co, c, true) is distinct from 'BAD_FIELDS' or pg_temp.s105_solve(co, a, null) is distinct from 'BAD_FIELDS'
     or pg_temp.s105_solve(co, gen_random_uuid(), true) is distinct from 'NOT_FOUND' then raise exception 'FAIL T02 no problem, no answer, no visit'; end if;
  msg := pg_temp.s105_solve(co, a, true); j := pg_temp.s105_out() -> 'visit';
  if msg is not null or j ->> 'solved' <> 'true' or j ->> 'solved_by' <> 'Coordinator Solver' or j ->> 'can_solve' <> 'true'
     or j ->> 'solved_on' <> (now() at time zone tz9)::date::text or j ->> 'problem' <> 'The water bowl is broken' then raise exception 'FAIL T03 the mark: % %', msg, j; end if;
  update jc_cat_visits set solved_at = now() - interval '3 days' where id = a;
  msg := pg_temp.s105_solve(ca, a, true); j := pg_temp.s105_out() -> 'visit';
  if msg is not null or j ->> 'solved_by' <> 'Coordinator Solver' or j ->> 'solved_on' <> ((now() - interval '3 days') at time zone tz9)::date::text
     or (select count(*) from jc_admin_log where community_id = 'testville105' and action = 'cat_problem_solve') <> 1 then raise exception 'FAIL T04 the first day and name stay: % %', msg, j; end if;
  msg := pg_temp.s105_solve(ca, a, false); j := pg_temp.s105_out() -> 'visit';
  if msg is not null or j ->> 'solved' <> 'false' or j ->> 'solved_by' is not null or j ->> 'solved_on' is not null
     or exists (select 1 from jc_cat_visits where id = a and (solved_at is not null or solved_by is not null)) then raise exception 'FAIL T05 a community admin takes it back: % %', msg, j; end if;
  msg := pg_temp.s105_solve(ca, a, true);
  if msg is not null or pg_temp.s105_out() #>> '{visit,solved_by}' <> 'Admin Person' then raise exception 'FAIL T05b and marks it: %', msg; end if;
  msg := pg_temp.s105_do(vo, format('select jc_cat_activity(null, null, null, null, null)'));
  select x into j from jsonb_array_elements(pg_temp.s105_out() -> 'items') x where x ->> 'id' = a::text;
  if j ->> 'solved' <> 'true' or j ->> 'solved_by' <> 'Admin Person' or j ->> 'can_solve' <> 'false' then raise exception 'FAIL T06 a volunteer sees the mark, not the button: %', j; end if;

  -- ---------- row 2: the lists ----------
  foreach u in array array[co, vo] loop
    if pg_temp.s105_list(u, null, null, 'problem') <> array[b] or pg_temp.s105_list(u, null, null, 'solved') <> array[a]
       or pg_temp.s105_list(u, st, null, 'problem') <> array[b] or pg_temp.s105_list(u, null, k1, 'solved') <> array[a] then raise exception 'FAIL T07 one in each list, for %', u; end if;
    if not pg_temp.s105_list(u, null, null, null) @> array[a, b, c] or not pg_temp.s105_list(u, null, null, 'visit') @> array[a, b, c]
       or not pg_temp.s105_list(u, st, null, null) @> array[a, b, c] or not pg_temp.s105_list(u, null, k1, null) @> array[a] then raise exception 'FAIL T08 the other lists hold both, for %', u; end if;
  end loop;
  msg := coalesce(pg_temp.s105_do(co, format('select jc_cat_log_hide(''visit'', %L, true)', a)), pg_temp.s105_do(co, format('select jc_cat_log_hide(''visit'', %L, true)', b)));
  if msg is not null or pg_temp.s105_list(v2, null, null, 'problem') <> '{}' or pg_temp.s105_list(v2, null, null, 'solved') <> '{}'
     or pg_temp.s105_list(co, null, null, 'problem') <> array[b] or pg_temp.s105_list(co, null, null, 'solved') <> array[a] then raise exception 'FAIL T09 hidden: in neither for another volunteer: %', msg; end if;
  delete from jc_cat_visits where community_id = 'testville105';
  insert into jc_cat_visits (community_id, station_id, visited_on, problem, logged_at, logged_by, solved_at, solved_by)
  select 'testville105', st, (now() at time zone tz9)::date - (i / 30), 'Problem ' || i, now() - make_interval(days => i / 30, mins => i % 7), vo,
         case when i % 2 = 0 then now() end, case when i % 2 = 0 then co end from generate_series(1, 230) i;
  foreach s in array array['problem', 'solved'] loop
    ids := '{}'; cur := null; n := 0;
    loop
      msg := pg_temp.s105_do(vo, format('select jc_cat_activity(null, null, %L, %L, %L)', s, cur ->> 'at', cur ->> 'id'));
      if msg is not null then raise exception 'FAIL T10 page: %', msg; end if;
      j := pg_temp.s105_out(); n := n + 1;
      ids := ids || (select coalesce(array_agg((x.v ->> 'id')::uuid order by x.o), '{}') from jsonb_array_elements(j -> 'items') with ordinality x(v, o));
      exit when j ->> 'more' <> 'true' or n > 9;
      cur := j -> 'items' -> -1;
    end loop;
    if n <> 3 or cardinality(ids) <> 115 or (select count(distinct x) from unnest(ids) x) <> 115
       or exists (select 1 from jc_cat_visits v where v.id = any (ids) and (v.solved_at is not null) <> (s = 'solved')) then raise exception 'FAIL T10 pages of %: % pages, % entries', s, n, cardinality(ids); end if;
  end loop;

  -- ---------- row 3: solved before the notification goes out ----------
  for r in select x as solved from unnest(array[true, false]) x loop
    delete from jc_push_queue where community_id = 'testville105'; delete from jc_cat_visits where community_id = 'testville105';
    msg := pg_temp.s105_do(vo, format('select jc_cat_visit_add(%L, %L)', st, '{"problem": "The gate is stuck"}'::jsonb));
    a := (pg_temp.s105_out() #>> '{visit,id}')::uuid;
    if msg is not null or (select count(*) from jc_push_queue where user_id = co and kind = 'cat_problem') <> 1 then raise exception 'FAIL T11 queued: %', msg; end if;
    if r.solved then msg := pg_temp.s105_solve(co, a, true); if msg is not null then raise exception 'FAIL T11 solve: %', msg; end if; end if;
    update jc_push_queue set not_before = now() - interval '1 minute' where community_id = 'testville105';
    perform jc_push_claim(100);
    if (select q.claimed_at is not null and q.sent_at is null and q.error is null from jc_push_queue q where q.user_id = co and q.kind = 'cat_problem') is distinct from not r.solved then
      raise exception 'FAIL T11 solved % : %', r.solved, (select to_jsonb(q) from jc_push_queue q where q.user_id = co and q.kind = 'cat_problem'); end if;
  end loop;

  -- ---------- row 5: TNVR lines ----------
  msg := pg_temp.s105_save(co, null, '{"name": "Gwen"}'); select id into k2 from jc_cats where community_id = 'testville105' and name = 'Gwen';
  if msg is not null or exists (select 1 from jc_cat_tnvr_log where cat_id = k2) then raise exception 'FAIL T12 a new cat without a stage has no line: %', msg; end if;
  msg := pg_temp.s105_save(co, null, '{"name": "Pepper", "tnvr": "booked", "tnvr_on": "2026-12-01", "tnvr_place": "Clinic A"}'); select id into k3 from jc_cats where community_id = 'testville105' and name = 'Pepper';
  if msg is not null or (select array_agg((tnvr, tnvr_on, place, logged_by)::text) from jc_cat_tnvr_log where cat_id = k3) is distinct from array[('booked'::text, '2026-12-01'::date, 'Clinic A'::text, co)::text] then
    raise exception 'FAIL T13 a new cat with one: %', msg; end if;
  msg := coalesce(pg_temp.s105_save(co, k3, '{"name": "Pepper 2"}'), pg_temp.s105_save(co, k3, '{"tnvr": "booked", "tnvr_on": "2026-12-01", "tnvr_place": " Clinic A "}'));
  if msg is not null or (select count(*) from jc_cat_tnvr_log where cat_id = k3) <> 1 then raise exception 'FAIL T14 the same again adds none: %', msg; end if;
  msg := coalesce(pg_temp.s105_save(co, k3, '{"tnvr": "captured"}'), pg_temp.s105_save(co, k3, '{"tnvr_on": "2026-12-05"}'),
                  pg_temp.s105_save(co, k3, '{"tnvr_place": "Clinic B"}'), pg_temp.s105_save(co, k3, '{"tnvr": "none", "tnvr_on": null, "tnvr_place": null}'));
  if msg is not null or (select array_agg(concat_ws('/', tnvr, coalesce(tnvr_on::text, '-'), coalesce(place, '-')) order by logged_at) from jc_cat_tnvr_log where cat_id = k3)
     is distinct from array['booked/2026-12-01/Clinic A', 'captured/2026-12-01/Clinic A', 'captured/2026-12-05/Clinic A', 'captured/2026-12-05/Clinic B', 'none/-/-'] then
    raise exception 'FAIL T15 one line per change of stage, date or place: %', msg; end if;
  if pg_temp.s105_save(vo, k3, '{"tnvr": "needed"}') is distinct from 'NOT_ADMIN' or (select count(*) from jc_cat_tnvr_log where cat_id = k3) <> 5 then raise exception 'FAIL T16 a volunteer adds none'; end if;

  -- ---------- row 6: who reads them, a merged record's too ----------
  insert into jc_cat_tnvr_log (cat_id, tnvr, tnvr_on, logged_at) values (k3, 'needed', '2026-10-01', null), (k2, 'needed', '2026-11-01', null), (k3, 'needed', null, null);      -- from before the history was kept: by their own day
  msg := coalesce(pg_temp.s105_save(co, k2, '{"team_note": "MARKER105 hides under the ramp"}'), pg_temp.s105_do(co, format('select jc_cat_merge(%L, %L)', k2, k3)));
  if msg is not null then raise exception 'FAIL T17 merge: %', msg; end if;
  foreach u in array array[ca, co, vo] loop
    j := pg_temp.s105_cat(u, k3);
    if (select array_agg(concat_ws('/', x.v ->> 'code', x.v ->> 'tnvr', coalesce(x.v ->> 'on', '-'), coalesce(x.v ->> 'place', '-')) order by x.o) from jsonb_array_elements(j -> 'tnvr_log') with ordinality x(v, o))
       is distinct from array['C-003/none/-/-', 'C-003/captured/2026-12-05/Clinic B', 'C-003/captured/2026-12-05/Clinic A', 'C-003/captured/2026-12-01/Clinic A', 'C-003/booked/2026-12-01/Clinic A', 'C-002/needed/2026-11-01/-', 'C-003/needed/2026-10-01/-', 'C-003/needed/-/-']
       or j #>> '{tnvr_log,5,at}' is not null or j #>> '{tnvr_log,0,at}' is null then raise exception 'FAIL T17 newest first, a merged record''s with its code, for %: %', u, j -> 'tnvr_log'; end if;
    if j -> 'merged_notes' is distinct from '[{"code": "C-002", "note": "MARKER105 hides under the ramp"}]'::jsonb then raise exception 'FAIL T17b the merged record''s note, for %: %', u, j -> 'merged_notes'; end if;
  end loop;
  if pg_temp.s105_cat(vo, k1) -> 'tnvr_log' <> '[]'::jsonb or pg_temp.s105_cat(vo, k1) -> 'merged_notes' <> '[]'::jsonb then raise exception 'FAIL T18 nothing to list'; end if;

  -- ---------- row 7: the team note ----------
  msg := pg_temp.s105_save(co, k1, jsonb_build_object('team_note', repeat('x', 500)));
  if msg is not null or (select char_length(team_note) from jc_cats where id = k1) <> 500 then raise exception 'FAIL T19 500 are saved: %', msg; end if;
  foreach j in array array[jsonb_build_object('team_note', repeat('x', 501)), '{"team_note": 5}'::jsonb, '{"team_note": ["a"]}'::jsonb] loop
    if pg_temp.s105_save(co, k1, j) is distinct from 'BAD_FIELDS' or (select char_length(team_note) from jc_cats where id = k1) <> 500 then raise exception 'FAIL T20 refused, the old one stays: %', left(j::text, 40); end if;
  end loop;
  msg := pg_temp.s105_save(ca, k1, '{"team_note": "MARKER105 two\nlines"}');
  if msg is not null or pg_temp.s105_cat(vo, k1) ->> 'team_note' <> E'MARKER105 two\nlines' then raise exception 'FAIL T21 a volunteer reads it, line breaks kept: %', msg; end if;
  foreach u in array array[vo, rs, ev, xb] loop
    msg := pg_temp.s105_save(u, k1, '{"team_note": "mine"}');
    if msg is null or (select team_note from jc_cats where id = k1) not like 'MARKER105%' then raise exception 'FAIL T22 % may not write it', u; end if;
  end loop;
  -- every function a resident, an Events organizer or someone signed out can call, with this cat's, this visit's and this community's ids
  msg := pg_temp.s105_save(co, k1, '{"tnvr": "clinic", "tnvr_place": "MARKER105 clinic"}');
  update jc_accounts set display_name = 'MARKER105 name' where user_id = co;
  msg := coalesce(msg, pg_temp.s105_solve(co, a, false), pg_temp.s105_solve(co, a, true));
  if msg is not null then raise exception 'FAIL T23 fixture: %', msg; end if;
  n := 0;
  for r in select p.oid, p.proname, x.u, x.ro, y.id
             from pg_proc p cross join (values (rs, 'authenticated'), (ev, 'authenticated'), (null::uuid, 'anon')) x(u, ro) cross join unnest(array[k1, a]) y(id)
            where p.pronamespace = 'public'::regnamespace and p.proname like 'jc\_%' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype and not p.proretset
              and has_function_privilege(x.ro, p.oid, 'execute') and (p.pronargs > 0 or y.id = k1) loop
    select format('select public.%I(%s)::text', r.proname, string_agg(case t.typ when 'uuid'::regtype then quote_literal(r.id) when 'text'::regtype then quote_literal('testville105') else 'null' end
                                                                       || '::' || t.typ::regtype::text, ', ' order by t.o))
      into s from pg_proc p left join lateral unnest(p.proargtypes::oid[]) with ordinality t(typ, o) on true where p.oid = r.oid group by p.oid;
    s := replace(s, '(::)', '()'); if right(s, 8) = 'null::)::text' then s := null; end if;
    if (select pronargs from pg_proc where oid = r.oid) = 0 then s := format('select public.%I()::text', r.proname); end if;
    perform pg_temp.s105_as(r.u); execute format('set local role %I', r.ro);
    s := pg_temp.s105_peek(s);
    reset role; perform pg_temp.s105_as(null);
    if s like 'OK %' then n := n + 1; end if;
    if s like '%MARKER105%' then raise exception 'FAIL T23 % as % (%) gives the cat team''s text: %', r.proname, r.ro, r.u, left(s, 300); end if;
  end loop;
  if n < 60 then raise exception 'FAIL T23b only % answers looked at', n; end if;
  -- and the search does see it where it may be
  perform pg_temp.s105_as(vo); set local role authenticated; s := pg_temp.s105_peek('select jc_cat_register()::text'); reset role; perform pg_temp.s105_as(null);
  if s not like 'OK %MARKER105 two%' or s not like '%MARKER105 clinic%' then raise exception 'FAIL T23c the search sees nothing'; end if;
  if (select array_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and p.prosrc ~ 'team_note|jc_cat_tnvr_log|\msolved_by')
     is distinct from array['jc_cat_log_json', 'jc_cat_problem_solve', 'jc_cat_register', 'jc_cat_save'] then raise exception 'FAIL T24 another function touches them'; end if;
  foreach s in array array['anon', 'authenticated'] loop
    if has_table_privilege(s, 'public.jc_cat_tnvr_log', 'select, insert, update, delete') or has_any_column_privilege(s, 'public.jc_cats', 'select')
       or has_any_column_privilege(s, 'public.jc_cat_visits', 'select') then raise exception 'FAIL T24b % reads a table', s; end if;
  end loop;
  if has_function_privilege('anon', 'public.jc_cat_problem_solve(uuid, boolean)', 'execute') or not (select relrowsecurity from pg_class where oid = 'public.jc_cat_tnvr_log'::regclass) then
    raise exception 'FAIL T24c signed out, or no row security'; end if;

  -- ---------- row 11: a page from before saves the whole form without the new field ----------
  msg := pg_temp.s105_save(co, k1, '{"name": "Caramel", "old_id": null, "coat": null, "story": "Gentle", "status_source": null, "sterilised_source": null, "tnvr_place": "MARKER105 clinic",
    "sex": "unknown", "life_stage": "unknown", "status": "community", "ear_tip": "unclear", "sterilised": "unknown", "tnvr": "clinic", "chip": "unscanned", "chip_number": null, "ear_side": null,
    "status_on": null, "tnvr_on": null, "area_id": null, "station_id": null, "confirmed": true}');
  if msg is not null or (select (story, team_note) from jc_cats where id = k1) is distinct from ('Gentle'::text, E'MARKER105 two\nlines'::text) or (select count(*) from jc_cat_tnvr_log where cat_id = k1) <> 1 then
    raise exception 'FAIL T25 the note stays, no TNVR line: %', msg; end if;
  msg := pg_temp.s105_save(co, k1, '{"team_note": null}');
  if msg is not null or (select team_note from jc_cats where id = k1) is not null then raise exception 'FAIL T25b and a coordinator clears it: %', msg; end if;
  -- the solver's account goes: the mark stays, without a name
  delete from jc_module_admins where user_id = co; delete from jc_accounts where user_id = co; delete from auth.users where id = co;
  msg := pg_temp.s105_do(ca, 'select jc_cat_activity(null, null, ''solved'', null, null)'); j := pg_temp.s105_out() #> '{items,0}';
  if msg is not null or j ->> 'solved' <> 'true' or j ->> 'solved_by' is not null or j ->> 'solved_on' is null then raise exception 'FAIL T26 the solver''s account is gone: % %', msg, j; end if;

  delete from jc_push_queue where community_id like 'testville105%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + 34)::text, true);
  raise notice 's105_ctg_cats_team_gaps: 34 checks passed';
end
$t$;
