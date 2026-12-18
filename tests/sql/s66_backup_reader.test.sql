-- BKP-a: the backup login reads everything worth backing up and can change nothing (docs/plans/BKP-contract.md).
-- Runs as postgres and asks the catalog about jc_backup_reader; touches no community.

do $t$
declare
  r text := 'jc_backup_reader';
  k int := 0; n int; v_list text;
begin
  -- #1 the role: no sign-in until the operator sets one, bypasses RLS, no other power, member of nothing
  select count(*) into n from pg_roles
  where rolname = r and not rolcanlogin and rolbypassrls and not rolsuper and not rolcreaterole
    and not rolcreatedb and not rolreplication;
  if n <> 1 then raise exception 's66 B01: role % missing or has the wrong attributes', r; end if;
  k := k + 1;
  select count(*) into n from pg_auth_members m join pg_roles x on x.oid = m.member where x.rolname = r;
  if n <> 0 then raise exception 's66 B02: % is a member of % role(s)', r, n; end if;
  k := k + 1;

  -- #2 reads every table in public, the photo index, the migration history, and auth minus the 11 unshared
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
  insert into auth.users (id, email, encrypted_password)
  values ('00000000-0000-4000-8000-000000006601', 'b66@bkp.test', 'not-a-real-hash');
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
  select string_agg(c.oid::regclass::text, ', '), count(*) into v_list, n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname in ('public', 'auth', 'storage', 'supabase_migrations', 'cron', 'vault')
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and has_schema_privilege(r, s.oid, 'usage')
    and has_table_privilege(r, c.oid, 'insert,update,delete,truncate,references,trigger');
  if n <> 0 then raise exception 's66 B10: % can write to: %', r, v_list; end if;
  k := k + 1;
  select string_agg(c.oid::regclass::text, ', '), count(*) into v_list, n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname in ('public', 'auth', 'storage', 'supabase_migrations', 'cron', 'vault') and c.relkind = 'S'
    and has_schema_privilege(r, s.oid, 'usage')
    and case when c.relkind = 'S' then has_sequence_privilege(r, c.oid, 'usage,update') else false end;
  if n <> 0 then raise exception 's66 B11: % can advance or set sequences: %', r, v_list; end if;
  k := k + 1;
  select string_agg(p.oid::regprocedure::text, ', '), count(*) into v_list, n
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where ((s.nspname = 'public' and p.proname like 'jc\_%') or s.nspname = 'jc_private')
    and p.oid <> 'jc_private.backup_auth_export()'::regprocedure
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

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's66_backup_reader: % checks passed', k;
end
$t$;
