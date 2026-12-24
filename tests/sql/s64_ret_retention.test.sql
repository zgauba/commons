-- RET — retention jobs (contract docs/plans/RET-contract.md, rows 1–5 and 7). Migration 20261217150000_ret_retention.
-- RT01–RT07 row 1 (answers 29 / 31 days) · RT08–RT13 row 2 (reports at close) · RT14–RT20 row 3 (archived pets) ·
-- RT21–RT29 row 4 (logs 23 / 25 and 11 / 13 months) · RT30–RT38 row 5 (former volunteer) · RT39–RT44 row 7 (failure) · RT46–RT53 row 10 (organizer-log targets) · RT54 pets job failure.
-- Each fails on the code live before RET (no jc_private.records_retention, reports kept at close, archived pets kept,
-- names kept on account deletion, no 'former', no 'records_purge' job, target.user_id kept on account deletion).
-- Own community testville64: never a real one. now() is frozen inside the dry-run transaction, so ages are made by
-- writing timestamps in the past as postgres. Global jobs see real rows too: assertions are on this slice's rows only.

do $t$
declare
  h1 uuid := '00000000-0000-4000-8000-000000006401';  -- home 1 (signs up)
  h2 uuid := '00000000-0000-4000-8000-000000006402';  -- home 2 (signs up, reports)
  ad uuid := '00000000-0000-4000-8000-000000006403';  -- community admin (closes an event)
  rx uuid := '00000000-0000-4000-8000-000000006404';  -- sends a report, then deletes their account
  vv uuid := '00000000-0000-4000-8000-000000006405';  -- Cats volunteer who deletes their account
  vw uuid := '00000000-0000-4000-8000-000000006406';  -- Cats volunteer who keeps their account
  vo uuid := '00000000-0000-4000-8000-000000006407';  -- signed-in user with no account (orphan purge)
  vy uuid := '00000000-0000-4000-8000-000000006408';  -- no account, but only 10 days old (the orphan purge keeps them)
  vm uuid := '00000000-0000-4000-8000-000000006409';  -- member an admin removes with "delete account"
  v_h1 uuid; v_h2 uuid;
  e31 uuid; e29 uuid; elive uuid; ec1 uuid; ec2 uuid; ekeep uuid;
  en uuid; en_c1 uuid; en_c2 uuid; en_keep uuid; en_31 uuid;
  p31 uuid; p29 uuid; p31u uuid; pact uuid; v_sr uuid;
  v_area uuid; v_st uuid; v_cat uuid; i_vis uuid; i_sig uuid; i_vet uuid; i_inc uuid; i_w uuid; i_o uuid;
  l25 bigint; l23 bigint; lact bigint; n25 bigint; n23 bigint; nr13 bigint; nr11 bigint; nopen bigint;
  s13 bigint; s11 bigint; sb91 bigint; l_fail bigint; t_vv bigint; t_vo bigint; t_vw bigint; t_vy bigint; t_vm bigint; i_y uuid; i_m uuid; p_bad uuid;
  v jsonb; md5_before text; v_ok_before boolean; n int; k int := 0; e text;
