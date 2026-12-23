#!/bin/sh
# Assemble one paste for the Supabase SQL editor (JubailCommons):
#   [pending migrations...] + 00_grants + 01_fixtures + every slice test + zz_finish
# zz_finish always raises, so the whole paste rolls back — nothing persists.
# Usage:  tests/sql/build_dryrun.sh [--part 1|2] [--residents] [migration.sql ...] > /tmp/dryrun.sql
#         (no migrations = test the schema that is already live)
# --part: the whole paste takes > ~100 s, which the linked CLI (`supabase db query --linked -f`) loses to an
#   HTTP 524 gateway timeout (found 2026-12-08, IM-1). Part 1 = the migrations + 00_grants + the first half of the
#   slices; part 2 = the migrations + the second half. Each part is its own rolled-back transaction and must end
#   in ALL_TESTS_PASSED. File order is kept (slices are independent, but order is what IM-1 proved).
# --residents: put probes/real_residents.sql first (after the migrations), which gives every community that existed
#   before the run a resident with a home (rolled back like everything else). Proves the suite still passes once the
#   real communities have people in them (SQLFIX); use it for any change that touches the suite's fixtures.
set -e
dir=$(cd "$(dirname "$0")" && pwd)
# Tests never touch a real community (see 01_fixtures.sql). Community ids and village keys are lowercase
# (jc_communities_id_check), so a lowercase match finds every Jubail id, key or storage path ("Jubail Vet Clinic"
# display text is allowed); the e2e community is matched only as a quoted literal, since comments mention e2e.
# This replaced 00_grants' "ABORT: jubail has real residents" guard (SQLFIX). It only runs when the paste is built
# here: slice files pasted by hand skip it.
real="jubail|'e2e'"
set +e
hits=$(grep -n -E -- "$real" "$dir"/*.sql "$dir"/probes/*.sql); rc=$?
set -e
if [ "$rc" -eq 0 ]; then
  echo "build_dryrun.sh: test files name a real community ($real) - use a test community (01_fixtures.sql):" >&2
  echo "$hits" >&2
  exit 3
elif [ "$rc" -ne 1 ]; then
  echo "build_dryrun.sh: the real-community check could not read the test files (grep exit $rc)" >&2
  exit 2
fi
part=""
if [ "$1" = "--part" ]; then
  part=$2; shift 2
  case "$part" in 1|2) ;; *) echo "build_dryrun.sh: --part must be 1 or 2" >&2; exit 2 ;; esac
fi
residents=""
if [ "$1" = "--residents" ]; then residents="$dir/probes/real_residents.sql"; shift; fi
slices=$(ls "$dir"/s[0-9]*_*.test.sql)
total=$(echo "$slices" | wc -l | tr -d ' ')
half=$(( (total + 1) / 2 ))
case "$part" in
  1) slices=$(echo "$slices" | head -n "$half"); grants="$dir/00_grants.test.sql" ;;
  2) slices=$(echo "$slices" | tail -n +"$((half + 1))"); grants="" ;;
  *) grants="$dir/00_grants.test.sql" ;;
esac
fixtures="$dir/01_fixtures.sql"   # every part: slices in either half may call its helpers
echo "-- DRY RUN — JubailCommons only. Always ends in an error; nothing persists.${part:+ Part $part of 2.}"
echo "-- Success looks like: ERROR: ALL_TESTS_PASSED (n checks)"
# HV2a: every community's switches as they were BEFORE the migrations under test, so a slice can assert that a
# migration switched nothing on in a real community (s53 MK123, s54 BR55) without naming one.
echo; echo "create temp table jc_test_modules_before as select id, modules from public.jc_communities;"
# RCN-a: jc_me_get as it was BEFORE the migrations under test, so a slice can rebuild it under pg_temp and prove that a
# body change kept every other key (s73 RC10). With no migration argument it is simply the live body.
echo "create temp table jc_test_fndefs_before as select p.oid::regprocedure::text sig, pg_get_functiondef(p.oid) def,"
echo "  p.proacl::text acl, p.proconfig, p.prosecdef, p.provolatile, p.prorettype::regtype::text rettype"
echo "  from pg_proc p where p.oid = to_regprocedure('public.jc_me_get()');"
for m in "$@"; do echo; echo "-- ===== migration: $m"; cat "$m"; done
shim="$dir/00_cgt_shim.sql"   # CGT: old signup-class names → the gated _v2 RPCs, test-only (see the file)
for t in $shim $residents $grants $fixtures $slices; do echo; echo "-- ===== test: $(basename "$t")"; cat "$t"; done
echo; cat "$dir/zz_finish.sql"
