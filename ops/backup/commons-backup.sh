#!/bin/bash
# Commons nightly backup (BKP-b, docs/plans/BKP-b-contract.md). Runs on the operator's Mac mini as the standard
# account `commonsbackup`, started by /Library/LaunchDaemons/ae.commons.backup.plist at 08:00 Dubai (04:00 UTC).
#
# Each run, in order:
#   1. sign-in accounts  -> accounts.csv   (jc_private.backup_auth_export(), CSV so jsonb survives intact)
#   2. database          -> public.dump    (schemas public + jc_private, custom format)
#                        -> extra.dump     (storage.buckets, storage.objects index, migration history, by name)
#   3. checks the files, then moves them into backups/<UTC stamp>/ and keeps the 14 newest
#   4. one ordinary public API request (jc_health) so Supabase Free sees activity
# Any failure emails the operator (Resend) naming the step; never data, never a password. Each success pings
# healthchecks.io, which emails the operator when a day passes without one (a run that never starts sends nothing).
# Signs in as jc_backup_reader (read-only, BKP-a) with the password in ~/.pgpass (600), over TLS verified against
# Supabase's root certificate. Nothing secret is in this file.
set -uo pipefail
umask 077

HOME_DIR=/Users/commonsbackup
BACKUPS=$HOME_DIR/backups
LOG=$HOME_DIR/backup.log
CONF=$HOME_DIR/.commons-backup.env        # ALERT_TO, RESEND_KEY, HC_URL (600, written by setup-mini.sh)
STATUS=/Users/Shared/commons-backup/status.log   # status lines only (no data, no errors), readable by the operator
PGBIN=/opt/homebrew/opt/libpq/bin
KEEP=14
STALE_MIN=120                             # a lock older than this belongs to a hung run

# COMMONS_BACKUP_PGPASSFILE is only for test-mini.sh's forced failure (an empty file → a real sign-in failure).
export PGPASSFILE=${COMMONS_BACKUP_PGPASSFILE:-$HOME_DIR/.pgpass} PGCONNECT_TIMEOUT=30
export PGSSLMODE=verify-full PGSSLROOTCERT=/usr/local/share/commons-backup/supabase-prod-ca-2021.crt
PGHOST=aws-0-ap-south-1.pooler.supabase.com
PGPORT=5432
PGDB=postgres
PGUSER=jc_backup_reader.qrpxfssdeeuzmsmlbtbu
API=https://qrpxfssdeeuzmsmlbtbu.supabase.co
ANON_KEY=sb_publishable_cQKcp9tzYzeyrIO0Hzz6ZQ_jaxoq7QU    # public by design (same key as commons/assets/api.js)
MIN_PUBLIC_TABLES=62

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
log() {
  local line; line="$(date -u +%Y-%m-%dT%H:%M:%SZ) $*"
  printf '%s\n' "$line" >> "$LOG"; printf '%s\n' "$line" >> "$STATUS" 2>/dev/null
}
conf() { [ -r "$CONF" ] && sed -n "s/^$1=//p" "$CONF"; }
hc() {   # healthchecks.io dead-man's switch: success ping, or /fail; carries no data. URL via stdin, not argv.
  local url; url=$(conf HC_URL)
  if [ -z "$url" ]; then log "healthchecks ping$1 not sent: no HC_URL"; return; fi
  printf 'url = "%s%s"\n' "$url" "$1" | curl -fsS -m 15 --retry 3 -o /dev/null -K - || log "healthchecks ping$1 not sent"
}

alert() {   # $1 = what failed (no data, no secrets). Key via stdin, not argv; JSON built by python, not printf.
  local to key body code
  to=$(conf ALERT_TO); key=$(conf RESEND_KEY)
  if [ -z "$to" ] || [ -z "$key" ]; then log "ALERT FAILED: $CONF incomplete"; return; fi
  body=$(/usr/bin/python3 -I -c 'import json,sys; t,step,host,stamp,log=sys.argv[1:]
print(json.dumps({"from":"Commons <onboarding@resend.dev>","to":[t],"subject":"Commons backup FAILED: "+step,
 "text":"The nightly Commons backup on %s failed at %s (UTC).\n\nStep: %s\n\nDetails are in %s on the Mac mini." % (host,stamp,step,log)}))' \
    "$to" "$1" "$(hostname -s)" "$STAMP" "$LOG")
  # Only the HTTP status is logged: Resend's error body can echo the alert address, and the status log is world-readable.
  code=$(printf 'header = "Authorization: Bearer %s"\n' "$key" | curl -s --max-time 30 -K - -X POST https://api.resend.com/emails \
           -H 'Content-Type: application/json' --data-binary "$body" -o /dev/null -w '%{http_code}' 2>/dev/null)
  case "$code" in 2??) log "alert sent (HTTP $code)" ;; *) log "ALERT FAILED (HTTP ${code:-none})" ;; esac
}

fail() { log "FAIL $1"; alert "$1"; hc /fail; exit 1; }

