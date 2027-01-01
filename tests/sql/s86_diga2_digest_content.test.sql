-- s86 — DIG-a2: what the digest says, for each reader, daily and weekly (contract docs/plans/DIG-a2-contract.md rows 1–11).
-- Migration: 20261229170000_diga2_digest_content.sql. Own communities (testville88*), never a real community. Nothing is sent.
--   testville88 + 88b: two full worlds, every item with its own marker word (rows 1–3, 7, 10, 11). MK… = a title somebody may see, PRV… = a private
--   field nobody may see. testville88c (Dubai), 88d (UTC+14), 88e (UTC-11): nothing in them but what one case puts there (rows 4, 5, 8, 9).
-- now() never moves inside the transaction, so stored times are moved instead. "Daily" = last daily email 1 day ago; "first" = none before.
-- A digest is always built with the database set to read only (s86_dig), and never seen by a role the app uses.
do $t$
declare
  a constant text := 'testville88'; b constant text := 'testville88b';
  mods constant jsonb := '{"events":{"enabled":true},"bookings":{"enabled":true},"pets":{"enabled":true},"marketplace":{"enabled":true},"borrow":{"enabled":true},"cats":{"enabled":true},"community":{"enabled":true}}';
  fns constant text[] := array['digest_event_opened', 'digest_home', 'digest_events', 'digest_bookings', 'digest_pets', 'digest_market', 'digest_borrow', 'digest_cats', 'digest_admins', 'digest_content'];
  all5 constant text := 'admin_full admin_left admin_pin admin_reports event_todo';
  r record; q record; v jsonb; w jsonb; e text; f text; c text; s text; u uuid; i2 uuid; ev uuid; ids uuid[]; tz9 text; h int; k int := 0; n int; web0 bigint;
