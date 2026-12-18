-- BKP-a: the backup login reads everything worth backing up and can change nothing (docs/plans/BKP-contract.md).
-- Runs as postgres and asks the catalog about jc_backup_reader; touches no community.

do $t$
declare
  r text := 'jc_backup_reader';
  k int := 0; n int; v_list text;
begin
  -- #1 the role: bypasses RLS, no other power, at most 2 connections, member of nothing. Sign-in is not checked:
  -- the migration creates it nologin and the operator turns sign-in on with the backup password (BKP-b), so live
  -- has login and a fresh rehearsal does not; both are correct.
  select count(*) into n from pg_roles
  where rolname = r and rolbypassrls and not rolsuper and not rolcreaterole
    and not rolcreatedb and not rolreplication and rolconnlimit = 2;
  if n <> 1 then raise exception 's66 B01: role % missing or has the wrong attributes', r; end if;
  k := k + 1;
  select count(*) into n from pg_auth_members m join pg_roles x on x.oid = m.member where x.rolname = r;
  if n <> 0 then raise exception 's66 B02: % is a member of % role(s)', r, n; end if;
  k := k + 1;

  -- #2 reads every table in public, the photo index and the migration history (sign-in accounts: export function, B15+)
  select string_agg(c.oid::regclass::text, ', '), count(*) into v_list, n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'S') and s.nspname = 'public'
    and not has_table_privilege(r, c.oid, 'select');
  if n <> 0 then raise exception 's66 B03: % cannot read public: %', r, v_list; end if;
  k := k + 1;
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname = 'public' and c.relkind in ('r', 'p');
  if n < 62 then raise exception 's66 B04: only % public tables (62 live on 2026-12-18)', n; end if;
  k := k + 1;
  if not (has_table_privilege(r, 'storage.objects', 'select') and has_table_privilege(r, 'storage.buckets', 'select')
          and has_table_privilege(r, 'supabase_migrations.schema_migrations', 'select')) then
    raise exception 's66 B05: % cannot read storage.objects / buckets or the migration history', r;
  end if;
  k := k + 1;
  if not has_schema_privilege(r, 'public', 'usage') or not has_schema_privilege(r, 'storage', 'usage')
     or not has_schema_privilege(r, 'supabase_migrations', 'usage') or not has_schema_privilege(r, 'jc_private', 'usage') then
    raise exception 's66 B07: % lacks USAGE on a backed-up schema', r;
  end if;
  k := k + 1;

  -- #2 sign-in accounts come through the export function, never through direct access to schema auth
  if has_schema_privilege(r, 'auth', 'usage') or has_table_privilege(r, 'auth.users', 'select')
     or has_table_privilege(r, 'auth.refresh_tokens', 'select') or has_table_privilege(r, 'auth.sessions', 'select') then
    raise exception 's66 B06: % reaches schema auth directly', r;
  end if;
  k := k + 1;
  insert into auth.users (id, email, encrypted_password, recovery_token)
  values ('00000000-0000-4000-8000-000000006601', 'b66@bkp.test', 'not-a-real-hash', 'tok-must-not-export');
  select count(*) into n from jc_private.backup_auth_export() e where e.tbl = 'users';
  if n <> (select count(*) from auth.users) then raise exception 's66 B15: export gave % users, auth has %', n, (select count(*) from auth.users); end if;
  select count(*) into n from jc_private.backup_auth_export() e where e.tbl = 'identities';
  if n <> (select count(*) from auth.identities) then raise exception 's66 B16: export gave % identities, auth has %', n, (select count(*) from auth.identities); end if;
  if not exists (select 1 from jc_private.backup_auth_export() e
                 where e.tbl = 'users' and e.rec ->> 'email' = 'b66@bkp.test'
                   and e.rec ->> 'encrypted_password' = 'not-a-real-hash') then
    raise exception 's66 B17: export lacks a user row with its email and password hash';
  end if;
  if exists (select 1 from jc_private.backup_auth_export() e where e.tbl not in ('users', 'identities')) then
    raise exception 's66 B18: export returns something other than users and identities';
  end if;
  k := k + 4;
  if not has_function_privilege(r, 'jc_private.backup_auth_export()', 'execute')
     or has_function_privilege('anon', 'jc_private.backup_auth_export()', 'execute')
     or has_function_privilege('authenticated', 'jc_private.backup_auth_export()', 'execute')
     or has_function_privilege('service_role', 'jc_private.backup_auth_export()', 'execute') then
    raise exception 's66 B19: export callable by the wrong roles';
  end if;
  if (select provolatile from pg_proc where oid = 'jc_private.backup_auth_export()'::regprocedure) <> 's'
     or not (select prosecdef from pg_proc where oid = 'jc_private.backup_auth_export()'::regprocedure) then
    raise exception 's66 B20: export is not STABLE SECURITY DEFINER';
  end if;
  k := k + 2;

  -- #3 a table postgres creates later in public is readable with no further grant (anon / authenticated get nothing)
  execute 'create table public.jc_zz_bkp_probe (id int)';
  if not has_table_privilege(r, 'public.jc_zz_bkp_probe', 'select') then
    raise exception 's66 B08: a new public table is not readable by %', r;
  end if;
  if has_table_privilege('anon', 'public.jc_zz_bkp_probe', 'select')
     or has_table_privilege('authenticated', 'public.jc_zz_bkp_probe', 'select') then
    raise exception 's66 B09: the default privilege leaked to anon / authenticated';
  end if;
  execute 'drop table public.jc_zz_bkp_probe';
  k := k + 2;

  -- #4 changes nothing: no write right on any table or sequence it can reach, no jc_ / jc_private function, no vault.
  -- "Reach" = USAGE on the schema too: Supabase grants PUBLIC delete on cron.job_run_details, which no role without
  -- USAGE on cron (anon, authenticated, this one) can use. B10a pins that this role has no USAGE on cron, vault or auth.
  if has_schema_privilege(r, 'cron', 'usage') or has_schema_privilege(r, 'vault', 'usage')
     or has_schema_privilege(r, 'auth', 'usage') then
    raise exception 's66 B10a: % can enter cron, vault or auth', r;
  end if;
  k := k + 1;
  -- B10 / B11: every schema the role can enter, not a named list (db review M5). Known and pinned exactly: Supabase
  -- grants PUBLIC (every role) USAGE on schema net and all rights on its queue tables, which postgres cannot revoke;
  -- pg_settings' UPDATE is standard Postgres (changes the caller's own session). Anything else fails.
  select string_agg(c.oid::regclass::text, ', '), count(*) into v_list, n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'f')
    and c.oid::regclass::text not in ('pg_settings', 'net._http_response', 'net.http_request_queue')
    and has_schema_privilege(r, s.oid, 'usage')
    and has_table_privilege(r, c.oid, 'insert,update,delete,truncate,references,trigger');
  if n <> 0 then raise exception 's66 B10: % can write to: %', r, v_list; end if;
  k := k + 1;
  select string_agg(c.oid::regclass::text, ', '), count(*) into v_list, n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where c.relkind = 'S'
    and c.oid::regclass::text <> 'net.http_request_queue_id_seq'
    and has_schema_privilege(r, s.oid, 'usage')
    and case when c.relkind = 'S' then has_sequence_privilege(r, c.oid, 'usage,update') else false end;
  if n <> 0 then raise exception 's66 B11: % can advance or set sequences: %', r, v_list; end if;
  k := k + 1;
  -- B12: no function at all in public or jc_private (jc_ or not), and no SECURITY DEFINER function anywhere it can
  -- enter, except the export
  select string_agg(p.oid::regprocedure::text, ', '), count(*) into v_list, n
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where p.oid <> 'jc_private.backup_auth_export()'::regprocedure
    and has_schema_privilege(r, s.oid, 'usage')
    and (s.nspname in ('public', 'jc_private') or (p.prosecdef and s.nspname <> 'pg_catalog'))
    and has_function_privilege(r, p.oid, 'execute');
  if n <> 0 then raise exception 's66 B12: % can call: %', r, v_list; end if;
  k := k + 1;
  if has_table_privilege(r, 'vault.secrets', 'select') or has_table_privilege(r, 'vault.decrypted_secrets', 'select') then
    raise exception 's66 B13: % can read vault', r;
  end if;
  k := k + 1;
  select count(*) into n from pg_class c join pg_roles o on o.oid = c.relowner where o.rolname = r;
  if n <> 0 then raise exception 's66 B14: % owns % relation(s)', r, n; end if;
  k := k + 1;

  -- security review L1 / L2 / M1 / M3
  -- session temp schemas excluded: every role may make TEMP tables (database default), gone at session end
  select string_agg(s.nspname, ', '), count(*) into v_list, n from pg_namespace s
  where s.nspname not like 'pg\_temp\_%' and s.nspname not like 'pg\_toast\_temp\_%'
    and has_schema_privilege(r, s.oid, 'create');
  if n <> 0 then raise exception 's66 B21: % can create objects in: %', r, v_list; end if;
  select string_agg(x.rolname, ', '), count(*) into v_list, n
  from pg_auth_members m join pg_roles x on x.oid = m.member
  where m.roleid = (select oid from pg_roles where rolname = r) and x.rolname <> 'postgres';
  if n <> 0 then raise exception 's66 B22: roles holding %: % (PostgREST must never reach it)', r, v_list; end if;
  if not exists (select 1 from pg_proc where oid = 'jc_private.backup_auth_export()'::regprocedure
                 and 'search_path=""' = any (proconfig)) then
    raise exception 's66 B23: export search_path is not pinned empty';
  end if;
  if exists (select 1 from jc_private.backup_auth_export() e
             where e.rec ?| array['confirmation_token', 'recovery_token', 'email_change_token_new',
                                 'email_change_token_current', 'phone_change_token', 'reauthentication_token']) then
    raise exception 's66 B24: export carries one-time tokens';
  end if;
  if (select rolconnlimit from pg_roles where rolname = r) <> 2
     or not exists (select 1 from pg_db_role_setting s where s.setrole = (select oid from pg_roles where rolname = r)
                    and 'default_transaction_read_only=on' = any (s.setconfig)
                    and exists (select 1 from unnest(s.setconfig) c where c like 'statement\_timeout=%')) then
    raise exception 's66 B25: % lacks its connection limit, read-only default or statement timeout', r;
  end if;
  if coalesce(current_setting('app.settings.jwt_secret', true), '') <> ''
     or exists (select 1 from pg_db_role_setting s, unnest(s.setconfig) c where c ilike '%jwt\_secret%') then
    raise exception 's66 B26: a JWT secret is readable from database settings';
  end if;
  k := k + 6;

  -- B27: as the role itself, not just the catalog (db review M5)
  execute format('grant %I to postgres with set true, inherit false', r);
  execute format('set local role %I', r);
  perform count(*) from public.jc_communities;
  perform count(*) from storage.objects;
  perform count(*) from supabase_migrations.schema_migrations;
  select count(*) into n from jc_private.backup_auth_export() e where e.rec ->> 'email' = 'b66@bkp.test';
  if n <> 1 then execute 'reset role'; raise exception 's66 B27a: export as the role gave % rows for the probe user', n; end if;
  begin
    delete from public.jc_communities where false;
    execute 'reset role'; raise exception 's66 B27b: % could run a delete', r;
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from auth.users limit 1;
    execute 'reset role'; raise exception 's66 B27c: % read auth.users directly', r;
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from vault.secrets limit 1;
    execute 'reset role'; raise exception 's66 B27d: % read vault', r;
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
  k := k + 4;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's66_backup_reader: % checks passed', k;
end
$t$;
