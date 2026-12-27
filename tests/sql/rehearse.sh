#!/bin/bash
# Rehearse: build a separate copy of the Commons database, apply the migrations under test, run the whole SQL suite on it,
# and say PASS or FAIL. Takes about a minute. It never touches the live database, so it can run while residents use
# Commons. Steps before and after a live apply: docs/rehearsals.md.
#
#   tests/sql/rehearse.sh                                  the suite on the migrations as they are in this checkout
#   tests/sql/rehearse.sh supabase/commons/migrations/<version>_<name>.sql [more.sql ...]
#                                                          the same, with these as the ones under test
#   options:
#     --residents       also give the real communities a made-up resident each first
#     --before F        with --after: check what a migration does to rows that already exist. F adds the rows, the
#     --after F           migration runs, the --after file checks them. Runs next to the suite, in its own database
#     --around SLICE    with --before / --after: run this one test file between them
#     --here            run on this Mac (needs Postgres 17) instead of the Mac mini
#     --parts N         1 to 4 parts side by side (default 4: more would not fit the Mac mini's 8 GB and 4 fast cores)
#     --times           measure each test file again and rewrite slice_times.txt (used to share them out evenly)
#
# The copy is a temporary Postgres 17 built from this checkout's files: no residents' data, no network port, deleted at the
# end. Exit code 0 only on PASS.
set -uo pipefail
repo=$(cd "$(dirname "$0")/../.." && pwd)
HOST=${REHEARSE_HOST:-macmini}
usage() { sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
args=(suite); migrations=(); before=(); after=(); around=(); parts=4; times=""
while [ $# -gt 0 ]; do
  case "$1" in
    --here) HOST=""; shift ;;
    --residents) args+=(--residents); shift ;;
    --times) times=1; args+=(--times); shift ;;
    --parts) parts=${2:-}; shift 2 || usage ;;
    --before) before+=("${2:-}"); shift 2 || usage ;;
    --after) after+=("${2:-}"); shift 2 || usage ;;
    --around) around+=("${2:-}"); shift 2 || usage ;;
    -*) usage ;;
    *) migrations+=("$1"); shift ;;
  esac
done
case "$parts" in [1-4]) args+=(--parts "$parts") ;; *) usage ;; esac
if [ "${#before[@]}" -gt 0 ] || [ "${#after[@]}" -gt 0 ]; then
  [ "${#before[@]}" -gt 0 ] && [ "${#after[@]}" -gt 0 ] && [ "${#around[@]}" -le 1 ] || usage
  args+=(--probe)
elif [ "${#around[@]}" -gt 0 ]; then usage; fi

. "$repo/tests/sql/copy/on_copy.sh"
stage pending ${migrations[@]+"${migrations[@]}"}
stage before ${before[@]+"${before[@]}"}
stage after ${after[@]+"${after[@]}"}
stage around ${around[@]+"${around[@]}"}
echo "rehearsing on ${HOST:-this Mac}: ${#migrations[@]} migration(s) under test"
on_copy "${args[@]}" >"$STAGE/out"; code=$?
if [ "$code" != 0 ]; then
  [ "$code" = 255 ] && echo "The connection to $HOST failed or dropped."
  echo "REHEARSAL FAIL"; exit 1
fi
if [ -n "$times" ]; then
  { echo "# seconds per test file on the Mac mini; rehearse.sh --times rewrites it"; cat "$STAGE/out"; } >"$repo/tests/sql/slice_times.txt" || exit 1
fi
echo "REHEARSAL PASS"
