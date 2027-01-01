#!/bin/sh
# Assemble one rehearsal for the COPY of the database (rehearse.sh runs it there; you rarely call this yourself):
#   the guard + [pending migrations...] + 00_grants + 01_fixtures + the slice tests + zz_finish
# zz_finish always raises, so the whole thing rolls back. It never runs on live: the guard is its first statement and stops
# anywhere but on the copy (RHC, docs/rehearsals.md). There is no switch to turn the guard off.
#
# Usage:  build_dryrun.sh [--part K/N] [--residents] [migration.sql ...]
#         build_dryrun.sh --probe [--before F]... [--after F]... [--around SLICE] [migration.sql ...]
#         build_dryrun.sh --list [--part K/N]      only print the test files, one per line
#         build_dryrun.sh --check FILE...          only check that no file ends or starts a transaction itself
#         (no migrations = test the schema as it is)
# --part K/N: part K of N. The test files are shared out by how long each takes (slice_times.txt), so the parts finish at
#   about the same time; a file that isn't in slice_times.txt counts as 3 s. Every file is in exactly one part and keeps its
#   usual order there (s6 unschedules a job s13 needs). Each part is its own transaction and must end in ALL_TESTS_PASSED.
# --residents: put probes/real_residents.sql first (after the migrations), which gives every community that existed
#   before the run a resident with a home (rolled back like everything else). Proves the suite still passes once the
#   real communities have people in them (SQLFIX); use it for any change that touches the suite's fixtures.
# --probe: not the suite, but one check of what a migration does to rows that already exist: fixtures, the --before files,
#   the migrations, [one slice], the --after files.
set -e
LC_ALL=C; export LC_ALL   # the same file order, and so the same parts, on every machine
dir=$(cd "$(dirname "$0")" && pwd)
die() { echo "build_dryrun.sh: $*" >&2; exit 2; }

