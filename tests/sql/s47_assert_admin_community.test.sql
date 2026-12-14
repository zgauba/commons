-- AAC — jc_assert_admin counts a code grant only in the caller's own community (RM-a security review L1).
-- Done-when (docs/plans/AAC-contract.md): row 1 A01 (fails on the function live before AAC) · row 2 A02–A07 (same
-- before and after: correctly scoped grants unchanged).
-- RE-2: the shared events code is retired, so the code-grant checks use the community code and `ev` holds the AG-1
-- `events` role instead.
-- Own communities (testville47, testville47b) — never a real community. Run via tests/sql/build_dryrun.sh (rolls back).
-- jc_assert_admin is callable by postgres / service_role only, so it is called here as postgres with the caller's
-- JWT claims set (exactly how every admin RPC reaches it: SECURITY DEFINER, auth.uid() from the claims).

do $t$
declare
  x1 uuid := '00000000-0000-4000-8000-000000004701';  -- account of testville47b holding grants recorded for testville47
  ev uuid := '00000000-0000-4000-8000-000000004702';  -- AG-1 `events` role in testville47 (RE-2: was the events code)
  cm uuid := '00000000-0000-4000-8000-000000004703';  -- community code unlock in testville47
  ol uuid := '00000000-0000-4000-8000-000000004704';  -- community code unlock, unused for 61 days (RE-2: was events)
  pp uuid := '00000000-0000-4000-8000-000000004705';  -- per-person Pets admin (jc_module_admins), no code
  k int := 0; v_res text; v_ts timestamptz;
