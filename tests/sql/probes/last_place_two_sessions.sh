#!/bin/bash
# The last place at an event and the same court slot, taken by several homes at the same moment: only one may get it. One test
# transaction can't show this, so it needs real sessions at once.
#   tests/sql/probes/last_place_two_sessions.sh
# By hand, when jc_event_signup or jc_booking_book changes; under two minutes. Never CI, never live: it builds its own throwaway Postgres on the
# Mac mini, as cmpc1_two_sessions.sh does, with no network port, and deletes it. Every person and place is made up.
#   1. Two homes: the first holds its transaction open until the second is seen waiting for it.
#   2. Twenty homes at the same instant, ten rounds each for the event and the court.
#   3. The same event race with the queue taken out of jc_event_signup: it must overbook, or 1 proves nothing.
set -uo pipefail
repo=$(cd "$(dirname "$0")/../../.." && pwd); HOST=${REHEARSE_HOST:-macmini}
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
mkdir -p "$D/m"; cp "$repo"/supabase/commons/migrations/*.sql "$D/m/" && cp "$repo/tests/sql/copy/stand_ins.sql" "$D/" || exit 1
cat >"$D/fixtures.sql" <<'SQL'
insert into jc_communities (id, name_en, map_lat, map_lng, tz, modules) values ('testvillelp', 'Testville LP', 24.53, 54.43, 'Asia/Dubai',
  '{"events": {"enabled": true}, "bookings": {"enabled": true, "per_home_per_day": 1, "per_home_active": 2}}');
insert into jc_villages (community_id, key, name_en) values ('testvillelp', 'north', 'North');
create function public.lp_id(k int, x int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000' || lpad((26000000 + k * 1000 + x)::text, 8, '0'))::uuid $$;
insert into auth.users (id, email) select lp_id(1, x), x || '@lp.test' from generate_series(1, 22) x;
insert into jc_accounts (user_id, community_id) select lp_id(1, x), 'testvillelp' from generate_series(1, 22) x;
insert into jc_homes (community_id, village_key, home_type, number_raw) select 'testvillelp', 'north', 'villa', x::text from generate_series(1, 22) x;
insert into jc_home_members (user_id, community_id, home_id, via) select lp_id(1, number_raw::int), 'testvillelp', id, 'claim' from jc_homes where community_id = 'testvillelp';
insert into jc_events (id, community_id, slug, title_en, status, signups_open, kind, venue_name_en, venue_lat, venue_lng, capacity, starts_at, ends_at)
  values (lp_id(2, 1), 'testvillelp', 'last-place', 'Last place (sample)', 'live', true, 'venue', 'Hall (sample)', 24.53, 54.43, 3, now() + interval '2 days', now() + interval '2 days 2 hours');
insert into jc_facilities (id, community_id, kind, name_en, status) values (lp_id(3, 1), 'testvillelp', 'tennis', 'Court (sample)', 'published');
-- two of the three places are gone: homes 21 and 22
create function public.lp_reset() returns void language sql as $$
  delete from jc_bookings where community_id = 'testvillelp';
  delete from jc_event_entries where event_id = lp_id(2, 1);
  insert into jc_event_entries (event_id, community_id, home_id, payload, updated_by)
    select lp_id(2, 1), 'testvillelp', id, '{}', lp_id(1, number_raw::int) from jc_homes where community_id = 'testvillelp' and number_raw in ('21', '22');
$$;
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
echo "functions under test: $(q postgres -c "select string_agg(proname || ' ' || md5(prosrc), ', ' order by proname) from pg_proc where proname in ('jc_event_signup', 'jc_booking_book')")"
bad=0
uid() { q postgres -c "select lp_id(1, $1)"; }
SLOT="(((now() at time zone 'Asia/Dubai')::date + 1 + time '18:00') at time zone 'Asia/Dubai')"
act() { case "$1" in   # what the app sends, answering GOT when it worked
  event) echo "select 'GOT' from (select jc_event_signup('$EV', '{}')) x;" ;;
  court) echo "select 'GOT' from (select jc_booking_book('$CT', $SLOT, false)) x;" ;; esac; }
EV=$(q postgres -c "select lp_id(2, 1)"); CT=$(q postgres -c "select lp_id(3, 1)")
as() { echo "select set_config('request.jwt.claims', '{\"sub\": \"$1\", \"role\": \"authenticated\"}', true) is null; set local role authenticated;"; }
taken() { case "$1" in
  event) q postgres -c "select count(*) from jc_event_entries where event_id = '$EV' and status = 'in'" ;;
  court) q postgres -c "select count(*) from jc_bookings where facility_id = '$CT' and status = 'booked'" ;; esac; }
# two <name> <event|court> <second's answer> <second must wait: yes|no> <taken after>
two() {
  local name=$1 what=$2 want=$3 wait_want=$4 after=$5 waited=no pa pb a b n
  q postgres -c "select lp_reset()" >/dev/null
  q postgres -c "begin; $(as "$(uid 1)") $(act "$what") reset role; do \$\$ begin for i in 1..60 loop
      perform pg_stat_clear_snapshot(); exit when exists (select 1 from pg_locks where not granted); perform pg_sleep(0.05); end loop; end \$\$; commit" >"$T/a" & pa=$!
  for i in $(seq 1 100); do [ "$(q postgres -c "select count(*) from pg_stat_activity where wait_event = 'PgSleep'")" = 1 ] && break; done
  q postgres -c "begin; $(as "$(uid 2)") $(act "$what") commit" >"$T/b" & pb=$!
  for i in $(seq 1 100); do [ "$(q postgres -c 'select count(*) from pg_locks where not granted')" -gt 0 ] && { waited=yes; break; }; kill -0 $pb 2>/dev/null || break; done
  wait $pa $pb
  a=$(grep -oE 'GOT|ERROR:  .*' "$T/a" | head -1); b=$(grep -oE 'GOT|ERROR:  .*' "$T/b" | head -1); n=$(taken "$what")
  echo "$name: first ${a:-nothing}, second ${b:-nothing}, second waited $waited, taken $n"
  [ "$a" = GOT ] && [ "$b" = "$want" ] && [ "$waited" = "$wait_want" ] && [ "$n" = "$after" ] || { echo "  ^ WRONG"; bad=1; }
}
# crowd <event|court> <loser's answer> <taken after>: 20 homes wait for the same instant, ten times
crowd() {
  local what=$1 lose=$2 after=$3 r x at got lost n ok=0 pids
  for r in $(seq 1 10); do
    q postgres -c "select lp_reset()" >/dev/null
    at=$(q postgres -c "select clock_timestamp() + interval '1.5 seconds'"); pids=""
    for x in $(seq 1 20); do
      q postgres -c "begin; $(as "${U[$x]}") select pg_sleep(greatest(0, extract(epoch from timestamptz '$at' - clock_timestamp()))) is null; $(act "$what") commit" >"$T/c$x" & pids="$pids $!"
    done
    wait $pids
    got=$(cat "$T"/c[0-9]* | grep -c '^GOT$'); lost=$(cat "$T"/c[0-9]* | grep -cx "ERROR:  $lose"); n=$(taken "$what")
    if [ "$got" = 1 ] && [ "$lost" = 19 ] && [ "$n" = "$after" ]; then ok=$((ok + 1)); else bad=1; echo "  round $r WRONG: got $got, $lose $lost, taken $n; $(cat "$T"/c[0-9]* | grep ERROR | sort | uniq -c | tr '\n' ' ')"; fi
  done
  echo "20 homes at once, $what: $ok of 10 rounds gave it to exactly one home and told the other 19 $lose"
  [ "$ok" = 10 ] || bad=1
}
U=(x); for x in $(seq 1 20); do U+=("$(uid "$x")"); done
two "two homes, last place" event "ERROR:  FULL" yes 3
two "two homes, one court slot" court "ERROR:  SLOT_TAKEN" yes 1
crowd event FULL 3
crowd court SLOT_TAKEN 1
q postgres -c "do \$x\$ declare d text := pg_get_functiondef('public.jc_event_signup(uuid, jsonb)'::regprocedure); n text; begin
  n := regexp_replace(d, 'perform pg_advisory_xact_lock[^;]*;', ''); if n = d then raise exception 'no queue found to take out'; end if; execute n; end \$x\$" || bad=1
two "control, queue taken out (must overbook)" event "GOT" no 4
[ $bad = 0 ] && echo "LAST PLACE PASS" || { echo "LAST PLACE FAIL"; exit 1; }
SH
COPYFILE_DISABLE=1 tar -cf - -C "$D" . | ssh -T -o BatchMode=yes "$HOST" 'T=$(mktemp -d /tmp/rhc.XXXXXX); trap "/opt/homebrew/opt/postgresql@17/bin/pg_ctl -D $T/data -m immediate -w stop >/dev/null 2>&1; rm -rf $T" EXIT; trap "exit 130" HUP INT TERM PIPE; tar -xf - -C "$T"; bash "$T/go.sh" "$T"'
