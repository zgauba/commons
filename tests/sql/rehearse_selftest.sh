#!/bin/bash
# Does the rehearsal fail when it should, refuse when it should, and clean up? (RHC contract rows 2, 4, 5, 6, 7 and 9)
# Run it after any change to rehearse.sh, build_dryrun.sh, compare_live.sh or copy/. About 3 minutes. Never touches live.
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
  local what=$1 code missing=""; shift; local texts=()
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

small; { echo 'alter table public.jc_homes add column planted int;'; echo 'COMMIT;'; } >"$P/20990101000003_commits.sql"
expect "a migration that ends the transaction itself" "20990101000003_commits.sql starts or ends a transaction itself, line 2:COMMIT;" -- "$P/20990101000003_commits.sql"
# spellings the text check can't see: caught when the migration has run
inside() { small; printf '%s\n' "$2" >"$P/20990101000008_inside.sql"; expect "$1" "part1 FAILED in migration: 20990101000008_inside.sql" "MIGRATION REFUSED: $3" -- "$P/20990101000008_inside.sql"; }
inside "a migration that ends the transaction with a plain end;" "select '--'; end; select 1;" "it ends the transaction"
inside "a migration that waits for a lock without limit" "reset lock_timeout;" "it waits longer than 5 s"
# roles belong to the whole server, so the parts take turns: each holds its turn 6 s here, longer than the live lock limit.
# "ONLY n checks" means every part passed
small; for f in "$W"/repo/tests/sql/*.test.sql; do printf '\nselect pg_sleep(6);\n' >>"$f"; done
echo 'create role planted_role nologin;' >"$P/20990101000011_role.sql"
expect "a migration that creates a role is not refused for waiting" "the suite has at least" -- "$P/20990101000011_role.sql"
# five files share four parts, so without waiting the longest takes about 12 s; in turn, the last takes 24 s or more
case "$out" in *"checks passed, "[2-9][0-9]" s"*) ok "and the parts did wait for each other" ;; *) no "the parts did not wait: $out" ;; esac
inside "a migration that lifts the limit on the whole apply" "select set_config('transaction_timeout', '0', true);" "it changes the time limit"
small; echo "do \$t\$ begin if current_setting('TimeZone') <> 'UTC' then raise exception 'FAIL PLANTED zone %', current_setting('TimeZone'); end if; raise exception 'FAIL PLANTED zone is UTC'; end \$t\$;" >"$W/repo/tests/sql/s98_planted.test.sql"
expect "the copy keeps live's time zone, not this Mac's" "FAIL PLANTED zone is UTC" --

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
update storage.buckets set public = true;
create role planted_login login; grant service_role to planted_login;
create function extensions.planted_elsewhere() returns int language sql security definer as 'select 1';
create function public.planted_hook() returns trigger language plpgsql as 'begin return new; end';
create trigger planted_hook after insert on public.jc_pets for each row when (new.name <> lower('X')) execute function public.planted_hook('Authorization: Bearer planted-key-0123456789abcdef');
alter table public.jc_homes add constraint planted_key check ('PLANTED_KEY' <> '');
SQL
# a made-up key, put together here so that the file holds nothing shaped like one
sed -i '' "s/PLANTED_KEY/sb_secret_$(printf 'planted%s' 0123456789abcdef)/" "$P/20990101000002_differs.sql"
catalog() { ( HOST=$REHEARSE_HOST; [ -n "$here" ] && HOST=""; repo=$W/repo; . "$repo/tests/sql/copy/on_copy.sh"; on_copy catalog >"$1" ) 2>"$W/err" || { cat "$W/err"; return 1; }; }
catalog "$W/a.tsv" || no "could not read a copy's catalog"
cp "$P/20990101000002_differs.sql" "$W/repo/supabase/commons/migrations/"; catalog "$W/b.tsv" || no "could not read the changed copy's catalog"
compare() { node "$repo/tests/sql/copy/compare_catalogs.mjs" "$@"; }
if compare "$W/a.tsv" "$W/a.tsv" >"$W/out"; then ok "two equal databases compare as equal: $(tail -1 "$W/out")"; else no "two equal databases differ"; fi
if compare "$W/b.tsv" "$W/a.tsv" >"$W/out"; then no "the planted differences passed"; else
  for item in "column: public.jc_homes.planted" "table: public.jc_pets" "constraint: public.jc_feedback jc_feedback_body_check" \
    "index: public.jc_feedback public.jc_feedback_created_idx" "trigger: public.jc_home_members jc_home_members_parcels" "access rule: storage.objects jc_pet_photos_select" \
    "function: public.jc_me_get()" "function: public.jc_health(text)" "function: public.jc_is_owner()" "scheduled job: jc-pets-purge" "table: public.jc_accounts" \
    "photo folder: pet-photos" "role: planted_login" "role member: planted_login in service_role" "function: extensions.planted_elsewhere()" \
    "role member: postgres in planted_login" "role: postgres" "function: public.planted_hook()" "trigger: public.jc_pets planted_hook" "constraint: public.jc_homes planted_key"; do
    if grep -qF -- "- $item" "$W/out"; then ok "caught $item"; else no "missed $item"; fi
  done
  grep -qF "EXECUTE FUNCTION planted_hook(passes " "$W/out" || grep -qF "EXECUTE FUNCTION public.planted_hook(passes " "$W/out" && ok "a trigger's function is named, its argument is not" || no "a trigger's function is missing"
  if grep -qE 'planted-key|sb_secret_planted' "$W/out" || ! grep -qF '(passes ' "$W/out" || ! grep -qF '[hidden ' "$W/out"; then no "a planted key was printed, or not reported"
  else ok "both planted keys are reported and hidden"; fi
  [ "$(grep -c '^- ' "$W/out")" = 20 ] && ok "and nothing else" || no "$(grep -c '^- ' "$W/out") differences reported, 20 planted"
fi
sed '$d' "$W/a.tsv" >"$W/cut.tsv"
if compare "$W/cut.tsv" "$W/a.tsv" >"$W/out"; then no "a cut-off answer passed"; else ok "a cut-off answer is refused: $(tail -1 "$W/out")"; fi
echo '[{"reason":"planted","items":{"table: public.jc_pets":{"live":"something else"}}}]' >"$W/known.json"
if compare "$W/b.tsv" "$W/a.tsv" "$W/known.json" >"$W/out"; then no "a known difference that changed passed"; else
  grep -q '^- table: public.jc_pets' "$W/out" && ok "a known difference that changed again is reported" || no "a known difference that changed was hidden"; fi

echo '[{"reason":"planted","items":{"table: public.jc_gone":{"live":"x"}}}]' >"$W/known.json"
if compare "$W/a.tsv" "$W/a.tsv" "$W/known.json" >"$W/out"; then no "a known difference that is gone passed"; else ok "a known difference that is gone is reported"; fi

echo "Row 7: applying is all or nothing, and gives up in time"
apply_file() { "$repo/tests/sql/build_apply.sh" "$@" >"$W/apply.sql" 2>"$W/err"; }
refuses() { local what=$1; shift; if apply_file "$@" || [ -s "$W/apply.sql" ]; then no "$what was accepted"; else ok "$what: refused, nothing printed ($(sed "s|$W/||g" "$W/err" | head -1 | cut -c1-130))"; fi; }
echo 'select 1;' >"$P/no_version.sql"; : >"$P/20990101000004_empty.sql"
refuses "no file name" ""; refuses "a file that isn't there" "$P/20990101000099_missing.sql"; refuses "an empty file" "$P/20990101000004_empty.sql"
refuses "a file name without a version" "$P/no_version.sql"; refuses "a migration that commits" "$P/20990101000003_commits.sql"
n=0; refused=""; for f in "$repo"/supabase/commons/migrations/*.sql; do apply_file "$f" || refused="$refused $(cat "$W/err")"; n=$((n + 1)); done
[ -z "$refused" ] && ok "every migration in the repo is accepted ($n)" || no "migrations refused:$refused"
{ echo 'alter table public.jc_homes add column planted int;'; echo 'alter table public.jc_pets add column planted int;'; } >"$P/20990101000006_two.sql"
small
try_apply() { out=$( ( HOST=$REHEARSE_HOST; [ -n "$here" ] && HOST=""; repo=$W/repo; . "$repo/tests/sql/copy/on_copy.sh"; stage pending "$1"; on_copy apply ) 2>&1 ); }
{ cat "$P/20990101000006_two.sql"; echo 'reset lock_timeout;'; } >"$P/20990101000009_unlimited.sql"
try_apply "$P/20990101000009_unlimited.sql"
case "$out" in *"clean: ERROR:  MIGRATION REFUSED: it waits longer"*"history rows 0, new columns 0"*) ok "a migration that lifts its lock limit is undone, nothing recorded" ;; *) no "a migration that lifts its lock limit: $out" ;; esac
echo 'rollback and /* x */ no chain;' >"$P/20990101000010_gone.sql"
try_apply "$P/20990101000010_gone.sql"
case "$out" in *"clean: ERROR:  MIGRATION REFUSED: it ends the transaction"*"history rows 0,"*) ok "a migration that rolls itself back is not recorded" ;; *) no "a migration that rolls itself back: $out" ;; esac
try_apply "$P/20990101000006_two.sql"
said() { local line; line=$(echo "$out" | grep "^$1: "); case "$line" in "$1: "*"$2"*"$3, gave up or finished within 8 s: yes") ok "$line" ;; *) no "$1: ${line:-$out}" ;; esac; }
said clean "applied" "history rows 1, new columns 2"
said one_busy "lock timeout" "history rows 0, new columns 0"
said two_busy "transaction timeout" "history rows 0, new columns 0"

