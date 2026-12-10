#!/bin/sh
# Assemble one paste for the Supabase SQL editor (JubailCommons):
#   [pending migrations...] + 00_grants + every slice test + zz_finish
# zz_finish always raises, so the whole paste rolls back — nothing persists.
# Usage:  tests/sql/build_dryrun.sh [--part 1|2] [migration.sql ...] > /tmp/dryrun.sql
#         (no migrations = test the schema that is already live)
# --part: the whole paste takes > ~100 s, which the linked CLI (`supabase db query --linked -f`) loses to an
#   HTTP 524 gateway timeout (found 2026-12-08, IM-1). Part 1 = the migrations + 00_grants + the first half of the
#   slices; part 2 = the migrations + the second half. Each part is its own rolled-back transaction and must end
#   in ALL_TESTS_PASSED. File order is kept (slices are independent, but order is what IM-1 proved).
set -e
dir=$(cd "$(dirname "$0")" && pwd)
part=""
if [ "$1" = "--part" ]; then
  part=$2; shift 2
  case "$part" in 1|2) ;; *) echo "build_dryrun.sh: --part must be 1 or 2" >&2; exit 2 ;; esac
fi
slices=$(ls "$dir"/s[0-9]*_*.test.sql)
total=$(echo "$slices" | wc -l | tr -d ' ')
half=$(( (total + 1) / 2 ))
case "$part" in
  1) slices=$(echo "$slices" | head -n "$half"); grants="$dir/00_grants.test.sql" ;;
  2) slices=$(echo "$slices" | tail -n +"$((half + 1))"); grants="" ;;
  *) grants="$dir/00_grants.test.sql" ;;
esac
echo "-- DRY RUN — JubailCommons only. Always ends in an error; nothing persists.${part:+ Part $part of 2.}"
echo "-- Success looks like: ERROR: ALL_TESTS_PASSED (n checks)"
for m in "$@"; do echo; echo "-- ===== migration: $m"; cat "$m"; done
for t in $grants $slices; do echo; echo "-- ===== test: $(basename "$t")"; cat "$t"; done
echo; cat "$dir/zz_finish.sql"
