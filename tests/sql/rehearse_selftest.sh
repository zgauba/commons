#!/bin/bash
# Does the rehearsal fail when it should, refuse when it should, and clean up? (RHC contract rows 2, 4, 5, 6 and 9)
# Run it after any change to rehearse.sh, build_dryrun.sh, compare_live.sh or copy/. About 2 minutes. Never touches live.
#   tests/sql/rehearse_selftest.sh [--here]
#
# Each case plants one fault in a temp copy of this checkout with only a few test files, runs the real command there, and
# checks that it failed for that reason. ("ONLY n checks" is itself one of the cases: a suite that lost tests is no pass.)
set -uo pipefail
repo=$(cd "$(dirname "$0")/../.." && pwd)
export REHEARSE_HOST=${REHEARSE_HOST:-macmini}
here=""; [ "${1:-}" = --here ] && here=--here
W=$(mktemp -d /tmp/rhc-self.XXXXXX); trap 'rm -rf "$W"' EXIT; trap 'exit 130' HUP INT TERM
bad=0
ok() { echo "  ok    $1"; }
no() { echo "  WRONG $1"; bad=1; }
on_host() { if [ -n "$here" ]; then bash -c "$1"; else ssh -T -o BatchMode=yes "$REHEARSE_HOST" "bash -c $(printf '%q' "$1")" </dev/null; fi; }

# a small checkout: every migration, 00_grants and four quick test files
small() {
  rm -rf "$W/repo"; mkdir -p "$W/repo/tests" "$W/repo/supabase/commons"
  cp -R "$repo/tests/sql" "$W/repo/tests/sql"; cp -R "$repo/supabase/commons/migrations" "$W/repo/supabase/commons/"
  find "$W/repo/tests/sql" -maxdepth 1 -name 's*.test.sql' ! -name 's12_*' ! -name 's22_*' ! -name 's6_*' ! -name 's11_*' -delete
}
# expect <what> <text the output must hold>... -- <rehearse.sh arguments>
expect() {
  local what=$1 out code missing=""; shift; local texts=()
  while [ "$1" != -- ]; do texts+=("$1"); shift; done; shift
  out=$("$W/repo/tests/sql/rehearse.sh" $here "$@" 2>&1); code=$?
  for t in "${texts[@]}"; do case "$out" in *"$t"*) ;; *) missing="$missing [$t]" ;; esac; done
  if [ "$code" = 1 ] && [ -z "$missing" ] && [ "$(echo "$out" | tail -1)" = "REHEARSAL FAIL" ]; then
    ok "$what"; echo "$out" | grep -E 'FAILED|ERROR|FAIL:' | sed 's/^/          /' | cut -c1-200
  else no "$what (exit $code, missing:$missing)"; echo "$out" | tail -12 | sed 's/^/          /'; fi
}

before_folders=$(on_host 'ls -d /tmp/rhc.* 2>/dev/null'); before_servers=$(on_host 'pgrep -f cluster_name=commons-rehearsal-copy')
[ -z "$before_folders$before_servers" ] || { echo "another rehearsal is running or left something behind: $before_folders $before_servers"; exit 1; }

