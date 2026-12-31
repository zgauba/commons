#!/bin/bash
# RHC: the part that runs where Postgres 17 is (the Mac mini, or this Mac with --here). rehearse.sh and compare_live.sh copy
# the repo's files into a private temp folder and start this; don't call it by hand.
#
#   run.sh <temp folder> suite [--parts N] [--residents] [--times] [--probe]
#   run.sh <temp folder> catalog
#   run.sh <temp folder> apply          (self-test: what build_apply.sh prints is all or nothing, and gives up in time)
#   run.sh <temp folder> guard          (self-test: a server WITHOUT the copy's mark must refuse a rehearsal)
#
# It builds a throwaway Postgres in that folder (no network port, only a socket file inside the folder), replays the repo's
# migrations as the ordinary `postgres` role, then runs the suite, or prints the catalog for the comparison. Whatever
# happens (pass, failure, Ctrl-C, a dropped connection) it stops the server and deletes the folder.
# It opens no connection to anything but that socket.
set -uo pipefail
export LC_ALL=C PGCLIENTENCODING=UTF8   # the same on every machine
T=$1; MODE=$2; shift 2
case "$T" in /tmp/rhc.??????) ;; *) echo "run.sh: not a rehearsal folder: $T" >&2; exit 2 ;; esac   # it is deleted at the end
PARTS=4; RESIDENTS=""; TIMES=""; PROBE=""
while [ $# -gt 0 ]; do case "$1" in
  --parts) PARTS=$2; shift 2 ;; --residents) RESIDENTS=--residents; shift ;; --times) TIMES=1; shift ;; --probe) PROBE=1; shift ;;
  *) echo "run.sh: unknown option $1" >&2; exit 2 ;;
esac; done
MIN_CHECKS=9381      # the rehearsal of 2026-12-31 (RMV, Remove takes someone out of Commons). Raise it as the suite grows; lower it only when checks are removed on purpose
MAX_SECONDS=900      # give up after 15 minutes, whatever is stuck
SQL=$T/repo/tests/sql
MIGRATIONS=$T/repo/supabase/commons/migrations
WATCHER=""

# ===== always clean up
cleanup() {
  trap '' HUP INT TERM PIPE
  [ -n "$WATCHER" ] && kill "$WATCHER" 2>/dev/null
  if [ -f "$T/data/postmaster.pid" ]; then "$PG/pg_ctl" -D "$T/data" -m immediate -w stop >/dev/null 2>&1; fi
  wait 2>/dev/null
  rm -rf "$T"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM PIPE
say() { echo "$*" >&2; }
fail() { say "FAIL: $*"; exit 1; }

# The caller holds our standard input open for as long as it is there. When it goes away (Ctrl-C, a killed or dropped ssh)
# the read ends and this run stops itself; the same after MAX_SECONDS.
exec 9<&0 </dev/null
( trap - EXIT HUP INT TERM PIPE; read -r -t "$MAX_SECONDS" _ <&9; kill -TERM $$ 2>/dev/null ) >/dev/null 2>&1 &
WATCHER=$!
exec 9<&-

# ===== a throwaway server
PG=${PG17_BIN:-/opt/homebrew/opt/postgresql@17/bin}
case "$("$PG/postgres" --version 2>/dev/null)" in *" 17."*) ;; *) fail "no Postgres 17 in $PG (set PG17_BIN to its bin folder)" ;; esac
started=$SECONDS
# the mark the guard in build_dryrun.sh looks for (cluster_name): it can only be set when a server starts
MARK=commons-rehearsal-copy; [ "$MODE" = guard ] && MARK=not-the-copy
# same text sorting (ICU en-US) and time zone (UTC, whatever this Mac's is) as live; compare_live.sh checks both
"$PG/initdb" -D "$T/data" -U supabase_admin -A trust -E UTF8 --locale=en_US.UTF-8 --locale-provider=icu --icu-locale=en-US \
  >"$T/log" 2>&1 || { tail -5 "$T/log" >&2; fail "could not create the copy"; }