begin
  execute $f$create function pg_temp.s47_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  -- the community jc_assert_admin returns, or the error it raises
  execute $f$create function pg_temp.s47_try(p_scope text) returns text language plpgsql as
    $b$ begin return 'ok:' || jc_assert_admin(p_scope); exception when others then return sqlerrm; end $b$$f$;
  execute 'grant execute on function pg_temp.s47_as(uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (x1, 'x1@s47.test'), (ev, 'ev@s47.test'), (cm, 'cm@s47.test'),
    (ol, 'ol@s47.test'), (pp, 'pp@s47.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville47',  'Testville 47',  24.53, 54.43, '{"events": {"enabled": true}}'),
    ('testville47b', 'Testville 47b', 24.53, 54.43, '{"events": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville47', 'north', 'North'), ('testville47b', 'north', 'North');
  perform jc_code_set('testville47',  'join',      'S47-JOIN-CODE-01');
  perform jc_code_set('testville47',  'community', 'S47-COMMUNITY-01');
  perform jc_code_set('testville47b', 'join',      'S47B-JOIN-CODE-01');

  execute 'set local role authenticated';
  perform pg_temp.s47_as(x1);  perform jc_join('testville47b', 'S47B-JOIN-CODE-01');
  perform pg_temp.s47_as(ev);  perform jc_join('testville47', 'S47-JOIN-CODE-01'); perform pg_temp.jc_test_role(ev, 'events');
  perform pg_temp.s47_as(cm);  perform jc_join('testville47', 'S47-JOIN-CODE-01'); perform jc_admin_unlock('S47-COMMUNITY-01');
  perform pg_temp.s47_as(ol);  perform jc_join('testville47', 'S47-JOIN-CODE-01'); perform jc_admin_unlock('S47-COMMUNITY-01');
  perform pg_temp.s47_as(pp);  perform jc_join('testville47', 'S47-JOIN-CODE-01');
  execute 'reset role';
  insert into jc_module_admins (user_id, community_id, scope) values (pp, 'testville47', 'pets');
  if (select count(*) from jc_admin_grants where user_id in (cm, ol) and community_id = 'testville47') <> 2 then
    raise exception 'FAIL A00 fixture: unlocks did not record 2 grants'; end if;

  -- ---------- A01 a grant recorded for another community never passes (row 1) ----------
  -- No RPC can make this grant today: jc_admin_grants (user_id, community_id) → jc_accounts, and an account has one
  -- community. So the foreign key is dropped inside this sub-block only; raising at its end rolls the sub-block back,
  -- which restores the key and releases its lock at once (not held for the rest of the run). The DROP locks
  -- jc_admin_grants and jc_accounts: lock_timeout makes it give up (A01 fails loudly) rather than queue live traffic
  -- behind it (reviews 2026-12-11). session_replication_role would avoid the DDL but needs superuser on Supabase.
  begin
    set local lock_timeout = '2s';
    alter table jc_admin_grants drop constraint jc_admin_grants_user_id_community_id_fkey;
    insert into jc_admin_grants (user_id, community_id, scope, code_version, granted_at, last_used_at)
    select x1, c.community_id, c.scope, c.version, now(), now() - interval '1 day'
      from jc_codes c where c.community_id = 'testville47' and c.scope in ('events', 'community');
    perform pg_temp.s47_as(x1);
    v_res := format('events=%s pets=%s community=%s', pg_temp.s47_try('events'), pg_temp.s47_try('pets'), pg_temp.s47_try('community'));
    -- a refused check must not stamp the other community's grant either
    raise exception 'S47_UNDO % stamped=%', v_res,
      (select count(*) from jc_admin_grants where user_id = x1 and last_used_at >= now() - interval '1 hour');
  exception when others then v_res := sqlerrm;
  end;
  if v_res is distinct from 'S47_UNDO events=NOT_ADMIN pets=NOT_ADMIN community=NOT_ADMIN stamped=0' then
    raise exception 'FAIL A01 another community''s grant: %', v_res; end if;
  if not exists (select 1 from pg_constraint where conname = 'jc_admin_grants_user_id_community_id_fkey'
                  and conrelid = 'public.jc_admin_grants'::regclass)
     or exists (select 1 from jc_admin_grants where user_id = x1) then
    raise exception 'FAIL A01b sub-block not rolled back'; end if;
  k := k + 2;

  -- ---------- A02 an events role: passes events (returns its community), not other scopes ----------
  perform pg_temp.s47_as(ev);
  if pg_temp.s47_try('events') is distinct from 'ok:testville47' then raise exception 'FAIL A02a events: %', pg_temp.s47_try('events'); end if;
  if pg_temp.s47_try('bookings') is distinct from 'NOT_ADMIN' then raise exception 'FAIL A02b bookings: %', pg_temp.s47_try('bookings'); end if;
  if pg_temp.s47_try('community') is distinct from 'NOT_ADMIN' then raise exception 'FAIL A02c community: %', pg_temp.s47_try('community'); end if;
  k := k + 3;

  -- ---------- A03 a community unlock satisfies every scope ----------
  perform pg_temp.s47_as(cm);
  if pg_temp.s47_try('events') is distinct from 'ok:testville47'
     or pg_temp.s47_try('bookings') is distinct from 'ok:testville47'
     or pg_temp.s47_try('pets') is distinct from 'ok:testville47'
     or pg_temp.s47_try('community') is distinct from 'ok:testville47' then
    raise exception 'FAIL A03 community unlock: % % %', pg_temp.s47_try('events'), pg_temp.s47_try('bookings'), pg_temp.s47_try('pets'); end if;
  k := k + 1;

  -- ---------- A07 a passing check stamps the grant's last_used_at ----------
  update jc_admin_grants set last_used_at = now() - interval '10 days' where user_id = cm;
  perform pg_temp.s47_as(cm);
  perform pg_temp.s47_try('events');
  select last_used_at into v_ts from jc_admin_grants where user_id = cm and scope = 'community';
  if v_ts is distinct from now() then raise exception 'FAIL A07 last_used_at not stamped: %', v_ts; end if;
  k := k + 1;

  -- ---------- A05 a grant unused for over 60 days no longer passes ----------
  update jc_admin_grants set last_used_at = now() - interval '61 days' where user_id = ol;
  perform pg_temp.s47_as(ol);
  if pg_temp.s47_try('events') is distinct from 'NOT_ADMIN' then raise exception 'FAIL A05 stale grant: %', pg_temp.s47_try('events'); end if;
  k := k + 1;

  -- ---------- A06 a per-person role still passes; only for its own scope ----------
  perform pg_temp.s47_as(pp);
  if pg_temp.s47_try('pets') is distinct from 'ok:testville47' then raise exception 'FAIL A06a per-person: %', pg_temp.s47_try('pets'); end if;
  if pg_temp.s47_try('events') is distinct from 'NOT_ADMIN' then raise exception 'FAIL A06b per-person other scope: %', pg_temp.s47_try('events'); end if;
  k := k + 2;

  -- ---------- A04 the community code is rotated: the old unlock no longer passes; a role has no code to lose ----------
  perform jc_code_set('testville47', 'community', 'S47-COMMUNITY-02');
  perform pg_temp.s47_as(cm);
  if pg_temp.s47_try('events') is distinct from 'NOT_ADMIN' then raise exception 'FAIL A04 rotated code: %', pg_temp.s47_try('events'); end if;
  perform pg_temp.s47_as(ev);
  if pg_temp.s47_try('events') is distinct from 'ok:testville47' then raise exception 'FAIL A04b events role after community rotation'; end if;
  k := k + 2;

  perform set_config('request.jwt.claims', '', true);
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's47_assert_admin_community: % checks passed', k;
end
$t$;
