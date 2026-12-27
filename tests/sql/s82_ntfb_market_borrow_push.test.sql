-- s82 — NTF-b: Marketplace and Borrow push kinds (contract docs/plans/NTF-b-contract.md rows 1–5, 7, 8).
--   privileges, job M80–M83 · row 1 M01–M19 · row 2 M20–M39 · row 3 M40–M49 · row 4 M50–M53 · row 5 M60–M62 · row 7 M70–M72 · row 8 M73–M75
-- Migration: 20261227120000_ntfb_market_borrow_push.sql. Own communities (testville82*), never a real community.
-- Row 8 for people who chose BEFORE the migration: probes/ntfb_prefs_before.sql + _after.sql.
-- Inside one transaction now() never moves: testville82 sits at 09:xx local (when return reminders go), testville82t at 10:xx,
-- testville82q at 23:xx (quiet hours), testville82b is another community, testville82o has both sections switched off.
-- Time passes by moving a listing's or a sent row's own times back.

do $t$
declare
  ln uuid := '00000000-0000-4000-8000-000000008201';  -- the lender / poster, home 1; everything on
  b1 uuid := '00000000-0000-4000-8000-000000008202';  -- home 2; everything on
  b2 uuid := '00000000-0000-4000-8000-000000008203';  -- home 3; everything on
  ko uuid := '00000000-0000-4000-8000-000000008204';  -- home 4; the eight off, Events on
  nd uuid := '00000000-0000-4000-8000-000000008205';  -- home 5; everything on, NO device
  hm uuid := '00000000-0000-4000-8000-000000008206';  -- lives in home 1 with the lender; everything on
  o1 uuid := '00000000-0000-4000-8000-000000008207';  -- testville82o
  q1 uuid := '00000000-0000-4000-8000-000000008208';  -- testville82q
  q2 uuid := '00000000-0000-4000-8000-000000008209';  -- testville82q
  t1 uuid := '00000000-0000-4000-8000-00000000820a';  -- testville82t
  x1 uuid := '00000000-0000-4000-8000-00000000820b';  -- testville82b
  eight text[] := array['market_check', 'market_ended', 'borrow_request', 'borrow_accepted', 'borrow_declined', 'borrow_due', 'borrow_overdue', 'borrow_check'];
  pk text := repeat('Bx_-', 21) || 'Bx1';
  au text := repeat('Ab-_', 5) || 'Zz';
  h int; off int; tz9 text; tz10 text; tzq text; day date; seven timestamptz;
  a uuid; b uuid; c uuid; d uuid; r1 uuid; r2 uuid; r3 uuid; r4 uuid;
  v jsonb; item jsonb; s text; msg text; k int := 0; i int; r record; t timestamptz;