# Tests never touch a real community (see 01_fixtures.sql). Community ids and village keys are lowercase
# (jc_communities_id_check), so a lowercase match finds every Jubail id, key or storage path ("Jubail Vet Clinic"
# display text is allowed); the e2e community is matched only as a quoted literal, since comments mention e2e.
# This replaced 00_grants' "ABORT: jubail has real residents" guard (SQLFIX). It only runs when the paste is built
# here: slice files pasted by hand skip it.
real="jubail|'e2e'"
set +e
hits=$(grep -n -E -- "$real" "$dir"/*.sql "$dir"/probes/*.sql "$dir"/copy/*.sql); rc=$?
set -e
if [ "$rc" -eq 0 ]; then
  echo "build_dryrun.sh: test files name a real community ($real) - use a test community (01_fixtures.sql):" >&2
  echo "$hits" >&2
  exit 3
elif [ "$rc" -ne 1 ]; then
  die "the real-community check could not read the test files (grep exit $rc)"
fi

part=""; residents=""; probe=""; before=""; after=""; around=""; list=""; check=""
while [ $# -gt 0 ]; do
  case "$1" in
    --part) part=$2; shift 2 || die "--part needs K/N" ;;
    --residents) residents="$dir/probes/real_residents.sql"; shift ;;
    --probe) probe=1; shift ;;
    --before) before="$before $2"; shift 2 || die "--before needs a file" ;;
    --after) after="$after $2"; shift 2 || die "--after needs a file" ;;
    --around) around=$2; shift 2 || die "--around needs a slice file" ;;
    --list) list=1; shift ;;
    --check) check=1; shift ;;
    -*) die "unknown option $1" ;;
    *) break ;;
  esac
done
[ -n "$probe" ] || [ -z "$before$after$around" ] || die "--before, --after and --around go with --probe"
[ -z "$probe" ] || [ -z "$part$residents$list" ] || die "--probe is a run of its own, without --part, --residents or --list"
for f in $before $after $around "$@"; do [ -r "$f" ] || die "can't read $f"; done

# Everything runs inside one transaction: the guard and the roll-back here, the history row in build_apply.sh. A file that
# says commit; (or begin; or rollback;) itself would step out of it. This catches the usual spellings before anything runs;
# copy/still_inside.sql catches the rest when it runs.
for f in "$dir"/*.sql $before $after $around "$@"; do
  if own=$(sed 's/--.*//' "$f" | grep -niE '(^|;)[[:space:]]*((begin|start transaction|commit|rollback|abort)([[:space:]]+(transaction|work|and chain|and no chain))*|end[[:space:]]+(transaction|work))[[:space:]]*;'); then
    die "$(basename "$f") starts or ends a transaction itself, line $own"
  fi
done
if [ -n "$check" ]; then exit 0; fi

# 00_grants first, then the slices in the order the shell lists them, s100 and up last: a slice may count on no newer one having
# run in its transaction (s87 F08: the digest's lock, which s100 takes too)
tests=$(cd "$dir" && ls 00_grants.test.sql s[0-9]*_*.test.sql | grep -v '^s[0-9][0-9][0-9]'; cd "$dir" && ls s[0-9][0-9][0-9]*_*.test.sql)
if [ -n "$part" ]; then
  case "$part" in [1-9]/[1-9]) ;; *) die "--part must look like 2/4" ;; esac
  [ "${part%/*}" -le "${part#*/}" ] || die "--part must look like 2/4"
  # longest file first, each into the part with the least work so far (ties: the lower part number)
  mine=$(echo "$tests" | awk -v times="$dir/slice_times.txt" '
      BEGIN { while ((getline l < times) > 0) if (l !~ /^#/ && split(l, a, " ") == 2) t[a[1]] = a[2] }
      { print (($1 in t) ? t[$1] : 3), $1 }' | sort -k1,1nr -k2,2 |
    awk -v want="${part%/*}" -v parts="${part#*/}" '
      { p = 1; for (i = 2; i <= parts; i++) if (load[i] < load[p]) p = i; load[p] += $1; if (p == want) print $2 }')
  tests=$(echo "$tests" | grep -Fx -- "$mine") || die "part $part came out empty"
fi
if [ -n "$list" ]; then echo "$tests"; exit 0; fi

# "FILE <name>" comes out as the run reaches each file: rehearse.sh counts them (each test file exactly once, across the
# parts) and measures them (slice_times.txt)
include() {
  echo; echo "-- ===== $1: $(basename "$2")"
  echo "do \$\$ begin raise notice 'FILE % %', '$(basename "$2")', extract(epoch from clock_timestamp()); end \$\$;"
  cat "$2"
}

echo "-- REHEARSAL — only for the copy tests/sql/rehearse.sh builds. Always ends in an error; nothing persists.${part:+ Part $part.}"
echo "-- Success looks like: ERROR: ALL_TESTS_PASSED (n checks)"
# begin; takes no lock. It is there so that a client which carries on after an error can't run what follows the guard.
cat <<'SQL'
begin;
do $guard$ begin
  if current_setting('cluster_name') is distinct from 'commons-rehearsal-copy' then
    raise exception 'REHEARSAL REFUSED: this is not the rehearsal copy. Nothing was changed. Run: tests/sql/rehearse.sh [migration.sql ...]'
      using hint = 'Rehearsals never run on the live database (docs/rehearsals.md).';
  end if;
end $guard$;
SQL
# HV2a: every community's switches as they were BEFORE the migrations under test, so a slice can assert that a
# migration switched nothing on in a real community (s53 MK123, s54 BR55) without naming one.
echo; echo "create temp table jc_test_modules_before as select id, modules from public.jc_communities;"
# RCN-a: jc_me_get as it was BEFORE the migrations under test, so a slice can rebuild it under pg_temp and prove that a
# body change kept every other key (s73 RC10). With no migration argument it is simply the live body.
echo "create temp table jc_test_fndefs_before as select p.oid::regprocedure::text sig, pg_get_functiondef(p.oid) def,"
echo "  p.proacl::text acl, p.proconfig, p.prosecdef, p.provolatile, p.prorettype::regtype::text rettype"
echo "  from pg_proc p where p.oid = to_regprocedure('public.jc_me_get()');"

# the migrations under test, each checked right after it ran; the tests run without limits. The lock limit is long here: the
# parts share one server, so when a migration creates or changes a role each part waits for the one before to finish.
migrations() {
  [ $# -gt 0 ] || return 0
  echo "set local lock_timeout = '14min'; set local transaction_timeout = '14min';"
  echo "do \$\$ begin perform set_config('rhc.xact', pg_current_xact_id()::text, true), set_config('rhc.limit', current_setting('transaction_timeout'), true), set_config('rhc.lock', current_setting('lock_timeout'), true); end \$\$;"
  for m in "$@"; do include migration "$m"; cat "$dir/copy/still_inside.sql"; done
  echo "set local lock_timeout = 0; set local transaction_timeout = 0;"
}

fixtures="$dir/01_fixtures.sql"   # every part: any slice may call its helpers
shim="$dir/00_cgt_shim.sql"       # CGT: old signup-class names → the gated _v2 RPCs, test-only (see the file)
if [ -n "$probe" ]; then
  include helper "$fixtures"
  for f in $before; do include before "$f"; done
  migrations "$@"
  include helper "$shim"
  if [ -n "$around" ]; then include test "$around"; fi
  for f in $after; do include after "$f"; done
else
  migrations "$@"
  include helper "$shim"
  if [ -n "$residents" ]; then include helper "$residents"; fi
  # the order the suite has always had: 00_grants, the fixtures, the slices
  case "$tests" in 00_grants*) include test "$dir/00_grants.test.sql" ;; esac
  include helper "$fixtures"
  for t in $tests; do [ "$t" = 00_grants.test.sql ] || include test "$dir/$t"; done
fi
include finish "$dir/zz_finish.sql"