echo "Row 4: it fails when it should"
P=$W/plant; mkdir "$P"
echo 'alter table public.jc_no_such_table add column x int;' >"$P/20990101000000_broken.sql"
cat >"$P/20990101000001_open.sql" <<'SQL'
create function public.jc_planted_open() returns int language sql security definer set search_path = public, pg_temp as 'select 1';
grant execute on function public.jc_planted_open() to anon;
SQL
small; expect "a migration with an error" "part1 FAILED in migration: 20990101000000_broken.sql" 'relation "public.jc_no_such_table" does not exist' -- "$P/20990101000000_broken.sql"
small; expect "a function left open to signed-out visitors" "FAILED in test: 00_grants.test.sql" "jc_planted_open" -- "$P/20990101000001_open.sql"
small; cp "$P/20990101000000_broken.sql" "$W/repo/supabase/commons/migrations/"
expect "a broken migration already in the folder" "migration 20990101000000_broken.sql does not apply" --
small; echo "do \$t\$ begin if 1 + 1 <> 3 then raise exception 'FAIL PLANTED sum'; end if; end \$t\$;" >"$W/repo/tests/sql/s98_planted.test.sql"
expect "a wrong test result" "FAILED in test: s98_planted.test.sql" "FAIL PLANTED sum" --
small; echo "select pg_terminate_backend(pg_backend_pid());" >"$W/repo/tests/sql/s98_planted.test.sql"
expect "a part whose connection dies" "FAILED in test: s98_planted.test.sql" "terminating connection" --
small; echo '\q' >"$W/repo/tests/sql/s98_planted.test.sql"
expect "a part that stops early and reports nothing" "it ended without a result" --
small; echo "do \$t\$ begin raise exception 'ALL_TESTS_PASSED (5000 checks)'; end \$t\$;" >"$W/repo/tests/sql/s98_planted.test.sql"
expect "a test that says 'all passed' before the end" "FAILED in test: s98_planted.test.sql" --
small; expect "a suite that lost most of its tests" "the suite has at least" --
small; sed -i '' 's/| sort -k1,1nr/| grep -v s12_ &/' "$W/repo/tests/sql/build_dryrun.sh"
expect "a test file that no part runs" "not every test file ran exactly once" "s12_coming_soon.test.sql" --

echo "Row 5: the comparison sees a planted difference"
small
cat >"$P/20990101000002_differs.sql" <<'SQL'
alter table public.jc_homes add column planted int;
alter table public.jc_pets disable row level security;
alter table public.jc_feedback drop constraint jc_feedback_body_check;
drop index public.jc_feedback_created_idx;
alter table public.jc_home_members disable trigger jc_home_members_parcels;
drop policy jc_pet_photos_select on storage.objects;
grant execute on function public.jc_me_get() to anon;
alter function public.jc_health(text) reset search_path;
create or replace function public.jc_is_owner() returns boolean language sql stable security definer set search_path = public, pg_temp as 'select true';
select cron.unschedule('jc-pets-purge');
grant select on public.jc_accounts to anon;
SQL
catalog() { ( HOST=$REHEARSE_HOST; [ -n "$here" ] && HOST=""; repo=$W/repo; . "$repo/tests/sql/copy/on_copy.sh"; on_copy catalog >"$1" ) 2>"$W/err" || { cat "$W/err"; return 1; }; }
catalog "$W/a.tsv" || no "could not read a copy's catalog"
cp "$P/20990101000002_differs.sql" "$W/repo/supabase/commons/migrations/"; catalog "$W/b.tsv" || no "could not read the changed copy's catalog"
compare() { node "$repo/tests/sql/copy/compare_catalogs.mjs" "$@"; }
if compare "$W/a.tsv" "$W/a.tsv" >"$W/out"; then ok "two equal databases compare as equal: $(tail -1 "$W/out")"; else no "two equal databases differ"; fi
if compare "$W/b.tsv" "$W/a.tsv" >"$W/out"; then no "the planted differences passed"; else
  for item in "column: public.jc_homes.planted" "table: public.jc_pets" "constraint: public.jc_feedback jc_feedback_body_check" \
    "index: public.jc_feedback public.jc_feedback_created_idx" "trigger: public.jc_home_members jc_home_members_parcels" "access rule: storage.objects jc_pet_photos_select" \
    "function: public.jc_me_get()" "function: public.jc_health(text)" "function: public.jc_is_owner()" "scheduled job: jc-pets-purge" "table: public.jc_accounts"; do
    if grep -qF -- "- $item" "$W/out"; then ok "caught $item"; else no "missed $item"; fi
  done
  [ "$(grep -c '^- ' "$W/out")" = 11 ] && ok "and nothing else" || no "$(grep -c '^- ' "$W/out") differences reported, 11 planted"
