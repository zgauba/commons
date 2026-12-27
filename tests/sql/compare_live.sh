#!/bin/bash
# Compare the live database with the copy built from this checkout: every Commons table, column, constraint, index,
# trigger, access rule, function (body, settings, who may call it) and scheduled job. Run it before and after every live
# apply (docs/rehearsals.md). Exit code 0 only when nothing differs, or each difference is one with a reason in
# copy/known_differences.json.
#
#   tests/sql/compare_live.sh                                  after an apply: live must match every migration here
#   tests/sql/compare_live.sh --without <migration.sql> ...    before it: live must match everything except these
#     --here     build the copy on this Mac (needs Postgres 17) instead of the Mac mini
#
# It only READS live: copy/catalog.sql, one read-only query on Postgres' own catalog. No resident rows, no test, no lock
# that can hold up a sign-in.
set -uo pipefail
repo=$(cd "$(dirname "$0")/../.." && pwd)
LIVE_REF=qrpxfssdeeuzmsmlbtbu   # JubailCommons; never any other project
HOST=${REHEARSE_HOST:-macmini}
usage() { sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
without=()
while [ $# -gt 0 ]; do
  case "$1" in
    --here) HOST=""; shift ;;
    --without) shift; while [ $# -gt 0 ] && [ "${1#--}" = "$1" ]; do without+=("$1"); shift; done; [ "${#without[@]}" -gt 0 ] || usage ;;
    *) usage ;;
  esac
done
stop() { echo "COMPARISON FAIL: $*"; exit 1; }

# the Supabase link lives in the main checkout only (supabase/.temp is not in git)
linked=$(git -C "$repo" worktree list --porcelain | sed -n '1s/^worktree //p')
[ "$(cat "$linked/supabase/.temp/project-ref" 2>/dev/null)" = "$LIVE_REF" ] || stop "$linked is not linked to JubailCommons; nothing was read"

. "$repo/tests/sql/copy/on_copy.sh"
stage pending ${without[@]+"${without[@]}"}
on_copy catalog >"$STAGE/copy.tsv" || stop "could not build the copy"

(cd "$linked" && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$repo/tests/sql/copy/catalog.sql" -o json) >"$STAGE/live.json" 2>"$STAGE/live.err" \
  || { grep -v 'version\|updating' "$STAGE/live.err" | tail -3; stop "could not read the live catalog"; }
node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).rows[0].catalog + "\n")' \
  "$STAGE/live.json" >"$STAGE/live.tsv" || stop "the live answer was not a catalog"

echo "live ($LIVE_REF) and the copy, $(date '+%Y-%m-%d %H:%M %Z')${without[0]+, without ${without[*]##*/}}"
node "$repo/tests/sql/copy/compare_catalogs.mjs" "$STAGE/live.tsv" "$STAGE/copy.tsv" "$repo/tests/sql/copy/known_differences.json"