# One run at a time (mkdir is atomic). A lock whose run is gone, or older than STALE_MIN, is taken over.
# Taking over is serialised by a second mkdir lock ($LOCK.takeover), so two starters that both see the same stale
# lock cannot both delete it and both proceed; the winner re-checks the lock under that mutex before taking it.
# A lock with no pid yet is a starter between its mkdir and its pid write: held, unless it is over a minute old.
# LOCK-BEGIN (test-local.sh runs this block on its own)
LOCK=$HOME_DIR/.backup.lock
lock_held() {   # 0 = a live, recent run (or a starter about to write its pid) owns $LOCK
  local pid; pid=$(cat "$LOCK/pid" 2>/dev/null)
  if [ -z "$pid" ]; then [ -n "$(find "$LOCK" -maxdepth 0 -mmin -1 2>/dev/null)" ]; return; fi
  kill -0 "$pid" 2>/dev/null && [ -z "$(find "$LOCK" -maxdepth 0 -mmin +$STALE_MIN)" ]
}
if ! mkdir "$LOCK" 2>/dev/null; then
  if lock_held; then log "SKIP another run (pid $(cat "$LOCK/pid" 2>/dev/null)) holds $LOCK"; exit 0; fi
  # a takeover mutex abandoned by a killed starter must not block every later run
  [ -z "$(find "$LOCK.takeover" -maxdepth 0 -mmin +5 2>/dev/null)" ] || rm -rf "$LOCK.takeover"
  if ! mkdir "$LOCK.takeover" 2>/dev/null; then log "SKIP lock takeover in progress"; exit 0; fi
  if lock_held; then rmdir "$LOCK.takeover"; log "SKIP lock was just retaken"; exit 0; fi
  old=$(cat "$LOCK/pid" 2>/dev/null)
  [ -n "$old" ] && kill "$old" 2>/dev/null
  log "STALE lock taken over (pid ${old:-none})"
  rm -rf "$LOCK"; mkdir "$LOCK" 2>/dev/null; got=$?
  rmdir "$LOCK.takeover" 2>/dev/null
  [ "$got" = 0 ] || { log "SKIP lock race"; exit 0; }
fi
echo $$ > "$LOCK/pid"
# LOCK-END
WORK=$BACKUPS/.tmp-$STAMP
# Remove the lock only while it is still ours: a run stopped by a takeover must not delete the new run's lock.
trap 'rm -rf "$WORK"; [ "$(cat "$LOCK/pid" 2>/dev/null)" = "$$" ] && rm -rf "$LOCK"' EXIT

log "START $STAMP"
mkdir -p "$BACKUPS" || fail "create folders"
rm -rf "$BACKUPS"/.tmp-*                 # leftovers of a killed run (they hold data)
mkdir "$WORK" || fail "create folders"
[ -r "$PGSSLROOTCERT" ] || fail "Supabase root certificate missing"

# 1. Accounts first: a sign-up between the two steps then appears in the accounts file only (restore auth first).
"$PGBIN/psql" -X -q -w -v ON_ERROR_STOP=1 -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDB" \
  -c "\\copy (select tbl, rec from jc_private.backup_auth_export()) to '$WORK/accounts.csv' with (format csv, header)" \
  < /dev/null >> "$LOG" 2>&1 || fail "accounts export"

# 2. Database. -t ignores -n, so the three named tables are their own dump.
"$PGBIN/pg_dump" -Fc -w -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDB" \
  --schema=public --schema=jc_private -f "$WORK/public.dump" >> "$LOG" 2>&1 || fail "database dump"
"$PGBIN/pg_dump" -Fc -w -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDB" \
  -t storage.buckets -t storage.objects -t supabase_migrations.schema_migrations \
  -f "$WORK/extra.dump" >> "$LOG" 2>&1 || fail "storage index and history dump"

# 3. Check, keep, rotate.
n=$("$PGBIN/pg_restore" --list "$WORK/public.dump" 2>>"$LOG" | grep -c ' TABLE DATA public ')
[ "${n:-0}" -ge "$MIN_PUBLIC_TABLES" ] || fail "check: only ${n:-0} public tables in the dump"
s=$("$PGBIN/pg_restore" --list "$WORK/extra.dump" 2>>"$LOG" | grep -c ' TABLE DATA storage objects ')
[ "${s:-0}" -ge 1 ] || fail "check: storage index missing"
users=$(grep -c '^users,' "$WORK/accounts.csv")
[ "${users:-0}" -ge 1 ] || fail "check: no accounts in the export"
mv "$WORK" "$BACKUPS/$STAMP" || fail "keep files"
for old in $(ls -1d "$BACKUPS"/20*Z 2>/dev/null | sort -r | tail -n +$((KEEP + 1))); do
  rm -rf "$old" || fail "rotation: could not delete $(basename "$old")"
done
log "KEPT $STAMP public_tables=$n accounts=$users size=$(du -sk "$BACKUPS/$STAMP" | cut -f1)KB kept=$(ls -1d "$BACKUPS"/20*Z | wc -l | tr -d ' ')"

# 4. Keep-alive: the same anon call the canary makes.
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X POST "$API/rest/v1/rpc/jc_health" \
  -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' -d '{"p_community":"jubail"}')
log "keepalive $code"
[ "$code" = "200" ] || fail "keep-alive request (HTTP $code)"

date -u +%Y-%m-%dT%H:%M:%SZ > "$HOME_DIR/last-success"
hc ""
log "OK $STAMP"