begin
  execute $f$create function pg_temp.s82_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s82_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  -- run one statement as a person, through the app's own functions
  execute $f$create function pg_temp.s82_do(u uuid, q text) returns text language plpgsql as
    $b$ declare e text; begin
      perform pg_temp.s82_as(u); execute 'set local role authenticated';
      e := pg_temp.s82_err(q);
      execute 'reset role'; return e; end $b$$f$;
  execute $f$create function pg_temp.s82_who(p_kind text, p_ref uuid) returns uuid[] language sql as
    $b$ select coalesce(array_agg(user_id order by user_id), '{}') from jc_push_queue
         where kind = p_kind and ref = p_ref::text and sent_at is null $b$$f$;
  -- an open listing of p_who, posted p_age ago; borrow: asked again at p_until
  execute $f$create function pg_temp.s82_put(p_who uuid, p_kind text, p_age interval, p_until timestamptz default null) returns uuid language plpgsql as
    $b$ declare v uuid := gen_random_uuid(); begin
      insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, price_aed, contact, expires_at, lending_until, created_at)
      select v, m.community_id, p_who, m.home_id, p_kind, 'other', 'Drill ' || p_kind, case when p_kind = 'sale' then 73219 end, '+971509998877',
             case when p_kind <> 'borrow' then now() - p_age + interval '90 days' end,
             case when p_kind = 'borrow' then coalesce(p_until, now() + interval '3 months') end, now() - p_age
        from jc_home_members m where m.user_id = p_who;
      return v; end $b$$f$;
  -- an item of p_who out with p_to since p_since, due back on p_back
  execute $f$create function pg_temp.s82_out(p_who uuid, p_to uuid, p_since timestamptz, p_back date) returns uuid language plpgsql as
    $b$ declare v uuid := gen_random_uuid(); l uuid := pg_temp.s82_put(p_who, 'borrow', interval '20 days'); begin
      insert into jc_market_loans (id, listing_id, community_id, borrower, state, return_by, requested_at, decided_at)
      select v, l, community_id, p_to, 'active', p_back, p_since, p_since from jc_market_listings where id = l;
      return v; end $b$$f$;
  -- make a kind's unsent rows due, claim, say why one person's newest row was closed (null = handed to the sender)
  execute $f$create function pg_temp.s82_claim(p_user uuid, p_kind text, p_ref uuid) returns text language plpgsql as
    $b$ declare e text; begin
      update jc_push_queue set not_before = now() - interval '1 minute', claimed_at = null where kind = p_kind and ref = p_ref::text and sent_at is null;
      perform jc_push_claim(100);
      select coalesce(q.error, case when q.claimed_at = now() and q.sent_at is null then null else 'not_claimed' end) into e
        from jc_push_queue q where q.user_id = p_user and q.kind = p_kind and q.ref = p_ref::text order by q.id desc limit 1;
      if not found then return 'no_row'; end if;
      return e;
    end $b$$f$;

  execute 'grant execute on function pg_temp.s82_as(uuid), pg_temp.s82_err(text) to authenticated';

  -- ---------- clocks ----------
  h := extract(hour from now() at time zone 'UTC')::int;
  off := 9 - h; if off < -12 then off := off + 24; end if;
  tz9 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 10 - h; if off < -12 then off := off + 24; end if;
  tz10 := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  off := 23 - h; if off > 14 then off := off - 24; end if;
  tzq := case when off > 0 then 'Etc/GMT-' || off when off < 0 then 'Etc/GMT+' || (-off) else 'Etc/GMT' end;
  day := (now() at time zone tz9)::date;
  seven := (((now() at time zone tzq)::date + 1) + time '07:00') at time zone tzq;

  -- ---------- fixtures ----------
  insert into auth.users (id, email) select x, 'u' || substr(x::text, 33) || '@s82.test' from unnest(array[ln, b1, b2, ko, nd, hm, o1, q1, q2, t1, x1]) x;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
  select c1, c1, 24.53, 54.43, z, jsonb_build_object('events', jsonb_build_object('enabled', true),
           'marketplace', jsonb_build_object('enabled', c1 <> 'testville82o'), 'borrow', jsonb_build_object('enabled', c1 <> 'testville82o'))
    from (values ('testville82', tz9), ('testville82b', tz9), ('testville82o', tz9), ('testville82q', tzq), ('testville82t', tz10)) x(c1, z);
  insert into jc_villages (community_id, key, name_en) select id, 'north', 'North' from jc_communities where id like 'testville82%';
  insert into jc_accounts (user_id, community_id)
  select x, case when x = o1 then 'testville82o' when x in (q1, q2) then 'testville82q' when x = t1 then 'testville82t' when x = x1 then 'testville82b' else 'testville82' end
    from unnest(array[ln, b1, b2, ko, nd, hm, o1, q1, q2, t1, x1]) x;
  insert into jc_homes (community_id, village_key, home_type, number_raw)
  select a1.community_id, 'north', 'villa', 'S82-HOME' || right(a1.user_id::text, 1) from jc_accounts a1 where a1.community_id like 'testville82%' and a1.user_id <> hm;
  insert into jc_home_members (user_id, community_id, home_id, via)
  select a1.user_id, a1.community_id, (select h1.id from jc_homes h1 where h1.community_id = a1.community_id
           and h1.number_raw = 'S82-HOME' || case when a1.user_id = hm then '1' else right(a1.user_id::text, 1) end), 'claim'
    from jc_accounts a1 where a1.community_id like 'testville82%';
  insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang)
  select a1.user_id, a1.community_id, 'https://fcm.googleapis.com/fcm/send/s82-' || right(a1.user_id::text, 2), pk, au, 'en'
    from jc_accounts a1 where a1.community_id like 'testville82%' and a1.user_id <> nd;
  insert into jc_push_prefs (user_id, kinds)
  select a1.user_id, case when a1.user_id = ko then array['event_open'] else array['event_open'] || eight end
    from jc_accounts a1 where a1.community_id like 'testville82%';

  -- ================= privileges, job =================
  foreach s in array array['jc_private.push_market_ok(text, uuid, uuid, text, timestamptz)', 'jc_private.push_loans_trg()', 'jc_private.push_market_scan()'] loop
    if has_function_privilege('anon', s, 'execute') or has_function_privilege('authenticated', s, 'execute')
       or has_function_privilege('service_role', s, 'execute') then raise exception 'FAIL M80 % callable by an API role', s; end if;
  end loop;
  if not exists (select 1 from cron.job where jobname = 'jc-push-market' and schedule = '*/15 * * * *' and active
                    and command = 'select jc_private.push_market_scan()') then raise exception 'FAIL M81 cron job jc-push-market'; end if;
  if (select array_agg(kind order by sort) from jc_push_kinds where module in ('marketplace', 'borrow')) is distinct from eight
     or exists (select 1 from jc_push_kinds where module in ('marketplace', 'borrow') and (scope is not null or not has_ref)) then
    raise exception 'FAIL M82 the eight kinds'; end if;
  k := k + 5;

  -- ================= row 1: who gets what =================
  -- a request → the lender only: not the asker, not the lender's household; 5 minutes; two requests join into one
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days');
  r1 := gen_random_uuid(); r2 := gen_random_uuid();
  msg := pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
  if msg is not null then raise exception 'FAIL M01 request: %', msg; end if;
  if pg_temp.s82_who('borrow_request', a) is distinct from array[ln] or exists (select 1 from jc_push_queue where user_id in (b1, hm)) then
    raise exception 'FAIL M02 a request → the lender only: %', pg_temp.s82_who('borrow_request', a); end if;
  if (select (not_before, expires_at) from jc_push_queue where ref = a::text) is distinct from (now() + interval '5 minutes', now() + interval '24 hours') then
    raise exception 'FAIL M03 due in 5 minutes, over after 24 h'; end if;
  msg := pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, r2));
  if msg is not null or (select array_agg(n) from jc_push_queue where ref = a::text) is distinct from array[2] then
    raise exception 'FAIL M04 two requests for one item join into one: % %', msg, (select array_agg(n) from jc_push_queue where ref = a::text); end if;
  -- the lender lends it to b1: b1 accepted, b2 "wasn't accepted" (lent to someone else), nobody else
  msg := pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, true, null)', r1));
  if msg is not null or pg_temp.s82_who('borrow_accepted', r1) is distinct from array[b1] or pg_temp.s82_who('borrow_declined', r1) <> '{}' then
    raise exception 'FAIL M05 accepted → who asked: % %', msg, pg_temp.s82_who('borrow_accepted', r1); end if;
  if pg_temp.s82_who('borrow_declined', r2) is distinct from array[b2] or pg_temp.s82_who('borrow_accepted', r2) <> '{}' then
    raise exception 'FAIL M06 lent to someone else → the other asker'; end if;
  if exists (select 1 from jc_push_queue where ref in (r1::text, r2::text) and not_before <> now() + interval '5 minutes') then
    raise exception 'FAIL M07 answers go after 5 minutes'; end if;
  -- a decline
  b := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r3 := gen_random_uuid();
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', b, r3));
  msg := pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, false, null)', r3));
  if msg is not null or pg_temp.s82_who('borrow_declined', r3) is distinct from array[b1] or pg_temp.s82_who('borrow_accepted', r3) <> '{}' then
    raise exception 'FAIL M08 a decline → who asked: %', msg; end if;
  -- marked as lent without naming anyone: the waiting asker is told, nobody gets "accepted"
  c := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r4 := gen_random_uuid();
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', c, r4));
  msg := pg_temp.s82_do(ln, format('select jc_market_loan_lent(%L, %L)', c, day + 1));
  if msg is not null or pg_temp.s82_who('borrow_declined', r4) is distinct from array[b2]
     or (select count(*) from jc_push_queue where kind = 'borrow_accepted') <> 1 then raise exception 'FAIL M09 marked as lent: %', msg; end if;
  k := k + 9;

  -- what falls due: the listing's poster, or the borrower
  delete from jc_push_queue where community_id like 'testville82%';
  a := pg_temp.s82_put(ln, 'sale', interval '15 days');                                    -- asked: day 15
  b := pg_temp.s82_put(ln, 'free', interval '90 days');                                    -- ended: day 90
  c := pg_temp.s82_put(ln, 'borrow', interval '6 months', now());                          -- 6 months
  r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1);                       -- due tomorrow
  r2 := pg_temp.s82_out(ln, b2, now() - interval '3 days', day - 1);                       -- due yesterday
  -- not yet, or not at all
  d := pg_temp.s82_put(ln, 'sale', interval '15 days' - interval '1 minute');
  perform pg_temp.s82_put(ln, 'sale', interval '90 days' - interval '1 minute');           -- day 89: past its last check-in window, not ended
  perform pg_temp.s82_put(ln, 'borrow', interval '5 months', now() + interval '1 minute');
  perform pg_temp.s82_out(ln, b1, now() - interval '3 days', day);                         -- due today: says nothing
  perform pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 2);
  perform pg_temp.s82_out(ln, b1, now() - interval '3 days', day - 2);
  perform pg_temp.s82_out(ln, b1, now() - interval '3 days', null);                        -- no date agreed
  perform pg_temp.s82_out(ln, null, now() - interval '3 days', day + 1);                   -- lent without naming anyone
  r3 := pg_temp.s82_out(ln, b1, (day + time '09:00') at time zone tz9, day + 1);           -- lent from 09:00 today: too late for "the day before"
  r4 := pg_temp.s82_out(ln, b1, (day + time '08:59') at time zone tz9, day + 1);           -- lent just before then
  -- exclusions: kinds off, no device, sections off, another community, 10:xx, the household
  foreach s in array array[ko, nd, o1]::text[] loop
    perform pg_temp.s82_put(s::uuid, 'sale', interval '15 days'); perform pg_temp.s82_put(s::uuid, 'sale', interval '90 days');
    perform pg_temp.s82_put(s::uuid, 'borrow', interval '6 months', now());
    perform pg_temp.s82_out(ln, s::uuid, now() - interval '3 days', day + 1) where s <> o1::text;
    perform pg_temp.s82_out(ln, s::uuid, now() - interval '3 days', day - 1) where s <> o1::text;
  end loop;
  perform pg_temp.s82_out(o1, o1, now() - interval '3 days', day + 1);
  perform pg_temp.s82_out(ln, x1, now() - interval '3 days', day + 1);                     -- the borrower has moved to another community
  perform pg_temp.s82_out(t1, t1, now() - interval '3 days', (now() at time zone tz10)::date + 1);
  perform pg_temp.s82_out(t1, t1, now() - interval '3 days', (now() at time zone tz10)::date - 1);
  perform jc_private.push_market_scan();
  if (select jsonb_agg(jsonb_build_array(kind, user_id, ref) order by kind, ref) from jc_push_queue where community_id like 'testville82%')
     is distinct from (select jsonb_agg(jsonb_build_array(x.kd, x.u, x.f) order by x.kd, x.f) from (values
       ('market_check', ln, a::text), ('market_ended', ln, b::text), ('borrow_check', ln, c::text),
       ('borrow_due', b1, r1::text), ('borrow_overdue', b2, r2::text), ('borrow_due', b1, r4::text)) x(kd, u, f)) then
    raise exception 'FAIL M10 what falls due goes to exactly the right person: %',
      (select jsonb_agg(jsonb_build_array(kind, user_id, ref)) from jc_push_queue where community_id like 'testville82%'); end if;
  if exists (select 1 from jc_push_queue where community_id = 'testville82' and not_before <> now()) then raise exception 'FAIL M11 by day: at once'; end if;
  if (select array_agg(distinct expires_at) from jc_push_queue where kind in ('borrow_due', 'borrow_overdue') and community_id = 'testville82')
     is distinct from array[(day + 1)::timestamp at time zone tz9] then raise exception 'FAIL M12 a return reminder is over at midnight'; end if;
  if (select array_agg(distinct expires_at) from jc_push_queue where kind in ('market_check', 'market_ended', 'borrow_check') and community_id = 'testville82')
     is distinct from array[now() + interval '24 hours'] then raise exception 'FAIL M13 the others after 24 h'; end if;
  -- the nightly job closing a listing that ended changes nothing about its notice
  if (select state from jc_market_listings where id = b) <> 'open' then raise exception 'FAIL M14 setup'; end if;
  k := k + 5;
  -- request / answer exclusions: kind off, no device, section off, another community
  delete from jc_push_queue where community_id like 'testville82%';
  foreach s in array array[ko, nd]::text[] loop
    d := pg_temp.s82_put(s::uuid, 'borrow', interval '2 days'); r3 := gen_random_uuid();
    perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', d, r3));
    perform pg_temp.s82_do(b1, format('select jc_market_borrow_withdraw(%L)', r3));
    d := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r3 := gen_random_uuid();
    perform pg_temp.s82_do(s::uuid, format('select jc_market_borrow_request(%L, %L)', d, r3));
    delete from jc_push_queue where user_id = ln;
    perform pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, %L, null)', r3, s = ko::text));
    if (select state from jc_market_loans where id = r3) not in ('active', 'declined') then raise exception 'FAIL M15 setup'; end if;
  end loop;
  d := pg_temp.s82_put(o1, 'borrow', interval '2 days');
  insert into jc_market_loans (id, listing_id, community_id, borrower, state) values (gen_random_uuid(), d, 'testville82o', o1, 'requested');
  update jc_market_loans set state = 'active' where listing_id = d;
  d := pg_temp.s82_put(ln, 'borrow', interval '2 days');
  insert into jc_market_loans (id, listing_id, community_id, borrower, state) values (gen_random_uuid(), d, 'testville82', x1, 'requested');
  delete from jc_push_queue where user_id = ln;
  update jc_market_loans set state = 'declined' where listing_id = d;
  if exists (select 1 from jc_push_queue where community_id like 'testville82%') then
    raise exception 'FAIL M16 someone was told who should not be: %', (select jsonb_agg(jsonb_build_array(kind, user_id)) from jc_push_queue where community_id like 'testville82%'); end if;
  -- withdrawn, lapsed, ended with its item: says nothing
  foreach s in array array['withdrawn', 'lapsed', 'ended'] loop
    d := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r3 := gen_random_uuid();
    perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', d, r3));
    update jc_market_loans set state = s where id = r3;
    if exists (select 1 from jc_push_queue where ref = r3::text) then raise exception 'FAIL M17 a request that is % says something', s; end if;
    k := k + 1;
  end loop;
  k := k + 2;

  -- ================= row 2: no longer true → never sent =================
  -- each: queue it, change the state, claim. '' = still true, so it is handed to the sender
  for r in select * from (values
      ('market_check', '', ''), ('market_check', 'update jc_market_listings set last_confirmed_at = now() where id = %1$L', 'market_changed'),
      ('market_check', 'update jc_market_listings set state = ''sold'', contact = null, closed_at = now() where id = %1$L', 'market_changed'),
      ('market_check', 'update jc_market_listings set state = ''closed'', contact = null, closed_at = now() where id = %1$L', 'market_changed'),
      ('market_check', 'update jc_market_listings set hidden_at = now(), hidden_reason = ''scam'' where id = %1$L', 'market_changed'),
      ('market_check', 'update jc_market_listings set created_at = now() - interval ''22 days'' where id = %1$L', 'market_changed'),
      ('market_check', 'update jc_communities set modules = jsonb_set(modules, ''{marketplace,enabled}'', ''false'') where id = ''testville82''', 'module_off'),
      ('market_check', 'update jc_push_prefs set kinds = array[''event_open''] where user_id = %3$L', 'kind_off'),
      ('market_check', 'delete from jc_push_subs where user_id = %3$L', 'no_device'),
      ('market_ended', '', ''), ('market_ended', 'select jc_market_retention()', ''),                       -- expired by the job: still true
      ('market_ended', 'update jc_market_listings set expires_at = now() + interval ''90 days'', relisted_at = now() where id = %1$L', 'market_changed'),
      ('market_ended', 'update jc_market_listings set ended_seen_at = now() where id = %1$L', 'market_changed'),
      ('market_ended', 'update jc_market_listings set hidden_at = now(), hidden_reason = ''scam'' where id = %1$L', 'market_changed'),
      ('borrow_check', '', ''), ('borrow_check', 'update jc_market_listings set lending_until = now() + interval ''6 months'' where id = %1$L', 'market_changed'),
      ('borrow_check', 'update jc_market_listings set paused_at = now(), paused_why = ''lender'' where id = %1$L', 'market_changed'),
      ('borrow_check', 'update jc_market_listings set state = ''closed'', contact = null, closed_at = now() where id = %1$L', 'market_changed'),
      ('borrow_check', 'update jc_communities set modules = jsonb_set(modules, ''{borrow,enabled}'', ''false'') where id = ''testville82''', 'module_off'),
      ('borrow_request', '', ''), ('borrow_request', 'update jc_market_loans set state = ''withdrawn'' where id = %2$L', 'market_changed'),
      ('borrow_request', 'update jc_market_loans set state = ''declined'' where id = %2$L', 'market_changed'),
      ('borrow_request', 'update jc_market_loans set state = ''active'' where id = %2$L', 'market_changed'),
      ('borrow_request', 'update jc_market_loans set requested_at = now() - interval ''3 days'' where id = %2$L', 'market_changed'),
      ('borrow_request', 'update jc_market_listings set hidden_at = now(), hidden_reason = ''scam'' where id = %1$L', 'market_changed'),
      ('borrow_accepted', '', ''), ('borrow_accepted', 'update jc_market_loans set state = ''returned'', returned_at = now() where id = %2$L', 'market_changed'),
      ('borrow_accepted', 'update jc_market_listings set state = ''closed'', contact = null, closed_at = now() where id = %1$L', 'market_changed'),
      ('borrow_accepted', 'delete from jc_home_members where user_id = %3$L', 'market_changed'),
      ('borrow_due', 'delete from jc_home_members where user_id = %3$L', ''),
      ('borrow_declined', '', ''), ('borrow_declined', 'update jc_market_loans set seen_at = now() where id = %2$L', 'market_changed'),
      ('borrow_due', '', ''), ('borrow_due', 'update jc_market_loans set state = ''returned'', returned_at = now() where id = %2$L', 'market_changed'),
      ('borrow_due', 'update jc_market_loans set return_by = return_by + 1 where id = %2$L', 'market_changed'),
      ('borrow_due', 'update jc_market_loans set return_by = null where id = %2$L', 'market_changed'),
      ('borrow_overdue', '', ''), ('borrow_overdue', 'update jc_market_loans set state = ''returned'', returned_at = now() where id = %2$L', 'market_changed'),
      ('borrow_overdue', 'update jc_market_loans set return_by = return_by + 5 where id = %2$L', 'market_changed'),
      ('borrow_overdue', 'update jc_market_loans set return_by = null where id = %2$L', 'market_changed')) x(kd, change, want) loop
    begin
      delete from jc_market_listings where community_id = 'testville82';
      delete from jc_push_queue where community_id like 'testville82%';
      b := null;
      if r.kd = 'market_check' then a := pg_temp.s82_put(ln, 'sale', interval '16 days');
      elsif r.kd = 'market_ended' then a := pg_temp.s82_put(ln, 'sale', interval '91 days');
      elsif r.kd = 'borrow_check' then a := pg_temp.s82_put(ln, 'borrow', interval '6 months', now() - interval '1 day');
      elsif r.kd in ('borrow_due', 'borrow_overdue') then
        b := pg_temp.s82_out(ln, b1, now() - interval '3 days', case r.kd when 'borrow_due' then day + 1 else day - 1 end);
        select listing_id into a from jc_market_loans where id = b;
      else
        a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); b := gen_random_uuid();
        insert into jc_market_loans (id, listing_id, community_id, borrower, state) values (b, a, 'testville82', b1, 'requested');
        if r.kd <> 'borrow_request' then
          delete from jc_push_queue where kind = 'borrow_request';
          update jc_market_loans set state = case r.kd when 'borrow_accepted' then 'active' else 'declined' end where id = b; end if;
      end if;
      perform jc_private.push_market_scan();
      c := case when r.kd in ('market_check', 'market_ended', 'borrow_check', 'borrow_request') then a else b end;       -- the ref
      d := case when r.kd in ('market_check', 'market_ended', 'borrow_check', 'borrow_request') then ln else b1 end;     -- the person
      if pg_temp.s82_who(r.kd, c) is distinct from array[d] then raise exception 'FAIL M20 % not queued before "%"', r.kd, r.change; end if;
      if r.change <> '' then execute format(r.change, a, b, d); end if;
      msg := pg_temp.s82_claim(d, r.kd, c);
      if coalesce(msg, '') <> r.want then raise exception 'FAIL M21 % after "%": %, not %', r.kd, r.change, coalesce(msg, 'sent'), r.want; end if;
      raise exception 's82_undo';
    exception when others then if sqlerrm <> 's82_undo' then raise; end if;
    end;
    k := k + 1;
  end loop;
  -- asked again after "lent to someone else": the old answer is not sent, through the app's own functions
  delete from jc_market_listings where community_id = 'testville82';      -- and its requests: 10 a day each is the app's limit
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r1 := gen_random_uuid(); r2 := gen_random_uuid();
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
  perform pg_temp.s82_do(ln, format('select jc_market_loan_lent(%L, null)', a));
  perform pg_temp.s82_do(ln, format('select jc_market_loan_returned(%L)', a));
  msg := pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r2));
  if msg is not null or pg_temp.s82_claim(b1, 'borrow_declined', r1) is distinct from 'market_changed' then raise exception 'FAIL M22 asked again: %', msg; end if;
  -- a request already told about, then a new one that is withdrawn: the first one still waiting is no reason to buzz again
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days');
  insert into jc_market_loans (id, listing_id, community_id, borrower, state, requested_at) values (gen_random_uuid(), a, 'testville82', b1, 'requested', now() - interval '1 day');
  delete from jc_push_queue where ref = a::text;
  r3 := gen_random_uuid();
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, r3));
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_withdraw(%L)', r3));
  if pg_temp.s82_claim(ln, 'borrow_request', a) is distinct from 'market_changed' then raise exception 'FAIL M23 only the older request is left'; end if;
  k := k + 2;

  -- ================= row 3: once per round, and again the next =================
  delete from jc_market_listings where community_id like 'testville82%';
  delete from jc_push_queue where community_id like 'testville82%';
  a := pg_temp.s82_put(ln, 'sale', interval '15 days'); b := pg_temp.s82_put(ln, 'sale', interval '90 days');
  c := pg_temp.s82_put(ln, 'borrow', interval '6 months', now());
  r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1); r2 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day - 1);
  if jc_private.push_market_scan() <> 5 or jc_private.push_market_scan() <> 0 then raise exception 'FAIL M40 the job twice, still waiting to go: once each'; end if;
  update jc_push_queue set sent_at = now() where community_id = 'testville82';
  if jc_private.push_market_scan() <> 0 then raise exception 'FAIL M41 the job again after they went: nothing'; end if;
  -- the rest of the round, day by day: five days on, still nothing, and past the sixth it no longer looks
  for i in 1 .. 8 loop
    update jc_market_listings set created_at = created_at - interval '1 day', expires_at = expires_at - interval '1 day',
           lending_until = lending_until - interval '1 day' where community_id = 'testville82';
    update jc_push_queue set created_at = created_at - interval '1 day', sent_at = sent_at - interval '1 day' where community_id = 'testville82';
    delete from jc_push_queue where created_at < now() - interval '7 days' and community_id = 'testville82';      -- as jc_push_retention does
    delete from jc_market_loans where id in (r1, r2);
    if jc_private.push_market_scan() <> 0 then raise exception 'FAIL M42 asked again % days into the round: %', i,
      (select jsonb_agg(jsonb_build_array(kind, ref)) from jc_push_queue where sent_at is null and community_id = 'testville82'); end if;
  end loop;
  k := k + 10;
  -- confirmed on day 15 → asked again on day 30, not before; an item confirmed at 6 months → again at 12
  delete from jc_push_queue where community_id like 'testville82%';
  a := pg_temp.s82_put(ln, 'sale', interval '30 days');
  update jc_market_listings set last_confirmed_at = now() - interval '15 days' + interval '1 minute' where id = a;
  c := pg_temp.s82_put(ln, 'borrow', interval '6 months', now());
  msg := pg_temp.s82_do(ln, format('select jc_market_lending_set(%L, ''still'')', c));
  if msg is not null or jc_private.push_market_scan() <> 0 then raise exception 'FAIL M43 asked before the next round: %', msg; end if;
  update jc_market_listings set last_confirmed_at = now() - interval '15 days' where id = a;
  update jc_market_listings set lending_until = lending_until - interval '6 months' - interval '2 days' where id = c;
  if jc_private.push_market_scan() <> 2 or pg_temp.s82_who('market_check', a) is distinct from array[ln]
     or pg_temp.s82_who('borrow_check', c) is distinct from array[ln] then raise exception 'FAIL M44 the next round is asked'; end if;
  -- a new return date gets its own reminder; the same date doesn't get a second
  delete from jc_market_listings where community_id = 'testville82';
  delete from jc_push_queue where community_id like 'testville82%';
  r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1);
  insert into jc_push_queue (user_id, community_id, kind, ref, created_at, sent_at, expires_at)
  values (b1, 'testville82', 'borrow_due', r1::text, now() - interval '1 day', now() - interval '1 day', now());
  if jc_private.push_market_scan() <> 1 then raise exception 'FAIL M45 the date moved by a day: reminded for the new one'; end if;
  update jc_push_queue set sent_at = now() where ref = r1::text and sent_at is null;
  if jc_private.push_market_scan() <> 0 then raise exception 'FAIL M46 reminded twice for one date'; end if;
  k := k + 4;
  -- a row left unsent by an outage: closed, then one new reminder, not one every 15 minutes
  delete from jc_push_queue where community_id like 'testville82%';
  insert into jc_push_queue (user_id, community_id, kind, ref, created_at, not_before, expires_at)
  values (b1, 'testville82', 'borrow_due', r1::text, now() - interval '1 day', now() - interval '1 day', now() - interval '9 hours');
  i := jc_private.push_market_scan();
  update jc_push_queue set sent_at = now() where ref = r1::text and sent_at is null;
  if i <> 1 or jc_private.push_market_scan() <> 0
     or (select count(*) from jc_push_queue where ref = r1::text and error is null) <> 1 then raise exception 'FAIL M49 a leftover row repeats the reminder'; end if;
  -- closed because it was hidden for a while, then shown again: still asked
  delete from jc_market_listings where community_id = 'testville82';
  a := pg_temp.s82_put(ln, 'sale', interval '16 days');
  perform jc_private.push_market_scan();
  update jc_market_listings set hidden_at = now(), hidden_reason = 'reports' where id = a;
  if pg_temp.s82_claim(ln, 'market_check', a) is distinct from 'market_changed' or jc_private.push_market_scan() <> 0 then raise exception 'FAIL M54 setup'; end if;
  update jc_market_listings set hidden_at = null, hidden_reason = null where id = a;
  if jc_private.push_market_scan() <> 1 or jc_private.push_market_scan() <> 0 then raise exception 'FAIL M55 shown again: asked, once'; end if;
  -- ask, sent, withdraw, ask again: the lender isn't buzzed twice; someone else asking still is; a day later so is the same person
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r1 := gen_random_uuid(); r2 := gen_random_uuid(); r3 := gen_random_uuid();
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
  update jc_push_queue set sent_at = now() where ref = a::text;
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_withdraw(%L)', r1));
  msg := pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r2));
  if msg is not null or pg_temp.s82_who('borrow_request', a) <> '{}' then raise exception 'FAIL M56 asked again within 24 h: %', msg; end if;
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, r3));
  if pg_temp.s82_who('borrow_request', a) is distinct from array[ln] then raise exception 'FAIL M57 another neighbour asks'; end if;
  delete from jc_push_queue where ref = a::text and sent_at is null;
  update jc_push_queue set sent_at = sent_at - interval '24 hours' where ref = a::text;
  update jc_market_loans set requested_at = requested_at - interval '25 hours' where id = r1;
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_withdraw(%L)', r2));
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, gen_random_uuid()));
  if pg_temp.s82_who('borrow_request', a) is distinct from array[ln] then raise exception 'FAIL M58 a day later'; end if;
  -- withdrawn before it was sent, then asked again: the lender is told
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r1 := gen_random_uuid();
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, r1));
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_withdraw(%L)', r1));
  perform pg_temp.s82_claim(ln, 'borrow_request', a);
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, gen_random_uuid()));
  if pg_temp.s82_who('borrow_request', a) is distinct from array[ln] then raise exception 'FAIL M59 never told, asked again'; end if;
  -- withdrawn before it was sent; then someone else's request is sent; the first asks again: the lender is told
  a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r1 := gen_random_uuid(); r2 := gen_random_uuid();
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_withdraw(%L)', r1));
  update jc_market_loans set requested_at = now() - interval '10 minutes', decided_at = now() - interval '8 minutes' where id = r1;
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', a, r2));
  update jc_push_queue set sent_at = now() where ref = a::text;
  msg := pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, gen_random_uuid()));
  if msg is not null or pg_temp.s82_who('borrow_request', a) is distinct from array[ln] then raise exception 'FAIL M60 told only about someone else: %', msg; end if;
  k := k + 8;
  -- at night: queued for 07:00, and held at sending too
  a := pg_temp.s82_put(q1, 'sale', interval '15 days'); b := pg_temp.s82_put(q1, 'sale', interval '90 days');
  c := pg_temp.s82_put(q1, 'borrow', interval '6 months', now()); r1 := gen_random_uuid();
  perform pg_temp.s82_do(q2, format('select jc_market_borrow_request(%L, %L)', c, r1));
  perform pg_temp.s82_do(q1, format('select jc_market_loan_decide(%L, true, null)', r1));
  perform pg_temp.s82_out(q1, q2, now() - interval '3 days', (now() at time zone tzq)::date + 1);
  perform jc_private.push_market_scan();
  if (select array_agg(kind order by kind) from jc_push_queue where community_id = 'testville82q')
       is distinct from array['borrow_accepted', 'borrow_check', 'borrow_request', 'market_check', 'market_ended']
     or exists (select 1 from jc_push_queue where community_id = 'testville82q' and not_before <> seven) then
    raise exception 'FAIL M47 at night: 07:00: %', (select jsonb_agg(jsonb_build_array(kind, not_before)) from jc_push_queue where community_id = 'testville82q'); end if;
  update jc_push_queue set not_before = now() - interval '1 hour' where community_id = 'testville82q';
  perform jc_push_claim(100);
  if exists (select 1 from jc_push_queue where community_id = 'testville82q' and (claimed_at is not null or (sent_at is null and not_before <> seven))) then
    raise exception 'FAIL M48 sent at night'; end if;
  k := k + 2;

  -- ================= row 6: what is sent opens, for the person it was sent to =================
  for r in select * from (values
      ('borrow_due', 1, ''), ('borrow_overdue', -1, ''),
      ('borrow_due', 1, 'update jc_market_listings set lending_until = now() - interval ''15 days'' where id = %1$L'),
      ('borrow_overdue', -1, 'update jc_market_listings set lending_until = now() - interval ''15 days'' where id = %1$L'),
      ('borrow_due', 1, 'update jc_market_listings set paused_at = now(), paused_why = ''lender'' where id = %1$L'),
      ('borrow_overdue', -1, 'update jc_market_listings set paused_at = now(), paused_why = ''lender'' where id = %1$L'),
      ('borrow_due', 1, 'delete from jc_home_members where user_id = %2$L'), ('borrow_overdue', -1, 'delete from jc_home_members where user_id = %2$L'),
      ('borrow_due', 1, 'delete from jc_home_members where user_id = %3$L'), ('borrow_overdue', -1, 'delete from jc_home_members where user_id = %3$L'),
      ('borrow_accepted', 9, ''), ('borrow_accepted', 9, 'update jc_market_listings set paused_at = now(), paused_why = ''lender'' where id = %1$L'),
      ('borrow_declined', 9, ''), ('borrow_declined', 9, 'update jc_market_listings set paused_at = now(), paused_why = ''lender'' where id = %1$L'),
      ('borrow_declined', 9, 'update jc_market_listings set lending_until = now() - interval ''15 days'' where id = %1$L')) x(kd, days, change)
  loop
    begin
      delete from jc_market_listings where community_id = 'testville82'; delete from jc_push_queue where community_id = 'testville82';
      if r.days <> 9 then
        r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + r.days); select listing_id into a from jc_market_loans where id = r1;
        perform jc_private.push_market_scan();
      else
        a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); r1 := gen_random_uuid();
        perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
        perform pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, %L, null)', r1, r.kd = 'borrow_accepted'));
      end if;
      insert into jc_pet_photos (path, community_id, listing_id, created_by, state) values ('testville82/' || a || '/s82.jpg', 'testville82', a, ln, 'current');
      execute format(coalesce(nullif(r.change, ''), 'select 1'), a, b1, ln);
      msg := pg_temp.s82_claim(b1, r.kd, r1);
      if msg is not null then raise exception 'FAIL M64 % after "%" not sent: %', r.kd, r.change, msg; end if;
      msg := pg_temp.s82_do(b1, format('select jc_market_get(%L)', a));
      if msg is not null then raise exception 'FAIL M65 % after "%" does not open: %', r.kd, r.change, msg; end if;
      perform pg_temp.s82_as(b1); v := jc_market_get(a);
      if v #>> '{my_request,id}' is distinct from r1::text or (r.change <> '' and v ? 'contact')
         or (v ? 'off_board') is distinct from (r.change <> '') or (v ? 'photo') is distinct from (r.change = '')
         or jsonb_array_length(v -> 'photos') <> (r.change = '')::int then raise exception 'FAIL M66 % after "%": %', r.kd, r.change, v; end if;
      -- nobody else gets in through it
      if r.change like 'update%' and pg_temp.s82_do(b2, format('select jc_market_get(%L)', a)) is distinct from 'NOT_FOUND' then raise exception 'FAIL M67 open to a neighbour after "%"', r.change; end if;
      if r.kd in ('borrow_due', 'borrow_overdue') then
        update jc_market_loans set state = 'returned', returned_at = now() where id = r1;
        if r.change <> '' and pg_temp.s82_do(b1, format('select jc_market_get(%L)', a)) is null then raise exception 'FAIL M68 still open once returned, after "%"', r.change; end if;
      end if;
      raise exception 's82_undo';
    exception when others then if sqlerrm <> 's82_undo' then raise; end if;
    end;
    k := k + 1;
  end loop;
  -- hidden by reports: not sent, and not open to the borrower either
  r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1); select listing_id into a from jc_market_loans where id = r1;
  update jc_market_listings set hidden_at = now(), hidden_reason = 'reports' where id = a;
  if pg_temp.s82_do(b1, format('select jc_market_get(%L)', a)) is distinct from 'NOT_FOUND' then raise exception 'FAIL M69 a hidden item opens'; end if;
  -- an answer opens a paused item for 7 days, to someone with a home, and never a hidden one; "lent to someone else" like a decline
  foreach s in array array['declined', 'lent_elsewhere'] loop
    a := pg_temp.s82_put(ln, 'borrow', interval '20 days');
    insert into jc_market_loans (id, listing_id, community_id, borrower, state, requested_at, decided_at)
    values (gen_random_uuid(), a, 'testville82', b2, s, now() - interval '8 days', now() - interval '6 days 23 hours');
    update jc_market_listings set paused_at = now(), paused_why = 'lender' where id = a;
    if pg_temp.s82_do(b2, format('select jc_market_get(%L)', a)) is not null then raise exception 'FAIL M90 % in the last 7 days', s; end if;
    begin
      delete from jc_home_members where user_id = b2;
      if pg_temp.s82_do(b2, format('select jc_market_get(%L)', a)) is distinct from 'NO_HOME' then raise exception 'FAIL M91 % without a home', s; end if;
      raise exception 's82_undo';
    exception when others then if sqlerrm <> 's82_undo' then raise; end if;
    end;
    update jc_market_listings set hidden_at = now(), hidden_reason = 'reports' where id = a;
    if pg_temp.s82_do(b2, format('select jc_market_get(%L)', a)) is distinct from 'NOT_FOUND' then raise exception 'FAIL M92 % and hidden', s; end if;
    update jc_market_listings set hidden_at = null, hidden_reason = null where id = a;
    update jc_market_loans set decided_at = now() - interval '7 days 1 minute' where listing_id = a;
    if pg_temp.s82_do(b2, format('select jc_market_get(%L)', a)) is distinct from 'NOT_FOUND' then raise exception 'FAIL M93 % after 7 days', s; end if;
    k := k + 4;
  end loop;
  k := k + 1;

  -- ================= row 5: what the sender gets =================
  delete from jc_market_listings where community_id like 'testville82%';
  delete from jc_push_queue where community_id like 'testville82%';
  a := pg_temp.s82_put(ln, 'sale', interval '15 days'); b := pg_temp.s82_put(ln, 'sale', interval '90 days');
  c := pg_temp.s82_put(ln, 'borrow', interval '6 months', now()); r3 := gen_random_uuid(); r4 := gen_random_uuid();
  r1 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1); r2 := pg_temp.s82_out(ln, b1, now() - interval '3 days', day - 1);
  update jc_market_listings set description = 'S82-NOTE by the gate' where community_id = 'testville82';
  perform jc_private.push_market_scan();
  d := pg_temp.s82_put(ln, 'borrow', interval '2 days');
  perform pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', d, r3));
  perform pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', c, r4));
  perform pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, true, null)', r3));
  perform pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, false, null)', r4));
  update jc_push_queue set not_before = now() where community_id = 'testville82';
  update jc_market_loans set state = 'requested', decided_at = null where id = r4;          -- so the request itself is still true
  v := jc_push_claim(100);
  update jc_market_loans set state = 'declined' where id = r4;                              -- and then the answer
  update jc_push_queue set claimed_at = null, not_before = now() where kind = 'borrow_declined' and ref = r4::text;
  update jc_push_queue set sent_at = null, error = null, claimed_at = null, not_before = now() where kind = 'borrow_declined' and ref = r4::text
     and not exists (select 1 from jc_push_queue x where x.kind = 'borrow_declined' and x.ref = r4::text and x.sent_at is null);
  v := v || jc_push_claim(100);
  i := 0;
  for item in select it from jsonb_array_elements(v) p, jsonb_array_elements(p -> 'items') it where it ->> 'kind' = any (eight) loop
    if (select array_agg(x order by x) from jsonb_object_keys(item) x) is distinct from array['id', 'kind', 'listing', 'n', 'ref', 'title_ar', 'title_en']
       or item -> 'title_ar' <> 'null' or item ->> 'title_en' not in ('Drill sale', 'Drill borrow') then raise exception 'FAIL M60 what a % carries: %', item ->> 'kind', item; end if;
    if (item ->> 'listing')::uuid is distinct from coalesce((select listing_id from jc_market_loans where id::text = item ->> 'ref'), (item ->> 'ref')::uuid) then
      raise exception 'FAIL M61 the listing a % opens: %', item ->> 'kind', item; end if;
    i := i + 1;
  end loop;
  if (select count(distinct it ->> 'kind') from jsonb_array_elements(v) p, jsonb_array_elements(p -> 'items') it where it ->> 'kind' = any (eight)) <> 8 then
    raise exception 'FAIL M62 all eight looked at: %', v; end if;
  if v::text ~ 'S82-|971509998877|73219|s82\.test' then raise exception 'FAIL M63 a home, a number, a price or a note reached the sender: %', v; end if;
  k := k + 4;

  -- ================= row 7: the times in the lines are the database's =================
  -- the lines (strings/wp.js) say 15 and 7 days, 90 days, 6 months and 14 days, 3 days, 09:00; M03–M46 pin 5 minutes, 15 days, 09:00
  a := gen_random_uuid(); c := gen_random_uuid();
  delete from jc_market_listings where community_id = 'testville82';
  msg := coalesce(pg_temp.s82_do(ln, format('select jc_market_save(%L, ''free'', ''other'', ''Old chair'', null, null, ''+971509998877'')', a)),
                  pg_temp.s82_do(ln, format('select jc_market_save(%L, ''borrow'', ''other'', ''Big tent'', null, null, ''+971509998877'')', c)));
  if msg is not null or (select expires_at from jc_market_listings where id = a) <> now() + interval '90 days'
     or (select lending_until from jc_market_listings where id = c) <> now() + interval '6 months' then raise exception 'FAIL M70 90 days / 6 months: %', msg; end if;
  for r in select * from (values ('sale', interval '22 days' - interval '1 minute', null::interval, true), ('sale', interval '22 days', null, false),
                                 ('borrow', interval '7 months', interval '14 days' - interval '1 minute', true), ('borrow', interval '7 months', interval '14 days', false)) x(kd, age, late, seen) loop
    a := pg_temp.s82_put(ln, r.kd, r.age, now() - r.late);
    if (select jc_market_visible(l) from jc_market_listings l where l.id = a) is distinct from r.seen then
      raise exception 'FAIL M71 hidden 7 days (Marketplace) / 14 days (Borrow) after being asked: % % %', r.kd, r.age, r.late; end if;
    k := k + 1;
  end loop;
  -- nobody answers in 3 days: the request ends, and says nothing
  c := pg_temp.s82_put(ln, 'borrow', interval '5 days'); r1 := gen_random_uuid();
  insert into jc_market_loans (id, listing_id, community_id, borrower, state, requested_at) values (r1, c, 'testville82', b1, 'requested', now() - interval '3 days');
  perform jc_market_retention();
  if (select state from jc_market_loans where id = r1) <> 'lapsed' or exists (select 1 from jc_push_queue where ref = r1::text) then raise exception 'FAIL M72 3 days without an answer'; end if;
  k := k + 2;

  -- ================= row 8: saving choices =================
  perform pg_temp.s82_as(ko);
  execute 'set local role authenticated';
  v := jc_push_prefs_set_v2(array['event_open', 'market_check', 'borrow_due'], array['event_open'] || eight);
  if v -> 'kinds' <> '["event_open", "market_check", "borrow_due"]' then raise exception 'FAIL M73 v2 saves what was chosen: %', v; end if;
  v := jc_push_prefs_set_v2(array[]::text[], array['event_open', 'event_changed', 'event_starting', 'event_todo', 'parcel']);   -- a page from before NTF-b
  if v -> 'kinds' <> '["market_check", "borrow_due"]' then raise exception 'FAIL M74 an older page dropped a new kind: %', v; end if;
  execute 'reset role';
  k := k + 2;

  -- ================= row 4: a queue failure never stops a save (last: it breaks the queue on purpose) =================
  delete from jc_market_listings where community_id = 'testville82';
  delete from jc_push_queue where community_id like 'testville82%';
  begin
    a := pg_temp.s82_put(ln, 'borrow', interval '2 days'); b := pg_temp.s82_put(ln, 'borrow', interval '2 days');
    r1 := gen_random_uuid(); r2 := gen_random_uuid();
    execute $f$create or replace function jc_private.push_enqueue(p_user uuid, p_comm text, p_kind text, p_ref text, p_not_before timestamptz, p_expires timestamptz)
      returns void language plpgsql as $b$ begin raise exception 'boom' using errcode = 'P0099'; end $b$$f$;
    foreach s in array eight loop
      delete from jc_admin_notices where community_id = 'testville82' and kind = 'push_failed';
      msg := null;
      if s = 'borrow_request' then
        msg := pg_temp.s82_do(b1, format('select jc_market_borrow_request(%L, %L)', a, r1));
      elsif s = 'borrow_accepted' then msg := pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, true, null)', r1));
      elsif s = 'borrow_declined' then
        msg := coalesce(pg_temp.s82_do(b2, format('select jc_market_borrow_request(%L, %L)', b, r2)), pg_temp.s82_do(ln, format('select jc_market_loan_decide(%L, false, null)', r2)));
      else
        c := case s when 'market_check' then pg_temp.s82_put(ln, 'sale', interval '15 days') when 'market_ended' then pg_temp.s82_put(ln, 'sale', interval '90 days')
                    when 'borrow_check' then pg_temp.s82_put(ln, 'borrow', interval '6 months', now())
                    when 'borrow_due' then pg_temp.s82_out(ln, b1, now() - interval '3 days', day + 1) else pg_temp.s82_out(ln, b1, now() - interval '3 days', day - 1) end;
        perform jc_private.push_market_scan();
        delete from jc_market_loans where id = c; delete from jc_market_listings where id = c;
      end if;
      if msg is not null then raise exception 'FAIL M50 % failure stopped the save: %', s, msg; end if;
      if (select detail ->> 'kind' from jc_admin_notices where community_id = 'testville82' and kind = 'push_failed' and resolved_at is null) is distinct from s then
        raise exception 'FAIL M51 % failure not shown in App Health', s; end if;
      if (select detail from jc_admin_notices where community_id = 'testville82' and kind = 'push_failed') ?| array['title', 'event_id'] then
        raise exception 'FAIL M52 the notice names something'; end if;
      k := k + 1;
    end loop;
    if (select state from jc_market_loans where id = r1) <> 'active' or (select state from jc_market_loans where id = r2) <> 'declined' then raise exception 'FAIL M53 a save was lost'; end if;
    raise exception 's82_undo';
  exception when others then if sqlerrm <> 's82_undo' then raise; end if;
  end;
  k := k + 1;

  -- leave nothing due for later slices (s6 asserts jc_health ok)
  delete from jc_market_listings where community_id like 'testville82%';
  delete from jc_push_queue where community_id like 'testville82%';
  delete from jc_admin_notices where community_id like 'testville82%';
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's82_ntfb_market_borrow_push: % checks passed', k;
end
$t$;
