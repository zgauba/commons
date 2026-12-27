-- RHC row 5: what the database IS (tables, rules, functions, who may do what), one line per item:
--   kind <tab> name <tab> definition
-- compare_live.sh runs this same file on the live database and on the copy, then compares the lines.
--
-- READ ONLY, and it takes no lock that can hold up a sign-in: a read-only transaction over Postgres' own catalog, with
-- a 2-second lock limit. It reads no resident, account or file rows. The two ordinary tables it reads are pg_cron's job
-- list (contract row 5: "scheduled jobs") and the photo folders' own settings (public or not, size, file types).
-- The output is saved in a public repo, and something typed straight into live could hold a secret. So function bodies, job
-- commands and what a trigger passes on are shown only as a fingerprint, and keys of the usual shapes, email addresses and passwords in a
-- web address are hidden.
--
-- Made comparable: lists are sorted, a grant is shown as role + rights (not who granted it), missing grants are written
-- out as Postgres' default, and only search_path decides whether names are prefixed.
begin transaction read only;
set local statement_timeout = '30s';
set local lock_timeout = '2s';
set local search_path = pg_catalog;

with
rights as (  -- who may do what, as "role=RIGHT,RIGHT role=…"
  select kind, oid, string_agg(role || '=' || privs, ' ' order by role) acl from (
    select o.kind, o.oid, case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end as role,
           string_agg(distinct a.privilege_type || case when a.is_grantable then '*' else '' end, ','
                      order by a.privilege_type || case when a.is_grantable then '*' else '' end) privs
      from (select 'rel' kind, oid, coalesce(relacl, acldefault(case relkind when 'S' then 's'::"char" else 'r'::"char" end, relowner)) acl
              from pg_class where relkind in ('r', 'p', 'v', 'm', 'S')
            union all select 'fn', oid, coalesce(proacl, acldefault('f', proowner)) from pg_proc
            union all select 'ns', oid, coalesce(nspacl, acldefault('n', nspowner)) from pg_namespace
            union all select 'type', oid, coalesce(typacl, acldefault('T', typowner)) from pg_type
            union all select 'default', oid, defaclacl from pg_default_acl) o,
           lateral aclexplode(o.acl) a
     group by 1, 2, 3) x
  group by 1, 2),
extension_owned as (select classid, objid from pg_depend where deptype = 'e'),
-- Commons' own schemas: everything that is neither Postgres' nor Supabase's. A schema added to live by hand shows up.
ours as (
  select oid, nspname from pg_namespace
   where nspname !~ '^pg_' and nspname not in ('information_schema', 'auth', 'cron', 'extensions', 'graphql', 'graphql_public',
         'net', 'pgbouncer', 'realtime', 'storage', 'supabase_migrations', 'vault')),
-- a role Supabase made: anything it does not own in one of its schemas was put there by hand or by Commons
supabase_role as (
  -- by exact name, so that one made by hand can't hide behind a Supabase-like name
  select oid from pg_roles where rolname ~ '^pg_' or rolname in ('supabase_admin', 'supabase_auth_admin', 'supabase_etl_admin',
         'supabase_functions_admin', 'supabase_privileged_role', 'supabase_read_only_user', 'supabase_realtime_admin',
         'supabase_replication_admin', 'supabase_storage_admin', 'cli_login_postgres', 'pgbouncer', 'dashboard_user')),
rel as (
  select c.*, format('%I.%I', n.nspname, c.relname) as name from pg_class c join ours n on n.oid = c.relnamespace),
-- the Supabase tables the app and the tests use: the copy has stand-ins for them (stand_ins.sql)
supabase_rel as (
  select c.*, format('%I.%I', n.nspname, c.relname) as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where (n.nspname, c.relname) in (('auth', 'users'), ('auth', 'identities'), ('auth', 'sessions'), ('auth', 'refresh_tokens'),
                                    ('storage', 'objects'), ('storage', 'buckets'))),
