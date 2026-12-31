#!/bin/bash
# CMP-c1: two real sessions at once, which one test transaction can't show (contract rows 2 and 3).
#   tests/sql/probes/cmpc1_two_sessions.sh [migration file to try in place of the repo's]
# By hand, under the Mac mini's locks (docs/plans/PARALLEL-lanes.md); under a minute. Never CI, never live: it builds its own throwaway
# Postgres on the Mac mini, as tests/sql/copy/run.sh does, with no network port, and deletes it. Every person and place is made up.
# In each case the first session reports and holds its transaction; the second must be seen waiting for a lock before the first ends.
set -uo pipefail
repo=$(cd "$(dirname "$0")/../../.." && pwd); HOST=${REHEARSE_HOST:-macmini}
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
mkdir -p "$D/m"; cp "$repo"/supabase/commons/migrations/*.sql "$D/m/" && cp "$repo/tests/sql/copy/stand_ins.sql" "$D/" || exit 1
[ $# = 0 ] || cp "$1" "$D/m/20270102100000_cmp_c1_reports.sql" || exit 1
cat >"$D/fixtures.sql" <<'SQL'
insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values ('testville2s', 'Testville 2S', 24.53, 54.43, 'Asia/Dubai', '{"community": {"enabled": true}}');
insert into jc_villages (community_id, key, name_en) values ('testville2s', 'north', 'North');
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000002510' || x)::uuid, x || '@two.test' from generate_series(1, 2) x;
insert into jc_accounts (user_id, community_id) select ('00000000-0000-4000-8000-00000002510' || x)::uuid, 'testville2s' from generate_series(1, 2) x;
insert into jc_homes (community_id, village_key, home_type, number_raw) values ('testville2s', 'north', 'villa', '1'), ('testville2s', 'north', 'villa', '2');
insert into jc_home_members (user_id, community_id, home_id, via) select ('00000000-0000-4000-8000-00000002510' || number_raw)::uuid, 'testville2s', id, 'claim' from jc_homes where community_id = 'testville2s';
insert into jc_places (id, community_id, grp, kind, name_en, status) select ('00000000-0000-4000-8000-00000002520' || x)::uuid, 'testville2s', 'parks', 'park', 'Park ' || x || ' (sample)', 'open' from generate_series(1, 3) x;
SQL
cat >"$D/go.sh" <<'SH'
set -uo pipefail; export LC_ALL=C PGCLIENTENCODING=UTF8; T=$1; PG=/opt/homebrew/opt/postgresql@17/bin
"$PG/initdb" -D "$T/data" -U supabase_admin -A trust -E UTF8 --locale=en_US.UTF-8 --locale-provider=icu --icu-locale=en-US >"$T/log" 2>&1 || exit 1
"$PG/pg_ctl" -D "$T/data" -l "$T/log" -w start -o "-c cluster_name=commons-rehearsal-copy -c timezone=UTC -c listen_addresses='' -k $T -c fsync=off -c synchronous_commit=off" >/dev/null 2>&1 </dev/null || exit 1
q() { "$PG/psql" -X -q -At -h "$T" -U "$1" -d postgres -v ON_ERROR_STOP=1 "${@:2}" </dev/null 2>&1; }
q supabase_admin -1 -f "$T/stand_ins.sql" >"$T/out" || { tail -3 "$T/out"; exit 1; }
for f in "$T"/m/*.sql; do
  sed -E 's/^(create extension if not exists (pg_cron|pg_net)( |;).*)$/-- \1/' "$f" >"$T/one.sql"
  q postgres -1 -f "$T/one.sql" >"$T/out" || { echo "$(basename "$f"): $(grep -m1 ERROR "$T/out")"; exit 1; }
done
q postgres -1 -f "$T/fixtures.sql" || exit 1
bad=0
place() { echo "00000000-0000-4000-8000-00000002520$1"; }
report() { echo "select set_config('request.jwt.claims', '{\"sub\": \"00000000-0000-4000-8000-00000002510$1\", \"role\": \"authenticated\"}', true) is null; set local role authenticated; select jc_place_report('$(place "$2")', '$3', null, null, null) ->> 'outcome';"; }
one() { q postgres -c "begin; $(report "$@") commit" | tail -1; }
# race <name> <expected second answer> <expected first> <first report> -- <second report>
race() {
  local name=$1 want=$2 first=$3 a=$4 b=$5 waited=no pa pb i
  # the first session ends only after the second is seen waiting for it, or after 5 seconds
  q postgres -c "begin; $(report $a) do \$\$ begin for i in 1..100 loop
      perform pg_stat_clear_snapshot(); exit when exists (select 1 from pg_locks where not granted); perform pg_sleep(0.05); end loop; end \$\$; commit" >"$T/a" & pa=$!
  for i in $(seq 1 100); do [ "$(q postgres -c "select count(*) from pg_stat_activity where wait_event = 'PgSleep'")" = 1 ] && break; done
  q postgres -c "begin; $(report $b) commit" >"$T/b" & pb=$!
  for i in $(seq 1 100); do [ "$(q postgres -c 'select count(*) from pg_locks where not granted')" -gt 0 ] && { waited=yes; break; }; kill -0 $pb 2>/dev/null || break; done
  wait $pa $pb
  a=$(grep -v '^[tf]$' "$T/a" | tr '\n' ' '); b=$(grep -v '^[tf]$' "$T/b" | tr '\n' ' ')
  echo "$name: first: ${a:-nothing}| second: ${b:-nothing}| second waited: $waited"
  [ "$waited" = yes ] || bad=1
  case "$a" in "$first"*) ;; *) bad=1 ;; esac
  case "$b" in "$want"*) ;; *) bad=1 ;; esac
}
race "two homes close one place" "closed" "counted" "1 1 temp_closed" "2 1 temp_closed"
s=$(q postgres -c "select status || ' ' || (select count(*) from jc_place_reports r where r.place_id = p.id and r.to_check) from jc_places p where id = '$(place 1)'")
echo "  after: $s in Places to Check"; [ "$s" = "closed_now 2" ] || bad=1
q postgres -c "delete from jc_place_reports" >/dev/null
for i in $(seq 1 19); do one 1 2 open >/dev/null; done
race "one home, its 20th report twice" "ERROR:  RATE_LIMITED" "checked" "1 2 open" "1 3 open"
s=$(q postgres -c "select count(*) from jc_place_reports"); echo "  after: $s reports"; [ "$s" = 20 ] || bad=1
[ $bad = 0 ] && echo "TWO SESSIONS PASS" || { echo "TWO SESSIONS FAIL"; exit 1; }
SH
COPYFILE_DISABLE=1 tar -cf - -C "$D" . | ssh -T -o BatchMode=yes "$HOST" 'T=$(mktemp -d /tmp/rhc.XXXXXX); trap "/opt/homebrew/opt/postgresql@17/bin/pg_ctl -D $T/data -m immediate -w stop >/dev/null 2>&1; rm -rf $T" EXIT; trap "exit 130" HUP INT TERM PIPE; tar -xf - -C "$T"; bash "$T/go.sh" "$T"'