fi
sed '$d' "$W/a.tsv" >"$W/cut.tsv"
if compare "$W/cut.tsv" "$W/a.tsv" >"$W/out"; then no "a cut-off answer passed"; else ok "a cut-off answer is refused: $(tail -1 "$W/out")"; fi
echo '[{"reason":"planted","items":{"table: public.jc_pets":{"live":"something else"}}}]' >"$W/known.json"
if compare "$W/b.tsv" "$W/a.tsv" "$W/known.json" >"$W/out"; then no "a known difference that changed passed"; else
  grep -q '^- table: public.jc_pets' "$W/out" && ok "a known difference that changed again is reported" || no "a known difference that changed was hidden"; fi

echo "Row 6: a server without the copy's mark refuses a rehearsal"
small
out=$( ( HOST=$REHEARSE_HOST; [ -n "$here" ] && HOST=""; repo=$W/repo; . "$repo/tests/sql/copy/on_copy.sh"; stage pending "$P/20990101000001_open.sql"; on_copy guard ) 2>&1 )
if [ $? = 0 ]; then ok "$(echo "$out" | tail -1)"; echo "$out" | grep 'ERROR' | sed 's/^/          /'; else no "guard: $out"; fi

echo "Row 2: it opens no connection to live"
files="rehearse.sh build_dryrun.sh copy/run.sh copy/on_copy.sh copy/stand_ins.sql"
if (cd "$repo/tests/sql" && grep -nE 'supabase\.(co|com)|qrpxfss|pooler|supabase db|https?://' $files); then no "a live address in the rehearsal's own files"; else ok "no live address, login or web address in $files"; fi

echo "Row 9: nothing left behind"
ports() { on_host 'netstat -an -p tcp | grep LISTEN | awk "{print \$4}" | sort -u'; }
backup() { on_host 'ls -lT /Users/Shared/commons-backup /Library/LaunchDaemons/ae.commons.backup.plist 2>&1; cksum /Users/Shared/commons-backup/status.log /Library/LaunchDaemons/ae.commons.backup.plist 2>&1'; }
gone() {
  local i left=x
  for i in 1 2 3 4 5 6 7 8 9 10; do
    left=$(on_host 'ls -d /tmp/rhc.* 2>/dev/null; pgrep -fl cluster_name=commons-rehearsal-copy'; ls -d /tmp/rhc-send.* 2>/dev/null)
    [ -z "$left" ] && break; sleep 1
  done
  [ -z "$left" ] && ok "$1: no folder and no server left" || no "$1 left: $left"
}
gone "after the failures above"
ports_before=$(ports); backup_before=$(backup)
# start_and_stop <what> <signal> <pattern to kill; empty = the command itself>: stop it while the tests run
start_and_stop() {
  "$repo/tests/sql/rehearse.sh" $here >"$W/run.out" 2>&1 & local pid=$! i
  for i in $(seq 60); do grep -q 'people in it' "$W/run.out" && break; sleep 1; done
  sleep 3
  [ -n "$(on_host 'ls -d /tmp/rhc.*')" ] || no "$1: the run had not started"
  if [ "$1" = "a stopped command" ]; then
    [ "$(ports)" = "$ports_before" ] && ok "no network port was opened while it ran" || no "a network port opened while it ran"
  fi
  if [ -n "$3" ]; then pkill "-$2" -P "$pid" -f "$3"; else kill "-$2" "$pid"; fi
  wait "$pid" 2>/dev/null; local code=$?
  [ "$code" != 0 ] && ! grep -q 'REHEARSAL PASS' "$W/run.out" && ok "$1 ends as a failure (exit $code)" || no "$1 ended with exit $code"
  [ "$2" = KILL ] && [ -z "$3" ] && rm -rf "/tmp/rhc-send.$pid".*   # a killed command can't delete its own folder on this Mac
  gone "after $1"
}
start_and_stop "a stopped command" TERM ""
start_and_stop "a killed command" KILL ""
[ -n "$here" ] || start_and_stop "a dropped connection" KILL "^ssh "
[ "$(backup)" = "$backup_before" ] && ok "the nightly backup's files and schedule are unchanged" || no "the nightly backup's files changed"

if [ "$bad" = 0 ]; then echo "SELF-TEST PASS"; else echo "SELF-TEST FAIL"; exit 1; fi
