-- s101 — NTK-a: how many notifications were sent and opened (contract docs/plans/NTK-contract.md rows 3 to 8). Migration: 20270105100000_ntk_push_totals.sql.
-- Own communities (testville101*), never a real one. Nothing is sent. The signing key is a made-up one from row 3 on. Rolled back like everything here.
do $t$
declare
  a constant text := 'testville101'; b constant text := 'testville101b'; example constant text := '20270105-pet_missing-000102030405060708090a0b0c0d0e0f-11171f745be3999a990fd508e1d0b6041f71816c0858b7125874260e65444dde';
  t constant date := (now() at time zone 'UTC')::date; d constant date := t - 2;
  e text; f text; r text; i int; v jsonb; s0 text; q0 text; opened_def text; good text; n0 bigint;
begin
  foreach e in array array[
    $f$create function @run(p_role text, p_user uuid, p_call text) returns jsonb language plpgsql as $b$ declare v jsonb; begin
         perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', p_role)::text end, true);
         execute format('set local role %I', p_role);
         begin execute 'select to_jsonb(' || p_call || ')' into v; exception when others then v := jsonb_build_object('raised', sqlerrm); end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return v; end $b$ $f$,
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s101.k', (coalesce(nullif(current_setting('s101.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-00000101' || lpad(i::text, 4, '0'))::uuid $b$ $f$,
    -- a mark as the sender makes it, written down here on its own
    $f$create function @mark(p_day date, p_kind text, i int, p_key text default 'ntk-example-key') returns text language sql as $b$
         select x || '-' || encode(extensions.hmac(x, p_key, 'sha256'), 'hex') from (select to_char(p_day, 'YYYYMMDD') || '-' || p_kind || '-' || md5('s101' || i) as x) y $b$ $f$,
    -- what the page gets back: an empty text for "nothing", else whatever it was
    $f$create function @open(i int, p_mark text) returns text language sql as $b$ select coalesce(v #>> '{}', '') from (select @run('authenticated', @u(i), format('jc_push_opened(%L)', p_mark)) as v) x $b$ $f$,
    $f$create function @sums() returns text language sql as $b$ select coalesce(string_agg(concat_ws(' ', replace(community_id, 'testville', ''), (now() at time zone 'UTC')::date - day, kind, sent, opened), ', ' order by community_id, day, kind), '-')
         from jc_push_counts where community_id like 'testville101%' $b$ $f$,
    $f$create function @state() returns text language sql as $b$ select md5(concat((select string_agg(c::text, ',' order by c::text) from jc_push_counts c), '|', (select string_agg(o::text, ',' order by o::text) from jc_push_open_spent o))) $b$ $f$,
    $f$create function @queue(p uuid) returns text language sql as $b$ select string_agg(q::text, ',' order by q.id) from jc_push_queue q where q.user_id = p $b$ $f$,
    $f$create function @said() returns text language sql as $b$ select concat_ws(' ', affected, coalesce(error, 'fine')) from jc_maintenance_log where job = 'push_purge' order by at desc, id desc limit 1 $b$ $f$,
    $f$create function @broken() returns trigger language plpgsql as $b$ begin raise exception 'planted'; end $b$ $f$
  ] loop execute replace(e, '@', 'pg_temp.s101_'); end loop;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) select x, x, 24.53, 54.43, 'Asia/Dubai', '{}' from unnest(array[a, b]) x;
  for i in 1..12 loop
    insert into auth.users (id, email, created_at) values (pg_temp.s101_u(i), 'n' || i || chr(64) || 's101.test', now());
    if i <> 12 then insert into jc_accounts (user_id, community_id, display_name) values (pg_temp.s101_u(i), case when i in (7, 11) then b else a end, 'N' || i); end if;   -- 12: signed in, not a member
  end loop;
  insert into jc_platform_owners (user_id) values (pg_temp.s101_u(9));
  insert into jc_module_admins (user_id, community_id, scope) values (pg_temp.s101_u(10), a, 'community');
  delete from jc_push_counts where true; delete from jc_push_open_spent where true; delete from jc_push_queue where true;      -- what earlier files left

  -- ================= row 8: who may do what =================
  perform pg_temp.s101_t('T01 a key was made: 32 random bytes', (select (count(*) = 1 and bool_and(decrypted_secret ~ '^[0-9a-f]{64}$'))::text from vault.decrypted_secrets where name = 'jc_push_open_key'), 'true');
  perform pg_temp.s101_t('T02 the sender gets that key, and the two it had', (select ((w ->> 'open_key') = (select decrypted_secret from vault.decrypted_secrets where name = 'jc_push_open_key'))::text || ' ' || (select string_agg(k, ' ' order by k) from jsonb_object_keys(w) k)
    from (select pg_temp.s101_run('service_role', null, 'jc_push_vapid()') as w) x), 'true open_key private_key public_key');
  for i in 9..12 loop
    perform pg_temp.s101_t('T03 nobody signed in gets it: ' || i, pg_temp.s101_run('authenticated', pg_temp.s101_u(i), 'jc_push_vapid()') ->> 'raised', 'permission denied for function jc_push_vapid');
  end loop;
  perform pg_temp.s101_t('T04 nor signed out', pg_temp.s101_run('anon', null, 'jc_push_vapid()') ->> 'raised', 'permission denied for function jc_push_vapid');
  perform pg_temp.s101_t('T05 the owner', (pg_temp.s101_run('authenticated', pg_temp.s101_u(9), 'jc_push_numbers()') ? 'communities')::text, 'true');
  perform pg_temp.s101_t('T06 a community admin', pg_temp.s101_run('authenticated', pg_temp.s101_u(10), 'jc_push_numbers()') ->> 'raised', 'NOT_OWNER');
  perform pg_temp.s101_t('T07 a resident', pg_temp.s101_run('authenticated', pg_temp.s101_u(1), 'jc_push_numbers()') ->> 'raised', 'NOT_OWNER');
  foreach f in array array['jc_push_numbers()', 'jc_push_opened(''x'')'] loop
    perform pg_temp.s101_t('T08 signed out: ' || f, pg_temp.s101_run('anon', null, f) ->> 'raised', 'permission denied for function ' || split_part(f, '(', 1));
    perform pg_temp.s101_t('T09 not for the jobs: ' || f, pg_temp.s101_run('service_role', null, f) ->> 'raised', 'permission denied for function ' || split_part(f, '(', 1));
  end loop;
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    perform pg_temp.s101_t('T10 no way to the key or the nightly run: ' || r, concat_ws(' ', has_function_privilege(r, 'jc_private.push_open_key()', 'execute'), has_function_privilege(r, 'public.jc_push_retention()', 'execute')), 'f f');
    perform pg_temp.s101_t('T11 no way to the two tables: ' || r, (select string_agg(has_table_privilege(r, x, 'select, insert, update, delete, truncate, references, trigger')::text, ' ') from unnest(array['jc_push_counts', 'jc_push_open_spent']) x), 'false false');
  end loop;
  perform pg_temp.s101_t('T12 row level security on both, no policy', (select string_agg(relrowsecurity::text, ' ') || (select count(*) from pg_policies where tablename in ('jc_push_counts', 'jc_push_open_spent')) from pg_class where oid in ('jc_push_counts'::regclass, 'jc_push_open_spent'::regclass)), 'true true0');
  perform pg_temp.s101_t('T13 the arguments and answers of every jc_push_ function', (select string_agg(proname || '(' || pg_get_function_identity_arguments(oid) || ') ' || pg_get_function_result(oid), ', ' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'jc\_push\_%'),
    'jc_push_claim(p_limit integer) jsonb, jc_push_done(p_results jsonb) jsonb, jc_push_due() boolean, jc_push_numbers() jsonb, jc_push_opened(p_mark text) void, jc_push_prefs_set(p_kinds text[]) jsonb, '
    'jc_push_prefs_set_v2(p_kinds text[], p_known text[]) jsonb, jc_push_report(p_comm text) jsonb, jc_push_retention() integer, jc_push_status(p_endpoint text) jsonb, '
    'jc_push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lang text) jsonb, jc_push_test() jsonb, jc_push_unsubscribe(p_endpoint text) jsonb, jc_push_vapid() jsonb');

  -- ================= row 5: no record of who =================
  perform pg_temp.s101_t('T20 the columns, no others', (select string_agg(table_name || '.' || column_name || ' ' || data_type, ', ' order by table_name, column_name) from information_schema.columns where table_schema = 'public' and table_name in ('jc_push_counts', 'jc_push_open_spent')),
    'jc_push_counts.community_id text, jc_push_counts.day date, jc_push_counts.kind text, jc_push_counts.opened integer, jc_push_counts.sent integer, jc_push_open_spent.day date, jc_push_open_spent.mark text');

  -- ================= row 3: the sender's example, and the days around it =================
  delete from vault.secrets where name = 'jc_push_open_key'; perform vault.create_secret('ntk-example-key', 'jc_push_open_key');
  opened_def := pg_get_functiondef('public.jc_push_opened(text)'::regprocedure);      -- the live text with another clock; put back below
  perform pg_temp.s101_t('T30 the clock is in it once', ((length(opened_def) - length(replace(opened_def, 'now()', ''))) / 5)::text, '1');
  perform set_config('timezone', 'Asia/Dubai', true);                                  -- days are UTC whatever the session says
  foreach r in array array['2027-01-04 23:59:59+00', '2027-01-13 00:00:00+00'] loop
    execute replace(opened_def, 'now()', quote_literal(r) || '::timestamptz');
    perform pg_temp.s101_t('T31 tomorrow''s, or 8 days old: ' || r, pg_temp.s101_open(1, example) || (pg_temp.s101_state() = md5('|')), 'true');
  end loop;
  foreach r in array array['2027-01-05 00:00:00+00', '2027-01-12 23:59:59+00'] loop
    execute replace(opened_def, 'now()', quote_literal(r) || '::timestamptz');
    e := pg_temp.s101_open(1, example);                                        -- on its own: a select in the same statement wouldn't see what it did
    perform pg_temp.s101_t('T32 the first and the last moment: ' || r, e || (select string_agg(concat_ws(' ', community_id, day, kind, sent, opened), ', ') from jc_push_counts), 'testville101 2027-01-05 pet_missing 0 1');
    perform pg_temp.s101_t('T33 what is kept of it', (select string_agg(mark || ' ' || day, ', ') from jc_push_open_spent), '000102030405060708090a0b0c0d0e0f 2027-01-05');
    delete from jc_push_counts where true; delete from jc_push_open_spent where true;
  end loop;
  execute opened_def; perform set_config('timezone', 'UTC', true);

  -- ================= rows 4 and 5: opened =================
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, created_at, claimed_at, sent_at) values (pg_temp.s101_u(1), a, 'pet_missing', gen_random_uuid(), now(), d, d, d + interval '12 hours');
  q0 := pg_temp.s101_queue(pg_temp.s101_u(1)); good := pg_temp.s101_mark(d, 'pet_missing', 1);
  perform pg_temp.s101_t('T40 a good one: nothing back, counted on the day it was sent', pg_temp.s101_open(1, good) || pg_temp.s101_sums(), '101 2 pet_missing 0 1');
  perform pg_temp.s101_t('T41 the same again, by anyone: nothing back, counted once', pg_temp.s101_open(1, good) || pg_temp.s101_open(2, good) || pg_temp.s101_open(7, good) || pg_temp.s101_sums(), '101 2 pet_missing 0 1');
  perform pg_temp.s101_t('T42 the queue doesn''t know', (pg_temp.s101_queue(pg_temp.s101_u(1)) = q0)::text, 'true');
  perform pg_temp.s101_t('T43 another mark of that kind, several at once, and a neighbour elsewhere', pg_temp.s101_open(2, pg_temp.s101_mark(d, 'pet_missing', 2)) || pg_temp.s101_open(3, pg_temp.s101_mark(t, 'updates', 3)) || pg_temp.s101_open(7, pg_temp.s101_mark(d, 'pet_missing', 4)) || pg_temp.s101_sums(),
    '101 2 pet_missing 0 2, 101 0 updates 0 1, 101b 2 pet_missing 0 1');
  s0 := pg_temp.s101_state(); good := pg_temp.s101_mark(d, 'parcel', 5); i := 0;
  foreach e in array array[
    replace(good, to_char(d, 'YYYYMMDD'), to_char(d + 1, 'YYYYMMDD')), replace(good, 'parcel', 'pet_seen'), replace(good, md5('s1015'), md5('s1016')),            -- day, kind, random part
    left(good, -1) || case when right(good, 1) = '0' then '1' else '0' end, left(good, -64) || repeat('0', 64), pg_temp.s101_mark(d, 'parcel', 5, 'another-key'), -- signature
    upper(good), good || E'\n', ' ' || good, good || '-', left(good, -1), replace(good, '-', '_'), pg_temp.s101_mark(d, 'par-cel', 5),
    pg_temp.s101_mark(t - 8, 'parcel', 5), pg_temp.s101_mark(t + 1, 'parcel', 5), null, '', '-', '---', repeat('a', 10000), good || repeat('0', 10000)] loop
    i := i + 1;
    perform pg_temp.s101_t('T44 a bad one: nothing back, nothing changed: ' || i, pg_temp.s101_open(1, e) || (pg_temp.s101_state() = s0), 'true');
  end loop;
  perform pg_temp.s101_t('T45 not a member', pg_temp.s101_open(12, good) || (pg_temp.s101_state() = s0), '{"raised": "NOT_MEMBER"}true');
  perform pg_temp.s101_t('T46 signed out', (pg_temp.s101_run('anon', null, format('jc_push_opened(%L)', good)) ->> 'raised') || (pg_temp.s101_state() = s0), 'permission denied for function jc_push_openedtrue');
  delete from vault.secrets where name = 'jc_push_open_key';
  perform pg_temp.s101_t('T47 no key: nothing counts, also what is signed with nothing', pg_temp.s101_open(1, good) || pg_temp.s101_open(1, pg_temp.s101_mark(d, 'parcel', 5, '')) || (pg_temp.s101_state() = s0), 'true');
  perform pg_temp.s101_t('T48 and the sender is told null', (pg_temp.s101_run('service_role', null, 'jc_push_vapid()') -> 'open_key')::text, 'null');
  perform vault.create_secret('', 'jc_push_open_key');
  perform pg_temp.s101_t('T49 an empty key is no key', pg_temp.s101_open(1, pg_temp.s101_mark(d, 'parcel', 5, '')) || (pg_temp.s101_state() = s0) || (jc_push_vapid() -> 'open_key'), 'truenull');
  delete from vault.secrets where name = 'jc_push_open_key'; perform vault.create_secret('ntk-example-key', 'jc_push_open_key');
  f := pg_get_functiondef('jc_private.push_open_key()'::regprocedure); v := jc_push_vapid();
  execute replace(f, 'vault.decrypted_secrets', 'vault.s101_unreadable');
  perform pg_temp.s101_t('T51 a key that can''t be read: the sender still gets its own two, nothing counts', (jc_push_vapid() = v || '{"open_key": null}')::text || pg_temp.s101_open(1, good) || (pg_temp.s101_state() = s0), 'truetrue');
  execute f;
  perform pg_temp.s101_t('T52 readable again', (jc_push_vapid() = v)::text || (v ->> 'open_key'), 'truentk-example-key');
  perform pg_temp.s101_t('T50 7 days old is not too old; the good one still counts', pg_temp.s101_open(1, pg_temp.s101_mark(t - 7, 'parcel', 6)) || pg_temp.s101_open(1, good) || pg_temp.s101_sums(),
    '101 7 parcel 0 1, 101 2 parcel 0 1, 101 2 pet_missing 0 2, 101 0 updates 0 1, 101b 2 pet_missing 0 1');

  -- ================= row 6: sent =================
  delete from jc_push_queue where true;
  for i in 1..2 loop
    insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang) values (pg_temp.s101_u(1), a, 'https://fcm.googleapis.com/fcm/send/s101-' || i, repeat('A', 87), repeat('A', 22), 'en');
  end loop;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, claimed_at)
  select pg_temp.s101_u(x.i), case when x.i = 7 then b else a end, x.kind, case when x.kind in ('pet_missing', 'parcel') then gen_random_uuid()::text else '' end, now() + interval '1 hour', now()
    from (values (1, 'pet_missing'), (2, 'pet_missing'), (2, 'parcel'), (3, 'event_todo'), (5, 'test'), (6, 'pet_missing'), (6, 'parcel'), (6, 'digest_alarm'), (7, 'parcel'), (8, 'digest_alarm')) x(i, kind);
  -- one run of the sender: all of them the same moment; 3's device refused it
  perform jc_push_done(jsonb_build_object('rows', (select jsonb_agg(jsonb_build_object('id', id, 'outcome', case when user_id = pg_temp.s101_u(3) then 'failed' else 'sent' end)) from jc_push_queue),
    'devices', (select jsonb_agg(jsonb_build_object('id', id, 'result', 'ok')) from jc_push_subs where user_id = pg_temp.s101_u(1))));
  perform pg_temp.s101_t('T60 the same moment for everyone', (select concat_ws(' ', count(distinct sent_at), count(*) filter (where error is null), count(*) filter (where error = 'not_delivered')) from jc_push_queue), '1 9 1');
  update jc_push_queue set created_at = d, sent_at = d + interval '12 hours' where true;
  insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, created_at, sent_at, error) values
    (pg_temp.s101_u(4), a, 'parcel', gen_random_uuid(), now(), d, d + interval '12 hours', 'expired'),
    (pg_temp.s101_u(1), a, 'pet_missing', gen_random_uuid(), now(), d, d + interval '12 hours 1 minute', null),           -- a second one, a minute later
    (pg_temp.s101_u(4), a, 'event_todo', '', now(), d, d + interval '24 hours' - interval '1 microsecond', null),          -- the day's last moment
    (pg_temp.s101_u(4), a, 'event_todo', '', now(), d, d + interval '24 hours', null),                                     -- the next day's first
    (pg_temp.s101_u(4), a, 'test', '', now(), t - 5, t - 5 + interval '1 hour', null),                                     -- a night that was missed
    (pg_temp.s101_u(5), a, 'event_todo', '', now(), t, t, null),                                                           -- today isn't over
    (pg_temp.s101_u(5), a, 'test', '', now() + interval '1 hour', d, null, null);                                          -- not sent
  perform set_config('timezone', 'Asia/Dubai', true); perform jc_push_retention(); perform set_config('timezone', 'UTC', true);
  s0 := '101 7 parcel 0 1, 101 5 test 1 0, 101 2 digest_alarm 2 0, 101 2 event_todo 1 0, 101 2 parcel 0 1, 101 2 pet_missing 2 2, 101 2 test 1 0, 101 2 updates 2 0, 101 1 event_todo 1 0, 101 0 updates 0 1, 101b 2 parcel 1 0, 101b 2 pet_missing 0 1';
  perform pg_temp.s101_t('T61 the hand count', pg_temp.s101_sums(), s0);
  perform pg_temp.s101_t('T62 the job says it went well', split_part(pg_temp.s101_said(), ' ', 2), 'fine');
  perform jc_push_retention(); perform pg_temp.s101_t('T63 a second run changes nothing', pg_temp.s101_sums(), s0);
  delete from auth.users where id = pg_temp.s101_u(1); delete from jc_push_queue where user_id = pg_temp.s101_u(2) and kind = 'parcel';
  perform jc_push_retention(); perform pg_temp.s101_t('T64 an account gone, and half of several at once: a finished day stays', pg_temp.s101_sums(), s0);
  delete from jc_push_counts where day = t - 1;
  perform jc_push_retention(); perform pg_temp.s101_t('T65 one night missed: that day is filled in, the others stay', pg_temp.s101_sums(), s0);
  e := pg_temp.s101_open(4, pg_temp.s101_mark(d, 'digest_alarm', 7));
  perform pg_temp.s101_t('T66 an opening after the count is added to it', e || (select sent || ' ' || opened from jc_push_counts where community_id = a and day = d and kind = 'digest_alarm'), '2 1');

  -- ================= rows 6 and 7: the clean-up, also when counting fails =================
  delete from jc_push_counts where true; delete from jc_push_open_spent where true; delete from jc_push_queue where true;
  for i in 0..1 loop                                                           -- 0: the count fails; 1: it works
    delete from jc_push_subs where user_id = pg_temp.s101_u(2);
    insert into jc_push_counts (community_id, day, kind, sent) values (a, t - 90, 'parcel', 1), (a, t - 91, 'parcel', 1) on conflict do nothing;
    insert into jc_push_open_spent (mark, day) values (md5('8'), t - 8), (md5('9'), t - 9) on conflict do nothing;
    insert into jc_push_queue (user_id, community_id, kind, ref, expires_at, created_at, sent_at) values
      (pg_temp.s101_u(3), a, 'parcel', gen_random_uuid(), now(), now() - interval '7 days 1 minute', now() - interval '7 days'), (pg_temp.s101_u(3), a, 'pet_seen', gen_random_uuid(), now(), d, d);
    insert into jc_push_subs (user_id, community_id, endpoint, p256dh, auth, lang, last_seen_at) values (pg_temp.s101_u(2), a, 'https://fcm.googleapis.com/fcm/send/s101-old', repeat('A', 87), repeat('A', 22), 'en', now() - interval '91 days');
    if i = 0 then execute 'create trigger zz_s101 before insert on public.jc_push_counts for each row execute function pg_temp.s101_broken()'; end if;
    n0 := jc_push_retention();
    perform pg_temp.s101_t('T70 what is too old goes, the rest stays ' || i, concat_ws(' ', (select string_agg(kind, ',') from jc_push_queue), (select count(*) from jc_push_subs where user_id = pg_temp.s101_u(2)),
      (select string_agg((t - day)::text, ',') from jc_push_counts where day < t - 20), (select string_agg((t - day)::text, ',') from jc_push_open_spent)), 'pet_seen 0 90 8');
    if i = 0 then
      perform pg_temp.s101_t('T71 the job log holds the error, and what was removed', pg_temp.s101_said(), n0 || ' count: planted');
      perform pg_temp.s101_t('T72 App Health shows it', concat_ws(' ', jc_maintenance_status() #>> '{push_purge,error}', jc_health(a) ->> 'maintenance_ok'), 'count: planted false');
      perform pg_temp.s101_t('T73 two were removed', (n0 >= 2)::text, 'true');
      execute 'drop trigger zz_s101 on public.jc_push_counts'; delete from jc_push_queue where kind = 'parcel';
    else perform pg_temp.s101_t('T74 the next night counts it', pg_temp.s101_said() || ' ' || (select sent from jc_push_counts where community_id = a and day = d and kind = 'pet_seen'), n0 || ' fine 1');
    end if;
    if i = 0 then delete from jc_push_queue where true; end if;
  end loop;

  -- ================= row 8: the owner's numbers =================
  delete from jc_push_counts where true;
  insert into jc_push_counts (community_id, day, kind, sent, opened) values
    (a, t, 'parcel', 1000, 1000), (a, t - 1, 'parcel', 1, 2), (a, t - 7, 'parcel', 10, 20), (a, t - 8, 'parcel', 100, 200), (a, t - 28, 'parcel', 1000, 2000), (a, t - 29, 'parcel', 10000, 20000),
    (a, t - 20, 'digest_alarm', 3, 0), (a, t - 1, 'digest_alarm', 0, 6), (a, t - 3, 'test', 0, 4), (a, t - 29, 'pet_seen', 5, 5);
  v := pg_temp.s101_run('authenticated', pg_temp.s101_u(9), 'jc_push_numbers()');
  perform pg_temp.s101_t('T80 7 and 28 days up to yesterday; a kind with nothing sent is left out, and a day not counted yet', (select x -> 'kinds' from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = a)::text,
    '[{"kind": "digest_alarm", "sent_7": 0, "opened_7": 0, "sent_28": 3, "opened_28": 0}, {"kind": "parcel", "sent_7": 11, "opened_7": 22, "sent_28": 1111, "opened_28": 2222}]'::jsonb::text);
  perform pg_temp.s101_t('T81 a community without any is there too', (select x from jsonb_array_elements(v -> 'communities') x where x ->> 'id' = b)::text, jsonb_build_object('id', b, 'kinds', '[]'::jsonb)::text);
  perform pg_temp.s101_t('T82 every community, and yesterday''s date', (v - 'communities')::text || jsonb_array_length(v -> 'communities'), jsonb_build_object('to', to_char(t - 1, 'YYYY-MM-DD'))::text || (select count(*) from jc_communities));

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s101.k')::int)::text, true);
  raise notice 's101_ntk_push_totals: % checks passed', current_setting('s101.k');
end
$t$;