begin
  -- ================= helpers. @name( = pg_temp.s86_name( =================
  foreach s in array array[
    -- the community the helpers work in, its day, its people and homes
    $f$create function @c() returns text language sql stable as $b$ select current_setting('s86.c') $b$ $f$,
    $f$create function @tz() returns text language sql stable as $b$ select tz from jc_communities where id = @c() $b$ $f$,
    $f$create function @day() returns date language sql stable as $b$ select (now() at time zone @tz())::date $b$ $f$,
    $f$create function @d(n int, t text default '00:00') returns timestamptz language sql stable as $b$ select ((@day() + n) + t::time) at time zone @tz() $b$ $f$,
    $f$create function @no() returns text language sql stable as $b$ select case right(@c(), 1) when '8' then '1' when 'b' then '2' when 'c' then '3' when 'd' then '4' else '5' end $b$ $f$,
    $f$create function @u(n int) returns uuid language sql stable as $b$ select ('00000000-0000-4000-8000-00000088' || @no() || lpad(n::text, 3, '0'))::uuid $b$ $f$,
    $f$create function @h(n int) returns uuid language sql stable as $b$ select ('00000000-0000-4000-9000-00000088' || @no() || lpad(n::text, 3, '0'))::uuid $b$ $f$,
    -- one item each, every typed or private field filled with a PRV word
    $f$create function @ev(p_title text, p_starts timestamptz, p_open boolean default true, p_opened timestamptz default null, p_in uuid default null, p_in_at timestamptz default now() - interval '20 days',
         p_entry text default 'in', p_changed timestamptz default null, p_cap int default null, p_soon boolean default false, p_ends timestamptz default null, p_status text default 'live', p_ar text default null)
       returns uuid language plpgsql as $b$ declare i uuid; begin
         insert into jc_events (community_id, slug, title_en, title_ar, description_en, description_ar, starts_at, ends_at, status, archived_at, signups_open, coming_soon, time_changed_at, signups_opened_at,
                                kind, venue_name_en, venue_name_ar, venue_lat, venue_lng, capacity, safety)
         values (@c(), 's' || substr(md5(random()::text), 1, 12), p_title, p_ar, 'PRVdesc', 'PRVdescar', p_starts, p_ends, p_status, case when p_status = 'archived' then now() end, p_open, p_soon, p_changed, p_opened,
                 'venue', 'PRVvenue', 'PRVvenuear', 24.518, 54.418, p_cap, '{"phone": "PRVphone", "meeting_en": "PRVmeet"}') returning id into i;
         if p_in is not null then insert into jc_event_entries (event_id, community_id, home_id, status, payload, note, org_note, created_at, updated_by)
                                  values (i, @c(), p_in, p_entry, '{"x": "PRVanswer"}', 'PRVnote', 'PRVorgnote', p_in_at, @u(4)); end if;
         return i; end $b$ $f$,
    $f$create function @bk(p_court text, p_home uuid, p_starts timestamptz, p_cancelled timestamptz default null, p_reason text default 'PRVreason', p_ar text default null)
       returns uuid language plpgsql as $b$ declare i uuid; begin
         insert into jc_facilities (community_id, kind, name_en, name_ar, location_note, lat, lng, status) values (@c(), 'tennis', p_court, p_ar, 'PRVcourtplace', 24.518, 54.418, 'published') returning id into i;
         insert into jc_bookings (community_id, facility_id, home_id, booked_by, starts_at, ends_at, status, cancelled_at, cancel_reason, created_at)
         values (@c(), i, p_home, @u(4), p_starts, p_starts + interval '1 minute', case when p_cancelled is null then 'booked' else 'cancelled' end, p_cancelled, case when p_cancelled is not null then p_reason end, now() - interval '20 days')
         returning id into i; return i; end $b$ $f$,
    $f$create function @pet(p_name text, p_home uuid, p_missing timestamptz default null, p_found timestamptz default null, p_seen timestamptz default null, p_by uuid default null, p_hidden boolean default false, p_gone boolean default false)
       returns uuid language plpgsql as $b$ declare i uuid; begin
         insert into jc_pets (community_id, kind, home_id, species, name, description, breed, missing, missing_since, last_seen_note, found_at, status, archived_at, archived_how, created_by, prompts, good_to_know, personality)
         values (@c(), 'owned', p_home, 'dog', p_name, 'PRVpetdesc', 'PRVbreed', p_missing is not null, p_missing, case when p_missing is not null then 'PRVlastseen' end, p_found,
                 case when p_gone then 'archived' else 'active' end, case when p_gone then now() end, case when p_gone then 'household' end, @u(4),
                 '[{"k": "known_for", "t": "PRVprompt"}]', '{no_feed}', '{velcro}') returning id into i;
         if p_seen is not null then insert into jc_pet_sightings (community_id, pet_id, reporter, note, lat, lng, seen_at, hidden) values (@c(), i, p_by, 'PRVsight', 24.518, 54.418, p_seen, p_hidden); end if;
         return i; end $b$ $f$,
    -- a listing; its question falls due 15 days after p_made. For Borrow: p_until = "still lending" from then
    $f$create function @ls(p_title text, p_poster uuid, p_made timestamptz default now(), p_kind text default 'free', p_expires timestamptz default now() + interval '50 days', p_until timestamptz default now() + interval '90 days',
         p_state text default 'open', p_closed timestamptz default null, p_hidden boolean default false, p_seen timestamptz default null, p_paused text default null, p_again timestamptz default null)
       returns uuid language sql as $b$
         insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, description, contact, state, expires_at, lending_until, closed_at, created_at, hidden_at, hidden_reason, ended_seen_at, paused_at, paused_why, last_confirmed_at)
         values (gen_random_uuid(), @c(), p_poster, @h(9), p_kind, 'other', p_title, 'PRVlistdesc', case when p_state = 'open' then '+971500000088' end, p_state, case when p_kind <> 'borrow' then p_expires end,
                 case when p_kind = 'borrow' then p_until end, p_closed, p_made, case when p_hidden then now() end, case when p_hidden then 'other' end, p_seen, case when p_paused is not null then now() - interval '1 day' end, p_paused, p_again)
         returning id $b$ $f$,
    -- a loan of somebody's thing
    $f$create function @lo(p_item uuid, p_borrower uuid, p_state text, p_asked timestamptz default now() - interval '20 days', p_answered timestamptz default null, p_by date default null, p_seen timestamptz default null)
       returns uuid language sql as $b$
         insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, requested_at, decided_at, seen_at)
         values (gen_random_uuid(), p_item, @c(), p_borrower, @h(9), p_state, p_by, p_asked, p_answered, p_seen) returning id $b$ $f$,
    $f$create function @br(p_borrower uuid, p_state text, p_answered timestamptz default null, p_by date default null, p_seen timestamptz default null, p_title text default 'Tee', p_hidden boolean default false)
       returns uuid language sql as $b$ select @lo(@ls(p_title, @u(13), p_kind => 'borrow', p_hidden => p_hidden), p_borrower, p_state, p_answered => p_answered, p_by => p_by, p_seen => p_seen) $b$ $f$,
    $f$create function @pa(p_from uuid, p_to uuid, p_at timestamptz, p_closed timestamptz default null) returns uuid language sql as $b$
         insert into jc_parcel_alerts (community_id, from_home_id, to_home_id, sender, created_at, closed_at, whatsapp)
         values (@c(), p_from, p_to, @u(13), p_at, p_closed, case when p_closed is null then '+971500000088' end) returning id $b$ $f$,
    $f$create function @joins(p_user uuid, p_home uuid, p_at timestamptz, p_via text default 'invite') returns uuid language sql as $b$
         insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (p_user, @c(), p_home, p_via, p_at) returning user_id $b$ $f$,
    $f$create function @rep(p_by uuid, p_at timestamptz, p_state text default 'open', p_species text default 'cat') returns uuid language sql as $b$
         insert into jc_stray_reports (id, community_id, reporter, species, note, place, lat, lng, contact, state, closed_at, created_at)
         values (gen_random_uuid(), @c(), p_by, p_species, 'PRVrepnote', 'PRVrepplace', 24.518, 54.418, case when p_state = 'open' then '+971500000088' end, p_state, case when p_state <> 'open' then now() end, p_at) returning id $b$ $f$,
    $f$create function @cat(p_station uuid) returns uuid language sql as $b$
         insert into jc_cats (community_id, num, name, coat, story, old_id, station_id) select @c(), coalesce(max(num), 0) + 1, 'PRVcat', 'PRVcoat', 'PRVstory', 'PRVold', p_station from jc_cats where community_id = @c() returning id $b$ $f$,
    $f$create function @vet(p_cat uuid, p_due date, p_vaccine text default 'rabies', p_hidden boolean default false) returns uuid language sql as $b$
         with w as (insert into jc_cat_vet_visits (community_id, visited_on, clinic, done, vaccine, vaccine_name, next_due, invoice_no, note, logged_name, hidden_at)
                    values (@c(), @day() - 100, 'PRVclinic', '{vaccination}', p_vaccine, 'PRVvaccine', p_due, 'PRVinvoice', 'PRVvetnote', 'PRVvetname', case when p_hidden then now() end) returning id)
         insert into jc_cat_vet_cats (visit_id, cat_id) select id, p_cat from w returning visit_id $b$ $f$,
    $f$create function @st(n int) returns uuid language sql stable as $b$ select id from jc_cat_stations where community_id = @c() and num = n $b$ $f$,
    $f$create function @inc(p_by uuid, p_at timestamptz, p_hidden boolean default false) returns uuid language sql as $b$
         insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description, note, logged_at, logged_by, hidden_at)
         values (@c(), p_at, 24.518, 54.418, 'near_miss', 'PRVincident', 'PRVincnote', p_at, p_by, case when p_hidden then now() end) returning id $b$ $f$,
    $f$create function @nt(p_kind text, p_home uuid, p_at timestamptz, p_detail jsonb default '{"title": "PRVnotice"}', p_done timestamptz default null) returns bigint language sql as $b$
         insert into jc_admin_notices (community_id, kind, home_id, detail, created_at, resolved_at) values (@c(), p_kind, p_home, p_detail, p_at, p_done) returning id $b$ $f$,
    $f$create function @ask(p_by uuid, p_at timestamptz, p_used timestamptz default null, p_declined timestamptz default null) returns bigint language sql as $b$
         with i as (insert into jc_home_invites (community_id, home_id, token_hash, requested_by, created_at, used_at, declined_at) values (@c(), @h(9), gen_random_uuid()::text, p_by, p_at, p_used, p_declined) returning id)
         select @nt('over_cap', @h(9), p_at, jsonb_build_object('invite_id', id, 'name', 'PRVasker')) from i $b$ $f$,
    $f$create function @rl(p_at timestamptz, p_state text default 'open', p_done timestamptz default null) returns bigint language sql as $b$
         insert into jc_market_reports (listing_id, community_id, reporter, reporter_home, reason, note, created_at, resolved_at, resolution)
         values (@ls('PRVreported', @u(14), p_state => p_state, p_closed => case when p_state <> 'open' then now() end), @c(), @u(18), @h(5), 'other', 'PRVreportnote', p_at, p_done, case when p_done is not null then 'dismissed' end) returning id $b$ $f$,
    -- the digest, in read-only mode. s86_dig builds it as it is; s86_as sets Daily or Weekly first
    $f$create function @dig(p_user uuid, p_last timestamptz) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         begin
           perform set_config('transaction_read_only', 'on', true);
           v := jc_private.digest_content(p_user, p_last);
           raise exception 'S86 BACK';
         exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
         return v; end $b$ $f$,
    $f$create function @as(p_user uuid, p_how text, p_last timestamptz) returns jsonb language plpgsql as $b$ begin
         update jc_digest_prefs set how = p_how where user_id = p_user;
         return @dig(p_user, p_last); end $b$ $f$,
    -- D = daily, F = first daily, W = weekly, X = daily with the last email 60 days ago, L = daily with the last email now
    $f$create function @m(p_user uuid, p_mode text) returns jsonb language sql as $b$
         select @as(p_user, case p_mode when 'W' then 'weekly' else 'daily' end,
                    case p_mode when 'D' then now() - interval '1 day' when 'X' then now() - interval '60 days' when 'L' then now() + interval '1 second' end) $b$ $f$,
    -- as text, days counted from today: 'events: event_mine Tee +1 23:59 · event_open … (+2) / pets: …'
    $f$create function @fmt(v jsonb) returns text language sql stable as $b$
         select coalesce(string_agg((x ->> 'key') || ': ' ||
                  (select string_agg(concat_ws(' ', l ->> 'kind', l ->> 'n', l ->> 'title_en', l ->> 'title_ar', l ->> 'species',
                            to_char((l ->> 'at')::timestamp::date - @day(), 'FMSG990') || to_char((l ->> 'at')::timestamp, ' HH24:MI'), 'by' || to_char((l ->> 'by')::date - @day(), 'FMSG990')), ' · ' order by i)
                     from jsonb_array_elements(x -> 'lines') with ordinality t(l, i))
                  || case when (x ->> 'more')::int is distinct from 0 then ' (+' || coalesce(x ->> 'more', '?') || ')' else '' end, ' / ' order by o), '')
           from jsonb_array_elements(v -> 'sections') with ordinality s(x, o) $b$ $f$,
    $f$create function @keys(v jsonb) returns text language sql immutable as $b$ select coalesce(string_agg(x ->> 'key', ' ' order by o), '') from jsonb_array_elements(v -> 'sections') with ordinality s(x, o) $b$ $f$,
    $f$create function @kinds(v jsonb, p_key text) returns text language sql immutable as $b$
         select coalesce(string_agg(l ->> 'kind', ' ' order by l ->> 'kind'), '') from jsonb_array_elements(v -> 'sections') x, jsonb_array_elements(x -> 'lines') l where x ->> 'key' = p_key $b$ $f$,
    -- the marker words in a digest, and its numbers
    $f$create function @mk(v jsonb) returns text language sql immutable as $b$ select coalesce(string_agg(distinct m[1], ' ' order by m[1]), '') from regexp_matches(v::text, 'MK[a-z0-9]+', 'g') m $b$ $f$,
    $f$create function @num(v jsonb) returns text language sql immutable as $b$
         select coalesce(string_agg((l ->> 'kind') || '=' || (l ->> 'n'), ' ' order by o, i), '') from jsonb_array_elements(v -> 'sections') with ordinality s(x, o), jsonb_array_elements(x -> 'lines') with ordinality t(l, i) where l ? 'n' $b$ $f$,
    $f$create function @app(p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
         execute 'set local role authenticated';
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    -- 20 people and 20 homes: 1 resident, 2 of another home, 3 no home, 4 just left home 1, 5 just joined it, 6 Cats volunteer on station 1, 7 Cats coordinator, 8 Events, 9 Bookings, 10 Marketplace and
    -- 11 Pets organizer, 12 community admin; the rest are neighbours. All with a confirmed digest
    $f$create function @people(p_c text, p_tz text, p_mods jsonb) returns void language plpgsql as $b$ begin
         perform set_config('s86.c', p_c, true);
         insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules, digest_on) values (p_c, 'PRVcommunity', 24.53, 54.43, p_tz, p_mods, true);
         insert into jc_villages (community_id, key, name_en) values (p_c, 'north', 'PRVvillage');
         insert into auth.users (id, email, created_at) select @u(i), 'PRVmail' || i || p_c || chr(64) || 's86.test', now() from generate_series(1, 20) i;
         insert into jc_accounts (user_id, community_id, display_name) select @u(i), p_c, 'PRVperson' || i from generate_series(1, 20) i;
         insert into jc_homes (id, community_id, village_key, home_type, building, number_raw, lat, lng, flags)
         select @h(i), p_c, 'north', case i when 2 then 'apartment' else 'villa' end, case i when 2 then 'PRVbuilding' end, 'PRV' || i, 24.518, 54.418, '{"pin_far": true}' from generate_series(1, 20) i;
         perform @joins(@u(1), @h(1), now() - interval '30 days', 'claim'), @joins(@u(2), @h(2), now() - interval '30 days', 'claim'), @joins(@u(13), @h(3), now() - interval '30 days', 'claim'),
                 @joins(@u(14), @h(4), now() - interval '30 days', 'claim'), @joins(@u(18), @h(5), now() - interval '30 days', 'claim');
         insert into jc_module_admins (user_id, community_id, scope, granted_at) select @u(x.i), p_c, x.s, now() - interval '30 days'
           from (values (6, 'cats_vol'), (7, 'cats'), (8, 'events'), (9, 'bookings'), (10, 'marketplace'), (11, 'pets'), (12, 'community')) x(i, s);
         insert into jc_cat_areas (community_id, name) values (p_c, 'PRVarea');
         insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark, access_notes) select p_c, i, (select id from jc_cat_areas where community_id = p_c), 24.518, 54.418, 'PRVlandmark', 'PRVaccess' from generate_series(1, 2) i;
         insert into jc_cat_station_people (station_id, user_id, role, assigned_at) values (@st(1), @u(6), 'feeder', now() - interval '20 days');
         insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp)
         select @u(i), p_c, 'weekly', case when i % 2 = 0 then 'ar' else 'en' end, md5(@u(i)::text), now(), jc_private.digest_fp(@u(i), (select email from auth.users where id = @u(i))) from generate_series(1, 20) i;
       end $b$ $f$,
    -- a full world. x ends every marker word: a or b. New = 2 hours ago, older = 3 days ago
    $f$create function @world(x text) returns void language plpgsql as $b$
       declare t0 timestamptz := now() - interval '2 hours'; t3 timestamptz := now() - interval '3 days'; h1 uuid := @h(1); i int; begin
         perform @joins(@u(5), h1, now() - interval '1 hour'), @joins(@u(15), h1, t0), @joins(@u(16), h1, t0), @joins(@u(17), h1, t3);
         perform @pa(@h(3), h1, t0), @pa(@h(4), h1, t0), @pa(@h(5), h1, t3), @pa(@h(3), @h(2), t0), @pa(h1, @h(3), t0);
         perform @ev('MKevchg' || x, @d(3, '12:00'), false, p_in => h1, p_changed => t0), @ev('MKevmine' || x, @d(1, '12:00'), false, p_in => h1, p_ar => 'MKevminear' || x), @ev('MKevfar' || x, @d(6), false, p_in => h1),
                 @ev('MKevopen' || x, @d(5), p_opened => t0), @ev('MKevold' || x, @d(5), p_opened => t3), @ev('MKevtwo' || x, @d(1, '13:00'), false, p_in => @h(2)), @ev('MKevwith' || x, @d(5), p_opened => t3, p_in => h1, p_entry => 'withdrawn'),
                 @ev('MKevdraft' || x, @d(5), p_opened => t0, p_status => 'draft'), @ev('MKevsoon' || x, @d(5), false, p_soon => true), @ev('MKevthree' || x, @d(1, '13:00'), false, p_in => @h(3), p_changed => t0);
         perform @bk('MKcourt' || x, h1, @d(1, '12:00'), p_ar => 'MKcourtar' || x), @bk('MKcourtoff' || x, h1, @d(2, '12:00'), t0), @bk('MKcourtfar' || x, h1, @d(5, '12:00')), @bk('MKcourttwo' || x, @h(2), @d(1, '12:00')),
                 @bk('MKcourtleft' || x, h1, @d(2, '12:00'), t0, 'Household left'), @bk('MKcourtself' || x, h1, @d(2, '12:00'), t0, null), @bk('MKcourtthree' || x, @h(3), @d(1, '12:00'), t0);
         perform @pet('MKpetseen' || x, h1, p_seen => t0, p_by => @u(13)), @pet('MKpetself' || x, h1, p_seen => t0, p_by => @u(1)), @pet('MKpetours' || x, h1, t0), @pet('MKpetnew' || x, @h(3), t0), @pet('MKpetlong' || x, @h(3), t3),
                 @pet('MKpetfound' || x, @h(3), p_found => t0), @pet('MKpetplain' || x, @h(3), p_seen => t0, p_by => @u(14)), @pet('MKpetgone' || x, @h(3), p_found => t0, p_gone => true);
         perform @ls('MKcheck' || x, @u(1), t0 - interval '15 days'), @ls('MKended' || x, @u(1), t3, p_expires => t0), @ls('MKchecktwo' || x, @u(2), t0 - interval '15 days'), @ls('MKhid' || x, @u(1), t0 - interval '15 days', p_hidden => true),
                 @ls('MKmarket' || x, @u(13)), @ls('MKendthree' || x, @u(13), t3, p_expires => t0);
         perform @lo(@ls('MKwant' || x, @u(1), p_kind => 'borrow'), @u(2), 'requested', t0), @ls('MKlend' || x, @u(1), p_kind => 'borrow', p_until => t0), @lo(@ls('MKwantthree' || x, @u(13), p_kind => 'borrow'), @u(14), 'requested', t0),
                 @br(@u(1), 'active', t3, @day() + 1, p_title => 'MKdue' || x), @br(@u(1), 'active', t3, @day() - 1, p_title => 'MKover' || x), @br(@u(1), 'declined', t0, p_title => 'MKno' || x), @br(@u(4), 'active', t3, @day() - 1, p_title => 'MKoverleft' || x),
                 @br(@u(14), 'active', t0, @day() + 1, p_title => 'MKduethree' || x);
         perform @rep(@u(13), t0) from generate_series(1, 3); perform @rep(@u(13), t3) from generate_series(1, 2); perform @rep(@u(6), t0); perform @rep(@u(13), t0, 'known'), @rep(@u(13), t0, 'open', 'dog');
         perform @vet(@cat(@st(1)), @day() + 1), @vet(@cat(@st(2)), @day() + 1); perform @vet(@cat(@st(1)), @day() + 6) from generate_series(1, 2); perform @vet(@cat(@st(2)), @day() + 6) from generate_series(1, 3);
         perform @vet(@cat(@st(g % 2 + 1)), @day() - 3) from generate_series(1, 4) g;
         perform @inc(@u(13), t0) from generate_series(1, 5); perform @inc(@u(13), t3) from generate_series(1, 3); perform @inc(@u(7), t0);
         perform @ask(@u(19), case when g <= 7 then t0 else t3 end) from generate_series(1, 12) g;
         perform @nt('event_ended', null, case when g <= 8 then t0 else t3 end, jsonb_build_object('event_id', g, 'title', 'PRVevent')) from generate_series(1, 13) g;
         perform @nt('autoclose_failed', null, t0, '{"event_id": 1}');                                      -- the same event: still one to close
         perform @rl(case when g <= 9 then t0 else t3 end) from generate_series(1, 14) g;
         perform @nt('pin_flag', @h(g), case when g <= 10 then t0 else t3 end) from generate_series(1, 15) g;
         perform @nt('departure', @h(g), case when g <= 11 then t0 else t3 end) from generate_series(1, 16) g;
         perform @nt('moderation_spike', null, t3);
       end $b$ $f$,
    -- row 2: every reader, every kind of digest, against the list of what they may see. The first difference, or null
    $f$create table @lists (n int, who text, d text, f text, w text, nd text, nf text, nw text) $f$,
    $f$create function @markers() returns text language plpgsql as $b$ declare x record; md text; v jsonb; want text; wantn text; s text; n int := 0; begin
         for x in select l.*, c.sfx, c.id from @lists l cross join (values ('testville88', 'a'), ('testville88b', 'b')) c(id, sfx) where c.sfx = 'a' or l.n = 12 order by c.sfx, l.n loop
           perform set_config('s86.c', x.id, true);
           foreach md in array array['D', 'F', 'W'] loop
             v := @m(@u(x.n), md); n := n + 1;
             select coalesce(string_agg('MK' || y || x.sfx, ' ' order by 'MK' || y || x.sfx), '') into want from regexp_split_to_table(case md when 'D' then x.d when 'F' then x.f else x.w end, ' ') y;
             wantn := case md when 'D' then x.nd when 'F' then x.nf else x.nw end;
             if @mk(v) is distinct from want then s := format('%s %s %s: shows "%s", may see "%s"', x.who, x.sfx, md, @mk(v), want); return s; end if;
             if @num(v) is distinct from wantn then return format('%s %s %s: counts "%s", should be "%s"', x.who, x.sfx, md, @num(v), wantn); end if;
             insert into @results values (x.id, x.n, md, v);
           end loop;
         end loop;
         if n is distinct from 39 then return n || ' results, not 39'; end if;
         return null; end $b$ $f$,
    $f$create table @results (gc text, gn int, md text, gv jsonb) $f$,
    -- the same with one guard taken out of a section; the section is put back
    $f$create function @broken(p_fn text, p_old text, p_new text) returns text language plpgsql as $b$ declare def text; s text; begin
         select pg_get_functiondef(p.oid) into def from pg_proc p where p.oid = to_regproc('jc_private.' || p_fn);
         if def is null or position(p_old in def) = 0 then return null; end if;
         begin
           execute replace(def, p_old, p_new); s := @markers(); raise exception 'S86 BACK';
         exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
         return s; end $b$ $f$
  ] loop
    execute replace(s, '@', 'pg_temp.s86_');
  end loop;

  select count(*) into web0 from net.http_request_queue;
  h := extract(hour from now() at time zone 'UTC')::int; n := 12 - h;                     -- noon there now: the phone's last check has quiet hours
  tz9 := case when n > 0 then 'Etc/GMT-' || n when n < 0 then 'Etc/GMT+' || (-n) else 'Etc/GMT' end;
  perform pg_temp.s86_people(x.id, x.z, mods) from (values (a, tz9), (b, tz9), ('testville88c', 'Asia/Dubai'), ('testville88d', 'Pacific/Kiritimati'), ('testville88e', 'Pacific/Pago_Pago')) x(id, z);

  -- ================= row 1: nothing can send, nobody can call it =================
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p where p.pronamespace = 'jc_private'::regnamespace and p.proname = any (fns)
     and p.prosrc ~* '\mnet\.|http|\mvault\.|\mcron\.|\mdblink|\mcopy\M|\mpg_notify\M|\mexecute\M|\minsert\M|\mupdate\M|\mdelete\M|\mauth\.uid\M|\mjc_me\M';
  if e is not null then raise exception 'FAIL E01 can reach the outside, write, or asks who is signed in: %', e; end if;
  if (select count(*) from pg_proc p where p.pronamespace = 'jc_private'::regnamespace and p.proname = any (fns)) is distinct from 10
     or (select count(*) from pg_proc p where p.pronamespace = 'jc_private'::regnamespace and p.proname = any (fns) and p.provolatile = 's') is distinct from 9 then raise exception 'FAIL E02 ten functions, nine of them read only'; end if;
  select string_agg(p.oid::regprocedure::text || ' ' || x.r, ', ') into e from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) x(r)
   where p.pronamespace = 'jc_private'::regnamespace and p.proname = any (fns) and has_function_privilege(x.r, p.oid, 'execute') is distinct from false;
  if e is not null then raise exception 'FAIL E03 callable by the API: %', e; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p join pg_namespace s0 on s0.oid = p.pronamespace
   where s0.nspname in ('public', 'jc_private') and not (p.proname = any (fns)) and p.prosrc ~ ('\m(' || array_to_string(case when p.proname in ('jc_digest_run_give' /* DIG-a4 */, 'digest_owner' /* DIG-b5, by hand only */) then array_remove(fns, 'digest_content') else fns end, '|') || ')\M');
  if e is not null then raise exception 'FAIL E04 called by: %', e; end if;
  if exists (select 1 from cron.job where (command ~* 'digest' or jobname ~* 'digest') and jobname not in ('jc-email-send', 'jc-digest-watch')) then raise exception 'FAIL E05 a scheduled job mentions the digest'; end if;
  k := k + 5;

  -- ================= rows 2, 3: the marker test =================
  -- every role the app has must be one of the readers: a role added later fails here until it has one
  select string_agg(m[1], ' ' order by m[1]) into e from pg_constraint c0, regexp_matches(pg_get_constraintdef(c0.oid), '''([a-z_]+)''', 'g') m where c0.conname = 'jc_module_admins_scope_check';
  perform set_config('s86.c', a, true);
  if e is distinct from (select string_agg(scope, ' ' order by scope) from jc_module_admins where community_id = a and user_id in (select pg_temp.s86_u(i) from generate_series(1, 12) i)) then
    raise exception 'FAIL E06 a role without a reader. The app has: %', e; end if;
  perform pg_temp.s86_world('a'); perform set_config('s86.c', b, true); perform pg_temp.s86_world('b');
  -- what each reader may see, written out. Everyone with Pets on sees the pets of other homes
  insert into s86_lists select x.n, x.who, x.d || p.d, x.f || p.f, x.w || p.f, x.nd, x.nf, x.nw
    from (values
      (1, 'resident', 'evchg evmine evminear evopen court courtar courtoff petseen check ended want lend due over no', 'evchg evmine evminear evopen evold court courtar courtoff petseen check ended want lend due over no',
          'evchg evmine evminear evfar evopen evold court courtar courtoff courtfar petseen check ended want lend due over no', 'parcel=2 home_member=3', 'parcel=3 home_member=4', 'parcel=3 home_member=4'),
      (2, 'other home', 'evopen evtwo courttwo petours checktwo', 'evopen evold evwith evtwo courttwo petours checktwo', 'evopen evold evwith evtwo courttwo petours checktwo', 'parcel=1', 'parcel=1', 'parcel=1'),
      (3, 'no home', 'petours', 'petours', 'petours', '', '', ''),
      (4, 'just left', 'petours overleft', 'petours overleft', 'petours overleft', '', '', ''),
      (5, 'just joined', 'evchg evmine evminear evopen court courtar petseen petself', 'evchg evmine evminear evopen evold court courtar petseen petself',
          'evchg evmine evminear evfar evopen evold court courtar courtfar petseen petself', 'parcel=2', 'parcel=3', 'parcel=3'),
      (6, 'Cats volunteer', 'petours', 'petours', 'petours', 'cat_report=3 cat_vet=1 cat_incident=6', 'cat_report=5 cat_vet=1 cat_vet_overdue=2 cat_incident=9', 'cat_report=6 cat_vet=3 cat_vet_overdue=2 cat_incident=9'),
      (7, 'Cats coordinator', 'petours', 'petours', 'petours', 'cat_report=4 cat_vet=2 cat_incident=5', 'cat_report=6 cat_vet=2 cat_vet_overdue=4 cat_incident=8', 'cat_report=6 cat_vet=7 cat_vet_overdue=4 cat_incident=8'),
      (8, 'Events organizer', 'petours', 'petours', 'petours', 'event_todo=8', 'event_todo=13', 'event_todo=13'),
      (9, 'Bookings organizer', 'petours', 'petours', 'petours', '', '', ''),
      (10, 'Marketplace organizer', 'petours', 'petours', 'petours', 'admin_reports=9', 'admin_reports=14', 'admin_reports=14'),
      (11, 'Pets organizer', 'petours', 'petours', 'petours', '', '', ''),
      (12, 'community admin', 'petours', 'petours', 'petours', 'cat_report=4 cat_vet=2 cat_incident=6 admin_full=7 event_todo=8 admin_reports=9 admin_pin=10 admin_left=11',
          'cat_report=6 cat_vet=2 cat_vet_overdue=4 cat_incident=9 admin_full=12 event_todo=13 admin_reports=14 admin_pin=15 admin_left=16',
          'cat_report=6 cat_vet=7 cat_vet_overdue=4 cat_incident=9 admin_full=12 event_todo=13 admin_reports=14 admin_pin=15 admin_left=16')) x(n, who, d, f, w, nd, nf, nw)
    cross join (values (' petnew petfound', ' petnew petlong petfound')) p(d, f);
  e := pg_temp.s86_markers();
  if e is not null then raise exception 'FAIL E07 %', e; end if;
  k := k + 2;
  -- the test itself works: without a home check, and without a community check, it finds a marker too many
  delete from s86_results;
  e := pg_temp.s86_broken('digest_bookings', 'm.home_id = b.home_id', 'true');
  if e is null or e !~ '^resident a D: shows .*MKcourttwoa' then raise exception 'FAIL E08 a section without its home check went unnoticed: %', e; end if;
  -- only the other test community leaks in: earlier test files leave pets behind, which would fill the five lines
  e := pg_temp.s86_broken('digest_pets', 'p.community_id = p_comm', 'p.community_id in (''testville88'', ''testville88b'')');
  if e is null or e !~ '^resident a D: shows .*MKpetnewb' then raise exception 'FAIL E09 a section without its community check went unnoticed: %', e; end if;
  e := pg_temp.s86_markers();
  if e is not null then raise exception 'FAIL E10 the section was not put back: %', e; end if;
  k := k + 3;
  if (select count(*) from s86_results where gv is not null) is distinct from 39 then raise exception 'FAIL E11 39 results'; end if;
  if exists (select 1 from s86_results where gv::text ~ 'PRV|97150|24\.51|54\.41|no_feed|velcro') then raise exception 'FAIL E12 a private field: %', (select gv from s86_results where gv::text ~ 'PRV|97150|24\.51|54\.41|no_feed|velcro' limit 1); end if;
  select string_agg(distinct x, ' ' order by x) into e from (select jsonb_object_keys(l) x from s86_results, jsonb_array_elements(gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l) z;
  if e is distinct from 'at by kind n ref species title_ar title_en' then raise exception 'FAIL E13 the keys of a line: %', e; end if;
  select string_agg(distinct x, ' ' order by x) into e from (select jsonb_object_keys(gv) x from s86_results union all select jsonb_object_keys(t) from s86_results, jsonb_array_elements(gv -> 'sections') t) z;
  if e is distinct from 'how key lang lines more sections' then raise exception 'FAIL E14 the keys around the lines: %', e; end if;
  -- every id is the link of a line, and that of the very thing the line is about
  if exists (select 1 from s86_results, jsonb_array_elements(gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l
              where l ? 'ref' and not exists (select 1 from jc_events y where y.id::text = l ->> 'ref' and y.title_en = l ->> 'title_en' and t ->> 'key' = 'events' and y.community_id = gc
                                   union all select 1 from jc_pets y where y.id::text = l ->> 'ref' and y.name = l ->> 'title_en' and t ->> 'key' = 'pets' and y.community_id = gc
                                   union all select 1 from jc_market_listings y where y.id::text = l ->> 'ref' and y.title = l ->> 'title_en' and t ->> 'key' in ('marketplace', 'borrow') and y.community_id = gc))
     or exists (select 1 from s86_results where (select count(*) from regexp_matches(gv::text, '[0-9a-f]{8}-[0-9a-f]{4}-', 'g'))
                  is distinct from (select count(*) from jsonb_array_elements(gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l where l ? 'ref')) then raise exception 'FAIL E15 an id that is not the link of its own line'; end if;
  if exists (select 1 from s86_results, jsonb_array_elements(gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l
              where (l ? 'ref') is distinct from (t ->> 'key' in ('events', 'pets', 'marketplace', 'borrow')) or (l ? 'n') is distinct from (t ->> 'key' in ('home', 'cats', 'admins'))
                 or (l ? 'n' and (select count(*) from jsonb_object_keys(l)) is distinct from 2)) then raise exception 'FAIL E16 a number line has only its number, a title line its link'; end if;
  if exists (select 1 from s86_results where gv ->> 'lang' is distinct from case when gn % 2 = 0 then 'ar' else 'en' end or gv ->> 'how' is distinct from case md when 'W' then 'weekly' else 'daily' end) then raise exception 'FAIL E17 the language and how often'; end if;
  -- a title is one typed title and nothing else, in either language
  select string_agg(distinct l::text, ', ') into e from s86_results, jsonb_array_elements(gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l
   where (l ? 'title_en' and (select count(*) from (select title_en from jc_events where community_id = gc union all select name from jc_pets where community_id = gc union all select title from jc_market_listings where community_id = gc
                                                    union all select name_en from jc_facilities where community_id = gc) y(title) where y.title = l ->> 'title_en' and y.title ~ '^MK[a-z]+$') is distinct from 1)
      or (l ? 'title_ar' and (select count(*) from (select title_ar from jc_events where community_id = gc union all select name_ar from jc_facilities where community_id = gc) y(title)
                               where y.title = l ->> 'title_ar' and y.title ~ '^MK[a-z]+$') is distinct from 1);
  if e is not null then raise exception 'FAIL E56 more than a title: %', e; end if;
  k := k + 8;

  -- ================= rows 4, 5, 9: one item at a time, just inside and just outside each limit =================
  -- d = daily (last email 1 day ago), f = first daily, w = weekly (whatever the last daily was), x = last daily 60 days ago (null: as f), # = any time
  -- each case runs in Dubai time, UTC+14 and UTC-11, and is taken back
  n := 0;
  if not exists (select 1 from jc_communities c0 where c0.id in ('testville88d', 'testville88e') and (now() at time zone c0.tz)::date is distinct from (now() at time zone 'UTC')::date) then
    raise exception 'FAIL E18 one of the two is always on another date than the server'; end if;
  for r in select row_number() over () as i, * from (values
    -- Your Home
    (1, $q$@pa(@h(3), @h(1), now() - interval '1 day')$q$, 'home: parcel 1', 'home: parcel 1', 'home: parcel 1', null),
    (1, $q$@pa(@h(3), @h(1), now() - interval '1 day 1 second')$q$, '', 'home: parcel 1', 'home: parcel 1', null),
    (1, $q$@pa(@h(3), @h(1), now() - interval '7 days' + interval '1 second')$q$, '', 'home: parcel 1', 'home: parcel 1', null),
    (1, $q$@pa(@h(3), @h(1), now() - interval '7 days')$q$, '', '', '', null),
    (1, $q$@pa(@h(3), @h(1), now(), now())$q$, '', '', '', null),
    (1, $q$@pa(@h(1), @h(3), now())$q$, '', '', '', null),
    (1, $q$@joins(@u(5), @h(1), now() - interval '1 day')$q$, 'home: home_member 1', 'home: home_member 1', 'home: home_member 1', null),
    (1, $q$@joins(@u(5), @h(1), now() - interval '1 day 1 second')$q$, '', 'home: home_member 1', 'home: home_member 1', null),
    (1, $q$@joins(@u(5), @h(1), @d(-7))$q$, '', 'home: home_member 1', 'home: home_member 1', null),
    (1, $q$@joins(@u(5), @h(1), @d(-7) - interval '1 second')$q$, '', '', '', null),
    (1, $q$@joins(@u(5), @h(1), now(), 'claim')$q$, '', '', '', null),
    (5, $q$@joins(@u(5), @h(1), now() - interval '1 hour')$q$, '', '', '', null),
    (1, $q$@joins(@u(5), @h(2), now())$q$, '', '', '', null),
    -- Events: changed
    (1, $q$@ev('Tee', @d(3, '12:00'), p_in => @h(1), p_changed => now() - interval '1 day')$q$, 'events: event_changed Tee +3 12:00', 'events: event_changed Tee +3 12:00', 'events: event_changed Tee +3 12:00', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_changed => now() - interval '1 day 1 second')$q$, '', 'events: event_changed Tee +9 12:00', 'events: event_changed Tee +9 12:00', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_changed => @d(-7))$q$, '', 'events: event_changed Tee +9 12:00', 'events: event_changed Tee +9 12:00', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_changed => @d(-7) - interval '1 second')$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(1, '12:00'), p_in => @h(1), p_changed => now())$q$, 'events: event_changed Tee +1 12:00', 'events: event_changed Tee +1 12:00', 'events: event_changed Tee +1 12:00', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_in_at => now() - interval '1 hour', p_changed => now() - interval '1 hour')$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_in_at => now() - interval '1 hour 1 second', p_changed => now() - interval '1 hour')$q$, 'events: event_changed Tee +9 12:00', 'events: event_changed Tee +9 12:00', 'events: event_changed Tee +9 12:00', null),
    (1, $q$@ev('Tee', @d(9, '12:00'), p_in => @h(1), p_entry => 'withdrawn', p_changed => now())$q$, '', '', '', null),
    (1, $q$@ev('Tee', null, p_in => @h(1), p_changed => now())$q$, 'events: event_changed Tee', 'events: event_changed Tee', 'events: event_changed Tee', null),
    (1, $q$@ev('Tee', now() - interval '3 hours', p_ends => now() - interval '1 second', p_in => @h(1), p_changed => now() - interval '4 hours')$q$, '', '', '', null),
    -- Events: you're signed up
    (1, $q$@ev('Tee', @d(1, '23:59'), p_in => @h(1))$q$, 'events: event_mine Tee +1 23:59', 'events: event_mine Tee +1 23:59', 'events: event_mine Tee +1 23:59', null),
    (1, $q$@ev('Tee', @d(2, '00:00'), p_in => @h(1))$q$, '', '', 'events: event_mine Tee +2 00:00', null),
    (1, $q$@ev('Tee', @d(7, '23:59'), p_in => @h(1))$q$, '', '', 'events: event_mine Tee +7 23:59', null),
    (1, $q$@ev('Tee', @d(8, '00:00'), p_in => @h(1))$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(0, '00:00'), p_ends => now() + interval '1 second', p_in => @h(1), p_ar => 'تي')$q$, 'events: event_mine Tee تي +0 00:00', 'events: event_mine Tee تي +0 00:00', 'events: event_mine Tee تي +0 00:00', null),
    (1, $q$@ev('Tee', @d(-1), p_ends => now() - interval '1 second', p_in => @h(1))$q$, '', '', '', null),
    (1, $q$@ev('Tee', now() - interval '6 hours 1 second', p_in => @h(1))$q$, '', '', '', null),
    (1, $q$@ev('Tee', null, p_in => @h(1))$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(1), false, p_in => @h(2))$q$, '', '', '', null),
    -- Events: sign-ups open
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now() - interval '1 day')$q$, 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', null),
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now() - interval '1 day 1 second')$q$, '', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', null),
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now() - interval '40 days')$q$, '', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', null),
    (1, $q$@ev('Tee', @d(20, '12:00'))$q$, '', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', ''),
    (1, $q$@ev('Tee', null, p_opened => now())$q$, 'events: event_open Tee', 'events: event_open Tee', 'events: event_open Tee', null),
    (1, $q$@ev('Tee', @d(20), false, p_opened => now())$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(20), false, p_opened => now(), p_soon => true)$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(20), p_opened => now(), p_status => 'draft')$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(20), p_opened => now(), p_status => 'archived')$q$, '', '', '', null),
    (1, $q$@ev('Tee', now() - interval '7 hours', p_opened => now())$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now(), p_cap => 1, p_in => @h(2))$q$, '', '', '', null),
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now(), p_cap => 2, p_in => @h(2))$q$, 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', null),
    (1, $q$@ev('Tee', @d(20, '12:00'), p_opened => now(), p_cap => 1, p_in => @h(2), p_entry => 'withdrawn')$q$, 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', 'events: event_open Tee +20 12:00', null),
    (1, $q$@ev('Tee', @d(20), p_opened => now(), p_in => @h(1), p_entry => 'withdrawn')$q$, '', '', '', null),
    (3, $q$@ev('Tee', @d(20), p_opened => now())$q$, '', '', '', null),
    -- Bookings
    (1, $q$@bk('Tee', @h(1), now() + interval '1 second')$q$, 'bookings: booking_mine Tee #', 'bookings: booking_mine Tee #', 'bookings: booking_mine Tee #', null),
    (1, $q$@bk('Tee', @h(1), now())$q$, '', '', '', null),
    (1, $q$@bk('Tee', @h(1), @d(1, '23:59'), p_ar => 'تي')$q$, 'bookings: booking_mine Tee تي +1 23:59', 'bookings: booking_mine Tee تي +1 23:59', 'bookings: booking_mine Tee تي +1 23:59', null),
    (1, $q$@bk('Tee', @h(1), @d(2, '00:00'))$q$, '', '', 'bookings: booking_mine Tee +2 00:00', null),
    (1, $q$@bk('Tee', @h(1), @d(7, '23:59'))$q$, '', '', 'bookings: booking_mine Tee +7 23:59', null),
    (1, $q$@bk('Tee', @h(1), @d(8, '00:00'))$q$, '', '', '', null),
    (1, $q$@bk('Tee', @h(1), @d(20, '12:00'), now() - interval '1 day')$q$, 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', null),
    (1, $q$@bk('Tee', @h(1), @d(20, '12:00'), now() - interval '1 day 1 second')$q$, '', 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', null),
    (1, $q$@bk('Tee', @h(1), @d(20, '12:00'), @d(-7))$q$, '', 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', null),
    (1, $q$@bk('Tee', @h(1), @d(20, '12:00'), @d(-7) - interval '1 second')$q$, '', '', '', null),
    (1, $q$@bk('Tee', @h(1), now() - interval '1 second', now() - interval '1 hour')$q$, '', '', '', null),
    (1, $q$@bk('Tee', @h(1), @d(20), now(), null)$q$, '', '', '', null),
    (1, $q$@bk('Tee', @h(1), @d(20), now(), 'Household left')$q$, '', '', '', null),
    (5, $q$@bk('Tee', @h(1), @d(20, '12:00'), now() - interval '1 hour'), @joins(@u(5), @h(1), now() - interval '1 hour')$q$, '', '', '', null),
    (5, $q$@bk('Tee', @h(1), @d(20, '12:00'), now() - interval '1 hour'), @joins(@u(5), @h(1), now() - interval '1 hour 1 second')$q$, 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', 'bookings: booking_cancelled Tee +20 12:00', null),
    -- Pets
    (1, $q$@pet('Tee', @h(1), p_seen => now() - interval '1 day', p_by => @u(2))$q$, 'pets: pet_seen Tee', 'pets: pet_seen Tee', 'pets: pet_seen Tee', null),
    (1, $q$@pet('Tee', @h(1), p_seen => now() - interval '1 day 1 second', p_by => @u(2))$q$, '', 'pets: pet_seen Tee', 'pets: pet_seen Tee', null),
    (1, $q$@pet('Tee', @h(1), p_seen => @d(-7), p_by => @u(2))$q$, '', 'pets: pet_seen Tee', 'pets: pet_seen Tee', null),
    (1, $q$@pet('Tee', @h(1), p_seen => @d(-7) - interval '1 second', p_by => @u(2))$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(1), p_seen => now(), p_by => @u(1))$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(1), p_seen => now(), p_by => @u(2), p_hidden => true)$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(1), p_seen => now(), p_by => null)$q$, 'pets: pet_seen Tee', 'pets: pet_seen Tee', 'pets: pet_seen Tee', null),   -- a deleted account's
    (1, $q$@pet('Tee', @h(1), now(), p_seen => now(), p_by => @u(2))$q$, 'pets: pet_seen Tee', 'pets: pet_seen Tee', 'pets: pet_seen Tee', null),   -- while missing too
    (1, $q$@pet('Tee', @h(2), p_seen => now(), p_by => @u(13))$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(1), now())$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(1), p_found => now())$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(2), now() - interval '1 day')$q$, 'pets: pet_missing Tee dog', 'pets: pet_missing Tee dog', 'pets: pet_missing Tee dog', null),
    (3, $q$@pet('Tee', @h(2), now() - interval '1 day 1 second')$q$, '', 'pets: pet_missing Tee dog', 'pets: pet_missing Tee dog', null),
    (1, $q$@pet('Tee', @h(2), now() - interval '40 days')$q$, '', 'pets: pet_missing Tee dog', 'pets: pet_missing Tee dog', null),
    (1, $q$@pet('Tee', @h(2), p_found => now() - interval '1 day')$q$, 'pets: pet_found Tee dog', 'pets: pet_found Tee dog', 'pets: pet_found Tee dog', null),
    (3, $q$@pet('Tee', @h(2), p_found => now() - interval '1 day 1 second')$q$, '', 'pets: pet_found Tee dog', 'pets: pet_found Tee dog', null),
    (1, $q$@pet('Tee', @h(2), p_found => @d(-7))$q$, '', 'pets: pet_found Tee dog', 'pets: pet_found Tee dog', null),
    (1, $q$@pet('Tee', @h(2), p_found => @d(-7) - interval '1 second')$q$, '', '', '', null),
    (1, $q$@pet('Tee', @h(2), p_found => now(), p_gone => true)$q$, '', '', '', null),
    -- Marketplace
    (1, $q$@ls('Tee', @u(1), now() - interval '16 days')$q$, 'marketplace: market_check Tee', 'marketplace: market_check Tee', 'marketplace: market_check Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '16 days 1 second')$q$, '', 'marketplace: market_check Tee', 'marketplace: market_check Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '15 days')$q$, 'marketplace: market_check Tee', 'marketplace: market_check Tee', 'marketplace: market_check Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '15 days' + interval '1 second')$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '40 days', p_expires => now() + interval '1 second')$q$, '', 'marketplace: market_check Tee', 'marketplace: market_check Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '40 days', p_again => now() - interval '15 days')$q$, 'marketplace: market_check Tee', 'marketplace: market_check Tee', 'marketplace: market_check Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '40 days', p_again => now() - interval '14 days')$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '16 days', p_hidden => true)$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '16 days', p_state => 'closed', p_closed => now())$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), p_expires => now())$q$, 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', null),
    (1, $q$@ls('Tee', @u(1), p_expires => now() - interval '1 day')$q$, 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', null),
    (1, $q$@ls('Tee', @u(1), p_expires => now() - interval '1 day 1 second')$q$, '', 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', null),
    (1, $q$@ls('Tee', @u(1), p_expires => now() - interval '20 days', p_state => 'expired', p_closed => now() - interval '19 days')$q$, '', 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', null),
    (1, $q$@ls('Tee', @u(1), now() - interval '40 days', p_expires => now())$q$, 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', 'marketplace: market_ended Tee', null),   -- ended: no longer asked
    (1, $q$@ls('Tee', @u(1), p_expires => now(), p_seen => now())$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), p_expires => now(), p_hidden => true)$q$, '', '', '', null),
    -- Borrow, the lender
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'requested', now() - interval '1 day')$q$, 'borrow: borrow_request Tee', 'borrow: borrow_request Tee', 'borrow: borrow_request Tee', null),
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'requested', now() - interval '1 day 1 second')$q$, '', 'borrow: borrow_request Tee', 'borrow: borrow_request Tee', null),
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'requested', now() - interval '3 days' + interval '1 second')$q$, '', 'borrow: borrow_request Tee', 'borrow: borrow_request Tee', null),
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'requested', now() - interval '3 days')$q$, '', '', '', null),
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow', p_hidden => true), @u(2), 'requested', now())$q$, '', '', '', null),
    (1, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'withdrawn', now())$q$, '', '', '', null),
    (2, $q$@lo(@ls('Tee', @u(1), p_kind => 'borrow'), @u(2), 'requested', now())$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now() - interval '1 day')$q$, 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now() - interval '1 day 1 second')$q$, '', 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now())$q$, 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now() + interval '1 second')$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now() - interval '40 days', p_paused => 'unconfirmed')$q$, '', 'borrow: borrow_check Tee', 'borrow: borrow_check Tee', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now(), p_paused => 'lender')$q$, '', '', '', null),
    (1, $q$@ls('Tee', @u(1), p_kind => 'borrow', p_until => now(), p_hidden => true)$q$, '', '', '', null),
    -- Borrow, the borrower
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() - 1)$q$, 'borrow: borrow_overdue Tee by-1', 'borrow: borrow_overdue Tee by-1', 'borrow: borrow_overdue Tee by-1', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() - 2)$q$, '', 'borrow: borrow_overdue Tee by-2', 'borrow: borrow_overdue Tee by-2', null),
    (1, $q$@br(@u(1), 'active', now() - interval '90 days', @day() - 70)$q$, '', 'borrow: borrow_overdue Tee by-70', 'borrow: borrow_overdue Tee by-70', ''),
    (1, $q$@br(@u(1), 'returned', now() - interval '20 days', @day() - 1)$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'returned', now() - interval '20 days', @day() + 1)$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day())$q$, 'borrow: borrow_due Tee by+0', 'borrow: borrow_due Tee by+0', 'borrow: borrow_due Tee by+0', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() + 1)$q$, 'borrow: borrow_due Tee by+1', 'borrow: borrow_due Tee by+1', 'borrow: borrow_due Tee by+1', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() + 2)$q$, '', '', 'borrow: borrow_due Tee by+2', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() + 7)$q$, '', '', 'borrow: borrow_due Tee by+7', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day() + 8)$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'active', now() - interval '20 days', @day(), p_hidden => true)$q$, '', '', '', null),
    (3, $q$@br(@u(3), 'active', now(), @day())$q$, 'borrow: borrow_due Tee by+0', 'borrow: borrow_due Tee by+0', 'borrow: borrow_due Tee by+0', null),      -- without a home: still has it
    (1, $q$@br(@u(1), 'active', now(), @day() + 1)$q$, 'borrow: borrow_due Tee by+1', 'borrow: borrow_due Tee by+1', 'borrow: borrow_due Tee by+1', null),   -- one line, not two
    (1, $q$@br(@u(1), 'active', now() - interval '1 day')$q$, 'borrow: borrow_accepted Tee', 'borrow: borrow_accepted Tee', 'borrow: borrow_accepted Tee', null),
    (1, $q$@br(@u(1), 'active', now() - interval '1 day 1 second')$q$, '', 'borrow: borrow_accepted Tee', 'borrow: borrow_accepted Tee', null),
    (1, $q$@br(@u(1), 'active', @d(-7))$q$, '', 'borrow: borrow_accepted Tee', 'borrow: borrow_accepted Tee', null),
    (1, $q$@br(@u(1), 'active', @d(-7) - interval '1 second')$q$, '', '', '', null),
    (3, $q$@br(@u(3), 'active', now())$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'declined', now() - interval '1 day')$q$, 'borrow: borrow_declined Tee', 'borrow: borrow_declined Tee', 'borrow: borrow_declined Tee', null),
    (1, $q$@br(@u(1), 'lent_elsewhere', now() - interval '1 day 1 second')$q$, '', 'borrow: borrow_declined Tee', 'borrow: borrow_declined Tee', null),
    (1, $q$@br(@u(1), 'declined', @d(-7) - interval '1 second')$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'declined', now(), p_seen => now())$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'declined', now(), p_hidden => true)$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'withdrawn', now())$q$, '', '', '', null),
    (1, $q$@br(@u(1), 'lapsed', now())$q$, '', '', '', null),
    -- Cats
    (6, $q$@rep(@u(1), now() - interval '1 day')$q$, 'cats: cat_report 1', 'cats: cat_report 1', 'cats: cat_report 1', null),
    (7, $q$@rep(@u(1), now() - interval '1 day 1 second')$q$, '', 'cats: cat_report 1', 'cats: cat_report 1', null),
    (6, $q$@rep(@u(1), now() - interval '40 days')$q$, '', 'cats: cat_report 1', 'cats: cat_report 1', null),
    (6, $q$@rep(@u(6), now())$q$, '', '', 'cats: cat_report 1', null),
    (6, $q$@rep(null, now())$q$, 'cats: cat_report 1', 'cats: cat_report 1', 'cats: cat_report 1', null),
    (7, $q$@rep(@u(1), now(), 'not_stray')$q$, '', '', '', null),
    (7, $q$@rep(@u(1), now(), 'open', 'dog')$q$, '', '', '', null),
    (1, $q$@rep(@u(2), now())$q$, '', '', '', null),
    (11, $q$@rep(@u(2), now())$q$, '', '', '', null),
    (7, $q$@vet(@cat(@st(2)), @day())$q$, 'cats: cat_vet 1', 'cats: cat_vet 1', 'cats: cat_vet 1', null),
    (6, $q$@vet(@cat(@st(1)), @day() + 1)$q$, 'cats: cat_vet 1', 'cats: cat_vet 1', 'cats: cat_vet 1', null),
    (7, $q$@vet(@cat(@st(2)), @day() + 2)$q$, '', '', 'cats: cat_vet 1', null),
    (6, $q$@vet(@cat(@st(1)), @day() + 7)$q$, '', '', 'cats: cat_vet 1', null),
    (7, $q$@vet(@cat(null), @day() + 8)$q$, '', '', '', null),
    (7, $q$@vet(@cat(null), @day() - 1)$q$, '', 'cats: cat_vet_overdue 1', 'cats: cat_vet_overdue 1', ''),
    (7, $q$@vet(@cat(null), @day() - 50)$q$, '', 'cats: cat_vet_overdue 1', 'cats: cat_vet_overdue 1', ''),
    (7, $q$@vet(@cat(null), @day(), p_hidden => true)$q$, '', '', '', null),
    (6, $q$@vet(@cat(@st(2)), @day()), @vet(@cat(null), @day() - 1)$q$, '', '', '', null),
    (7, $q$@vet(x.c, @day() + 1), @vet(x.c, @day() + 1, 'core'), @vet(x.c, @day() - 1, 'other') from (select @cat(null) as c offset 0) x$q$, 'cats: cat_vet 1', 'cats: cat_vet 1 · cat_vet_overdue 1', 'cats: cat_vet 1 · cat_vet_overdue 1', 'cats: cat_vet 1'),
    (6, $q$@inc(@u(1), now() - interval '1 day')$q$, 'cats: cat_incident 1', 'cats: cat_incident 1', 'cats: cat_incident 1', null),
    (7, $q$@inc(@u(1), now() - interval '1 day 1 second')$q$, '', 'cats: cat_incident 1', 'cats: cat_incident 1', null),
    (7, $q$@inc(@u(1), @d(-7))$q$, '', 'cats: cat_incident 1', 'cats: cat_incident 1', null),
    (7, $q$@inc(@u(1), @d(-7) - interval '1 second')$q$, '', '', '', null),
    (7, $q$@inc(@u(7), now()), @inc(@u(1), now(), true)$q$, '', '', '', null),
    -- Organizer Tools
    (12, $q$@ask(@u(3), now() - interval '1 day')$q$, 'admins: admin_full 1', 'admins: admin_full 1', 'admins: admin_full 1', null),
    (12, $q$@ask(@u(3), now() - interval '1 day 1 second')$q$, '', 'admins: admin_full 1', 'admins: admin_full 1', null),
    (12, $q$@ask(@u(3), now() - interval '40 days')$q$, '', 'admins: admin_full 1', 'admins: admin_full 1', null),
    (12, $q$@ask(@u(3), now(), p_used => now()), @ask(@u(3), now(), p_declined => now()), @ask(@u(12), now())$q$, '', '', '', null),
    (8, $q$@ask(@u(3), now())$q$, '', '', '', null),
    (8, $q$@nt('event_ended', null, now() - interval '1 day')$q$, 'admins: event_todo 1', 'admins: event_todo 1', 'admins: event_todo 1', null),
    (12, $q$@nt('autoclose_failed', null, now() - interval '1 day 1 second')$q$, '', 'admins: event_todo 1', 'admins: event_todo 1', null),
    (8, $q$@nt('event_ended', null, now(), '{"event_id": 1}'), @nt('autoclose_failed', null, now(), '{"event_id": 1}')$q$, 'admins: event_todo 1', 'admins: event_todo 1', 'admins: event_todo 1', null),
    (8, $q$@nt('event_ended', null, now(), p_done => now())$q$, '', '', '', null),
    (11, $q$@nt('event_ended', null, now())$q$, '', '', '', null),
    (10, $q$@rl(now() - interval '1 day')$q$, 'admins: admin_reports 1', 'admins: admin_reports 1', 'admins: admin_reports 1', null),
    (12, $q$@rl(now() - interval '1 day 1 second')$q$, '', 'admins: admin_reports 1', 'admins: admin_reports 1', null),
    (10, $q$@rl(now(), 'removed'), @rl(now(), p_done => now())$q$, '', '', '', null),
    (8, $q$@rl(now())$q$, '', '', '', null),
    (12, $q$@nt('pin_flag', @h(1), now() - interval '1 day')$q$, 'admins: admin_pin 1', 'admins: admin_pin 1', 'admins: admin_pin 1', null),
    (12, $q$@nt('pin_flag', @h(1), now() - interval '1 day 1 second')$q$, '', 'admins: admin_pin 1', 'admins: admin_pin 1', null),
    (12, $q$@nt('pin_flag', @h(1), now(), p_done => now())$q$, '', '', '', null),
    (12, $q$@nt('departure', @h(1), now() - interval '1 day')$q$, 'admins: admin_left 1', 'admins: admin_left 1', 'admins: admin_left 1', null),
    (12, $q$@nt('departure', @h(1), now() - interval '1 day 1 second')$q$, '', 'admins: admin_left 1', 'admins: admin_left 1', null),
    (12, $q$@nt('departure', @h(1), now(), p_done => now())$q$, '', '', '', null),
    (12, $q$@nt('moderation_spike', null, now() - interval '1 day')$q$, 'admins: admin_moderation 1', 'admins: admin_moderation 1', 'admins: admin_moderation 1', null),
    (12, $q$@nt('moderation_spike', null, now() - interval '1 day 1 second')$q$, '', 'admins: admin_moderation 1', 'admins: admin_moderation 1', null),
    (12, $q$@nt('moderation_spike', null, now(), p_done => now())$q$, '', '', '', null),
    (8, $q$@nt('pin_flag', @h(1), now()), @nt('departure', @h(1), now()), @nt('moderation_spike', null, now())$q$, '', '', '', null),
    (11, $q$@nt('moderation_spike', null, now())$q$, '', '', '', null)
  ) x(who, setup, d, f, w, x) loop
    foreach c in array array['testville88c', 'testville88d', 'testville88e'] loop
      perform set_config('s86.c', c, true); u := pg_temp.s86_u(r.who); e := null;
      begin
        execute 'select ' || replace(r.setup, '@', 'pg_temp.s86_');
        for q in select z.md, z.want, pg_temp.s86_m(u, z.md) as v from (values ('D', r.d), ('F', r.f), ('W', r.w), ('X', coalesce(r.x, r.f))) z(md, want) loop
          s := pg_temp.s86_fmt(q.v);
          if (case when q.want like '%#%' then s not like replace(q.want, '#', '%') else s is distinct from q.want end) or (q.want = '') is distinct from (q.v is null) then
            e := format('FAIL E19 %s, case %s: %s, %s says "%s", should be "%s"', c, r.i, r.setup, q.md, s, q.want); exit; end if;
        end loop;
        if e is null and pg_temp.s86_as(u, 'weekly', now()) is distinct from pg_temp.s86_as(u, 'weekly', null) then e := format('FAIL E20 case %s: a weekly depends on the last daily', r.i); end if;
        raise exception 'S86 BACK';
      exception when others then if sqlerrm is distinct from 'S86 BACK' then raise exception 'FAIL E21 case % %: %', r.i, r.setup, sqlerrm; end if; end;
      if e is not null then raise exception '%', e; end if;
      n := n + 5;
    end loop;
  end loop;
  if n is distinct from 2775 then raise exception 'FAIL E22 % digests built, not 185 cases x 3 places x 5', n; end if;
  k := k + n;

  -- a later moment: what waits is gone from the daily, and still in the weekly. Three days without an email: every loan that became overdue since
  perform set_config('s86.c', 'testville88c', true); u := pg_temp.s86_u(1);
  begin
    perform pg_temp.s86_pa(pg_temp.s86_h(3), pg_temp.s86_h(1), now()), pg_temp.s86_pet('Tee', pg_temp.s86_h(2), now()), pg_temp.s86_lo(pg_temp.s86_ls('Tee', u, p_kind => 'borrow'), pg_temp.s86_u(2), 'requested', now());
    e := pg_temp.s86_fmt(pg_temp.s86_m(u, 'D')) || ' | ' || pg_temp.s86_fmt(pg_temp.s86_m(u, 'L')) || ' | ' || pg_temp.s86_fmt(pg_temp.s86_m(u, 'W'));
    delete from jc_market_loans where community_id = pg_temp.s86_c(); delete from jc_parcel_alerts where community_id = pg_temp.s86_c(); delete from jc_pets where community_id = pg_temp.s86_c();
    perform pg_temp.s86_br(u, 'active', now() - interval '20 days', pg_temp.s86_day() - i, p_title => 'Day' || i) from generate_series(1, 4) i;
    f := pg_temp.s86_fmt(pg_temp.s86_as(u, 'daily', now() - interval '3 days'));
    raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from 'home: parcel 1 / pets: pet_missing Tee dog / borrow: borrow_request Tee |  | home: parcel 1 / pets: pet_missing Tee dog / borrow: borrow_request Tee' then raise exception 'FAIL E23 with a later moment: %', e; end if;
  if f is distinct from 'borrow: borrow_overdue Day1 by-1 · borrow_overdue Day2 by-2 · borrow_overdue Day3 by-3' then raise exception 'FAIL E24 after three days: %', f; end if;
  k := k + 2;

  -- what one line of the list above can't set up. Things left behind in another community: nothing. A stray: nothing
  begin
    perform set_config('s86.c', 'testville88d', true);
    perform pg_temp.s86_ls('Tee', u, now() - interval '40 days'), pg_temp.s86_ls('Tee', u, p_expires => now()), pg_temp.s86_ls('Tee', u, p_kind => 'borrow', p_until => now()),
            pg_temp.s86_lo(pg_temp.s86_ls('Tee', u, p_kind => 'borrow'), pg_temp.s86_u(2), 'requested', now()), pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() + 1), pg_temp.s86_br(u, 'declined', now());
    perform set_config('s86.c', 'testville88c', true);
    insert into jc_pets (community_id, kind, species, name, care_state, found_at) values ('testville88c', 'stray', 'cat', 'Tee', 'under_care', now());
    e := concat_ws(' | ', pg_temp.s86_fmt(pg_temp.s86_m(u, 'D')), pg_temp.s86_fmt(pg_temp.s86_m(u, 'F')), pg_temp.s86_fmt(pg_temp.s86_m(u, 'W')));
    -- organizers: one listing with two reports, one request with two notices, a pin put right, and somebody who asked and then deleted their account in the app
    perform pg_temp.s86_rl(now());
    insert into jc_market_reports (listing_id, community_id, reporter, reason) select listing_id, community_id, pg_temp.s86_u(2), 'other' from jc_market_reports where community_id = 'testville88c';
    perform pg_temp.s86_ask(pg_temp.s86_u(3), now());
    insert into jc_admin_notices (community_id, kind, detail) select community_id, kind, detail from jc_admin_notices where community_id = 'testville88c' and kind = 'over_cap';
    perform pg_temp.s86_nt('pin_flag', pg_temp.s86_h(1), now()); update jc_homes set flags = '{}' where jc_homes.id = pg_temp.s86_h(1);
    insert into auth.users (id, email, created_at) values (pg_temp.s86_u(21), 'gone@s86.test', now()); insert into jc_home_invites (community_id, home_id, token_hash, requested_by) values ('testville88c', pg_temp.s86_h(8), 's86-gone', pg_temp.s86_u(21));
    perform pg_temp.s86_nt('over_cap', pg_temp.s86_h(8), now(), jsonb_build_object('invite_id', (select i.id from jc_home_invites i where i.token_hash = 's86-gone')));
    f := pg_temp.s86_fmt(pg_temp.s86_m(pg_temp.s86_u(12), 'D'));
    raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from ' |  | ' then raise exception 'FAIL E54 from another community, or a stray: %', e; end if;
  if f is distinct from 'admins: admin_full 1 · admin_reports 1' then raise exception 'FAIL E55 counted once, and only what is still true: %', f; end if;
  k := k + 2;

  -- ================= row 8: five lines, then how many more =================
  foreach n in array array[5, 6, 12] loop
    e := null;
    begin
      ids := null;
      perform pg_temp.s86_ev('Tee', pg_temp.s86_d(1, '12:00'), p_in => pg_temp.s86_h(1)), pg_temp.s86_bk('Tee' || i, pg_temp.s86_h(1), pg_temp.s86_d(1, '12:00')), pg_temp.s86_pet('Tee', pg_temp.s86_h(2), now()),
              pg_temp.s86_ls('Tee', u, now() - interval '40 days' + i * interval '1 hour', p_again => now() - interval '15 days'),
              pg_temp.s86_ls('Tee', u, now() - i * interval '1 hour', p_kind => 'borrow', p_until => now()) from generate_series(1, n) i;   -- made at other times: an index mustn't sort them for us
      for q in select md, pg_temp.s86_m(u, md) as v from unnest(array['D', 'F', 'W']) md loop
        select string_agg((x ->> 'key') || jsonb_array_length(x -> 'lines') || '+' || (x ->> 'more'), ' ') into s from jsonb_array_elements(q.v -> 'sections') x;
        if s is distinct from replace('events5+N bookings5+N pets5+N marketplace5+N borrow5+N', 'N', (n - 5)::text) then e := format('FAIL E25 %s of each, %s: %s', n, q.md, s); end if;
        -- which five: all alike, so the five lowest ids, in that order, each time
        -- a booking has no link, so its court tells which one it is
        select string_agg(z.sec, ' ') into s from (
          select y.sec, (array_agg(y.what order by y.id))[1:5] as five from (
            select 'events' as sec, y0.id, y0.id::text as what from jc_events y0 where y0.community_id = pg_temp.s86_c()
            union all select 'bookings', y0.id, z0.name_en from jc_bookings y0 join jc_facilities z0 on z0.id = y0.facility_id where y0.community_id = pg_temp.s86_c()
            union all select 'pets', y0.id, y0.id::text from jc_pets y0 where y0.community_id = pg_temp.s86_c()
            union all select case y0.kind when 'borrow' then 'borrow' else 'marketplace' end, y0.id, y0.id::text from jc_market_listings y0 where y0.community_id = pg_temp.s86_c()) y group by y.sec) z
         where z.five is distinct from (select array_agg(coalesce(l ->> 'ref', l ->> 'title_en') order by o) from jsonb_array_elements(q.v -> 'sections') x, jsonb_array_elements(x -> 'lines') with ordinality t(l, o) where x ->> 'key' = z.sec);
        if s is not null then e := format('FAIL E26 which five of %s, %s: %s', n, q.md, s); end if;
        if q.v is distinct from pg_temp.s86_m(u, q.md) then e := 'FAIL E27 another five the second time'; end if;
      end loop;
      raise exception 'S86 BACK';
    exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
    if e is not null then raise exception '%', e; end if;
    k := k + 3;
  end loop;
  begin
    perform pg_temp.s86_pa(pg_temp.s86_h(i), pg_temp.s86_h(1), now()) from generate_series(3, 8) i;
    e := pg_temp.s86_fmt(pg_temp.s86_m(u, 'D'));
    perform pg_temp.s86_ask(pg_temp.s86_u(3), now()), pg_temp.s86_nt('event_ended', null, now()), pg_temp.s86_rl(now()), pg_temp.s86_nt('pin_flag', pg_temp.s86_h(1), now()), pg_temp.s86_nt('departure', pg_temp.s86_h(1), now()),
            pg_temp.s86_nt('moderation_spike', null, now());
    f := pg_temp.s86_fmt(pg_temp.s86_m(pg_temp.s86_u(12), 'D'));
    -- the order inside a section: as in the contract, then soonest first for dates ahead, newest first for the rest
    perform pg_temp.s86_ev('Aaa', pg_temp.s86_d(3), p_in => pg_temp.s86_h(1), p_changed => now()), pg_temp.s86_ev('Bbb', pg_temp.s86_d(2), p_in => pg_temp.s86_h(1), p_changed => now()), pg_temp.s86_ev('Ccc', pg_temp.s86_d(1), p_in => pg_temp.s86_h(1)),
            pg_temp.s86_ev('Ddd', null), pg_temp.s86_ev('Eee', pg_temp.s86_d(9)),
            pg_temp.s86_br(u, 'active', now(), p_title => 'Fff'), pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() + 2, p_title => 'Ggg'), pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() + 1, p_title => 'Hhh'),
            pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() - 2, p_title => 'Iii'), pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() - 1, p_title => 'Jjj'),
            pg_temp.s86_pet('Kkk', pg_temp.s86_h(2), p_found => now()), pg_temp.s86_pet('Lll', pg_temp.s86_h(2), now() - interval '2 hours'), pg_temp.s86_pet('Mmm', pg_temp.s86_h(2), now() - interval '1 hour'),
            pg_temp.s86_pet('Nnn', pg_temp.s86_h(1), p_seen => now() - interval '3 hours', p_by => pg_temp.s86_u(2)), pg_temp.s86_pet('Ooo', pg_temp.s86_h(1), p_seen => now() - interval '2 hours', p_by => pg_temp.s86_u(2));
    select string_agg(l ->> 'title_en', ' ' order by o, i) into s from jsonb_array_elements(pg_temp.s86_m(u, 'W') -> 'sections') with ordinality t(x, o), jsonb_array_elements(x -> 'lines') with ordinality y(l, i) where l ? 'title_en';
    raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from 'home: parcel 6' then raise exception 'FAIL E28 six parcels are one line: %', e; end if;
  if f is distinct from 'admins: admin_full 1 · event_todo 1 · admin_reports 1 · admin_pin 1 · admin_left 1 (+1)' then raise exception 'FAIL E29 six numbers: %', f; end if;
  if s is distinct from 'Bbb Aaa Ccc Eee Ddd Ooo Nnn Mmm Lll Kkk Jjj Iii Hhh Ggg Fff' then raise exception 'FAIL E30 the order: %', s; end if;
  k := k + 3;

  -- the order in the sections E30 leaves out: Bookings, Marketplace, and the lender's part of Borrow before the borrower's
  begin
    perform pg_temp.s86_bk('Up2', pg_temp.s86_h(1), pg_temp.s86_d(2)), pg_temp.s86_bk('Up1', pg_temp.s86_h(1), pg_temp.s86_d(1)), pg_temp.s86_bk('Off6', pg_temp.s86_h(1), pg_temp.s86_d(6), now()), pg_temp.s86_bk('Off5', pg_temp.s86_h(1), pg_temp.s86_d(5), now()),
            pg_temp.s86_ls('End2', u, p_expires => now() - interval '2 hours'), pg_temp.s86_ls('End1', u, p_expires => now() - interval '1 hour'), pg_temp.s86_ls('Ask2', u, now() - interval '17 days'), pg_temp.s86_ls('Ask1', u, now() - interval '16 days'),
            pg_temp.s86_br(u, 'active', now(), pg_temp.s86_day() - 1, p_title => 'Over'), pg_temp.s86_ls('Lend2', u, p_kind => 'borrow', p_until => now() - interval '2 hours'), pg_temp.s86_ls('Lend1', u, p_kind => 'borrow', p_until => now() - interval '1 hour'),
            pg_temp.s86_lo(pg_temp.s86_ls('Want2', u, p_kind => 'borrow'), pg_temp.s86_u(2), 'requested', now() - interval '2 hours'), pg_temp.s86_lo(pg_temp.s86_ls('Want1', u, p_kind => 'borrow'), pg_temp.s86_u(2), 'requested', now() - interval '1 hour');
    select string_agg(l ->> 'title_en', ' ' order by o, i) into e from jsonb_array_elements(pg_temp.s86_m(u, 'W') -> 'sections') with ordinality t(x, o), jsonb_array_elements(x -> 'lines') with ordinality y(l, i);
    raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from 'Off5 Off6 Up1 Up2 Ask1 Ask2 End1 End2 Want1 Want2 Lend1 Lend2 Over' then raise exception 'FAIL E57 the order in Bookings, Marketplace and Borrow: %', e; end if;
  -- a cancelled booking is never the one that is cut
  begin
    perform pg_temp.s86_bk('Up' || i, pg_temp.s86_h(1), pg_temp.s86_d(i)) from generate_series(1, 5) i; perform pg_temp.s86_bk('Off', pg_temp.s86_h(1), pg_temp.s86_d(20), now());
    v := pg_temp.s86_m(u, 'W') #> '{sections,0}'; raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  select string_agg(l ->> 'title_en', ' ' order by i) || ' +' || (v ->> 'more') into e from jsonb_array_elements(v -> 'lines') with ordinality y(l, i);
  if e is distinct from 'Off Up1 Up2 Up3 Up4 +1' then raise exception 'FAIL E58 five coming bookings and a cancelled one: %', e; end if;
  k := k + 2;

  -- ================= row 6: nothing to say, or nobody to say it to =================
  if pg_temp.s86_m(u, 'D') is not null or pg_temp.s86_m(u, 'F') is not null or pg_temp.s86_m(u, 'W') is not null then raise exception 'FAIL E31 nothing to say is null'; end if;
  k := k + 1;
  perform set_config('s86.c', a, true); u := pg_temp.s86_u(1);
  for r in select * from (values
    ('the switch', $q$update jc_communities set digest_on = false where id = @c()$q$), ('off', $q$delete from jc_digest_prefs where user_id = @u(1)$q$),
    ('waiting', $q$update jc_digest_prefs set confirmed_at = null, confirmed_fp = null where user_id = @u(1)$q$), ('bounced', $q$update jc_digest_prefs set paused = 'bounced' where user_id = @u(1)$q$),
    ('reported', $q$update jc_digest_prefs set paused = 'reported' where user_id = @u(1)$q$), ('address', $q$update auth.users set email = 'other' || chr(64) || 's86.test' where id = @u(1)$q$),
    ('left the community', $q$with x as (delete from jc_home_members where user_id = @u(1)) delete from jc_accounts where user_id = @u(1)$q$), ('all unticked', $q$update jc_digest_prefs set unticked = '{home,events,bookings,pets,marketplace,borrow}' where user_id = @u(1)$q$)) x(what, q) loop
    foreach s in array array['daily', 'weekly'] loop
      e := null;
      begin
        if pg_temp.s86_as(u, s, null) is null then e := 'had nothing to say before'; end if;
        execute replace(r.q, '@', 'pg_temp.s86_');
        if pg_temp.s86_dig(u, null) is not null then e := 'still says something'; end if;
        raise exception 'S86 BACK';
      exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
      if e is not null then raise exception 'FAIL E32 % (%): %', r.what, s, e; end if;
      k := k + 1;
    end loop;
  end loop;

  -- ================= row 7: a section switched off, a role ended, a home left =================
  if pg_temp.s86_keys(pg_temp.s86_m(u, 'W')) is distinct from 'home events bookings pets marketplace borrow' or pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(12), 'W')) is distinct from 'pets cats admins' then raise exception 'FAIL E33 the sections before'; end if;
  k := k + 1;
  for r in select * from (values
    -- unticked by the reader
    ($q$update jc_digest_prefs set unticked = '{events,borrow}' where user_id in (@u(1), @u(12))$q$, 'home bookings pets marketplace', 'pets cats admins', all5),
    ($q$update jc_digest_prefs set unticked = '{home,bookings,cats}' where user_id in (@u(1), @u(12))$q$, 'events pets marketplace borrow', 'pets admins', all5),
    ($q$update jc_digest_prefs set unticked = '{pets,marketplace,admins}' where user_id in (@u(1), @u(12))$q$, 'home events bookings borrow', 'cats', ''),
    -- off in the community
    ($q$@off('events')$q$, 'home bookings pets marketplace borrow', 'pets cats admins', 'admin_full admin_left admin_moderation admin_pin admin_reports'),
    ($q$@off('bookings')$q$, 'home events pets marketplace borrow', 'pets cats admins', all5),
    ($q$@off('pets')$q$, 'home events bookings marketplace borrow', 'cats admins', all5),
    ($q$@off('marketplace')$q$, 'home events bookings pets borrow', 'pets cats admins', all5),
    ($q$@off('borrow')$q$, 'home events bookings pets marketplace', 'pets cats admins', all5),
    ($q$@off('marketplace'), @off('borrow')$q$, 'home events bookings pets', 'pets cats admins', 'admin_full admin_left admin_moderation admin_pin event_todo'),
    ($q$@off('cats')$q$, 'home events bookings pets marketplace borrow', 'pets admins', all5),
    -- roles
    ($q$delete from jc_module_admins where user_id = @u(12)$q$, 'home events bookings pets marketplace borrow', 'pets', '')) x(q, home, admin, tools) loop
    e := null;
    begin
      execute $f$create function pg_temp.s86_off(p_key text) returns void language sql as $b$ update jc_communities set modules = jsonb_set(modules, array[p_key, 'enabled'], 'false') where id = pg_temp.s86_c() $b$ $f$;
      execute case when r.q like '@off%' then 'select ' else '' end || replace(r.q, '@', 'pg_temp.s86_');
      foreach s in array array['W', 'F'] loop
        v := pg_temp.s86_m(pg_temp.s86_u(12), s);
        if pg_temp.s86_keys(pg_temp.s86_m(u, s)) is distinct from r.home or pg_temp.s86_keys(v) is distinct from r.admin or pg_temp.s86_kinds(v, 'admins') is distinct from r.tools then
          e := format('%s | %s | %s', pg_temp.s86_keys(pg_temp.s86_m(u, s)), pg_temp.s86_keys(v), pg_temp.s86_kinds(v, 'admins')); end if;
      end loop;
      raise exception 'S86 BACK';
    exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
    if e is not null then raise exception 'FAIL E34 after %: %', r.q, e; end if;
    k := k + 1;
  end loop;
  -- The Community or its homes off: no parcels, the rest of Your Home stays
  foreach s in array array['{community,enabled}', '{community,homes}'] loop
    begin
      update jc_communities set modules = jsonb_set(modules, s::text[], 'false') where id = a;
      e := pg_temp.s86_num(pg_temp.s86_m(u, 'W')); raise exception 'S86 BACK';
    exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
    if e is distinct from 'home_member=4' then raise exception 'FAIL E35 % off: %', s, e; end if;
    k := k + 1;
  end loop;
  -- each role ended by name; the community role by code: current, then old, then unused for 60 days
  for r in select * from (values (6, 'pets cats'), (7, 'pets cats'), (8, 'pets admins'), (10, 'pets admins')) x(n, was) loop
    begin
      e := pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(r.n), 'W')); delete from jc_module_admins where user_id = pg_temp.s86_u(r.n);
      f := pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(r.n), 'W')); raise exception 'S86 BACK';
    exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
    if e is distinct from r.was or f is distinct from 'pets' then raise exception 'FAIL E36 role % ended: % then %', r.n, e, f; end if;
    k := k + 1;
  end loop;
  begin
    insert into jc_codes (community_id, scope, code_hash, version) values (a, 'community', 'x', 2);
    insert into jc_admin_grants (user_id, community_id, scope, code_version) values (pg_temp.s86_u(3), a, 'community', 2);
    e := pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(3), 'W')); update jc_codes set version = 3 where community_id = a;
    f := pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(3), 'W')); update jc_admin_grants set code_version = 3, last_used_at = now() - interval '61 days' where user_id = pg_temp.s86_u(3);
    s := pg_temp.s86_keys(pg_temp.s86_m(pg_temp.s86_u(3), 'W')); raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from 'pets cats admins' or f is distinct from 'pets' or s is distinct from 'pets' then raise exception 'FAIL E37 a code: % then % then %', e, f, s; end if;
  k := k + 1;
  -- a volunteer taken off the station: no vet dates, the rest stays
  begin
    delete from jc_cat_station_people where user_id = pg_temp.s86_u(6); e := pg_temp.s86_num(pg_temp.s86_m(pg_temp.s86_u(6), 'W')); raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from 'cat_report=6 cat_incident=9' then raise exception 'FAIL E38 off the station: %', e; end if;
  -- leaving home, through the app
  begin
    v := pg_temp.s86_app(u, 'jc_home_leave()'); w := pg_temp.s86_m(u, 'W'); raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if v ? 'raised' or pg_temp.s86_keys(w) !~ '^pets( marketplace)? borrow$' or pg_temp.s86_kinds(w, 'pets') is distinct from 'pet_found pet_missing pet_missing pet_missing' or pg_temp.s86_mk(w) !~ 'MKduea.*MKovera'
     or pg_temp.s86_mk(w) ~ 'petseen|MKev|MKcourt|MKnoa' then raise exception 'FAIL E39 left home: % %', v, pg_temp.s86_fmt(w); end if;
  k := k + 2;

  -- ================= row 10: it agrees with the app =================
  -- For You, for each reader. News lists every open event; nothing here is marked Seen
  ids := '{}';
  for n in 1..13 loop                                                                    -- 13 = the other community's admin
    perform set_config('s86.c', case n when 13 then b else a end, true);
    u := pg_temp.s86_u(least(n, 12)); ids := ids || u; w := pg_temp.s86_m(u, 'W'); v := pg_temp.s86_app(u, 'jc_home_for_me()');
    if v ? 'raised' or v -> 'failed' is distinct from '[]' then raise exception 'FAIL E40 For You: %', v; end if;
    select string_agg(x.kind || ' ' || x.ref, ', ' order by x.kind, x.ref) into e from (
      select l ->> 'kind' as kind, coalesce(l ->> 'ref', l ->> 'n') as ref from jsonb_array_elements(w -> 'sections') t, jsonb_array_elements(t -> 'lines') l
       where l ->> 'kind' in ('event_open', 'parcel', 'cat_report', 'market_check', 'market_ended', 'borrow_request', 'borrow_check')) x;
    select string_agg(x.kind || ' ' || x.ref, ', ' order by x.kind, x.ref) into f from (
      select 'event_open' as kind, y ->> 'ref' as ref from jsonb_array_elements(v -> 'news') y where y ->> 'kind' = 'event_open'
      union all select 'parcel', jsonb_array_length(v -> 'parcels')::text where jsonb_array_length(v -> 'parcels') > 0
      union all select 'cat_report', v -> 'cat_reports' ->> 'n' where (v -> 'cat_reports' ->> 'n')::int > 0
      union all select 'market_check', y ->> 'listing' from jsonb_array_elements(v #> '{market,sell,checkin}') y
      union all select 'market_ended', y ->> 'listing' from jsonb_array_elements(v #> '{market,sell,ended}') y
      union all select distinct 'borrow_request', y ->> 'listing' from jsonb_array_elements(v #> '{market,borrow,to_answer}') y
      union all select 'borrow_check', y ->> 'listing' from jsonb_array_elements(v #> '{market,borrow,still_lending}') y) x;
    if e is distinct from f then raise exception 'FAIL E41 reader %: the digest has %, For You has %', n, e, f; end if;
    if n = 1 and (select count(distinct split_part(x, ' ', 1)) from regexp_split_to_table(e, ', ') x) is distinct from 6 then raise exception 'FAIL E42 the resident has six of the seven to compare: %', e; end if;
    k := k + 1;
  end loop;
  if (select count(distinct x) from unnest(ids) x) is distinct from 13 then raise exception 'FAIL E41 % readers compared, not 13', cardinality(ids); end if;
  -- the phone's own last check, for every line the phone also tells. Everyone has every kind on and a device
  delete from jc_push_queue;
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select user_id, community_id, 'https://fcm.googleapis.com/fcm/send/s86-' || right(user_id::text, 6), repeat('Bx_-', 21) || 'Bx1', repeat('Ab-_', 5) || 'Zz', 'en' from jc_accounts where community_id in (a, b);
  insert into jc_push_prefs (user_id, kinds) select user_id, (select array_agg(kind order by sort) from jc_push_kinds) from jc_accounts where community_id in (a, b);
  foreach s in array array['D', 'F', 'W'] loop
    delete from jc_push_queue;
    for r in select x.gn as n, x.gc as c, l from s86_results x, jsonb_array_elements(x.gv -> 'sections') t, jsonb_array_elements(t -> 'lines') l where x.md = s loop
      perform set_config('s86.c', r.c, true); u := pg_temp.s86_u(r.n);
      f := case r.l ->> 'kind' when 'event_mine' then 'event_starting' when 'booking_mine' then 'booking_soon' when 'cat_vet' then 'cat_vet_due' else r.l ->> 'kind' end;
      -- not on the phone at all; only on the day and a week ahead (E45); for community admins only
      continue when f in ('cat_vet_overdue', 'cat_vet_due') or (f = 'admin_reports' and r.n is distinct from 12);
      i2 := case when f like 'borrow_%' and f not in ('borrow_request', 'borrow_check') then (select lo.id from jc_market_loans lo where lo.listing_id::text = r.l ->> 'ref' and lo.borrower = u)
                 when f like 'booking_%' then (select y.id from jc_bookings y join jc_facilities z on z.id = y.facility_id where z.name_en = r.l ->> 'title_en')
                 when f = 'parcel' then (select y.id from jc_parcel_alerts y join jc_home_members m on m.home_id = y.to_home_id and m.user_id = u order by y.created_at desc, y.id limit 1)
                 else (r.l ->> 'ref')::uuid end;
      insert into jc_push_queue (user_id, community_id, kind, ref, created_at, not_before, expires_at)
      values (u, r.c, f, coalesce(i2::text, ''), case s when 'D' then now() - interval '1 day' else now() - interval '7 days' end, now() - interval '1 minute', now() + interval '1 day');
    end loop;
    select count(*) into n from jc_push_queue;
    if n < 60 then raise exception 'FAIL E43 only % lines to check', n; end if;
    perform jc_push_claim(100);
    select string_agg(distinct kind || ' ' || user_id || ' ' || coalesce(error, 'not claimed'), ', ') into e from jc_push_queue where error is not null or claimed_at is null;
    if e is not null then raise exception 'FAIL E44 % the phone would no longer say: %', s, e; end if;
    k := k + 2;
  end loop;
  -- vet dates: the phone's day and week ahead, cat by cat; a date today counts in both
  perform set_config('s86.c', 'testville88c', true);
  begin
    perform pg_temp.s86_vet(pg_temp.s86_cat(pg_temp.s86_st(g % 2 + 1)), pg_temp.s86_day() + 7 * (g % 3 / 2)) from generate_series(1, 7) g;
    e := pg_temp.s86_num(pg_temp.s86_m(pg_temp.s86_u(6), 'W')) || ' ' || pg_temp.s86_num(pg_temp.s86_m(pg_temp.s86_u(7), 'W'));
    f := format('cat_vet=%s cat_vet=%s', (select count(distinct cat_id) from jc_private.push_vet_cats(pg_temp.s86_u(6), 'testville88c')), (select count(distinct cat_id) from jc_private.push_vet_cats(pg_temp.s86_u(7), 'testville88c')));
    raise exception 'S86 BACK';
  exception when others then if sqlerrm is distinct from 'S86 BACK' then raise; end if; end;
  if e is distinct from f or e is distinct from 'cat_vet=3 cat_vet=7' then raise exception 'FAIL E45 vet dates: % and %', e, f; end if;
  k := k + 1;

  -- ================= row 11: when sign-ups opened, through the organizer's own functions =================
  perform set_config('s86.c', b, true); u := pg_temp.s86_u(12);
  for r in select * from (values ('eventone'), ('eventtwo')) x(slug) loop
    v := pg_temp.s86_app(u, format('jc_admin_event_save(null, %L)', jsonb_build_object('slug', r.slug, 'title_en', r.slug, 'starts_at', pg_temp.s86_d(9), 'kind', 'venue', 'venue_name_en', 'Lawn', 'venue_lat', 24.5, 'venue_lng', 54.4)));
    if v ? 'raised' then raise exception 'FAIL E46 a new event: %', v; end if;
  end loop;
  select e0.id into ev from jc_events e0 where e0.community_id = b and e0.slug = 'eventone'; select e0.id into i2 from jc_events e0 where e0.community_id = b and e0.slug = 'eventtwo';
  update jc_events set created_at = now() - interval '30 days' where jc_events.id in (ev, i2);
  if ev is null or i2 is null or exists (select 1 from jc_events where jc_events.id in (ev, i2) and (signups_opened_at is not null or status is distinct from 'draft')) then raise exception 'FAIL E47 a draft has not opened'; end if;
  k := k + 1;
  -- each step: what the organizer does, and whether that is a new opening. In between the time is moved, so a new one shows
  for r in select row_number() over () as i, * from (values
    (1, 'jc_admin_event_publish(%L)', true), (1, 'jc_admin_event_signups(%L, false)', false), (1, 'jc_admin_event_signups(%L, true)', false), (1, 'jc_admin_event_signups(%L, true)', false),
    (1, 'jc_admin_event_save(%L, ''{"title_en": "Another title"}'')', false), (1, 'jc_admin_event_save(%L, jsonb_build_object(''starts_at'', now() + interval ''11 days''))', false),
    (1, 'jc_admin_event_announce(%L)', false), (1, 'jc_admin_event_signups(%L, true)', true),
    (2, 'jc_admin_event_announce(%L)', null), (2, 'jc_admin_event_save(%L, ''{"title_en": "Still soon"}'')', null), (2, 'jc_admin_event_signups(%L, true)', true)) x(e, q, opens) loop
    u := case r.e when 1 then ev else i2 end;
    v := pg_temp.s86_app(pg_temp.s86_u(12), format(r.q, u));
    if v ? 'raised' then raise exception 'FAIL E48 step %: %', r.i, v; end if;
    if v::text ~ 'signups_opened_at' then raise exception 'FAIL E49 the organizer sees it'; end if;
    if (select signups_opened_at from jc_events where jc_events.id = u) is distinct from (case when r.opens then now() when not r.opens then now() - interval '9 days' end) then raise exception 'FAIL E50 step % %: %', r.i, r.q, (select signups_opened_at from jc_events where jc_events.id = u); end if;
    if r.opens is not null then update jc_events set signups_opened_at = now() - interval '9 days' where jc_events.id = u; end if;
    k := k + 1;
  end loop;
  -- somebody signs up: nothing moves
  v := pg_temp.s86_app(pg_temp.s86_u(1), format('jc_event_signup(%L, ''{}'')', ev));
  if v ? 'raised' or (select signups_opened_at from jc_events where jc_events.id = ev) is distinct from now() - interval '9 days' then raise exception 'FAIL E51 a sign-up: % %', v, (select signups_opened_at from jc_events where jc_events.id = ev); end if;
  select string_agg(p.oid::regprocedure::text, ', ') into e from pg_proc p where p.prosrc ~ 'signups_opened_at' and p.pronamespace in ('public'::regnamespace, 'jc_private'::regnamespace) and not (p.proname = any (fns));
  if e is not null then raise exception 'FAIL E52 the new column is used by: %', e; end if;
  k := k + 2;

  -- ================= row 1 again: after all of this =================
  if (select count(*) from net.http_request_queue) is distinct from web0 then raise exception 'FAIL E53 a web call was queued'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's86_diga2_digest_content: % checks passed', k;
end
$t$;