"$PG/pg_ctl" -D "$T/data" -l "$T/log" -w start -o "-c cluster_name=$MARK -c timezone=UTC -c listen_addresses='' -k $T \
  -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c autovacuum=off" >/dev/null 2>&1 </dev/null \
  || { tail -5 "$T/log" >&2; fail "could not start the copy"; }
psql_as() { local role=$1 db=$2; shift 2; "$PG/psql" -X -q -h "$T" -U "$role" -d "$db" -v ON_ERROR_STOP=1 "$@"; }
# for anything that could hang: bash only acts on a stop signal while it waits, not while a command runs in front
psql_wait() { psql_as "$@" >"$T/out" 2>&1 & wait $!; }

psql_wait supabase_admin postgres -1 -f "$SQL/copy/stand_ins.sql" || { grep -m3 ERROR "$T/out" >&2; fail "the Supabase stand-ins did not load"; }

# ===== the repo's migrations, except the ones under test
# pg_cron and pg_net can't be installed here: their stand-ins are in stand_ins.sql, so those two lines are skipped
for f in "$MIGRATIONS"/*.sql "$T"/pending/*/*.sql; do
  [ -f "$f" ] || continue
  sed -E 's/^(create extension if not exists (pg_cron|pg_net)( |;).*)$/-- not on the copy: \1/' "$f" >"$T/m.sql" && cp "$T/m.sql" "$f"
