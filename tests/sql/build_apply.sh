#!/bin/sh
# Print what is sent to live to apply ONE migration: the migration and its history row, in one transaction that gives up
# rather than hold up residents. It only prints; docs/rehearsals.md step 3 sends it. Prints nothing if anything is wrong.
#
#   tests/sql/build_apply.sh <path to YYYYMMDDHHMMSS_name.sql>
#
# lock_timeout is per lock: a migration that touches several busy tables could wait 5 s for each while it holds the ones
# before. transaction_timeout ends the whole thing after 7 s, before the 8 s at which the app's own requests give up.
set -eu
die() { echo "build_apply.sh: $*" >&2; exit 2; }
dir=$(cd "$(dirname "$0")" && pwd)
[ $# -eq 1 ] || die "give one migration file"
[ -f "$1" ] && [ -s "$1" ] || die "no such file, or it is empty: $1"
name=$(basename "$1" .sql)
echo "$name" | grep -qE '^[0-9]{14}_[a-z0-9_]+$' || die "the file name must look like 20270101120000_example.sql: $1"
sh "$dir/build_dryrun.sh" --check "$1" || exit 2
if sed 's/--.*//' "$1" | grep -qiE '^[[:space:]]*set[[:space:]]+((local|session)[[:space:]]+)?(lock|transaction)_timeout'; then
  die "$name sets its own lock or transaction limit; take that line out"
fi
body=$(cat "$1") || die "can't read $1"
printf '%s\n' "begin;" "set local lock_timeout = '5s';" "set local transaction_timeout = '7s';" "$body" \
  "insert into supabase_migrations.schema_migrations (version, name, statements)" \
  "values ('${name%%_*}', '${name#*_}', array[]::text[]);" "commit;"