begin
  execute $f$create function pg_temp.s64_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute 'grant execute on function pg_temp.s64_as(uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (h1, 'h1@s64.test'), (h2, 'h2@s64.test'), (ad, 'ad@s64.test'),
    (rx, 'rx@s64.test'), (vv, 'vv@s64.test'), (vw, 'vw@s64.test');
  insert into auth.users (id, email, created_at) values (vo, 'vo@s64.test', now() - interval '40 days'),
    (vy, 'vy@s64.test', now() - interval '10 days'), (vm, 'vm@s64.test', now());
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  values ('testville64', 'Testville 64', 24.53, 54.43, 'Asia/Dubai',
          '{"events": {"enabled": true}, "pets": {"enabled": true}, "cats": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville64', 'north', 'North');
  perform jc_code_set('testville64', 'join', 'S64-JOIN-CODE-01');
  perform jc_code_set('testville64', 'community', 'S64-COMMUNITY-01');
  execute 'set local role authenticated';
  perform pg_temp.s64_as(h1); perform jc_join('testville64', 'S64-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '641');
  perform pg_temp.s64_as(h2); perform jc_join('testville64', 'S64-JOIN-CODE-01'); perform jc_home_claim('north', 'villa', null, '642');
  perform pg_temp.s64_as(ad); perform jc_join('testville64', 'S64-JOIN-CODE-01'); perform jc_admin_unlock('S64-COMMUNITY-01');
  perform pg_temp.s64_as(rx); perform jc_join('testville64', 'S64-JOIN-CODE-01');
  perform pg_temp.s64_as(vv); perform jc_join('testville64', 'S64-JOIN-CODE-01');
  perform pg_temp.s64_as(vw); perform jc_join('testville64', 'S64-JOIN-CODE-01');
  perform pg_temp.s64_as(vm); perform jc_join('testville64', 'S64-JOIN-CODE-01');
  execute 'reset role';
  select home_id into v_h1 from jc_home_members where user_id = h1;
  select home_id into v_h2 from jc_home_members where user_id = h2;

  -- ========== RT01–RT07 row 1: answers and notes, 29 / 31 days after close ==========
  insert into jc_events (community_id, slug, title_en, status, archived_at)
    values ('testville64', 's64-closed-31', 'Closed 31', 'archived', now() - interval '31 days') returning id into e31;
  insert into jc_events (community_id, slug, title_en, status, archived_at)
    values ('testville64', 's64-closed-29', 'Closed 29', 'archived', now() - interval '29 days') returning id into e29;
  insert into jc_events (community_id, slug, title_en, status, signups_open)
    values ('testville64', 's64-live-old', 'Live old', 'live', true) returning id into elive;
  insert into jc_event_entries (event_id, community_id, home_id, status, payload, note, org_note, event_lat, event_lng,
                                archived_at, created_at)
  select ev, 'testville64', hm, 'in', '{"treats": "both"}', 'our note', 'organizer note', 24.531, 54.431,
         case when ev = elive then null else now() - interval '31 days' end, now() - interval '40 days'
    from unnest(array[e31, e29, elive]) ev cross join unnest(array[v_h1, v_h2]) hm;
  insert into jc_event_stats (event_id, community_id, snapshot, source)
    values (e31, 'testville64', '{"homes": 2, "by_village": {"north": 2}}', 'snapshot');
  select md5(snapshot::text) into md5_before from jc_event_stats where event_id = e31;

  n := jc_private.records_retention();

  -- RT01 the 31-day event's answers, notes and pins are cleared
  if exists (select 1 from jc_event_entries where event_id = e31
              and (payload <> '{}' or note is not null or org_note is not null or event_lat is not null or event_lng is not null)) then
    raise exception 'FAIL RT01 31-day answers kept'; end if;
  -- RT02 the rows themselves stay, with status, home, event and dates
  if (select count(*) from jc_event_entries where event_id = e31 and status = 'in' and home_id in (v_h1, v_h2)
        and created_at = now() - interval '40 days') <> 2 then raise exception 'FAIL RT02 31-day rows changed'; end if;
  -- RT03 the 29-day event keeps every answer
  if (select count(*) from jc_event_entries where event_id = e29 and payload = '{"treats": "both"}' and note = 'our note'
        and org_note = 'organizer note' and event_lat is not null) <> 2 then raise exception 'FAIL RT03 29-day answers cleared'; end if;
  -- RT04 negative control: a live event with 40-day-old sign-ups keeps every answer
  if (select count(*) from jc_event_entries where event_id = elive and payload = '{"treats": "both"}' and note = 'our note'
        and org_note = 'organizer note' and event_lat is not null) <> 2 then raise exception 'FAIL RT04 live answers cleared'; end if;
  -- RT05 the frozen totals are byte-identical
  if (select md5(snapshot::text) from jc_event_stats where event_id = e31) is distinct from md5_before then
    raise exception 'FAIL RT05 snapshot changed'; end if;
  -- RT06 the run is logged without an error, counting at least our 2 rows. Log rows are read with at = now(): the
  -- suite's own rows carry this transaction's start time, while a purge cron run committing meanwhile (03:20 UTC
  -- records_purge, 03:50 UTC pets_purge) carries its own, later one and would win "latest by at" (PTT).
  if not exists (select 1 from (select error, affected from jc_maintenance_log where job = 'records_purge' and at = now()
                                  order by id desc limit 1) l where l.error is null and l.affected >= 2 and l.affected = n) then
    raise exception 'FAIL RT06 log row: %', n; end if;
  -- RT07 a second run changes none of ours (idempotent)
  perform jc_private.records_retention();
  if (select count(*) from jc_event_entries where event_id in (e29, elive) and note = 'our note') <> 4 then
    raise exception 'FAIL RT07 second run'; end if;
  k := k + 7;

  -- ========== RT08–RT13 row 2: "out of treats" reports, deleted at close ==========
  insert into jc_events (community_id, slug, title_en, status, signups_open)
    values ('testville64', 's64-close-org', 'Close by organizer', 'live', true) returning id into ec1;
  insert into jc_events (community_id, slug, title_en, status, signups_open, starts_at, ends_at)
    values ('testville64', 's64-close-auto', 'Close automatically', 'live', true,
            now() - interval '26 hours', now() - interval '25 hours') returning id into ec2;
  insert into jc_events (community_id, slug, title_en, status, signups_open)
    values ('testville64', 's64-keep', 'Still live', 'live', true) returning id into ekeep;
  insert into jc_event_entries (event_id, community_id, home_id, status) values (ec1, 'testville64', v_h1, 'in')
    returning id into en_c1;
  insert into jc_event_entries (event_id, community_id, home_id, status) values (ec2, 'testville64', v_h1, 'in')
    returning id into en_c2;
  insert into jc_event_entries (event_id, community_id, home_id, status) values (ekeep, 'testville64', v_h1, 'in')
    returning id into en_keep;
  select id into en_31 from jc_event_entries where event_id = e31 and home_id = v_h1;
  insert into jc_entry_reports (entry_id, reporter, reporter_home) values
    (en_c1, h2, v_h2), (en_c2, h2, v_h2), (en_keep, h2, v_h2), (en_31, h2, v_h2);
  insert into jc_entry_reports (entry_id, reporter, reporter_home, cleared_at) values (en_keep, rx, v_h1, null);

  -- RT08 the organizer's close deletes the event's reports
  execute 'set local role authenticated';
  perform pg_temp.s64_as(ad);
  perform jc_event_close(ec1, 's64-close-org');
  execute 'reset role';
  if exists (select 1 from jc_entry_reports where entry_id = en_c1) then raise exception 'FAIL RT08 organizer close kept reports'; end if;
  if (select status from jc_events where id = ec1) <> 'archived' then raise exception 'FAIL RT08 not closed'; end if;
  -- RT09 the hourly autoclose (ended 25 h ago) deletes them too
  perform jc_private.events_autoclose();
  if (select status from jc_events where id = ec2) <> 'archived' then raise exception 'FAIL RT09 not autoclosed'; end if;
  if exists (select 1 from jc_entry_reports where entry_id = en_c2) then raise exception 'FAIL RT09 autoclose kept reports'; end if;
  -- RT10 negative control: reports on a still-live event stay
  if (select count(*) from jc_entry_reports where entry_id = en_keep) <> 2 then raise exception 'FAIL RT10 live reports deleted'; end if;
  -- RT11 a report already sitting on an archived event goes with the nightly run
  if not exists (select 1 from jc_entry_reports where entry_id = en_31) then raise exception 'FAIL RT11 setup'; end if;
  perform jc_private.records_retention();
  if exists (select 1 from jc_entry_reports where entry_id = en_31) then raise exception 'FAIL RT11 catch-up kept report'; end if;
  if (select count(*) from jc_entry_reports where entry_id = en_keep) <> 2 then raise exception 'FAIL RT11 live reports deleted'; end if;
  -- RT12 closing froze the totals first (a snapshot row exists for both closes)
  if (select count(*) from jc_event_stats where event_id in (ec1, ec2) and source = 'snapshot') <> 2 then
    raise exception 'FAIL RT12 snapshots'; end if;
  -- RT13 regression: the sender deleting their account deletes their report on a live event
  insert into jc_admin_log (community_id, actor, action, target) values ('testville64', rx, 's64_by_rx', '{}')
    returning id into lact;
  execute 'set local role authenticated';
  perform pg_temp.s64_as(rx);
  perform jc_account_delete('DELETE');
  execute 'reset role';
  if exists (select 1 from jc_entry_reports where reporter = rx) or (select count(*) from jc_entry_reports where entry_id = en_keep) <> 1 then
    raise exception 'FAIL RT13 sender deletion'; end if;
  k := k + 6;

  -- ========== RT14–RT20 row 3: archived pets, 29 / 31 days ==========
  insert into jc_pets (community_id, kind, home_id, species, name, status, archived_at, archived_how)
    values ('testville64', 'owned', v_h1, 'cat', 'S64 gone', 'archived', now() - interval '31 days', 'household') returning id into p31;
  insert into jc_pets (community_id, kind, home_id, species, name, status, archived_at, archived_how)
    values ('testville64', 'owned', v_h1, 'dog', 'S64 recent', 'archived', now() - interval '29 days', 'household') returning id into p29;
  insert into jc_pets (community_id, kind, home_id, species, name, status, archived_at, archived_how)
    values ('testville64', 'owned', v_h2, 'cat', 'S64 waits', 'archived', now() - interval '31 days', 'household') returning id into p31u;
  insert into jc_pets (community_id, kind, home_id, species, name, created_at)
    values ('testville64', 'owned', v_h2, 'dog', 'S64 active', now() - interval '400 days') returning id into pact;
  insert into jc_pet_photos (path, community_id, pet_id, created_by, state, retired_at, purged_at) values
    ('testville64/pets/gone.jpg', 'testville64', p31, h1, 'retired', now() - interval '31 days', now() - interval '1 day'),
    ('testville64/pets/waits.jpg', 'testville64', p31u, h2, 'retired', now() - interval '1 day', null),
    ('testville64/pets/active.jpg', 'testville64', pact, h2, 'current', null, null);
  insert into jc_pet_sightings (community_id, pet_id, note, seen_at) values
    ('testville64', p31, 'seen', now() - interval '2 days'), ('testville64', p29, 'seen', now() - interval '2 days');
  insert into jc_pet_care_log (community_id, pet_id, kind, note) values
    ('testville64', p31, 'note', 'S64 care'), ('testville64', p29, 'note', 'S64 care');
  insert into jc_stray_reports (id, community_id, species, lat, lng, state, closed_at, pet_id)
    values (gen_random_uuid(), 'testville64', 'cat', 24.53, 54.43, 'added', now(), p31) returning id into v_sr;

  n := jc_pets_retention();
  -- RT14 the 31-day pet whose photos are purged is gone, with its photo rows, sightings and care log
  if exists (select 1 from jc_pets where id = p31) or exists (select 1 from jc_pet_photos where pet_id = p31)
     or exists (select 1 from jc_pet_sightings where pet_id = p31) or exists (select 1 from jc_pet_care_log where pet_id = p31) then
    raise exception 'FAIL RT14 31-day pet kept'; end if;
  -- RT15 the stray report that pointed at it stays, pet_id null
  if not exists (select 1 from jc_stray_reports where id = v_sr and pet_id is null) then raise exception 'FAIL RT15 report'; end if;
  -- RT16 the 29-day pet stays, with its sighting and care log
  if not exists (select 1 from jc_pets where id = p29) or not exists (select 1 from jc_pet_sightings where pet_id = p29)
     or not exists (select 1 from jc_pet_care_log where pet_id = p29) then raise exception 'FAIL RT16 29-day pet deleted'; end if;
  -- RT17 a 31-day pet with a photo row not yet purged waits
  if not exists (select 1 from jc_pets where id = p31u) or not exists (select 1 from jc_pet_photos where pet_id = p31u) then
    raise exception 'FAIL RT17 unpurged pet deleted'; end if;
  -- RT18 negative control: an active pet created 400 days ago stays, photo too
  if not exists (select 1 from jc_pets where id = pact and status = 'active')
     or not exists (select 1 from jc_pet_photos where pet_id = pact) then raise exception 'FAIL RT18 active pet'; end if;
  -- RT19 pets_purge counts the deleted pet (at least ours) and logs no error
  if n < 1 or not exists (select 1 from jc_maintenance_log where job = 'pets_purge' and affected = n and error is null) then
    raise exception 'FAIL RT19 pets_purge count %', n; end if;
  -- RT20 once its photo row is purged, the waiting pet goes on the next run
  update jc_pet_photos set purged_at = now() where pet_id = p31u;
  perform jc_pets_retention();
  if exists (select 1 from jc_pets where id = p31u) or exists (select 1 from jc_pet_photos where pet_id = p31u) then
    raise exception 'FAIL RT20 waiting pet kept'; end if;
  k := k + 7;

  -- ========== RT21–RT29 row 4: organizer log 23 / 25 months; notices and status changes 11 / 13 months ==========
  insert into jc_admin_log (community_id, action, target, at) values ('testville64', 's64_old', '{}', now() - interval '25 months')
    returning id into l25;
  insert into jc_admin_log (community_id, action, target, at) values ('testville64', 's64_old', '{}', now() - interval '23 months')
    returning id into l23;
  insert into jc_admin_notices (community_id, kind, home_id, detail, created_at, resolved_at)
    values ('testville64', 'departure', v_h1, '{}', now() - interval '14 months', now() - interval '13 months') returning id into nr13;
  insert into jc_admin_notices (community_id, kind, home_id, detail, created_at, resolved_at)
    values ('testville64', 'departure', v_h2, '{}', now() - interval '12 months', now() - interval '11 months') returning id into nr11;
  insert into jc_admin_notices (community_id, kind, home_id, detail, created_at)
    values ('testville64', 'pin_flag', v_h2, '{}', now() - interval '13 months') returning id into nopen;
  insert into jc_state_log (community_id, field, value, at) values ('testville64', 'signup', '"in"', now() - interval '13 months')
    returning id into s13;
  insert into jc_state_log (community_id, field, value, at) values ('testville64', 'signup', '"in"', now() - interval '11 months')
    returning id into s11;
  insert into jc_state_log (community_id, field, value, at) values ('testville64', 'booking', '"booked"', now() - interval '91 days')
    returning id into sb91;

  perform jc_private.records_retention();
  -- RT21 / RT22 organizer log: 25 months deleted, 23 months kept
  if exists (select 1 from jc_admin_log where id = l25) then raise exception 'FAIL RT21 25-month log kept'; end if;
  if not exists (select 1 from jc_admin_log where id = l23) then raise exception 'FAIL RT22 23-month log deleted'; end if;
  -- RT23 / RT24 resolved notices: 13 months deleted, 11 months kept
  if exists (select 1 from jc_admin_notices where id = nr13) then raise exception 'FAIL RT23 13-month notice kept'; end if;
  if not exists (select 1 from jc_admin_notices where id = nr11) then raise exception 'FAIL RT24 11-month notice deleted'; end if;
  -- RT25 an unresolved notice created 13 months ago stays
  if not exists (select 1 from jc_admin_notices where id = nopen) then raise exception 'FAIL RT25 open notice deleted'; end if;
  -- RT26 / RT27 status changes: 13 months deleted, 11 months kept
  if exists (select 1 from jc_state_log where id = s13) then raise exception 'FAIL RT26 13-month change kept'; end if;
  if not exists (select 1 from jc_state_log where id = s11) then raise exception 'FAIL RT27 11-month change deleted'; end if;
  -- RT28 regression: a 91-day booking change still goes with the courts job
  perform jc_courts_retention();
  if exists (select 1 from jc_state_log where id = sb91) then raise exception 'FAIL RT28 booking change kept'; end if;
  -- RT29 regression: the deleted account's organizer-log rows stay with actor null
  if not exists (select 1 from jc_admin_log where id = lact and actor is null) then raise exception 'FAIL RT29 actor'; end if;
  k := k + 9;

  -- ========== RT30–RT38 row 5: "Former volunteer" ==========
  insert into jc_cat_areas (community_id, name) values ('testville64', 'Shore') returning id into v_area;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark)
    values ('testville64', 1, v_area, 24.5, 54.4, 'Gate') returning id into v_st;
  insert into jc_cats (community_id, num, name) values ('testville64', 1, 'S64 Tom') returning id into v_cat;
  insert into jc_cat_visits (community_id, station_id, visited_on, food, water, cleaned, logged_by, logged_name)
    values ('testville64', v_st, current_date, true, true, false, vv, 'Vee') returning id into i_vis;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, station_id, logged_by, logged_name)
    values ('testville64', v_cat, now(), v_st, vv, 'Vee') returning id into i_sig;
  insert into jc_cat_vet_visits (community_id, visited_on, done, logged_by, logged_name)
    values ('testville64', current_date, '{checkup}', vv, 'Vee') returning id into i_vet;
  insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, logged_by)
    values ('testville64', now(), 24.5, 54.4, 'near_miss', 'S64 road', vv) returning id into i_inc;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, station_id, logged_by, logged_name)
    values ('testville64', v_cat, now(), v_st, vw, 'Dub') returning id into i_w;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, station_id, logged_by, logged_name)
    values ('testville64', v_cat, now(), v_st, vo, 'Oh') returning id into i_o;
  -- row 10 fixtures: organizer-log rows whose TARGET is vv / vo / vw (as a member removal writes them)
  insert into jc_admin_log (community_id, actor, action, target, at)
    values ('testville64', ad, 'member_remove', jsonb_build_object('user_id', vv, 'home', 'north 641'), now() - interval '2 days')
    returning id into t_vv;
  insert into jc_admin_log (community_id, actor, action, target, at)
    values ('testville64', ad, 'member_remove', jsonb_build_object('user_id', vo, 'home', 'north 642'), now() - interval '3 days')
    returning id into t_vo;
  insert into jc_admin_log (community_id, actor, action, target)
    values ('testville64', ad, 'grant', jsonb_build_object('user_id', vw, 'scope', 'cats_vol')) returning id into t_vw;
  insert into jc_admin_log (community_id, actor, action, target)
    values ('testville64', ad, 'grant', jsonb_build_object('user_id', vy, 'scope', 'cats_vol')) returning id into t_vy;
  insert into jc_admin_log (community_id, actor, action, target)
    values ('testville64', ad, 'grant', jsonb_build_object('user_id', vm, 'scope', 'cats_vol')) returning id into t_vm;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, station_id, logged_by, logged_name)
    values ('testville64', v_cat, now(), v_st, vy, 'Young') returning id into i_y;
  insert into jc_cat_sightings (community_id, cat_id, seen_at, station_id, logged_by, logged_name)
    values ('testville64', v_cat, now(), v_st, vm, 'Removed') returning id into i_m;
  -- before: names shown, nobody "former"
  if coalesce((jc_cat_log_json('sighting', i_sig, false, null) ->> 'former')::boolean, false)
     or jc_cat_log_json('sighting', i_sig, false, null) ->> 'by' <> 'Vee' then raise exception 'FAIL RT30 before'; end if;

  execute 'set local role authenticated';
  perform pg_temp.s64_as(vv);
  perform jc_account_delete('DELETE');
  execute 'reset role';
  -- RT31 all four rows stay
  if not exists (select 1 from jc_cat_visits where id = i_vis) or not exists (select 1 from jc_cat_sightings where id = i_sig)
     or not exists (select 1 from jc_cat_vet_visits where id = i_vet) or not exists (select 1 from jc_cat_incidents where id = i_inc) then
    raise exception 'FAIL RT31 rows deleted'; end if;
  -- RT32 the stored name is blanked on the three kinds that store one
  if exists (select 1 from jc_cat_visits where id = i_vis and logged_name is not null)
     or exists (select 1 from jc_cat_sightings where id = i_sig and logged_name is not null)
     or exists (select 1 from jc_cat_vet_visits where id = i_vet and logged_name is not null) then
    raise exception 'FAIL RT32 name kept'; end if;
  -- RT33–RT36 every kind reads by null, former true
  v := jc_cat_log_json('visit', i_vis, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT33 visit: %', v; end if;
  v := jc_cat_log_json('sighting', i_sig, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT34 sighting: %', v; end if;
  v := jc_cat_log_json('vet', i_vet, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT35 vet: %', v; end if;
  v := jc_cat_log_json('incident', i_inc, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT36 incident: %', v; end if;
  -- RT37 a volunteer who keeps their account keeps their name, former false
  v := jc_cat_log_json('sighting', i_w, true, null);
  if v ->> 'by' <> 'Dub' or (v ->> 'former')::boolean is not false then raise exception 'FAIL RT37 kept volunteer: %', v; end if;
  -- RT38 the orphan purge (no account, 40 days old, never signed in) blanks the name the same way
  perform jc_purge_orphan_users(30);
  if exists (select 1 from auth.users where id = vo) then raise exception 'FAIL RT38 orphan not purged'; end if;
  v := jc_cat_log_json('sighting', i_o, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT38 orphan: %', v; end if;
  k := k + 9;

  -- ========== RT46–RT49 row 10: the account's id leaves the organizer log where it is the target ==========
  -- RT46 app deletion: no user_id left, and the rest of the row (action, time, community, actor, other keys) stays
  if not exists (select 1 from jc_admin_log where id = t_vv and not (target ? 'user_id') and action = 'member_remove'
                  and community_id = 'testville64' and at = now() - interval '2 days' and actor = ad
                  and target ->> 'home' = 'north 641') then
    raise exception 'FAIL RT46 app deletion target: %', (select target from jc_admin_log where id = t_vv); end if;
  -- RT47 orphan purge: same
  if not exists (select 1 from jc_admin_log where id = t_vo and not (target ? 'user_id') and action = 'member_remove'
                  and at = now() - interval '3 days' and target ->> 'home' = 'north 642') then
    raise exception 'FAIL RT47 orphan purge target: %', (select target from jc_admin_log where id = t_vo); end if;
  -- RT48 negative control: a kept account's id stays
  if not exists (select 1 from jc_admin_log where id = t_vw and target ->> 'user_id' = vw::text) then
    raise exception 'FAIL RT48 kept account target removed'; end if;
  -- RT49 no organizer-log row anywhere still names a deleted account of this slice
  if exists (select 1 from jc_admin_log where target ->> 'user_id' in (vv::text, vo::text, rx::text)) then
    raise exception 'FAIL RT49 deleted id still in a target'; end if;
  -- RT50 negative control for the orphan purge: a 10-day-old user with no account stays, with name and target id
  if not exists (select 1 from auth.users where id = vy)
     or not exists (select 1 from jc_cat_sightings where id = i_y and logged_name = 'Young' and logged_by = vy)
     or not exists (select 1 from jc_admin_log where id = t_vy and target ->> 'user_id' = vy::text) then
    raise exception 'FAIL RT50 young orphan touched'; end if;
  -- RT51–RT53 an admin removing a member with "delete account": Cats name blanked, earlier target scrubbed, and the
  -- removal's own log row keeps its facts but never the deleted id
  execute 'set local role authenticated';
  perform pg_temp.s64_as(ad);
  perform jc_admin_member_remove(vm, true);
  execute 'reset role';
  if exists (select 1 from auth.users where id = vm) then raise exception 'FAIL RT51 account not deleted'; end if;
  v := jc_cat_log_json('sighting', i_m, true, null);
  if v ->> 'by' is not null or (v ->> 'former')::boolean is not true then raise exception 'FAIL RT51 removed member name: %', v; end if;
  if exists (select 1 from jc_admin_log where id = t_vm and target ? 'user_id') then raise exception 'FAIL RT52 earlier target kept'; end if;
  if not exists (select 1 from jc_admin_log where community_id = 'testville64' and action = 'member_remove' and actor = ad
                  and not (target ? 'user_id') and (target ->> 'account_deleted')::boolean) then
    raise exception 'FAIL RT53 member_remove row: %',
      (select array_agg(target) from jc_admin_log where community_id = 'testville64' and action = 'member_remove'); end if;
  k := k + 8;

  -- ========== RT39–RT44 row 7: a failing step is visible, never silent ==========
  select (jc_health('testville64') ->> 'maintenance_ok')::boolean into v_ok_before;
  execute $f$create function public.s64_boom() returns trigger language plpgsql as
    $b$ begin raise exception 'S64 BOOM'; end $b$$f$;
  -- the FIRST step (answers) fails: every later step must still run
  update jc_event_entries set note = 'again' where event_id = e31 and home_id = v_h1;
  execute 'create trigger s64_boom before update on public.jc_event_entries for each statement execute function public.s64_boom()';
  insert into jc_admin_log (community_id, action, target, at) values ('testville64', 's64_old', '{}', now() - interval '25 months')
    returning id into l_fail;
  insert into jc_admin_notices (community_id, kind, home_id, detail, created_at, resolved_at)
    values ('testville64', 'departure', v_h1, '{}', now() - interval '14 months', now() - interval '13 months') returning id into nr13;
  insert into jc_state_log (community_id, field, value, at) values ('testville64', 'signup', '"in"', now() - interval '13 months')
    returning id into s13;
  perform jc_private.records_retention();
  -- RT39 the later steps (organizer log, notices, status changes) completed in the same run
  if exists (select 1 from jc_admin_log where id = l_fail) or exists (select 1 from jc_admin_notices where id = nr13)
     or exists (select 1 from jc_state_log where id = s13) then raise exception 'FAIL RT39 later steps stopped'; end if;
  -- RT40 the failing step changed nothing of its own
  if not exists (select 1 from jc_event_entries where event_id = e31 and home_id = v_h1 and note = 'again') then
    raise exception 'FAIL RT40 failing step cleared'; end if;
  -- RT41 the run's log row carries the error
  select error into e from jc_maintenance_log where job = 'records_purge' and at = now() order by id desc limit 1;
  if e is null or e not like 'answers: %S64 BOOM%' then raise exception 'FAIL RT41 log error: %', e; end if;
  -- RT42 jc_maintenance_status and jc_health show it
  if jc_maintenance_status() -> 'records_purge' ->> 'error' is null or not (jc_maintenance_status() ? 'metrics') then
    raise exception 'FAIL RT42 status: %', jc_maintenance_status(); end if;
  if (jc_health('testville64') ->> 'maintenance_ok')::boolean is not false then raise exception 'FAIL RT43 health: %', jc_health('testville64'); end if;
  -- RT44 a clean run clears it again (later slices check jc_health)
  execute 'drop trigger s64_boom on public.jc_event_entries';
  perform jc_private.records_retention();
  if jc_maintenance_status() -> 'records_purge' ->> 'error' is not null
     or (jc_health('testville64') ->> 'maintenance_ok')::boolean is distinct from v_ok_before
     or exists (select 1 from jc_event_entries where event_id = e31 and note is not null) then raise exception 'FAIL RT44 clean run'; end if;
  -- RT54 the pet delete failing never undoes the pets job's other purges, and its error is on the pets_purge row
  insert into jc_pets (community_id, kind, home_id, species, name, status, archived_at, archived_how)
    values ('testville64', 'owned', v_h1, 'cat', 'S64 boom', 'archived', now() - interval '31 days', 'household') returning id into p_bad;
  insert into jc_pet_sightings (community_id, pet_id, note, seen_at, reporter) values ('testville64', pact, 'old', now() - interval '31 days', null);
  execute 'create trigger s64_boom before delete on public.jc_pet_care_log for each statement execute function public.s64_boom()';
  perform jc_pets_retention();
  if not exists (select 1 from jc_pets where id = p_bad) then raise exception 'FAIL RT54 pet deleted despite failure'; end if;
  if exists (select 1 from jc_pet_sightings where pet_id = pact and note = 'old') then raise exception 'FAIL RT54 sightings purge undone'; end if;
  select error into e from jc_maintenance_log where job = 'pets_purge' and at = now() order by id desc limit 1;
  if e is null or e not like 'pet_delete: %S64 BOOM%' then raise exception 'FAIL RT54 pets_purge error: %', e; end if;
  execute 'drop trigger s64_boom on public.jc_pet_care_log';
  execute 'drop function public.s64_boom()';
  perform jc_pets_retention();   -- a clean run clears App Health again (later slices check jc_health)
  if exists (select 1 from jc_pets where id = p_bad) then raise exception 'FAIL RT54 clean pets run'; end if;
  k := k + 7;

  -- the two new functions are callable by no API role
  if has_function_privilege('authenticated', 'jc_private.records_retention()', 'execute')
     or has_function_privilege('anon', 'jc_private.records_retention()', 'execute')
     or has_function_privilege('authenticated', 'jc_private.account_forget(uuid[])', 'execute')
     or has_function_privilege('service_role', 'jc_private.account_forget(uuid[])', 'execute') then
    raise exception 'FAIL RT45 grants'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's64_ret_retention: % checks passed', k;
end
$t$;