items as (
  select 'setting' kind, 'postgres major version' name, split_part(current_setting('server_version'), '.', 1) def
  union all
  select 'setting', 'text sorting', concat_ws(' ', datlocprovider::text, datlocale, pg_encoding_to_char(encoding))
    from pg_database where datname = current_database()
  union all
  select 'setting', 'time zone', current_setting('TimeZone')
  union all
  -- names only: Supabase used to keep a key in one of these
  select 'setting', 'set on the database', coalesce(string_agg(concat_ws(' for ', split_part(c, '=', 1), nullif(s.setrole, 0)::regrole::text), ', ' order by c, s.setrole::regrole::text), 'none')
    from pg_db_role_setting s join pg_database d on d.oid = s.setdatabase, unnest(s.setconfig) c
   where d.datname = current_database()
  union all
  select 'extension', extname, 'installed' from pg_extension
  union all
  select 'role', rolname, concat_ws(' ', case when rolsuper then 'SUPERUSER' end, case when rolinherit then 'inherit' end,
           case when rolcreaterole then 'createrole' end, case when rolcreatedb then 'createdb' end, case when rolcanlogin then 'login' end,
           case when rolreplication then 'replication' end, case when rolbypassrls then 'bypassrls' end,
           'settings=' || coalesce((select string_agg(c, '; ' order by c) from unnest(rolconfig) c), 'none'),
           'member of=' || coalesce((select string_agg(m.roleid::regrole::text, ',' order by m.roleid::regrole::text)
                                       from pg_auth_members m where m.member = r.oid), 'none'))
    from pg_roles r where r.oid not in (select oid from supabase_role)
  union all
  -- who can act as one of those roles
  select 'role member', format('%s in %s', m.member::regrole, m.roleid::regrole),
         concat_ws(' ', case when bool_or(m.inherit_option) then 'inherit' end, case when bool_or(m.set_option) then 'set' end,
                   case when bool_or(m.admin_option) then 'admin' end)
    from pg_auth_members m where m.roleid not in (select oid from supabase_role) group by m.member, m.roleid
  union all
  select 'schema', n.nspname, 'owner=' || s.nspowner::regrole || ' ' || coalesce(a.acl, 'no rights')
    from ours n join pg_namespace s using (oid) left join rights a on a.kind = 'ns' and a.oid = n.oid
  union all
  select 'default rights', concat_ws(' ', 'postgres', nullif(d.defaclnamespace, 0)::regnamespace::text, d.defaclobjtype::text), coalesce(a.acl, 'no rights')
    from pg_default_acl d left join rights a on a.kind = 'default' and a.oid = d.oid
   where d.defaclrole = 'postgres'::regrole and (d.defaclnamespace = 0 or d.defaclnamespace in (select oid from ours))
  union all
  select case r.relkind when 'S' then 'sequence' when 'v' then 'view' when 'm' then 'view' else 'table' end, r.name,
         concat_ws(' ', 'owner=' || r.relowner::regrole, case when r.relrowsecurity then 'RLS' else 'NO-RLS' end,
                   case when r.relforcerowsecurity then 'FORCED' end, case r.relpersistence when 'u' then 'UNLOGGED' end,
                   'options=' || array_to_string(r.reloptions, ','), a.acl,
                   case when r.relkind in ('v', 'm') then md5(pg_get_viewdef(r.oid)) end,
                   (select concat_ws(' ', format_type(seqtypid, null), seqstart, seqincrement, seqmin, seqmax, seqcycle)
                      from pg_sequence where seqrelid = r.oid))
    from rel r left join rights a on a.kind = 'rel' and a.oid = r.oid where r.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
  union all
  select 'supabase table', r.name, concat_ws(' ', 'owner=' || r.relowner::regrole, case when r.relrowsecurity then 'RLS' else 'NO-RLS' end,
         (select string_agg(x, ' ' order by x) from regexp_split_to_table(a.acl, ' ') x where x ~ '^(PUBLIC|anon|authenticated|service_role|postgres|jc_[a-z_]+)='))
    from supabase_rel r left join rights a on a.kind = 'rel' and a.oid = r.oid
  union all
  select case when r.ours then 'column' else 'supabase column' end, r.name || '.' || at.attname,
         concat_ws(' ', case when r.ours then '#' || (select count(*) from pg_attribute b where b.attrelid = at.attrelid
                                                       and b.attnum between 1 and at.attnum and not b.attisdropped) end, format_type(at.atttypid, at.atttypmod), case when at.attnotnull then 'not null' end,
                   case at.attgenerated when 's' then 'generated' when '' then case when d.oid is not null then 'default' end end,
                   pg_get_expr(d.adbin, d.adrelid), case when at.attidentity <> '' then 'identity ' || at.attidentity::text end,
                   -- rights given on one column only
                   (select string_agg(x.grantee::regrole || '=' || x.privilege_type, ' ' order by x.grantee::regrole::text, x.privilege_type)
                      from aclexplode(at.attacl) x))
    from (select oid, name, relkind, true ours from rel union all select oid, name, relkind, false from supabase_rel) r
    join pg_attribute at on at.attrelid = r.oid and at.attnum > 0 and not at.attisdropped
    left join pg_attrdef d on d.adrelid = at.attrelid and d.adnum = at.attnum where r.relkind in ('r', 'p', 'v', 'm', 'f')
  union all
  select case when r.ours then 'constraint' else 'supabase constraint' end, r.name || ' ' || c.conname,
         pg_get_constraintdef(c.oid) || case when c.convalidated then '' else ' NOT CHECKED YET' end
    from (select oid, name, true ours from rel union all select oid, name, false from supabase_rel) r
    join pg_constraint c on c.conrelid = r.oid
  union all
  select case when r.ours then 'index' else 'supabase index' end, r.name || ' ' || i.indexrelid::regclass,
         pg_get_indexdef(i.indexrelid) || case when i.indisvalid then '' else ' INVALID' end
    from (select oid, name, true ours from rel union all select oid, name, false from supabase_rel) r
    join pg_index i on i.indrelid = r.oid
  union all
  select 'trigger', t.tgrelid::regclass || ' ' || t.tgname, case when t.tgnargs = 0 then pg_get_triggerdef(t.oid)
              else regexp_replace(pg_get_triggerdef(t.oid), '( EXECUTE FUNCTION [^(]+)\(.*\)$', '\1') || '(passes ' || md5(encode(t.tgargs, 'hex')) || ')' end || ' enabled=' || t.tgenabled::text
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
   where not t.tgisinternal and (n.oid in (select oid from ours) or n.nspname in ('auth', 'storage'))
  union all
  select 'access rule', format('%I.%I %s', schemaname, tablename, policyname),
         concat_ws(' ', permissive, cmd, 'to', (select string_agg(x::text, ',' order by x::text) from unnest(roles) x),
                   'using', coalesce(qual, '-'), 'check', coalesce(with_check, '-'))
    from pg_policies where schemaname in (select nspname from ours) or schemaname in ('auth', 'storage')
  union all
  select 'function', p.oid::regprocedure::text,
         concat_ws(' ', 'returns', pg_get_function_result(p.oid), 'args(' || pg_get_function_arguments(p.oid) || ')', l.lanname,
                   case when p.prosecdef then 'SECURITY-DEFINER' else 'invoker' end, 'volatile=' || p.provolatile::text,
                   'strict=' || p.proisstrict, 'parallel=' || p.proparallel::text, 'leakproof=' || p.proleakproof, 'kind=' || p.prokind::text,
                   'owner=' || p.proowner::regrole, 'settings=' || coalesce((select string_agg(c, '; ' order by c) from unnest(p.proconfig) c), 'none'),
                   'may call: ' || coalesce(a.acl, 'nobody'),
                   'body=' || md5(coalesce(pg_get_function_sqlbody(p.oid), p.prosrc)))
    from pg_proc p join pg_language l on l.oid = p.prolang left join rights a on a.kind = 'fn' and a.oid = p.oid
   where (p.pronamespace in (select oid from ours)
          or (p.proowner not in (select oid from supabase_role) and p.pronamespace not in (select oid from pg_namespace where nspname ~ '^pg_')) or p.oid in (select to_regprocedure(f) from unnest(array['auth.uid()', 'auth.role()', 'auth.jwt()']) f))
     and not exists (select 1 from extension_owned e where e.classid = 'pg_proc'::regclass and e.objid = p.oid)
  union all
  -- added by hand, or by Commons, to one of Supabase's schemas
  select 'table elsewhere', c.oid::regclass::text, concat_ws(' ', 'owner=' || c.relowner::regrole, c.relkind::text, a.acl)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace left join rights a on a.kind = 'rel' and a.oid = c.oid
   where c.relkind in ('r', 'p', 'v', 'm', 'f') and c.relowner not in (select oid from supabase_role) and n.nspname !~ '^pg_'
     and n.nspname <> 'information_schema' and n.oid not in (select oid from ours)
     and not exists (select 1 from extension_owned e where e.classid = 'pg_class'::regclass and e.objid = c.oid)
  union all
  -- what visitors, signed in or not, may do with the tables of secrets, scheduled jobs and web calls (not their functions)
  select 'visitors'' rights', n.nspname, concat_ws(' ',
         (select string_agg(x, ' ' order by x) from regexp_split_to_table(s.acl, ' ') x where x ~ '^(PUBLIC|anon|authenticated)='),
         (select string_agg(c.relname || ':' || x, ' ' order by c.relname, x)
            from pg_class c join rights r on r.kind = 'rel' and r.oid = c.oid, regexp_split_to_table(r.acl, ' ') x
           where c.relnamespace = n.oid and c.relkind in ('r', 'v') and x ~ '^(PUBLIC|anon|authenticated)='))
    from pg_namespace n left join rights s on s.kind = 'ns' and s.oid = n.oid where n.nspname in ('vault', 'cron', 'net')
  union all
  select 'photo folder', id, concat_ws(' ', case when public then 'PUBLIC' else 'private' end, 'limit=' || coalesce(file_size_limit::text, 'none'),
         'types=' || coalesce(array_to_string(allowed_mime_types, ','), 'any')) from storage.buckets
  union all
  select 'type', format('%I.%I', n.nspname, t.typname),
         concat_ws(' ', t.typtype::text, 'owner=' || t.typowner::regrole, a.acl, format_type(nullif(t.typbasetype, 0), t.typtypmod),
                   (select string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid),
                   (select string_agg(pg_get_constraintdef(c.oid), ' ' order by c.conname) from pg_constraint c where c.contypid = t.oid))
    from pg_type t join ours n on n.oid = t.typnamespace left join rights a on a.kind = 'type' and a.oid = t.oid
   where t.typtype in ('d', 'e', 'r') or (t.typtype = 'c' and exists (select 1 from pg_class c where c.oid = t.typrelid and c.relkind = 'c'))
  union all
  select 'event trigger', evtname, evtevent || ' runs ' || evtfoid::regproc || ' enabled=' || evtenabled::text from pg_event_trigger
  union all
  select 'published to realtime', format('%s %I.%I', pubname, schemaname, tablename), 'published' from pg_publication_tables
  union all
  select 'scheduled job', coalesce(jobname, 'job without a name'), concat_ws(' ', schedule, 'as', username, 'active=' || active, 'command=' || md5(command))
    from cron.job
),
lines as (
  select kind || E'\t' || name || E'\t' || replace(replace(
           regexp_replace(def, '(Bearer\s+|eyJ|sb_secret_|sbp_|sk-|re_)[A-Za-z0-9_.\-]{16,}|[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}|://[^\s/:]+:[^\s@]+@', '[hidden ' || md5(def) || ']', 'gi'),
           E'\n', '\n'), E'\t', '\t') as line from items)
-- the last line carries the count: a cut-off answer has no "end" line, and compare_catalogs.mjs refuses it
select string_agg(line, E'\n' order by line collate "C") || E'\nend\tlines\t' || count(*) as catalog from lines;

commit;
