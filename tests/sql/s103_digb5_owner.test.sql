-- s103 — DIG-b5, part 2: one real digest for a platform owner alone, while everyone is on hold (contract docs/plans/DIG-b5-owner-contract.md rows 1 to 3).
-- Migration: 20270106100000_digb5_owner.sql. Own communities (testville103*), never a real one. Nothing is sent.
do $t$
declare
  a constant text := 'testville103'; b constant text := 'testville103b'; r record; e text; h uuid; v jsonb; w jsonb; on0 text; was text; src text;
begin
  foreach e in array array[
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s103.k', (coalesce(nullif(current_setting('s103.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    $f$create function @u(i int) returns uuid language sql immutable as $b$ select ('00000000-0000-4000-8000-00000103' || lpad(i::text, 4, '0'))::uuid $b$ $f$,
    $f$create function @own(p uuid) returns jsonb language plpgsql as $b$ begin return coalesce(jc_private.digest_owner(p), '{"nothing": true}'); exception when others then return jsonb_build_object('raised', sqlerrm); end $b$ $f$,
    $f$create function @why(p uuid) returns text language sql as $b$ select coalesce(@own(p) ->> 'raised', 'an answer') $b$ $f$,
    -- everything that must stay where it is, as the tables hold it
    $f$create function @all() returns text language sql as $b$ select md5(concat_ws('|', (select jsonb_agg(to_jsonb(x) order by x.id) from jc_communities x), (select jsonb_agg(to_jsonb(x) order by x.user_id) from jc_digest_prefs x),
         (select jsonb_agg(to_jsonb(x) order by x.id) from jc_digest_alarms x), (select jsonb_agg(to_jsonb(x) order by x.id) from jc_digest_runs x), (select jsonb_agg(to_jsonb(x) order by x.contact_id) from jc_digest_contacts x),
         (select jsonb_agg(to_jsonb(x) order by x.community_id, x.day, x.what) from jc_digest_counts x), (select jsonb_agg(to_jsonb(x)) from jc_digest_watch x), (select count(*) from jc_push_queue), (select count(*) from jc_digest_run_readers))) $b$ $f$
  ] loop execute replace(e, '@', 'pg_temp.s103_'); end loop;

  select string_agg(id, ' ' order by id) into on0 from jc_communities where digest_on;
  delete from jc_digest_run_readers where true; delete from jc_digest_runs where true; delete from jc_digest_alarms where true;
  update jc_communities set digest_on = false where digest_on;
  insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules)
    select x, x, 24.53, 54.43, 'Asia/Dubai', '{"events": {"enabled": true}, "marketplace": {"enabled": true}}' from unnest(array[a, b]) x;
  insert into jc_villages (community_id, key, name_en) values (a, 'north', 'North');
  -- 1 the owner, 2 a resident, 3 a community admin, each with a confirmed digest and a home; 4 an owner without a digest
  for r in select x i from generate_series(1, 4) x loop
    insert into auth.users (id, email, created_at) values (pg_temp.s103_u(r.i), 'u' || r.i || chr(64) || 's103.test', now());
    insert into jc_accounts (user_id, community_id, display_name) values (pg_temp.s103_u(r.i), a, 'S103name' || r.i);
    insert into jc_homes (community_id, village_key, home_type, number_raw) values (a, 'north', 'villa', 'S103-' || r.i) returning id into h;
    insert into jc_home_members (user_id, community_id, home_id, via, joined_at) values (pg_temp.s103_u(r.i), a, h, 'claim', now() - interval '20 days');
    if r.i < 4 then
      insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
      select pg_temp.s103_u(r.i), a, 'weekly', 'en', md5('s103' || r.i), now() - interval '6 days', now() - interval '5 days', jc_private.digest_fp(u.id, u.email) from auth.users u where u.id = pg_temp.s103_u(r.i);
    end if;
  end loop;
  insert into jc_platform_owners (user_id) values (pg_temp.s103_u(1)), (pg_temp.s103_u(4));
  insert into jc_module_admins (user_id, community_id, scope) values (pg_temp.s103_u(3), a, 'community');
  perform jc_private.digest_hold('by_hand');

  -- ================= nothing to say =================
  perform pg_temp.s103_t('O01 nothing to say: no content', pg_temp.s103_own(pg_temp.s103_u(1))::text, '{"nothing": true}');
  insert into jc_events (community_id, slug, title_en, starts_at, status, signups_open, kind, venue_name_en, venue_lat, venue_lng, signups_opened_at)
    select x, 's103' || right(x, 1), 'S103 event ' || x, now() + interval '20 days', 'live', true, 'venue', 'Lawn', 24.5, 54.4, now() - interval '1 day' from unnest(array[a, b]) x;
  insert into jc_events (community_id, slug, title_en, starts_at, status, signups_open, kind, venue_name_en, venue_lat, venue_lng) values (a, 's103new', 'S103 new', now() + interval '21 days', 'live', true, 'venue', 'Lawn', 24.5, 54.4);
  update jc_events set signups_opened_at = now() - case slug when 's103new' then interval '1 hour' else interval '1 day' end where community_id in (a, b);

  -- ================= row 1: only an owner, and no role =================
  perform pg_temp.s103_t('O10 the owner', pg_temp.s103_why(pg_temp.s103_u(1)), 'an answer');
  perform pg_temp.s103_t('O11 a resident', pg_temp.s103_why(pg_temp.s103_u(2)), 'NOT_OWNER');
  perform pg_temp.s103_t('O12 a community admin', pg_temp.s103_why(pg_temp.s103_u(3)), 'NOT_OWNER');
  perform pg_temp.s103_t('O13 nobody we know', pg_temp.s103_why(pg_temp.s103_u(99)), 'NOT_OWNER');
  perform pg_temp.s103_t('O14 none at all', pg_temp.s103_why(null), 'NOT_OWNER');
  for r in select unnest(array['anon', 'authenticated', 'service_role']) ro loop
    perform pg_temp.s103_t('O15 not for ' || r.ro, has_function_privilege(r.ro, 'jc_private.digest_owner(uuid)', 'execute')::text, 'false');
  end loop;
  perform pg_temp.s103_t('O16 nor for everybody', (select (coalesce(proacl::text, '=X') ~ '[{,]=X')::text from pg_proc where oid = 'jc_private.digest_owner(uuid)'::regprocedure), 'false');
  perform pg_temp.s103_t('O17 run by its owner, a fixed search path, at most 3 seconds'' wait for a lock',
    (select prosecdef || ' ' || (select string_agg(x, '; ' order by x) from unnest(proconfig) x) from pg_proc where oid = 'jc_private.digest_owner(uuid)'::regprocedure), 'true lock_timeout=3s; search_path=public, pg_temp');
  select regexp_replace(prosrc, '--[^\n]*', '', 'g') into src from pg_proc where oid = 'jc_private.digest_owner(uuid)'::regprocedure;
  perform pg_temp.s103_t('O18 lifts no hold, starts no run, calls nobody', (src ~* 'digest_resume|lifted_at|run_start|let_in|\mnet\.|\mvault\.|\mcron\.|\mexecute\M')::text, 'false');

  -- ================= row 2: only when it is safe =================
  update jc_digest_alarms set lifted_at = now() where holds;
  perform pg_temp.s103_t('O20 no hold', pg_temp.s103_why(pg_temp.s103_u(1)), 'NOT_HELD');
  perform jc_private.digest_hold('by_hand');
  foreach e in array array['handing', 'sending', 'emptying'] loop
    insert into jc_digest_runs (day, tz, stage) values (current_date, 'Asia/Dubai', e);
    perform pg_temp.s103_t('O21 a run is open: ' || e, pg_temp.s103_why(pg_temp.s103_u(1)), 'RUN_OPEN');
    update jc_digest_runs set stage = 'done' where true;
    perform pg_temp.s103_t('O22 a run that is done is no reason', pg_temp.s103_why(pg_temp.s103_u(1)), 'an answer');
    delete from jc_digest_runs where true;
  end loop;
  perform pg_temp.s103_t('O23 an owner without a digest', pg_temp.s103_why(pg_temp.s103_u(4)), 'NOT_ON');
  foreach e in array array['bounced', 'reported'] loop
    update jc_digest_prefs set paused = e where user_id = pg_temp.s103_u(1);
    perform pg_temp.s103_t('O24 paused: ' || e, pg_temp.s103_why(pg_temp.s103_u(1)), 'NOT_ON');
  end loop;
  update jc_digest_prefs set paused = null, confirmed_at = null, confirmed_fp = null where user_id = pg_temp.s103_u(1);
  perform pg_temp.s103_t('O25 not confirmed', pg_temp.s103_why(pg_temp.s103_u(1)), 'NOT_ON');
  update jc_digest_prefs set confirmed_at = now() - interval '5 days', confirmed_fp = jc_private.digest_fp(pg_temp.s103_u(1), 'other' || chr(64) || 's103.test') where user_id = pg_temp.s103_u(1);
  perform pg_temp.s103_t('O26 confirmed for another address', pg_temp.s103_why(pg_temp.s103_u(1)), 'NOT_ON');
  update jc_digest_prefs p set confirmed_fp = jc_private.digest_fp(u.id, u.email) from auth.users u where u.id = p.user_id and p.user_id = pg_temp.s103_u(1);

  -- ================= row 3: the ordinary digest, and nothing moves =================
  foreach e in array array['weekly', 'daily'] loop
    update jc_digest_prefs set how = e, lang = case e when 'daily' then 'ar' else 'en' end, daily_at = now() - interval '12 hours' where user_id = pg_temp.s103_u(1);
    was := pg_temp.s103_all();
    v := pg_temp.s103_own(pg_temp.s103_u(1));
    perform pg_temp.s103_t('O30 nothing moved: ' || e, pg_temp.s103_all(), was);
    perform pg_temp.s103_t('O31 the switch is off in every community', (select count(*)::text from jc_communities where digest_on), '0');
    perform pg_temp.s103_t('O32 and the ordinary digest still says nothing', jc_private.digest_content(pg_temp.s103_u(1), null)::text, null);
    update jc_communities set digest_on = true where id = a;
    w := jc_private.digest_content(pg_temp.s103_u(1), (select daily_at from jc_digest_prefs where user_id = pg_temp.s103_u(1)));
    update jc_communities set digest_on = false where id = a;
    perform pg_temp.s103_t('O33 word for word the ordinary content: ' || e, jsonb_build_object('how', v -> 'how', 'lang', v -> 'lang', 'sections', v -> 'sections')::text, w::text);
    perform pg_temp.s103_t('O38 daily: only what is new since the last one. Weekly: both: ' || e, (v::text like '%S103 event testville103"%') || ' ' || (v::text like '%S103 new%'), case e when 'daily' then 'false true' else 'true true' end);
    perform pg_temp.s103_t('O39 a weekday only for a weekly one: ' || e, ((v ->> 'day') is null)::text, (e = 'daily')::text);
  end loop;
  update jc_digest_prefs set how = 'weekly' where user_id = pg_temp.s103_u(1);
  v := pg_temp.s103_own(pg_temp.s103_u(1));
  perform pg_temp.s103_t('O34 his own community''s event, not the other one''s', (v::text like '%S103 event testville103"%') || ' ' || (v::text like '%testville103b%'), 'true false');
  perform pg_temp.s103_t('O35 the fields the sender reads', (select string_agg(x, ' ' order by x) from jsonb_object_keys(v) x), 'address code community day how lang masked sections today');
  perform pg_temp.s103_t('O36 his address, hidden once, his code, his community, his day, today there', concat_ws(' ', v ->> 'address', (v ->> 'masked') = jc_mask_email(v ->> 'address'), (v ->> 'masked') <> (v ->> 'address'),
    (v ->> 'code') = md5('s1031'), v ->> 'community', (v -> 'day') = (select to_jsonb(weekly_day) from jc_digest_prefs where user_id = pg_temp.s103_u(1)), (v ->> 'today')::date = (now() at time zone 'Asia/Dubai')::date),
    'u1' || chr(64) || 's103.test t t t testville103 t t');
  -- content that fails is an error, never "nothing to say"; its words are not repeated, and the switch is back off
  was := pg_temp.s103_all(); e := null;
  begin
    create or replace function jc_private.digest_content(p_user uuid, p_last timestamptz) returns jsonb language plpgsql stable security definer set search_path = public, pg_temp
      as $b$ begin raise exception 'S103 a title' using errcode = '22023'; end $b$;
    e := pg_temp.s103_why(pg_temp.s103_u(1)) || ' ' || (pg_temp.s103_all() = was);
    raise exception using errcode = 'S1030';
  exception when sqlstate 'S1030' then null;
  end;
  perform pg_temp.s103_t('O27 failed: the code only, nothing moved', e, 'FAILED 22023 true');
  -- a switch that is on already stays on
  update jc_communities set digest_on = true where id = a; perform pg_temp.s103_own(pg_temp.s103_u(1));
  perform pg_temp.s103_t('O37 a switch that was on is left on', (select string_agg(id, ' ') from jc_communities where digest_on), a);

  -- ================= everything is where it was =================
  perform set_config('request.jwt.claims', '', true);  -- nobody signed in: the owners' guard refuses a delete by anybody else
  delete from jc_digest_alarms where true; delete from jc_digest_counts where community_id in (a, b); delete from jc_platform_owners where user_id in (pg_temp.s103_u(1), pg_temp.s103_u(4));
  delete from jc_events where community_id in (a, b);
  delete from auth.users where id::text like '00000000-0000-4000-8000-00000103%'; delete from jc_admin_notices where community_id in (a, b); delete from jc_homes where community_id in (a, b);
  delete from jc_villages where community_id in (a, b); delete from jc_communities where id in (a, b);
  update jc_communities set digest_on = id = any (string_to_array(coalesce(on0, ''), ' ')) where digest_on is distinct from (id = any (string_to_array(coalesce(on0, ''), ' ')));
  perform pg_temp.s103_t('O40 on in no other community than before', (select string_agg(id, ' ' order by id) from jc_communities where digest_on), on0); perform jc_private.digest_hold('by_hand');

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s103.k')::int)::text, true);
  raise notice 's103_digb5_owner: % checks passed', current_setting('s103.k');
end
$t$;
