#!/bin/bash
# BKP-b row 4: restore a backup into a throwaway, socket-only Postgres 17 and print per-table row counts.
# Usage (as the operator, no sudo):  bash restore-rehearsal.sh <folder holding accounts.csv, public.dump, extra.dump>
# A bare Postgres lacks Supabase's own schemas, so this makes stand-ins first: the roles, auth.uid(), auth.users /
# auth.identities (id + the exported record), pgcrypto in `extensions`. Into a NEW Supabase project the real ones exist.
# The throwaway server listens on no network port and is stopped and deleted at the end.
set -uo pipefail
D=${1:?folder}
P=/opt/homebrew/opt/postgresql@17/bin
T=$(mktemp -d /tmp/bkp-rehearsal.XXXXXX); PGDATA=$T/data; SOCK=$T
trap '"$P/pg_ctl" -D "$PGDATA" -m fast stop >/dev/null 2>&1; rm -rf "$T"' EXIT
"$P/initdb" -D "$PGDATA" -U postgres -A trust >/dev/null || exit 1
"$P/pg_ctl" -D "$PGDATA" -o "-c listen_addresses='' -k $SOCK -p 55432" -l "$T/server.log" -w start >/dev/null || exit 1
q() { "$P/psql" -X -q -h "$SOCK" -p 55432 -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }

q <<'SQL' || exit 1
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create role supabase_storage_admin nologin; create role jc_backup_reader nologin;
create schema auth; create schema extensions; create schema storage; create schema supabase_migrations;
create schema vault; create schema cron; create schema net;
create extension pgcrypto with schema extensions;
create type storage.buckettype as enum ('STANDARD','ANALYTICS','VECTOR');
create function storage.protect_delete() returns trigger language plpgsql as 'begin return old; end';
create function storage.update_updated_at_column() returns trigger language plpgsql as 'begin return new; end';
create function auth.uid() returns uuid language sql stable as 'select null::uuid';
create function auth.role() returns text language sql stable as 'select null::text';
create function auth.jwt() returns jsonb language sql stable as 'select null::jsonb';
create table auth.users (id uuid primary key, rec jsonb not null);
create table auth.identities (id uuid primary key, user_id uuid references auth.users(id), rec jsonb not null);
SQL
# accounts first (public rows point at auth.users)
q <<SQL || exit 1
create temp table acc (tbl text, rec jsonb);
\copy acc from '$D/accounts.csv' with (format csv, header)
insert into auth.users select (rec->>'id')::uuid, rec from acc where tbl = 'users';
insert into auth.identities select (rec->>'id')::uuid, (rec->>'user_id')::uuid, rec from acc where tbl = 'identities';
SQL

echo "== restore errors (public.dump)"
"$P/pg_restore" -h "$SOCK" -p 55432 -U postgres -d postgres --no-owner --no-acl "$D/public.dump" 2>&1 \
  | grep -E '^pg_restore: error' | sed -E 's/^pg_restore: error: //' | cut -c1-180 | sort | uniq -c
echo "== restore errors (extra.dump)"
"$P/pg_restore" -h "$SOCK" -p 55432 -U postgres -d postgres --no-owner --no-acl "$D/extra.dump" 2>&1 \
  | grep -E '^pg_restore: error' | sed -E 's/^pg_restore: error: //' | cut -c1-180 | sort | uniq -c

echo "== row counts (schema.table count)"
q -At -F ' ' <<'SQL'
select n.nspname || '.' || c.relname,
       (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r','p') and (n.nspname = 'public' or (n.nspname, c.relname) in
      (('auth','users'),('auth','identities'),('storage','objects'),('storage','buckets'),('supabase_migrations','schema_migrations')))
order by 1;
SQL
echo "== functions restored: $(q -At -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','jc_private')")"
echo "== policies restored: $(q -At -c "select count(*) from pg_policies where schemaname='public'")"
