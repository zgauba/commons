-- CMP-c1 — residents report the status of every place, courts included. Migration 20270102100000_cmp_c1_reports.
-- Done-when (docs/plans/CMP-c-contract.md): row 1 RC01–RC09 · row 2 RC10–RC19 · row 3 RC20–RC21 · row 4 RC30–RC39 ·
-- row 5 RC50–RC59 · row 6 RC60–RC62 · row 15 RC63. The rules CMP-a already had are in s71.
-- Own communities testville97 / testville97b. Every name is made up, "(sample)". now() is frozen in the rehearsal, so a test
-- that needs an age writes a past time as postgres (pg_temp.s97_pg).

do $t$
declare
  a1 uuid := '00000000-0000-4000-8000-000000009701';  -- community admin of testville97
  r1 uuid := '00000000-0000-4000-8000-000000009702';  -- residents with homes 971..974
  r2 uuid := '00000000-0000-4000-8000-000000009703';
  r3 uuid := '00000000-0000-4000-8000-000000009704';
  r4 uuid := '00000000-0000-4000-8000-000000009705';
  rn uuid := '00000000-0000-4000-8000-000000009706';  -- member with no home
  ea uuid := '00000000-0000-4000-8000-000000009707';  -- Events-, Pets- and Bookings-only admins
  pa uuid := '00000000-0000-4000-8000-000000009708';
  ba uuid := '00000000-0000-4000-8000-000000009709';
  a2 uuid := '00000000-0000-4000-8000-000000009710';  -- community admin of testville97b
  h uuid[] := '{}'; u uuid; k int := 0; n int; i int; v jsonb; w jsonb; e text; s text; f text; g text; stamp timestamptz;
  p uuid; q uuid; pl uuid[] := '{}'; rep uuid; row_id uuid; d_last date;
  r5 uuid := '00000000-0000-4000-8000-000000009711';  -- residents who move out: homes 975 (then 976) and 977
  r6 uuid := '00000000-0000-4000-8000-000000009712';
  ct uuid; cb uuid; cf uuid; cd uuid; cx uuid; c5 uuid; c7 uuid; cn uuid; ck uuid;
  hostile text := '<img src=x onerror=alert(1)> & "note" (sample)';
