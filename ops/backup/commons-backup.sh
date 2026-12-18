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
# Signs in as jc_backup_reader (read-only, BKP-a) with the password in ~/.pgpass (600). Nothing secret is in this file.
set -uo pipefail
umask 077

HOME_DIR=/Users/commonsbackup
BACKUPS=$HOME_DIR/backups
LOG=$HOME_DIR/backup.log
CONF=$HOME_DIR/.commons-backup.env        # ALERT_TO, RESEND_KEY, HC_URL (600, written by setup-mini.sh)
STATUS=/Users/Shared/commons-backup/status.log   # status lines only (no data, no errors), readable by the operator
PGBIN=/opt/homebrew/opt/libpq/bin
KEEP=14

# COMMONS_BACKUP_PGPASSFILE is only for test-mini.sh's forced failure (an empty file → a real sign-in failure).
export PGPASSFILE=${COMMONS_BACKUP_PGPASSFILE:-$HOME_DIR/.pgpass} PGSSLMODE=require PGCONNECT_TIMEOUT=30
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
hc() {   # healthchecks.io dead-man's switch: success ping, or /fail; carries no data
  local url; url=$(conf HC_URL)
  [ -n "$url" ] && curl -fsS -m 15 --retry 3 -o /dev/null "$url$1" || log "healthchecks ping$1 not sent"
}

alert() {   # $1 = what failed (no data, no secrets)
  local to="" key=""
  if [ -r "$CONF" ]; then
    to=$(conf ALERT_TO); key=$(conf RESEND_KEY)
  fi
  if [ -z "$to" ] || [ -z "$key" ]; then log "alert not sent: $CONF incomplete"; return; fi
  local body id
  body=$(printf '{"from":"Commons <onboarding@resend.dev>","to":["%s"],"subject":"Commons backup FAILED: %s","text":"The nightly Commons backup on %s failed at %s (UTC).\\n\\nStep: %s\\n\\nDetails are in %s on the Mac mini."}' \
    "$to" "$1" "$(hostname -s)" "$STAMP" "$1" "$LOG")
  id=$(curl -sS --max-time 30 -X POST https://api.resend.com/emails \
         -H "Authorization: Bearer $key" -H 'Content-Type: application/json' -d "$body" 2>&1 | tr -d '\n' | cut -c1-200)
  log "alert sent: $id"
}

fail() { log "FAIL $1"; alert "$1"; hc /fail; exit 1; }

# One run at a time: a second start while one is running skips (mkdir is atomic).
LOCK=$HOME_DIR/.backup.lock
if ! mkdir "$LOCK" 2>/dev/null; then log "SKIP another run holds $LOCK"; exit 0; fi
WORK=$BACKUPS/.tmp-$STAMP
trap 'rm -rf "$WORK"; rmdir "$LOCK" 2>/dev/null' EXIT

log "START $STAMP"
mkdir -p "$BACKUPS" "$WORK" || fail "create folders"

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
"$PGBIN/pg_restore" --list "$WORK/extra.dump" 2>>"$LOG" | grep -q ' TABLE DATA storage objects ' || fail "check: storage index missing"
users=$(grep -c '^users,' "$WORK/accounts.csv")
[ "${users:-0}" -ge 1 ] || fail "check: no accounts in the export"
mv "$WORK" "$BACKUPS/$STAMP" || fail "keep files"
ls -1d "$BACKUPS"/20*Z 2>/dev/null | sort -r | tail -n +$((KEEP + 1)) | while read -r old; do rm -rf "$old"; done
log "KEPT $STAMP public_tables=$n accounts=$users size=$(du -sk "$BACKUPS/$STAMP" | cut -f1)KB kept=$(ls -1d "$BACKUPS"/20*Z | wc -l | tr -d ' ')"

# 4. Keep-alive: the same anon call the canary makes.
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X POST "$API/rest/v1/rpc/jc_health" \
  -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' -d '{"p_community":"jubail"}')
log "keepalive $code"
[ "$code" = "200" ] || fail "keep-alive request (HTTP $code)"

date -u +%Y-%m-%dT%H:%M:%SZ > "$HOME_DIR/last-success"
hc ""
log "OK $STAMP"