echo "Row 6: a server without the copy's mark refuses a rehearsal"
small
out=$( ( HOST=$REHEARSE_HOST; [ -n "$here" ] && HOST=""; repo=$W/repo; . "$repo/tests/sql/copy/on_copy.sh"; stage pending "$P/20990101000001_open.sql"; on_copy guard ) 2>&1 )
if [ $? = 0 ]; then ok "$(echo "$out" | tail -1)"; echo "$out" | grep 'ERROR' | sed 's/^/          /'; else no "guard: $out"; fi

echo "Row 2: it opens no connection to live"
files="rehearse.sh build_dryrun.sh build_apply.sh copy/run.sh copy/on_copy.sh copy/stand_ins.sql"
if (cd "$repo/tests/sql" && grep -nE 'supabase\.(co|com)|qrpxfss|pooler|supabase db|https?://' $files); then no "a live address in the rehearsal's own files"; else ok "no live address, login or web address in $files"; fi

echo "Row 9: nothing left behind"
mkdir "$W/not-ours"; echo keep >"$W/not-ours/file"
bash "$repo/tests/sql/copy/run.sh" "$W/not-ours" suite >/dev/null 2>&1; [ -f "$W/not-ours/file" ] && ok "the runner refuses a folder that isn't a rehearsal's" || no "the runner deleted a folder that isn't its own"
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
# stopped while a migration already in the folder hangs, before any test starts
small; echo 'select pg_sleep(600);' >"$W/repo/supabase/commons/migrations/20990101000007_hangs.sql"
"$W/repo/tests/sql/rehearse.sh" $here >"$W/run.out" 2>&1 & hung=$!
hanging=""; for i in $(seq 20); do hanging=$(on_host 'pgrep -f "commons-rehearsal-copy: postgres postgres .local. SELECT"'); [ -n "$hanging" ] && break; sleep 1; done
sleep 2; [ -n "$hanging" ] && kill -0 "$hung" && [ -n "$(on_host "pgrep -f 'commons-rehearsal-copy: postgres postgres .local. SELECT' | grep -x '${hanging%%[!0-9]*}'")" ] && ok "a migration hangs (waiting on the copy for 2 s)" || no "the hanging migration did not hang"
kill -TERM "$hung"; wait "$hung" 2>/dev/null
gone "after stopping a migration that hangs"
[ -n "$here" ] || start_and_stop "a dropped connection" KILL "^ssh "
[ "$(backup)" = "$backup_before" ] && ok "the nightly backup's files and schedule are unchanged" || no "the nightly backup's files changed"

if [ "$bad" = 0 ]; then echo "SELF-TEST PASS"; else echo "SELF-TEST FAIL"; exit 1; fi