done
pending=(); pending_names=" "
for f in "$T"/pending/*/*.sql; do [ -f "$f" ] && pending+=("$f") && pending_names="$pending_names$(basename "$f") "; done
applied=0
for f in "$MIGRATIONS"/*.sql; do
  name=$(basename "$f" .sql)
  case "$pending_names" in *" $name.sql "*) continue ;; esac
  psql_wait postgres postgres -1 -f "$f" || { grep -m3 -E 'ERROR|DETAIL' "$T/out" | sed "s|$T/||" >&2; fail "migration $name.sql does not apply to the copy"; }
  echo "insert into supabase_migrations.schema_migrations (version, name) values ('${name%%_*}', '${name#*_}');"
  applied=$((applied + 1))
done >"$T/history.sql"
applied=$(wc -l <"$T/history.sql" | tr -d ' ')
[ "$applied" -gt 0 ] || fail "no migrations found"
psql_as postgres postgres -f "$T/history.sql" >"$T/out" 2>&1 || fail "could not write the migration history"
say "copy built in $((SECONDS - started)) s: $applied migrations applied, ${#pending[@]} under test"

# ===== nobody in it (contract row 3)
people=$(psql_as supabase_admin postgres -At -F ' ' -c "select (select count(*) from auth.users) + (select count(*) from public.jc_accounts),
  (select count(*) from public.jc_homes), (select count(*) from public.jc_pets)") || fail "could not count the people in the copy"
say "people in it before the tests: accounts ${people%% *}, homes $(echo "$people" | cut -d' ' -f2), pets ${people##* }"
[ "$people" = "0 0 0" ] || fail "the copy is not empty: a migration adds people"

if [ "$MODE" = catalog ]; then
  psql_as postgres postgres -At -f "$SQL/copy/catalog.sql" || fail "could not read the copy's catalog"
  exit 0
fi

build() { sh "$SQL/build_dryrun.sh" "$@" 2>"$T/out" || { cat "$T/out" >&2; return 1; }; }

# ===== the guard (contract row 6), with the most careless client there is: one that carries on after every error
if [ "$MODE" = guard ]; then
  build ${pending[@]+"${pending[@]}"} >"$T/refused.sql" || fail "could not put the rehearsal together"
  state() { psql_as postgres postgres -At -f "$SQL/copy/catalog.sql" && "$PG/pg_dump" -h "$T" -U supabase_admin --data-only --restrict-key=x postgres; }
  state >"$T/state1" || fail "could not read the server before"
  "$PG/psql" -X -h "$T" -U postgres -d postgres -v ON_ERROR_STOP=0 -f "$T/refused.sql" >"$T/refused.out" 2>&1
  state >"$T/state2" || fail "could not read the server after"
  first=$(grep -m1 -E 'ERROR|NOTICE' "$T/refused.out" | sed -E 's/^psql:[^:]*:[0-9]+: //'); say "$first"
  case "$first" in "ERROR:  REHEARSAL REFUSED: "*"Run: tests/sql/rehearse.sh"*) ;; *) fail "the first message was not the refusal" ;; esac
  others=$(grep 'ERROR: ' "$T/refused.out" | sed 1d | grep -vc 'current transaction is aborted'); [ "$others" = 0 ] || fail "$others statements ran after the refusal"
  cmp -s "$T/state1" "$T/state2" || fail "something changed"
  say "guard: refused at the first statement; $(wc -l <"$T/state1" | tr -d ' ') lines of structure and data the same before and after"
  exit 0
fi

# ===== applying to live (contract row 7), tried here: clean, with one busy table, and with two busy tables one after the other
if [ "$MODE" = apply ]; then
  sh "$SQL/build_apply.sh" "${pending[0]}" >"$T/apply.sql" || fail "build_apply.sh refused the migration"
  version=$(basename "${pending[0]}"); version=${version%%_*}
  for d in clean one_busy two_busy; do "$PG/createdb" -h "$T" -U supabase_admin -O postgres -T postgres "$d" || fail "could not make $d"; done
  hold() { psql_as postgres "$1" -c "begin; lock table $2 in access share mode; select pg_sleep($3); commit" >/dev/null 2>&1 & }
  hold one_busy public.jc_homes 9; hold two_busy public.jc_homes 4; hold two_busy public.jc_pets 12; sleep 1
  try() {
    local s=$SECONDS
    psql_as postgres "$1" -f "$T/apply.sql" >"$T/$1.out" 2>&1
    echo "$1: $(grep -m1 -oE '(ERROR|FATAL): .*' "$T/$1.out" || echo applied), history rows $(psql_as postgres "$1" -At -c "select count(*) from supabase_migrations.schema_migrations where version = '$version'"), new columns $(psql_as postgres "$1" -At -c "select count(*) from pg_attribute where attname = 'planted' and not attisdropped"), gave up or finished within 8 s: $([ $((SECONDS - s)) -le 8 ] && echo yes || echo no)" >"$T/$1.said"
  }
  try clean & a=$!; try one_busy & b=$!; try two_busy & c=$!; wait $a $b $c
  cat "$T"/clean.said "$T"/one_busy.said "$T"/two_busy.said >&2
  exit 0
fi

# ===== the suite: each part in its own database, side by side, so no part waits for another's locks
if [ -n "$PROBE" ]; then
  probe_args=()
  for f in "$T"/before/*/*.sql; do [ -f "$f" ] && probe_args+=(--before "$f"); done
  for f in "$T"/after/*/*.sql; do [ -f "$f" ] && probe_args+=(--after "$f"); done
  for f in "$T"/around/*/*.sql; do [ -f "$f" ] && probe_args+=(--around "$f"); done
fi
suite_started=$SECONDS
parts=(); pids=()
for ((k = 1; k <= PARTS; k++)); do
  parts+=("part$k"); build --part "$k/$PARTS" $RESIDENTS ${pending[@]+"${pending[@]}"} >"$T/part$k.sql" || fail "could not put part $k together"
done
if [ -n "$PROBE" ]; then parts+=(probe); build --probe "${probe_args[@]}" ${pending[@]+"${pending[@]}"} >"$T/probe.sql" || fail "could not put the probe together"; fi
for p in "${parts[@]}"; do
  "$PG/createdb" -h "$T" -U supabase_admin -O postgres -T postgres "$p" >"$T/out" 2>&1 || { cat "$T/out" >&2; fail "could not make a database for $p"; }