begin
  execute $f$create function pg_temp.s97_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s97_err(q text) returns text language plpgsql as
    $b$ declare d text; begin execute q; return null;
        exception when others then get stacked diagnostics d = pg_exception_detail;
          return sqlerrm || coalesce('/' || nullif(d, ''), ''); end $b$$f$;
  execute $f$create function pg_temp.s97_pg(q text) returns void language plpgsql as
    $b$ declare r text := current_user; begin execute 'reset role'; execute q;
        if r <> current_user then execute format('set local role %I', r); end if; end $b$$f$;
  -- a place's or a court's row as residents get it
  execute $f$create function pg_temp.s97_row(p uuid) returns jsonb language sql as
    $b$ select x from jsonb_array_elements(jc_places_list()) x where p::text in (x ->> 'court', x ->> 'id') $b$$f$;
  -- report as someone: "outcome/status after"
  execute $f$create function pg_temp.s97_rep(u uuid, p uuid, kd text) returns text language plpgsql as
    $b$ declare a jsonb; begin perform pg_temp.s97_as(u); a := jc_place_report(p, kd, null, null, null);
        return (a ->> 'outcome') || '/' || (a -> 'place' ->> 'status'); end $b$$f$;
  execute $f$create function pg_temp.s97_court(u uuid, p uuid, kd text) returns text language plpgsql as
    $b$ declare a jsonb; begin perform pg_temp.s97_as(u); a := jc_court_report(p, kd, null, null, null);
        return (a ->> 'outcome') || '/' || (a -> 'place' ->> 'status'); end $b$$f$;
  -- Places to Check, as the admin sees it: the item of a kind on a place or a court (null = none)
  execute $f$create function pg_temp.s97_item(a uuid, p uuid, kd text) returns jsonb language plpgsql as
    $b$ declare l jsonb; begin perform pg_temp.s97_as(a); l := jc_admin_places_list();
        return (select c from jsonb_array_elements(l -> 'checks') c join jsonb_array_elements(l -> 'places') x on x ->> 'id' = c ->> 'place'
                 where c ->> 'kind' = kd and p::text in (x ->> 'court', x ->> 'id') limit 1); end $b$$f$;
  execute 'grant execute on function pg_temp.s97_as(uuid), pg_temp.s97_err(text), pg_temp.s97_pg(text), pg_temp.s97_row(uuid),
           pg_temp.s97_rep(uuid, uuid, text), pg_temp.s97_court(uuid, uuid, text), pg_temp.s97_item(uuid, uuid, text) to authenticated';
  execute 'grant execute on function pg_temp.s97_err(text) to anon';

  -- ---------- fixtures (as postgres) ----------
  foreach u in array array[a1, r1, r2, r3, r4, r5, r6, rn, ea, pa, ba, a2] loop
    insert into auth.users (id, email) values (u, right(u::text, 4) || '@s97.test');
  end loop;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values
    ('testville97', 'Testville 97', 24.53, 54.43, 'Asia/Dubai',
     '{"events": {"enabled": true}, "pets": {"enabled": true}, "bookings": {"enabled": true}, "community": {"enabled": true}}'),
    ('testville97b', 'Testville 97b', 24.53, 54.43, 'Asia/Dubai', '{"bookings": {"enabled": true}, "community": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville97', 'north', 'North');
  perform jc_code_set('testville97', 'join', 'S97-JOIN-CODE-01');
  perform jc_code_set('testville97', 'community', 'S97-COMMUNITY-01');
  perform jc_code_set('testville97b', 'join', 'S97-JOIN-CODE-02');
  perform jc_code_set('testville97b', 'community', 'S97-COMMUNITY-02');
  execute 'set local role authenticated';
  foreach u in array array[a1, r1, r2, r3, r4, r5, r6, rn, ea, pa, ba] loop
    perform pg_temp.s97_as(u); perform jc_join('testville97', 'S97-JOIN-CODE-01');
  end loop;
  i := 970;
  foreach u in array array[r1, r2, r3, r4] loop
    i := i + 1; perform pg_temp.s97_as(u);
    h := h || (jc_home_claim('north', 'villa', null, i::text) -> 'home' ->> 'id')::uuid;
  end loop;
  -- they have lived there for two years: a test that makes a report older must not make it older than its family
  perform pg_temp.s97_pg($q$update jc_home_members set joined_at = now() - interval '2 years' where community_id = 'testville97'$q$);
  perform pg_temp.s97_as(a1); perform jc_admin_unlock('S97-COMMUNITY-01');
  perform pg_temp.s97_as(a2); perform jc_join('testville97b', 'S97-JOIN-CODE-02'); perform jc_admin_unlock('S97-COMMUNITY-02');
  perform pg_temp.jc_test_role(ea, 'events'); perform pg_temp.jc_test_role(pa, 'pets'); perform pg_temp.jc_test_role(ba, 'bookings');
  execute 'reset role';
  -- courts: tennis (bookable), basketball (walk-on), football (no pin), one draft, one of the other community, and three for ages
  insert into jc_facilities (community_id, kind, name_en, name_ar, location_note, lat, lng, status, walk_on) values
    ('testville97', 'tennis', 'Reed Tennis (sample)', 'تنس القصب (sample)', 'Behind the park (sample)', 24.531, 54.431, 'published', false) returning id into ct;
  insert into jc_facilities (community_id, kind, name_en, lat, lng, status, walk_on) values
    ('testville97', 'basketball', 'Shell Basketball (sample)', 24.532, 54.432, 'published', true) returning id into cb;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'football', 'Tide Football (sample)', 'published') returning id into cf;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'tennis', 'Draft Court (sample)', 'draft') returning id into cd;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97b', 'tennis', 'Other Court (sample)', 'published') returning id into cx;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'tennis', 'Five Months (sample)', 'published') returning id into c5;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'tennis', 'Seven Months (sample)', 'published') returning id into c7;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'tennis', 'Never Checked (sample)', 'published') returning id into cn;
  insert into jc_facilities (community_id, kind, name_en, status) values ('testville97', 'football', 'Admin Set (sample)', 'published') returning id into ck;
  -- twelve places: 1 to 3 Not confirmed, 4 to 6 Open, 7 to 8 Coming soon, 9 to 10 Closed for now, 11 to 12 Open
  for i in 1..12 loop
    insert into jc_places (community_id, grp, kind, name_en, status, checked_at) values ('testville97', 'parks', 'park', 'Park ' || i || ' (sample)',
      (array['unconfirmed', 'unconfirmed', 'unconfirmed', 'open', 'open', 'open', 'coming', 'coming', 'closed_now', 'closed_now', 'open', 'open'])[i], now())
    returning id into p;
    pl := pl || p;
  end loop;
  execute 'set local role authenticated';

  -- ================= row 1: no limit per place; the latest answer counts =================
  -- RC01 one home sending "It's open" ten times: taken every time, still one home, still Not confirmed
  for i in 1..10 loop
    if pg_temp.s97_rep(r1, pl[1], 'open') <> 'counted/unconfirmed' then raise exception 'FAIL RC01 time %', i; end if;
  end loop;
  if (pg_temp.s97_row(pl[1]) ->> 'open_count')::int <> 1 then raise exception 'FAIL RC01b: %', pg_temp.s97_row(pl[1]); end if;
  k := k + 2;
  -- RC02 back and forth: never a change, and only the last answer is counted
  foreach s in array array['temp_closed', 'open', 'temp_closed', 'not_open', 'closed_good', 'never', 'temp_closed'] loop
    if split_part(pg_temp.s97_rep(r1, pl[1], s), '/', 2) <> 'unconfirmed' then raise exception 'FAIL RC02 % changed it', s; end if;
  end loop;
  v := pg_temp.s97_row(pl[1]);
  if (v ->> 'open_count')::int <> 0 or (v ->> 'closed_count')::int <> 1 or (v ->> 'notopen_count')::int <> 0 then
    raise exception 'FAIL RC02b latest answer: %', v; end if;
  k := k + 2;
  -- RC03 a replaced "It's open" no longer helps a second home open the place; a third home's does
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  perform pg_temp.s97_rep(r1, pl[2], 'open'); perform pg_temp.s97_rep(r1, pl[2], 'temp_closed');
  if pg_temp.s97_rep(r2, pl[2], 'open') <> 'counted/unconfirmed' then raise exception 'FAIL RC03 replaced answer counted'; end if;
  if pg_temp.s97_rep(r3, pl[2], 'open') <> 'opened/open' then raise exception 'FAIL RC03b two current answers'; end if;
  k := k + 2;
  -- RC04 each of the four reports an admin decides on: there after one, one item after a repeat, gone when replaced
  foreach s in array array['closed_good|open', 'never|open', 'closed_good|never', 'never|not_open'] loop
    perform pg_temp.s97_rep(r1, pl[3], split_part(s, '|', 1));
    if (pg_temp.s97_item(a1, pl[3], split_part(s, '|', 1)) ->> 'homes')::int is distinct from 1 then raise exception 'FAIL RC04 % not there', s; end if;
    perform pg_temp.s97_rep(r1, pl[3], split_part(s, '|', 2));
    if pg_temp.s97_item(a1, pl[3], split_part(s, '|', 1)) is not null then raise exception 'FAIL RC04b % still there', s; end if;
  end loop;
  k := k + 2;
  -- RC05 details and pin: a new one replaces that home's earlier one of the same sort, and nothing else
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  perform pg_temp.s97_as(r1);
  perform jc_place_report(pl[3], 'open', null, null, null);
  perform jc_place_report(pl[3], 'details', 'first (sample)', null, null); perform jc_place_report(pl[3], 'pin', null, 24.5311, 54.4311);
  perform jc_place_report(pl[3], 'details', 'second (sample)', null, null); perform jc_place_report(pl[3], 'pin', null, 24.5322, 54.4322);
  perform pg_temp.s97_as(a1);
  v := jc_admin_places_list() -> 'checks';
  if (select array_agg(coalesce(x ->> 'note', x ->> 'lat') order by x ->> 'kind') from jsonb_array_elements(v) x where (x ->> 'place')::uuid = pl[3])
     is distinct from array['second (sample)', '24.5322'] then raise exception 'FAIL RC05 items: %', v; end if;
  if (pg_temp.s97_row(pl[3]) ->> 'open_count')::int <> 1 then raise exception 'FAIL RC05b the status answer went too'; end if;
  k := k + 2;
  -- RC06 a second home's report keeps the item when the first home changes its answer
  perform pg_temp.s97_rep(r1, pl[3], 'closed_good'); perform pg_temp.s97_rep(r2, pl[3], 'closed_good');
  if (pg_temp.s97_item(a1, pl[3], 'closed_good') ->> 'homes')::int <> 2 then raise exception 'FAIL RC06 two homes'; end if;
  perform pg_temp.s97_rep(r1, pl[3], 'open');
  if (pg_temp.s97_item(a1, pl[3], 'closed_good') ->> 'homes')::int is distinct from 1 then raise exception 'FAIL RC06b second home kept'; end if;
  k := k + 2;
  -- RC07 two homes close a place, then one (and then both) change their answer: the item stays until an admin acts
  perform pg_temp.s97_rep(r1, pl[4], 'temp_closed');
  if pg_temp.s97_rep(r2, pl[4], 'temp_closed') <> 'closed/closed_now' then raise exception 'FAIL RC07 closed'; end if;
  if pg_temp.s97_rep(r1, pl[4], 'open') <> 'counted/closed_now' then raise exception 'FAIL RC07b one home reopened it'; end if;
  if pg_temp.s97_item(a1, pl[4], 'temp_closed') is null then raise exception 'FAIL RC07c item gone after one'; end if;
  if pg_temp.s97_rep(r2, pl[4], 'open') <> 'opened/open' then raise exception 'FAIL RC07d reopened by two'; end if;
  v := pg_temp.s97_item(a1, pl[4], 'temp_closed');
  if v is null then raise exception 'FAIL RC07e item gone after both'; end if;
  perform jc_admin_place_check(pl[4], 'dismiss', (v ->> 'report')::uuid);
  if pg_temp.s97_item(a1, pl[4], 'temp_closed') is not null then raise exception 'FAIL RC07f dismissed'; end if;
  k := k + 6;
  -- RC07g the same for "Not open yet": two homes change it, one and then both change their answer, the item stays
  perform pg_temp.s97_rep(r1, pl[11], 'not_open');
  if pg_temp.s97_rep(r2, pl[11], 'not_open') <> 'unconfirmed/unconfirmed' then raise exception 'FAIL RC07g not confirmed'; end if;
  if pg_temp.s97_rep(r1, pl[11], 'open') <> 'counted/unconfirmed' or pg_temp.s97_item(a1, pl[11], 'not_open') is null then raise exception 'FAIL RC07h item gone after one'; end if;
  if pg_temp.s97_rep(r2, pl[11], 'open') <> 'opened/open' then raise exception 'FAIL RC07i reopened by two'; end if;
  v := pg_temp.s97_item(a1, pl[11], 'not_open');
  if v is null then raise exception 'FAIL RC07j item gone after both'; end if;
  perform jc_admin_place_check(pl[11], 'dismiss', (v ->> 'report')::uuid);
  if pg_temp.s97_item(a1, pl[11], 'not_open') is not null then raise exception 'FAIL RC07k dismissed'; end if;
  k := k + 5;
  -- RC09 a home that took its answer back before two others agreed isn't in the item: 2 homes, not 3
  foreach s in array array['temp_closed|closed/closed_now', 'not_open|unconfirmed/unconfirmed'] loop
    perform pg_temp.s97_pg(format('delete from jc_place_reports where place_id = %L', pl[12]));
    perform pg_temp.s97_pg(format($q$update jc_places set status = 'open', status_at = clock_timestamp() where id = %L$q$, pl[12]));
    f := split_part(s, '|', 1);
    perform pg_temp.s97_rep(r1, pl[12], f); perform pg_temp.s97_rep(r1, pl[12], 'open'); perform pg_temp.s97_rep(r2, pl[12], f);
    if pg_temp.s97_rep(r3, pl[12], f) <> split_part(s, '|', 2) then raise exception 'FAIL RC09 %', s; end if;
    if (pg_temp.s97_item(a1, pl[12], f) ->> 'homes')::int is distinct from 2 then raise exception 'FAIL RC09b %: %', s, pg_temp.s97_item(a1, pl[12], f); end if;
    k := k + 2;
  end loop;
  -- RC05c a replaced note is gone from the row, not only from the list
  execute 'reset role';
  select count(*) into n from jc_place_reports where place_id = pl[3] and kind = 'details' and superseded and note is null;
  select count(*) into i from jc_place_reports where place_id = pl[3] and note is not null;
  execute 'set local role authenticated';
  if n <> 1 or i <> 1 then raise exception 'FAIL RC05c notes kept: % cleared, % left', n, i; end if;
  k := k + 1;
  -- RC08 again_on is never set
  if exists (select 1 from jsonb_array_elements(jc_places_list()) x where x -> 'again_on' <> 'null'::jsonb) then raise exception 'FAIL RC08'; end if;
  k := k + 1;

  -- ================= row 2: "Not open yet" on each status =================
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  -- RC10 Open: one home changes nothing; two → Not confirmed, and into Places to Check
  if pg_temp.s97_rep(r1, pl[5], 'not_open') <> 'counted/open' then raise exception 'FAIL RC10 one home'; end if;
  if pg_temp.s97_rep(r2, pl[5], 'not_open') <> 'unconfirmed/unconfirmed' then raise exception 'FAIL RC10b two homes'; end if;
  if (pg_temp.s97_item(a1, pl[5], 'not_open') ->> 'homes')::int is distinct from 2 then raise exception 'FAIL RC10c to check'; end if;
  v := pg_temp.s97_row(pl[5]);
  execute 'reset role'; select (max(created_at) at time zone 'Asia/Dubai')::date into d_last from jc_place_reports where place_id = pl[5]; execute 'set local role authenticated';
  if (v ->> 'notopen_count')::int <> 2 or (v ->> 'notopen_last')::date <> d_last then
    raise exception 'FAIL RC10d counts: %', v; end if;
  k := k + 4;
  -- RC11 Not confirmed, Coming soon, Closed for now: only counted, no item
  foreach p in array array[pl[1], pl[7], pl[9]] loop
    perform pg_temp.s97_as(r1); s := pg_temp.s97_row(p) ->> 'status';
    perform pg_temp.s97_rep(r1, p, 'not_open');
    if pg_temp.s97_rep(r2, p, 'not_open') <> 'counted/' || s or (pg_temp.s97_row(p) ->> 'notopen_count')::int <> 2
       or pg_temp.s97_item(a1, p, 'not_open') is not null then raise exception 'FAIL RC11 on %', s; end if;
    k := k + 1;
  end loop;
  -- RC12 both ways: two "It's open" open each of them, from Not confirmed, Coming soon and Closed for now
  foreach p in array array[pl[1], pl[7], pl[9]] loop
    if split_part(pg_temp.s97_rep(r3, p, 'open'), '/', 1) <> 'counted' or pg_temp.s97_rep(r4, p, 'open') <> 'opened/open' then
      raise exception 'FAIL RC12 %', pg_temp.s97_row(p); end if;
    k := k + 1;
  end loop;
  -- RC13 "Not open yet" from before the last status change, or older than 180 days, doesn't count
  perform pg_temp.s97_rep(r1, pl[6], 'not_open');
  perform pg_temp.s97_pg(format($q$update jc_place_reports set created_at = now() - interval '181 days' where place_id = %L$q$, pl[6]));
  perform pg_temp.s97_pg(format($q$update jc_places set status_at = now() - interval '400 days' where id = %L$q$, pl[6]));
  if pg_temp.s97_rep(r2, pl[6], 'not_open') <> 'counted/open' then raise exception 'FAIL RC13 181 days'; end if;
  perform pg_temp.s97_pg(format($q$update jc_place_reports set created_at = now() - interval '9 days' where place_id = %L$q$, pl[6]));
  perform pg_temp.s97_pg(format($q$update jc_places set status_at = now() - interval '8 days' where id = %L$q$, pl[6]));
  if pg_temp.s97_rep(r3, pl[6], 'not_open') <> 'counted/open' then raise exception 'FAIL RC13b before the change'; end if;
  k := k + 2;

  -- RC16 one person, two homes: reports from home 975, leaves it, claims 976 and reports again. Still one home; nothing changes
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  execute 'reset role';
  insert into jc_places (community_id, grp, kind, name_en, status) select 'testville97', 'parks', 'park', 'Leaving ' || x || ' (sample)', case x when 2 then 'unconfirmed' else 'open' end
    from generate_series(1, 3) x;
  select version into g from jc_legal_versions where kind = 'home_location' and published <= current_date order by published desc, version desc limit 1;
  select id into p from jc_places where name_en = 'Leaving 1 (sample)'; select id into q from jc_places where name_en = 'Leaving 2 (sample)';
  select id into row_id from jc_places where name_en = 'Leaving 3 (sample)';
  execute 'set local role authenticated';
  perform pg_temp.s97_as(r6); perform jc_consent_record('home_location', g); perform jc_home_claim_v2('north', 'villa', null, '977');
  perform pg_temp.s97_as(r5); perform jc_consent_record('home_location', g); perform jc_home_claim_v2('north', 'villa', null, '975');
  if pg_temp.s97_rep(r5, p, 'temp_closed') <> 'counted/open' then raise exception 'FAIL RC16 first home'; end if;
  perform jc_home_leave(); perform jc_home_claim_v2('north', 'villa', null, '976');
  if pg_temp.s97_rep(r5, p, 'temp_closed') <> 'counted/open' then raise exception 'FAIL RC16b one person closed it from two homes'; end if;
  if (pg_temp.s97_row(p) ->> 'closed_count')::int <> 1 or pg_temp.s97_item(a1, p, 'temp_closed') is not null then raise exception 'FAIL RC16c %', pg_temp.s97_row(p); end if;
  -- then the real family of 975 moves in: what was planted there stays uncounted. (now() stands still here, so when they joined is written)
  perform pg_temp.s97_as(a1); perform jc_consent_record('home_location', g); perform jc_home_claim_v2('north', 'villa', null, '975');
  perform pg_temp.s97_pg(format('update jc_home_members set joined_at = clock_timestamp() where user_id = %L', a1));
  if (pg_temp.s97_row(p) ->> 'closed_count')::int <> 1 or pg_temp.s97_row(p) ->> 'status' <> 'open' or pg_temp.s97_rep(r5, p, 'temp_closed') <> 'counted/open' then
    raise exception 'FAIL RC16e the new family revived it: %', pg_temp.s97_row(p); end if;
  k := k + 1;
  if pg_temp.s97_rep(r6, p, 'temp_closed') <> 'closed/closed_now' or (pg_temp.s97_item(a1, p, 'temp_closed') ->> 'homes')::int is distinct from 2 then
    raise exception 'FAIL RC16d a second person: %', pg_temp.s97_item(a1, p, 'temp_closed'); end if;
  k := k + 4;
  -- RC17 what changed a status, a note and a pin stay in Places to Check after both homes are empty; residents see no count
  perform pg_temp.s97_rep(r5, row_id, 'not_open');
  if pg_temp.s97_rep(r6, row_id, 'not_open') <> 'unconfirmed/unconfirmed' then raise exception 'FAIL RC17'; end if;
  perform jc_place_report(row_id, 'details', 'Gate moved (sample)', null, null); perform jc_place_report(row_id, 'pin', null, 24.5344, 54.4344);
  perform pg_temp.s97_rep(r6, pl[7], 'closed_good');
  perform pg_temp.s97_rep(r5, q, 'open');
  perform jc_home_leave(); perform pg_temp.s97_as(r6); perform jc_home_leave();
  -- (nobody of them is left: the number says 1, the floor)
  if (pg_temp.s97_item(a1, row_id, 'not_open') ->> 'homes')::int is distinct from 1 or pg_temp.s97_item(a1, row_id, 'details') ->> 'note' is distinct from 'Gate moved (sample)'
     or (pg_temp.s97_item(a1, row_id, 'pin') ->> 'lat')::float is distinct from 24.5344 or (pg_temp.s97_item(a1, p, 'temp_closed') ->> 'homes')::int is distinct from 1 then
    raise exception 'FAIL RC17b items lost'; end if;
  if (pg_temp.s97_row(row_id) ->> 'notopen_count')::int <> 0 or pg_temp.s97_row(row_id) ->> 'status' <> 'unconfirmed' then raise exception 'FAIL RC17c %', pg_temp.s97_row(row_id); end if;
  v := pg_temp.s97_item(a1, row_id, 'not_open');
  if jc_admin_place_check(row_id, 'reopen', (v ->> 'report')::uuid) ->> 'status' <> 'open' or pg_temp.s97_item(a1, row_id, 'not_open') is not null then
    raise exception 'FAIL RC17d the admin can still act'; end if;
  k := k + 4;
  -- RC17e a new family in that home replaces only its own: the note, the pin and "Closed for good" of the one before stay for the admin
  perform pg_temp.s97_as(a1); perform jc_home_leave(); perform jc_home_claim_v2('north', 'villa', null, '977');
  perform pg_temp.s97_pg(format('update jc_home_members set joined_at = clock_timestamp() where user_id = %L', a1));
  perform jc_place_report(row_id, 'details', 'New one (sample)', null, null); perform jc_place_report(row_id, 'details', 'Newer (sample)', null, null);
  perform jc_place_report(row_id, 'pin', null, 24.5355, 54.4355); perform pg_temp.s97_rep(a1, pl[7], 'open');
  if (select array_agg(coalesce(x ->> 'note', x ->> 'lat') order by coalesce(x ->> 'note', x ->> 'lat') collate "C") from jsonb_array_elements(jc_admin_places_list() -> 'checks') x
       where (x ->> 'place')::uuid = row_id) is distinct from array['24.5344', '24.5355', 'Gate moved (sample)', 'Newer (sample)']
     or pg_temp.s97_item(a1, pl[7], 'closed_good') is null then raise exception 'FAIL RC17e replaced: %', jc_admin_places_list() -> 'checks'; end if;
  k := k + 1;
  -- RC18 a family that moved out and one neighbour don't open a place, also with a new family in that home; a second neighbour does
  perform jc_home_leave(); perform jc_home_claim_v2('north', 'villa', null, '976');
  perform pg_temp.s97_pg(format('update jc_home_members set joined_at = clock_timestamp() where user_id = %L', a1));
  if (pg_temp.s97_row(q) ->> 'open_count')::int <> 0 then raise exception 'FAIL RC18 the empty home is shown'; end if;
  if pg_temp.s97_rep(r1, q, 'open') <> 'counted/unconfirmed' then raise exception 'FAIL RC18b opened by one'; end if;
  perform pg_temp.s97_as(a1); perform jc_home_leave();
  if pg_temp.s97_rep(r2, q, 'open') <> 'opened/open' or (pg_temp.s97_row(q) ->> 'open_count')::int <> 2 then raise exception 'FAIL RC18c'; end if;
  k := k + 3;
  -- RC19 an answer given between the two that changed the status is from before the change: alone it can't turn it back, and it isn't shown
  foreach s in array array['open|not_open|open|unconfirmed|open_count', 'open|temp_closed|open|closed_now|open_count', 'unconfirmed|open|temp_closed|open|closed_count',
                           'unconfirmed|temp_closed|open|closed_now|open_count', 'open|not_open|temp_closed|unconfirmed|closed_count'] loop
    perform pg_temp.s97_pg(format('delete from jc_place_reports where place_id = %L', pl[8]));
    perform pg_temp.s97_pg(format($q$update jc_places set status = %L, status_at = clock_timestamp() where id = %L$q$, split_part(s, '|', 1), pl[8]));
    f := split_part(s, '|', 2); g := split_part(s, '|', 3); e := split_part(s, '|', 4);
    perform pg_temp.s97_rep(r1, pl[8], f); perform pg_temp.s97_rep(r3, pl[8], g);
    if split_part(pg_temp.s97_rep(r2, pl[8], f), '/', 2) <> e or (pg_temp.s97_row(pl[8]) ->> split_part(s, '|', 5))::int <> 0 then
      raise exception 'FAIL RC19 %: %', s, pg_temp.s97_row(pl[8]); end if;
    if pg_temp.s97_rep(r4, pl[8], g) <> 'counted/' || e then raise exception 'FAIL RC19b % turned back by one', s; end if;
    if split_part(pg_temp.s97_rep(r3, pl[8], g), '/', 1) = 'counted' then raise exception 'FAIL RC19c % two new answers', s; end if;
    k := k + 3;
  end loop;

  -- ================= row 3: 20 a day, across places and courts, replaced ones included =================
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  for i in 1..20 loop perform pg_temp.s97_rep(r4, pl[10], 'open'); end loop;
  -- the day after the first of the 20, read from the row: now() stands still in a rehearsal, and midnight may pass
  execute 'reset role'; select 'RATE_LIMITED/' || ((min(created_at) + interval '24 hours') at time zone 'Asia/Dubai')::date into s from jc_place_reports where home_id = h[4]; execute 'set local role authenticated';
  -- RC20 the 21st, on the same place, another place and a court
  foreach e in array array[pg_temp.s97_err(format('select jc_place_report(%L, ''open'', null, null, null)', pl[10])),
                           pg_temp.s97_err(format('select jc_place_report(%L, ''open'', null, null, null)', pl[11])),
                           pg_temp.s97_err(format('select jc_court_report(%L, ''open'', null, null, null)', ct))] loop
    if e is distinct from s then raise exception 'FAIL RC20 % (expected %)', e, s; end if;
    k := k + 1;
  end loop;
  -- RC21 a day later it can; another home could all along
  if pg_temp.s97_rep(r3, pl[11], 'open') <> 'checked/open' then raise exception 'FAIL RC21 another home'; end if;
  perform pg_temp.s97_pg(format($q$update jc_place_reports set created_at = created_at - interval '25 hours' where home_id = %L$q$, h[4]));
  if pg_temp.s97_rep(r4, pl[11], 'open') <> 'checked/open' then raise exception 'FAIL RC21b a day later'; end if;
  k := k + 2;

  -- ================= row 4: courts =================
  perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
  perform pg_temp.s97_as(r1);
  -- RC30 before anyone reported: every published court once, Open, with Bookings' name, kind and pin; no draft, no other community's
  v := jc_places_list();
  if (select count(*) from jsonb_array_elements(v) x where x ->> 'court' is not null) <> 7
     or exists (select 1 from jsonb_array_elements(v) x where x ->> 'court' in (cd::text, cx::text))
     or exists (select 1 from jsonb_array_elements(v) x where x ->> 'court' is not null and (x ->> 'status' <> 'open' or x ->> 'id' is not null or x ->> 'group' <> 'sport')) then
    raise exception 'FAIL RC30 courts: %', v; end if;
  w := pg_temp.s97_row(ct);
  if w ->> 'name_en' <> 'Reed Tennis (sample)' or w ->> 'name_ar' <> 'تنس القصب (sample)' or w ->> 'kind' <> 'tennis'
     or (w ->> 'lat')::float <> 24.531 or (w ->> 'open_count')::int <> 0 or w ->> 'checked' is not null then raise exception 'FAIL RC30b %', w; end if;
  k := k + 2;
  -- RC31 one report on each sport (tennis bookable, basketball walk-on, football without a pin): counted, still listed once
  foreach u in array array[ct, cb, cf] loop
    if pg_temp.s97_court(r1, u, 'temp_closed') <> 'counted/open' or (pg_temp.s97_row(u) ->> 'closed_count')::int <> 1
       or (select count(*) from jsonb_array_elements(jc_places_list()) x where x ->> 'court' = u::text) <> 1 then
      raise exception 'FAIL RC31 %', pg_temp.s97_row(u); end if;
    k := k + 1;
  end loop;
  -- RC32 one home alone, back and forth: nothing changes
  foreach s in array array['not_open', 'temp_closed', 'not_open', 'temp_closed', 'temp_closed'] loop
    if pg_temp.s97_court(r1, ct, s) <> 'counted/open' then raise exception 'FAIL RC32 %', s; end if;
  end loop;
  k := k + 1;
  -- RC33 Open + two "Temporarily closed" → Closed for now, and into Places to Check · closed + two "It's open" → Open
  if pg_temp.s97_court(r2, ct, 'temp_closed') <> 'closed/closed_now' or pg_temp.s97_row(ct) ->> 'status' <> 'closed_now' then raise exception 'FAIL RC33 close'; end if;
  if (pg_temp.s97_item(a1, ct, 'temp_closed') ->> 'homes')::int is distinct from 2 then raise exception 'FAIL RC33b to check'; end if;
  if pg_temp.s97_court(r3, ct, 'open') <> 'counted/closed_now' or pg_temp.s97_court(r4, ct, 'open') <> 'opened/open' then raise exception 'FAIL RC33c reopen'; end if;
  k := k + 3;
  -- RC34 Open + two "Not open yet" → Not confirmed, and into Places to Check · then two "It's open" → Open
  if pg_temp.s97_court(r1, cb, 'not_open') <> 'counted/open' or pg_temp.s97_court(r2, cb, 'not_open') <> 'unconfirmed/unconfirmed' then raise exception 'FAIL RC34'; end if;
  if (pg_temp.s97_item(a1, cb, 'not_open') ->> 'homes')::int is distinct from 2 then raise exception 'FAIL RC34b to check'; end if;
  if pg_temp.s97_court(r3, cb, 'open') <> 'counted/unconfirmed' or pg_temp.s97_court(r4, cb, 'open') <> 'opened/open' then raise exception 'FAIL RC34c'; end if;
  k := k + 3;
  -- RC35 bookings go on: a report changes nothing in Bookings
  perform pg_temp.s97_as(r1);
  if (select count(*) from jsonb_array_elements(jc_facilities_list())) <> 7 then raise exception 'FAIL RC35'; end if;
  k := k + 1;
  -- RC36 renamed and moved in Bookings: shows at once, on a court with reports; its status and counts stay
  w := pg_temp.s97_row(ct);
  perform pg_temp.s97_pg(format($q$update jc_facilities set name_en = 'Moved Tennis (sample)', lat = 24.5345, lng = 54.4345 where id = %L$q$, ct));
  v := pg_temp.s97_row(ct);
  if v ->> 'name_en' <> 'Moved Tennis (sample)' or (v ->> 'lat')::float <> 24.5345 or v - 'name_en' - 'lat' - 'lng' <> w - 'name_en' - 'lat' - 'lng' then
    raise exception 'FAIL RC36 % / %', v, w; end if;
  k := k + 1;
  -- RC37 refused: another community's court, an unpublished one, one that isn't there, no home, bad fields
  foreach s in array array[
      format('select jc_court_report(%L, ''open'', null, null, null)|NOT_FOUND', cx), format('select jc_court_report(%L, ''open'', null, null, null)|NOT_FOUND', cd),
      format('select jc_court_report(%L, ''open'', null, null, null)|NOT_FOUND', pl[1]), 'select jc_court_report(null, ''open'', null, null, null)|NOT_FOUND',
      'select jc_place_report(null, ''open'', null, null, null)|NOT_FOUND', format('select jc_place_report(%L, ''open'', null, null, null)|NOT_FOUND', ct),
      format('select jc_court_report(%L, ''gone'', null, null, null)|BAD_FIELDS/kind', ct), format('select jc_court_report(%L, null, null, null, null)|BAD_FIELDS/kind', ct),
      format('select jc_court_report(%L, ''not_open'', ''x'', null, null)|BAD_FIELDS/note', ct), format('select jc_court_report(%L, ''details'', %L, null, null)|BAD_FIELDS/note', ct, repeat('x', 201)),
      format('select jc_court_report(%L, ''pin'', null, 54.43, 24.53)|BAD_FIELDS/pin', ct), format('select jc_court_report(%L, ''not_open'', null, 24.53, 54.43)|BAD_FIELDS/pin', ct)] loop
    e := pg_temp.s97_err(split_part(s, '|', 1));
    if e is distinct from split_part(s, '|', 2) then raise exception 'FAIL RC37 % → %', s, e; end if;
    k := k + 1;
  end loop;
  perform pg_temp.s97_as(rn);
  if pg_temp.s97_err(format('select jc_court_report(%L, ''open'', null, null, null)', ct)) is distinct from 'NO_HOME' then raise exception 'FAIL RC37b no home'; end if;
  k := k + 1;
  -- RC38 a court's own row addressed as a place is refused, by a resident, on or off
  execute 'reset role'; select id into row_id from jc_places where facility_id = ct; execute 'set local role authenticated';
  perform pg_temp.s97_as(r1);
  if row_id is null or pg_temp.s97_err(format('select jc_place_report(%L, ''open'', null, null, null)', row_id)) is distinct from 'NOT_FOUND' then
    raise exception 'FAIL RC38 a court as a place'; end if;
  k := k + 1;
  -- RC39 Bookings off: no court listed, no item, both functions refuse; unpublished with reports: the same. Back on: as it was
  perform pg_temp.s97_court(r1, cb, 'closed_good');
  w := pg_temp.s97_row(cb);
  foreach s in array array[
      $q$update jc_communities set modules = jsonb_set(modules, '{bookings,enabled}', 'false') where id = 'testville97'$q$ || '|MODULE_OFF|' ||
      $q$update jc_communities set modules = jsonb_set(modules, '{bookings,enabled}', 'true') where id = 'testville97'$q$,
      format($q$update jc_facilities set status = 'draft' where id = %L$q$, cb) || '|NOT_FOUND|' || format($q$update jc_facilities set status = 'published' where id = %L$q$, cb)] loop
    perform pg_temp.s97_pg(split_part(s, '|', 1));
    perform pg_temp.s97_as(r1);
    execute 'reset role'; select id into rep from jc_places where facility_id = cb; execute 'set local role authenticated';
    if pg_temp.s97_row(cb) is not null or pg_temp.s97_err(format('select jc_court_report(%L, ''open'', null, null, null)', cb)) is distinct from split_part(s, '|', 2)
       or pg_temp.s97_err(format('select jc_place_report(%L, ''open'', null, null, null)', rep)) is distinct from 'NOT_FOUND' then raise exception 'FAIL RC39 %', s; end if;
    perform pg_temp.s97_as(a1);
    v := jc_admin_places_list();
    if v::text like '%' || rep::text || '%' or v::text like '%' || cb::text || '%'
       or pg_temp.s97_err(format('select jc_admin_court_status_set(%L, ''open'')', cb)) is distinct from 'NOT_FOUND' then raise exception 'FAIL RC39b %', s; end if;
    execute 'reset role'; select id into q from jc_place_reports where place_id = rep and kind = 'closed_good' and to_check; execute 'set local role authenticated';
    if pg_temp.s97_err(format('select jc_admin_place_check(%L, ''dismiss'', %L)', rep, q)) is distinct from 'NOT_FOUND' then raise exception 'FAIL RC39c %', s; end if;
    perform pg_temp.s97_pg(split_part(s, '|', 3));
    perform pg_temp.s97_as(r1);
    if pg_temp.s97_row(cb) is distinct from w then raise exception 'FAIL RC39d back: %', s; end if;
    k := k + 4;
  end loop;
  if pg_temp.s97_item(a1, cb, 'closed_good') is null then raise exception 'FAIL RC39e item back'; end if;
  k := k + 1;

  -- ================= row 5: admins =================
  -- RC50 "Not open yet": keep (still Not confirmed), reopen, dismiss; each empties the item; a wrong action is refused
  foreach s in array array['keep|unconfirmed', 'reopen|open', 'dismiss|unconfirmed'] loop
    perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
    perform pg_temp.s97_pg(format($q$update jc_places set status = 'open', status_at = now() where id = %L$q$, pl[12]));
    perform pg_temp.s97_rep(r1, pl[12], 'not_open'); perform pg_temp.s97_rep(r2, pl[12], 'not_open');
    rep := (pg_temp.s97_item(a1, pl[12], 'not_open') ->> 'report')::uuid;
    if pg_temp.s97_err(format('select jc_admin_place_check(%L, ''keep_closed'', %L)', pl[12], rep)) is distinct from 'BAD_FIELDS/action' then raise exception 'FAIL RC50 action'; end if;
    v := jc_admin_place_check(pl[12], split_part(s, '|', 1), rep);
    if v ->> 'status' <> split_part(s, '|', 2) or pg_temp.s97_item(a1, pl[12], 'not_open') is not null then raise exception 'FAIL RC50b %: %', s, v; end if;
    k := k + 2;
  end loop;
  -- RC51 the same on a court, and Keep Closed / Reopen on a closed one
  foreach s in array array['not_open|keep|unconfirmed', 'not_open|reopen|open', 'temp_closed|keep_closed|closed_now', 'temp_closed|reopen|open'] loop
    perform pg_temp.s97_pg(format('delete from jc_place_reports where home_id = any(%L)', h));
    perform pg_temp.s97_pg(format($q$update jc_places set status = 'open', status_at = now() where facility_id = %L$q$, ct));
    perform pg_temp.s97_court(r1, ct, split_part(s, '|', 1)); perform pg_temp.s97_court(r2, ct, split_part(s, '|', 1));
    v := pg_temp.s97_item(a1, ct, split_part(s, '|', 1));
    v := jc_admin_place_check((v ->> 'place')::uuid, split_part(s, '|', 2), (v ->> 'report')::uuid);
    if v ->> 'status' <> split_part(s, '|', 3) or v ->> 'court' <> ct::text or v ->> 'name_en' <> 'Moved Tennis (sample)'
       or pg_temp.s97_item(a1, ct, split_part(s, '|', 1)) is not null then raise exception 'FAIL RC51 %: %', s, v; end if;
    k := k + 1;
  end loop;
  -- RC52 a pin dropped on the court without one: nothing moves until the admin uses it; then it is Bookings' pin
  perform pg_temp.s97_as(r1);
  if jc_court_report(cf, 'pin', null, 24.5333, 54.4333) ->> 'outcome' <> 'to_check' or pg_temp.s97_row(cf) -> 'lat' <> 'null'::jsonb then raise exception 'FAIL RC52'; end if;
  v := pg_temp.s97_item(a1, cf, 'pin');
  v := jc_admin_place_check((v ->> 'place')::uuid, 'use_pin', (v ->> 'report')::uuid);
  if (v ->> 'lat')::float <> 24.5333 then raise exception 'FAIL RC52b %', v; end if;
  if not exists (select 1 from jsonb_array_elements(jc_facilities_list()) x where x ->> 'id' = cf::text and (x ->> 'lat')::float = 24.5333 and (x ->> 'lng')::float = 54.4333) then
    raise exception 'FAIL RC52c not in Bookings'; end if;
  k := k + 3;
  -- RC53 set a court's status by hand, one nobody has reported: each of the three; the resident sees it; refusals
  foreach s in array array['closed_now', 'unconfirmed', 'open'] loop
    v := jc_admin_court_status_set(ck, s);
    if v ->> 'status' <> s or pg_temp.s97_row(ck) ->> 'status' <> s then raise exception 'FAIL RC53 %: %', s, v; end if;
    k := k + 1;
  end loop;
  if v ->> 'checked' is null then raise exception 'FAIL RC53b set Open = checked now'; end if;
  foreach s in array array[format('select jc_admin_court_status_set(%L, ''coming'')|BAD_FIELDS/status', ck), format('select jc_admin_court_status_set(%L, null)|BAD_FIELDS/status', ck),
      format('select jc_admin_court_status_set(%L, ''open'')|NOT_FOUND', cd), format('select jc_admin_court_status_set(%L, ''open'')|NOT_FOUND', cx)] loop
    if pg_temp.s97_err(split_part(s, '|', 1)) is distinct from split_part(s, '|', 2) then raise exception 'FAIL RC53c %', s; end if;
  end loop;
  k := k + 2;
  -- RC54 a report from before an admin's change no longer counts
  perform pg_temp.s97_court(r1, ck, 'temp_closed'); perform pg_temp.s97_as(a1);
  perform jc_admin_court_status_set(ck, 'closed_now'); perform jc_admin_court_status_set(ck, 'open');
  if pg_temp.s97_court(r2, ck, 'temp_closed') <> 'counted/open' then raise exception 'FAIL RC54'; end if;
  k := k + 1;
  -- RC55 6 months: an Open court checked 7 months ago is in the list; one 5 months ago, one never checked and one only reported
  -- are not; no status changes; "still open" takes it off the list
  perform pg_temp.s97_as(a1);
  perform jc_admin_court_status_set(c5, 'open'); perform jc_admin_court_status_set(c7, 'open');
  perform pg_temp.s97_pg(format($q$update jc_places set status_at = now() - interval '8 months', checked_at = now() - case when facility_id = %L then interval '7 months' else interval '5 months' end
                                    where facility_id in (%L, %L)$q$, c7, c5, c7));
  perform pg_temp.s97_court(r1, cn, 'details');
  perform pg_temp.s97_pg(format($q$update jc_places set status_at = now() - interval '8 months' where facility_id = %L$q$, cn));
  perform pg_temp.s97_as(a1);
  v := jc_admin_places_list();
  if (select array_agg(x ->> 'court') from jsonb_array_elements(v -> 'places') x where x ->> 'court' is not null and v -> 'stale' ? (x ->> 'id'))
     is distinct from array[c7::text] then raise exception 'FAIL RC55 stale: %', v -> 'stale'; end if;
  if pg_temp.s97_row(c7) ->> 'status' <> 'open' or pg_temp.s97_row(c5) ->> 'status' <> 'open'
     or pg_temp.s97_row(c7) ->> 'checked' <> to_char((now() - interval '7 months') at time zone 'Asia/Dubai', 'YYYY-MM') then raise exception 'FAIL RC55b'; end if;
  perform jc_admin_places_still_open(array[(pg_temp.s97_row(c7) ->> 'id')::uuid]);
  if jc_admin_places_list() -> 'stale' ? (pg_temp.s97_row(c7) ->> 'id') then raise exception 'FAIL RC55c still open'; end if;
  k := k + 3;
  -- RC56 a court can't be edited or removed as a place
  execute 'reset role'; select id, updated_at into row_id, stamp from jc_places where facility_id = ct; execute 'set local role authenticated';
  if pg_temp.s97_err(format('select jc_admin_place_save(%L, ''{"group": "sport", "kind": "court", "name_en": "X (sample)"}'', %L)', row_id, stamp)) is distinct from 'NOT_FOUND'
     or pg_temp.s97_err(format('select jc_admin_place_remove(%L)', row_id)) is distinct from 'NOT_FOUND' then raise exception 'FAIL RC56'; end if;
  k := k + 2;
  -- RC57 refused roles: a resident, an Events-, Pets- and Bookings-only admin; another community's admin finds nothing
  perform pg_temp.s97_court(r1, ct, 'never');
  v := pg_temp.s97_item(a1, ct, 'never'); rep := (v ->> 'report')::uuid;
  foreach u in array array[r1, ea, pa, ba, a2] loop
    perform pg_temp.s97_as(u);
    foreach s in array array[format('select jc_admin_court_status_set(%L, ''open'')', ct), format('select jc_admin_place_check(%L, ''dismiss'', %L)', row_id, rep)] loop
      if pg_temp.s97_err(s) is distinct from (case when u = a2 then 'NOT_FOUND' else 'NOT_ADMIN' end) then raise exception 'FAIL RC57 % %', u, s; end if;
    end loop;
    if u <> a2 and pg_temp.s97_err('select jc_admin_places_list()') is distinct from 'NOT_ADMIN' then raise exception 'FAIL RC57b %', u; end if;
    k := k + 1;
  end loop;
  -- RC58 each write is one log line, naming the court and what was done (a pin taken over changes Bookings), never the home
  execute 'reset role';
  select count(*) into n from jc_admin_log where community_id = 'testville97' and action = 'court_status';
  select count(*) into i from jc_admin_log where community_id = 'testville97' and action = 'place_check' and target ? 'court';
  if n <> 7 or i <> 5 or exists (select 1 from jc_admin_log l, unnest(h) x where l.community_id = 'testville97' and l.action in ('court_status', 'place_check') and l.target::text like '%' || x::text || '%')
     or exists (select 1 from jc_admin_log where community_id = 'testville97' and action = 'place_check'
                 and (select array_agg(kk order by kk) from jsonb_object_keys(target) kk) not in (array['action', 'court'], array['place']))
     or (select array_agg(target ->> 'action') from jc_admin_log where community_id = 'testville97' and action = 'place_check' and target ->> 'court' = cf::text) is distinct from array['use_pin'] then raise exception 'FAIL RC58 log: % / %', n, i; end if;
  k := k + 1;
  -- RC59 a court deleted in Bookings takes its row and its reports with it
  delete from jc_facilities where id = cn;
  if exists (select 1 from jc_places where facility_id = cn) or exists (select 1 from jc_place_reports r where not exists (select 1 from jc_places x where x.id = r.place_id)) then
    raise exception 'FAIL RC59'; end if;
  k := k + 1;

  -- ================= row 6 and 15: nothing private leaks; hostile text is only text =================
  execute 'set local role authenticated';
  perform pg_temp.s97_as(r1);
  -- RC60 the same exact keys for a place and a court, reported or not, in the list and in a report's answer
  v := jc_places_list() || jsonb_build_array(jc_court_report(ct, 'open', null, null, null) -> 'place', jc_place_report(pl[1], 'open', null, null, null) -> 'place');
  if exists (select 1 from jsonb_array_elements(v) x where (select array_agg(kk order by kk) from jsonb_object_keys(x) kk) is distinct from
       array['again_on', 'checked', 'closed_count', 'closed_last', 'court', 'group', 'id', 'kind', 'lat', 'lng', 'name_ar', 'name_en', 'note_ar', 'note_en',
             'notopen_count', 'notopen_last', 'open_count', 'open_last', 'status']) then raise exception 'FAIL RC60 keys: %', v; end if;
  -- RC61 no home and no person in it
  foreach u in array h || array[a1, r1, r2, r3, r4] loop
    if v::text like '%' || u::text || '%' then raise exception 'FAIL RC61 leak %', u; end if;
  end loop;
  k := k + 2;
  -- RC62 signed out: refused by both; the helpers by a member too
  foreach s in array array['jc_place_courts(''testville97'')', 'jc_places_shown(''testville97'')', format('jc_court_row(%L, ''testville97'')', ct), format('jc_place_votes(%L, now())', pl[1]),
      format('jc_place_report_any(null, %L, ''open'', null, null, null)', ct)] loop
    if pg_temp.s97_err('select ' || s) not like 'permission denied%' then raise exception 'FAIL RC62 %', s; end if;
  end loop;
  execute 'set local role anon';
  if pg_temp.s97_err(format('select jc_court_report(%L, ''open'', null, null, null)', ct)) not like 'permission denied%'
     or pg_temp.s97_err(format('select jc_admin_court_status_set(%L, ''open'')', ct)) not like 'permission denied%' then raise exception 'FAIL RC62b anon'; end if;
  execute 'set local role authenticated';
  k := k + 2;
  -- RC63 a note with markup is kept word for word, for admins only
  perform pg_temp.s97_as(r2);
  if jc_court_report(ct, 'details', hostile, null, null)::text like '%onerror%' or jc_places_list()::text like '%onerror%' then raise exception 'FAIL RC63 residents see it'; end if;
  if pg_temp.s97_item(a1, ct, 'details') ->> 'note' <> hostile then raise exception 'FAIL RC63b %', pg_temp.s97_item(a1, ct, 'details'); end if;
  k := k + 2;

  execute 'reset role';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's97_cmp_reports: % checks passed', k;
end
$t$;