done
run_part() {
  local s=$SECONDS
  psql_as postgres "$1" -f "$T/$1.sql" >"$T/$1.out" 2>&1; echo $? >"$T/$1.exit"
  echo $((SECONDS - s)) >"$T/$1.seconds"
}
for p in "${parts[@]}"; do run_part "$p" & pids+=($!); done
for pid in "${pids[@]}"; do wait "$pid"; done

# ===== the verdict: a part passes only if its one error is zz_finish's own line, raised from zz_finish
bad=0; total=0
for p in "${parts[@]}"; do
  secs=$(cat "$T/$p.seconds" 2>/dev/null); code=$(cat "$T/$p.exit" 2>/dev/null)
  errors=$(grep -E '^psql:.*(ERROR|FATAL|PANIC): |^psql: error' "$T/$p.out"); first=$(echo "$errors" | head -1)
  line=$(echo "$first" | sed -nE 's/^psql:[^:]*:([0-9]+): .*/\1/p')
  finish=$(grep -n '^-- ===== finish: ' "$T/$p.sql" | tail -1 | cut -d: -f1)
  checks=$(echo "$first" | sed -nE 's/^.*: ERROR:  ALL_TESTS_PASSED \(([0-9]+) checks\)$/\1/p')
  if [ "$code" = 3 ] && [ -n "$checks" ] && [ "$(echo "$errors" | wc -l | tr -d ' ')" = 1 ] && [ "$line" -gt "$finish" ] \
     && { [ "$checks" -gt 0 ] || [ "$p" = probe ]; }; then
    say "$p: $checks checks passed, $secs s"
    [ "$p" = probe ] && sed -nE 's/^.*NOTICE:  (TIME .*)$/\1/p' "$T/probe.out" >&2   # a speed probe's result
    [ "$p" = probe ] || total=$((total + checks))
  else
    bad=1
    if [ -n "$line" ]; then
      where=$(head -n "$line" "$T/$p.sql" | grep -E '^-- ===== ' | tail -1 | sed 's/^-- ===== //')
      say "$p FAILED in ${where:-the guard}:"; grep -A6 -m1 -F -- "$first" "$T/$p.out" | sed -E "s|^psql:[^:]*:[0-9]+: ||" | cut -c1-600 >&2
    else say "$p FAILED: it ended without a result (exit code ${code:-none})"; tail -3 "$T/$p.out" | cut -c1-600 >&2; fi
  fi
done

# every test file ran exactly once, whichever part it was in
ran=$(for ((k = 1; k <= PARTS; k++)); do sed -nE 's/^.*NOTICE:  FILE ([^ ]+\.test\.sql) .*/\1/p' "$T/part$k.out"; done | sort)
expected=$(cd "$SQL" && ls ./*.test.sql | sed 's|^\./||' | sort)
files=$(echo "$expected" | wc -l | tr -d ' ')
[ "$bad" = 0 ] || fail "the rehearsal did not pass"
[ "$ran" = "$expected" ] || { diff <(echo "$expected") <(echo "$ran") | grep '^[<>]' >&2; fail "not every test file ran exactly once (< never ran, > ran again)"; }
[ "$total" -ge "$MIN_CHECKS" ] || fail "only $total checks ran; the suite has at least $MIN_CHECKS"
say "$total checks passed: $files test files, each in exactly one of $PARTS parts; tests $((SECONDS - suite_started)) s, everything $((SECONDS - started)) s"
if [ -n "$TIMES" ]; then
  for ((k = 1; k <= PARTS; k++)); do
    sed -nE 's/^.*NOTICE:  FILE ([^ ]+) ([0-9.]+)$/\1 \2/p' "$T/part$k.out" |
      awk '{ if (name ~ /\.test\.sql$/) printf "%s %.1f\n", name, $2 - at; name = $1; at = $2 }'
  done | sort
fi
exit 0
